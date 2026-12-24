import { describe, expect, test } from "vitest";
import { checkPaystub, checkShifts } from "@/lib/rules";
import { isCoveredState, loadRuleFile, STATE_CODES } from "@/lib/rules/data/rules";
import { translateCite } from "@/lib/rules/live/adapt";
import { getRules } from "@/lib/rules/summary";
import { PICKABLE_STATES } from "@/lib/states";
import { checkListing } from "@/lib/listing/check";
import { readListing } from "@/lib/listing/read";
import { t } from "@/lib/i18n";
import type { PaystubInput, Profile, ShiftInput } from "@/lib/schema";

/* Job 640: the last 30 states and Washington, D.C. Made-up teens only. 2027-01-12 is a Tuesday, 01-15 a Friday, 01-16 a Saturday. */
const P = (age_band: Profile["age_band"], state: string, school = true): Profile => ({ age_band, state, school_in_session: school });
const S = (date: string, start: string, end: string, o: object = {}): ShiftInput => ({ date, start, end, tasks: [], break_min: 30, ...o });
const stub = (rate: number, o: Partial<PaystubInput> = {}): PaystubInput =>
  ({ period_start: "2027-01-11", period_end: "2027-01-17", rate, hours: 10, gross: rate * (o.hours ?? 10), deductions: [], days_employed: 200, ...o });
const line = (p: Profile, s: PaystubInput, key: string, log?: ShiftInput[]) => checkPaystub(p, s, log).lines.find((l) => l.key === key);
const TUE = "2027-01-12", FRI = "2027-01-15", SAT = "2027-01-16", JULY = "2027-07-15";
const FIRST_20 = ["CA", "TX", "FL", "NY", "PA", "IL", "OH", "GA", "NC", "MI", "NJ", "VA", "WA", "AZ", "TN", "MA", "IN", "MD", "MO", "WI"];
const NEW = STATE_CODES.filter((s) => !FIRST_20.includes(s));

describe("all 50 states and Washington, D.C.", () => {
  test("51 places, the same ones the picker offers, 31 of them new", () => {
    expect(STATE_CODES).toHaveLength(51);
    expect(STATE_CODES).toContain("DC");
    expect(NEW).toHaveLength(31);
    for (const st of STATE_CODES) expect(JSON.stringify(PICKABLE_STATES)).toContain(`"${st}"`);
  });
  test.each(NEW)("%s: rules on /method, named in both languages, never as a bare code", (st) => {
    const mine = getRules().rules.filter((r) => r.jurisdiction === st);
    expect(mine.length).toBeGreaterThan(0);
    for (const r of mine) {
      expect(r.plain, r.id).not.toBe("");
      expect(r.plain_es, r.id).not.toBe("");
      expect(r.cite, r.id).not.toMatch(/^[A-Z]{2} ·/);
      expect(translateCite(r.cite, "es"), r.id).toMatch(/^Regla de .+ · leído /);
    }
  });
  test.each(STATE_CODES)("%s: a short after-school shift at 16-17 gets a real answer", (st) => {
    const r = checkShifts(P("16-17", st), [S(TUE, "16:00", "18:00")]);
    expect(r.verdict).toBe(st === "MS" ? "cant_tell" : "ok");
    expect(r.notes.some((n) => n.rule_id === "state.not_covered")).toBe(st === "MS");
  });
});

describe("Mississippi is only partly known, and the app says so", () => {
  test("it is the only partial file", () => {
    expect(STATE_CODES.filter((s) => loadRuleFile(s).partial)).toEqual(["MS"]);
    expect(STATE_CODES.filter((s) => !isCoveredState(s))).toEqual(["MS"]);
  });
  test("shifts and pay: can't tell, with the state's name; federal rules still work", () => {
    const shifts = checkShifts(P("14-15", "MS"), [S(TUE, "16:00", "18:00")]);
    expect(shifts.verdict).toBe("cant_tell");
    const note = shifts.notes.find((n) => n.rule_id === "state.not_covered")!;
    expect(note.plain_words).toContain("Mississippi");
    expect(note.plain_words_es).toContain("Misisipi");
    const pay = checkPaystub(P("16-17", "MS"), stub(12), undefined);
    expect(pay.verdict).toBe("cant_tell");
    expect(pay.notes.map((n) => n.rule_id)).toContain("state.not_covered");
    expect(checkShifts(P("14-15", "MS"), [S(TUE, "16:00", "21:00")]).findings.some((f) => f.verdict === "may_break" && f.rule_id.startsWith("US."))).toBe(true);
  });
  test("the 'not yet' text names it, and the counts say 50 states and D.C.", () => {
    expect(t("en").method.notYetList[0]).toContain("Mississippi");
    expect(t("es").method.notYetList[0]).toContain("Misisipi");
    for (const lang of ["en", "es"] as const) expect(t(lang).research.limits[1]).toMatch(/50 (states|estados).*Washington, D\. ?C\./);
  });
});

describe("what the new tables can't settle is 'can't tell', never a silent OK", () => {
  test.each([
    ["CT", "16-17", TUE, "17:00", "22:00", null], ["CT", "16-17", TUE, "17:00", "22:30", "cant_tell"], ["CT", "16-17", FRI, "17:00", "23:00", null], ["CT", "16-17", FRI, "17:00", "23:30", "cant_tell"],
    ["CT", "14-15", "2027-06-28", "16:00", "20:30", "cant_tell"], ["CT", "14-15", "2027-07-05", "16:00", "20:30", null],
    ["AR", "16-17", "2027-07-15", "17:00", "00:00", null], ["AR", "16-17", "2027-07-15", "17:00", "00:30", "cant_tell"],
  ] as const)("%s %s on %s, %s–%s → %s", (state, age, date, a, b, want) => {
    const r = checkShifts(P(age, state, date < "2027-06"), [S(date, a, b)]);
    expect(r.findings.find((f) => f.evidence.kind === "time_window")?.verdict ?? null).toBe(want);
  });
  test.each([
    ["NM", "18+", "NM.all.restaurant_hotel_10h", "20:00", "20:01"], ["NM", "16-17", "NM.all.restaurant_hotel_10h", "20:00", "20:01"],
    ["NH", "16-17", "NH.under18.manual_labor", "20:15", "20:16"],
  ] as const)("%s %s: %s stops at its limit", (state, age, id, fine, over) => {
    const run = (end: string) => checkShifts(P(age, state, false), [S(JULY, "09:30", end)]).findings.find((f) => f.rule_id === id);
    expect(run(fine)).toBeUndefined();
    expect(run(over)?.verdict).toBe("cant_tell");
    expect(run(over)?.plain_words).toContain("For some jobs the limit is");
  });
  test("NH 16-17: over 35 hours in a full school week is can't tell; 35 is fine", () => {
    const week = (end: string) => [11, 12, 13, 14, 15].map((d) => S(`2027-01-${d}`, "14:00", end, { break_min: 0 }));
    const id = "NH.16-17.hours.week.school_week";
    expect(checkShifts(P("16-17", "NH"), week("21:00")).findings.find((f) => f.rule_id === id)).toBeUndefined();
    const over = checkShifts(P("16-17", "NH"), week("21:06")).findings.find((f) => f.rule_id === id);
    expect(over?.verdict).toBe("cant_tell");
    expect(over?.plain_words).toContain("may be 35");
    expect(over?.plain_words_es).toContain("puede ser 35");
    const ad = checkListing(readListing("Cashier. Up to 40 hours per week."), P("16-17", "NH")).items.find((i) => i.rule_id === id);
    expect(ad?.verdict).toBe("cant_tell");
    expect(ad?.text.en).toContain("may be 35");
  });
  test("Connecticut 14-15: no shift is a plain OK, and 16-17 has no such note", () => {
    const young = checkShifts(P("14-15", "CT"), [S(TUE, "16:00", "18:00")]);
    expect(young.verdict).toBe("cant_tell");
    expect(young.notes.map((n) => n.rule_id)).toContain("CT.min_age.16");
    expect(checkShifts(P("16-17", "CT"), [S(TUE, "16:00", "18:00")]).notes).toEqual([]);
  });
});

describe("review fixes: starts after midnight, 18 in high school, Mississippi cards", () => {
  const night = (p: Profile, date: string, a: string, b: string) => checkShifts(p, [S(date, a, b)]).findings.find((f) => f.evidence.kind === "time_window");
  test.each(["AR", "KY", "NY", "PA", "RI"])("%s 16-17: a Saturday start between midnight and 6 AM is can't tell, 6 AM is fine", (st) => {
    for (const start of ["00:00", "00:30", "05:59"]) {
      const f = night(P("16-17", st), SAT, start, "09:00");
      expect([f?.verdict, f?.evidence.limit], start).toEqual(["cant_tell", 360]);
      expect(f?.plain_words).toContain("The earliest may be 6:00 AM");
      expect(f?.plain_words_es).toContain("Puede que solo se permita desde las 6:00 a. m., así que");
    }
    expect(night(P("16-17", st), SAT, "06:00", "09:00")).toBeUndefined();
    expect(night(P("16-17", st), TUE, "00:30", "04:00")?.verdict).toBe("may_break");
  });
  test("in summer only Arkansas and Rhode Island ask (the others' limit is a school-year one or already tested)", () => {
    for (const st of ["AR", "RI"]) expect(night(P("16-17", st, false), JULY, "00:30", "05:00")?.verdict, st).toBe("cant_tell");
    expect(night(P("16-17", "KY", false), JULY, "00:30", "05:00")).toBeUndefined();
    expect(night(P("16-17", "PA", false), JULY, "00:30", "05:00")?.verdict).toBe("may_break");
  });
  test("two shifts on one day: the sentence and the card are the early one's", () => {
    const r = checkShifts(P("16-17", "KY"), [S(SAT, "12:00", "15:00", { id: "noon" }), S(SAT, "00:30", "03:00", { id: "early" })]);
    const f = r.findings.find((x) => x.evidence.kind === "time_window");
    expect(f?.evidence.shift_id).toBe("early");
    expect(f?.plain_words).toContain("12:30 AM");
  });
  test.each([["NV", "23:00", "02:00", "05:59", "06:00"], ["AL", "22:00", "22:30", "04:59", "05:00"]])("%s at 18: school-night limits are only a maybe", (st, fine, late, early, ok) => {
    const p = P("18+", st);
    expect(night(p, TUE, "17:00", fine)).toBeUndefined();
    const f = night(p, TUE, "17:00", late);
    expect(f?.verdict).toBe("cant_tell");
    expect(f?.plain_words).toContain("If you're 18 and still in high school, the latest may be");
    expect(f?.plain_words_es).toContain("sigues en la preparatoria");
    expect(night(p, TUE, early, "10:00")?.plain_words).toContain("still in high school, the earliest may be");
    expect(night(p, TUE, ok, "10:00")).toBeUndefined();
    expect(night(P("18+", st, false), TUE, "17:00", late)).toBeUndefined();
    expect(checkShifts(p, [S(TUE, "10:00", "12:00")]).shifts[0].findings[0].plain_words).not.toContain("No youth-hour rules");
    expect(night(P("18+", "TX"), TUE, "17:00", late)).toBeUndefined();
  });
  test("New Hampshire: over 54 hours in a week is can't tell with some days off school", () => {
    const week = (end: string) => [11, 12, 13, 14, 15, 16].map((d) => S(`2027-01-${d}`, "09:00", end, d === 13 ? { school_day: false, break_min: 0 } : { break_min: 0 }));
    const find = (end: string) => checkShifts(P("16-17", "NH"), week(end)).findings.find((f) => f.rule_id === "NH.under18.manual_labor");
    expect(find("18:00")).toBeUndefined();
    expect([find("18:01")?.verdict, find("18:01")?.evidence.limit]).toEqual(["cant_tell", 54]);
  });
  test("Mississippi: no shift card says Looks OK under 18; adults and federal breaks as before", () => {
    const r = checkShifts(P("14-15", "MS"), [S(TUE, "16:00", "18:00"), S("2027-01-13", "16:00", "21:00")]);
    expect(r.summary).toEqual({ ok: 0, cant_tell: 1, may_break: 1 });
    expect(r.shifts[0].findings[0].rule_id).toBe("shift.state_missing");
    expect(checkShifts(P("18+", "MS"), [S(TUE, "16:00", "18:00")]).verdict).toBe("ok");
    const both = checkShifts({ ...P("16-17", "TX"), also_states: ["MS"] }, [S(TUE, "16:00", "18:00")]);
    expect(both.shifts[0].verdict).toBe("cant_tell");
    expect(both.shifts[0].findings.map((f) => f.rule_id)).toEqual(["shift.state_missing"]);
  });
});

describe("hours off between shifts (LA, RI, DE, MD)", () => {
  const rest = (p: Profile, shifts: ShiftInput[]) => checkShifts(p, shifts).findings.filter((f) => f.evidence.kind === "rest");
  test.each([["LA", "LA.16-17.eight_hours_rest"], ["RI", "RI.under18.eight_hours_between_shifts"], ["DE", "DE.under18.eight_hours_off"], ["MD", "MD.16-17.eight_hours_off"]])("%s: under 8 hours is can't tell, 8 is fine", (st, id) => {
    const nights = (start: string) => [S(FRI, "16:00", "22:00"), S(SAT, start, "12:00")];
    expect(rest(P("16-17", st), nights("06:00"))).toEqual([]);
    const [f, ...more] = rest(P("16-17", st), nights("05:30"));
    expect(more).toEqual([]);
    expect([f.rule_id, f.verdict, f.evidence.actual, f.evidence.limit]).toEqual([id, "cant_tell", 7.5, 8]);
  });
  test("it looks across the week line (Sunday night to Monday morning)", () => {
    expect(rest(P("16-17", "LA", false), [S("2027-07-18", "17:00", "23:00"), S("2027-07-19", "05:00", "11:00")])).toHaveLength(1);
  });
  test("two shifts on one day count in Rhode Island only", () => {
    const split = [S(SAT, "08:00", "11:00"), S(SAT, "15:00", "18:00")];
    expect(rest(P("16-17", "RI"), split)).toHaveLength(1);
    expect(rest(P("16-17", "LA"), split)).toEqual([]);
    expect(rest(P("16-17", "DE"), split)).toEqual([]);
  });
  test("Delaware and Maryland count school the next day too", () => {
    expect(rest(P("16-17", "MD"), [S(TUE, "18:00", "00:30")])[0]?.plain_words).toContain("before school");
    expect(rest(P("16-17", "DE"), [S(TUE, "18:00", "00:00")])).toEqual([]);
    expect(rest(P("16-17", "DE"), [S(TUE, "18:00", "00:30")])[0]?.plain_words).toContain("before school");
    expect(rest(P("16-17", "DE"), [S(FRI, "18:00", "00:30")])).toEqual([]);
  });
  test("other states and adults: nothing", () => {
    const late = [S(FRI, "16:00", "23:00"), S(SAT, "05:00", "12:00")];
    expect(rest(P("16-17", "TX"), late)).toEqual([]);
    expect(rest(P("18+", "LA"), late)).toEqual([]);
  });
});

describe("pay in the new states", () => {
  test.each(["VT", "WV"])("%s at 18+: students are left out of the state minimum, so between $7.25 and it is can't tell", (st) => {
    const l = line(P("18+", st), stub(8), "rate");
    expect(l?.verdict).toBe("cant_tell");
    expect(l?.finding?.rule_id).toBe(`${st}.wage.under18_students`);
    expect(checkPaystub(P("18+", st), stub(8), undefined).owed).toBe(0);
    expect(line(P("18+", st), { ...stub(7), tips: "no" }, "rate")?.verdict).toBe("may_break");
    expect(line(P("18+", st), stub(20), "rate")?.verdict).toBe("ok");
  });
  test("Rhode Island 14-15: the youth pay is only sure up to 24 hours in a week", () => {
    const p = P("14-15", "RI", false);
    const o = { period_start: "2027-07-12", period_end: "2027-07-18" };
    const youth = 13;
    expect(line(p, stub(youth, { ...o, hours: 24 }), "rate")?.verdict).toBe("ok");
    expect(line(p, stub(youth, { ...o, hours: 25 }), "rate")?.verdict).toBe("cant_tell");
    expect(line(p, stub(25, { ...o, hours: 25 }), "rate")?.verdict).toBe("ok");
    const words = (s: PaystubInput, log?: ShiftInput[]) => line(p, s, "rate", log)?.finding?.plain_words;
    expect(words(stub(youth, { ...o, hours: 25 }))).toContain("this looks like more");
    const two = { period_start: "2027-07-05", period_end: "2027-07-18", hours: 40 };
    const log = [5, 6, 7, 8, 12, 13, 14, 15].map((d) => S(`2027-07-${String(d).padStart(2, "0")}`, "10:00", "15:00", { break_min: 0 }));
    expect(line(p, stub(youth, two), "rate", log)?.verdict).toBe("ok");
    expect(line(p, stub(youth, two), "rate")?.verdict).toBe("cant_tell");
    expect(words(stub(youth, two))).toContain("I can't see your weeks");
    const heavy = [5, 6, 7, 8, 9].map((d) => S(`2027-07-0${d}`, "10:00", "18:00", { break_min: 0 }));
    expect(words(stub(youth, two), heavy)).toContain("this looks like more");
  });
  test.each([["AK", 8, "Alaska"], ["CO", 12, "Colorado"], ["NV", 8, "Nevada"]] as const)("%s: overtime after %i hours in a day is never a silent OK", (st, after, name) => {
    const rate = st === "NV" ? 15 : 20;
    const p = P("18+", st);
    const day = (h: number) => [S(SAT, "08:00", `${String(8 + h).padStart(2, "0")}:00`, { break_min: 0 })];
    const one = { period_start: SAT, period_end: SAT };
    expect(line(p, stub(rate, { ...one, hours: after }), "overtime", day(after))?.verdict).toBe("ok");
    const long = checkPaystub(p, stub(rate, { ...one, hours: after + 1 }), day(after + 1));
    const l = long.lines.find((x) => x.key === "overtime");
    expect([l?.verdict, l?.finding?.rule_id]).toEqual(["cant_tell", "paystub.daily_overtime"]);
    expect(l?.finding?.cite).toContain(`${name} rule`);
    expect(translateCite(l!.finding!.cite, "es")).toMatch(/^Regla de /);
    expect(l?.finding?.source_url).toMatch(/^https:\/\//);
    expect([long.adds_up, long.owed]).toEqual([false, 0]);
    const noLog = checkPaystub(p, stub(rate, { hours: 20 }), undefined);
    expect(noLog.lines.find((x) => x.key === "overtime")?.verdict).toBe("cant_tell");
    expect(noLog.adds_up).toBe(true);
  });
  test("Nevada: at 1.5 times the minimum ($18) or more there is no overtime by the day", () => {
    expect(line(P("18+", "NV"), stub(18, { hours: 20 }), "overtime")?.verdict).toBe("ok");
    expect(line(P("18+", "NV"), stub(17.99, { hours: 20 }), "overtime")?.verdict).toBe("cant_tell");
  });
  const jan = (d: number, h: number) => S(`2027-01-${d}`, "08:00", `${String(8 + h).padStart(2, "0")}:00`, { break_min: 0 });
  const twoWeeks = { period_start: "2027-01-11", period_end: "2027-01-24" };
  test("one week's overtime can't hide a long day in another week (AK)", () => {
    const log = [jan(11, 10), jan(12, 4), ...[18, 19, 20, 21, 22].map((d) => jan(d, 8)), jan(23, 4)];
    const run = (ot: number) => line(P("18+", "AK"), stub(20, { ...twoWeeks, hours: 58, ot_hours: ot, gross: 20 * (58 + ot / 2) }), "overtime", log);
    expect([run(4)?.verdict, run(4)?.finding?.rule_id]).toEqual(["cant_tell", "paystub.daily_overtime"]);
    expect(run(6)?.verdict).toBe("ok");
  });
  test("Alaska under 18: no overtime by the day at 30 hours a week or less", () => {
    const ot = (age: Profile["age_band"], hours: number) => line(P(age, "AK"), stub(20, { hours }), "overtime")?.verdict;
    expect([ot("16-17", 30), ot("16-17", 31), ot("18+", 30)]).toEqual(["ok", "cant_tell", "cant_tell"]);
  });
  test("7 days: Kentucky needs them in one week, paid ones are settled, and no log is never a silent OK", () => {
    const days = (from: number, n: number) => Array.from({ length: n }, (_, i) => S(`2027-07-${from + i}`, "10:00", "16:00", { break_min: 0 }));
    const july = { period_start: "2027-07-12", period_end: "2027-07-25" };
    const july1 = { period_start: "2027-07-12", period_end: "2027-07-18" };
    expect(line(P("18+", "KY"), stub(20, { ...july, hours: 42 }), "overtime", days(14, 7))?.verdict).toBe("ok");
    expect(line(P("18+", "CT"), stub(20, { ...july, hours: 42 }), "overtime", days(14, 7))?.finding?.rule_id).toBe("paystub.seventh_day");
    for (const st of ["KY", "CT"]) expect(line(P("18+", st), stub(20, { ...july1, hours: 42, ot_hours: 6, gross: 900 }), "overtime", days(12, 7))?.verdict, st).toBe("ok");
    const none = checkPaystub(P("18+", "KY"), stub(20, { ...july1, hours: 42, ot_hours: 2, gross: 860 }), undefined);
    expect(none.lines.find((l) => l.key === "overtime")?.finding?.plain_words).toContain("without a full shift log");
    expect(none.adds_up).toBe(true);
    expect(line(P("18+", "CT"), stub(20, { ...july1, hours: 20 }), "overtime")?.verdict).toBe("cant_tell");
    expect(line(P("18+", "CT"), stub(20, { ...july1, period_end: "2027-07-17", hours: 20 }), "overtime")?.verdict).toBe("ok");
  });
  test("a 7th day in a row: Kentucky only over 40 hours, Connecticut always, other states never", () => {
    const week = (h: number) => Array.from({ length: 7 }, (_, i) => S(`2027-07-${12 + i}`, "10:00", `${10 + h}:00`, { break_min: 0 }));
    const o = { period_start: "2027-07-12", period_end: "2027-07-18" };
    expect(line(P("18+", "CT"), stub(20, { ...o, hours: 28 }), "overtime", week(4))?.finding?.rule_id).toBe("paystub.seventh_day");
    expect(line(P("18+", "KY"), stub(20, { ...o, hours: 28 }), "overtime", week(4))?.verdict).toBe("ok");
    expect(line(P("18+", "KY"), stub(20, { ...o, hours: 42, ot_hours: 2, gross: 860 }), "overtime", week(6))?.finding?.rule_id).toBe("paystub.seventh_day");
    expect(line(P("18+", "KY"), stub(20, { ...o, hours: 24 }), "overtime", week(4).slice(1))?.verdict).toBe("ok");
    expect(line(P("18+", "TX"), stub(20, { ...o, hours: 28 }), "overtime", week(4))?.verdict).toBe("ok");
  });
});
