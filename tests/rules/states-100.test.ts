import { describe, expect, test } from "vitest";
import { checkPaystub, checkShifts } from "@/lib/rules";
import { STATE_CODES } from "@/lib/rules/data/rules";
import { translateCite } from "@/lib/rules/live/adapt";
import { getRules } from "@/lib/rules/summary";
import { PICKABLE_STATES } from "@/lib/states";
import { checkListing } from "@/lib/listing/check";
import { readListing } from "@/lib/listing/read";
import { t } from "@/lib/i18n";
import type { PaystubInput, Profile, ShiftInput } from "@/lib/schema";

/* Job 100: the 10 new states. Made-up teens only. 2027-01-12 is a Tuesday, 01-15 a Friday, 01-16 a Saturday. */
const NEW = ["NJ", "VA", "WA", "AZ", "TN", "MA", "IN", "MD", "MO", "WI"];
const P = (age_band: Profile["age_band"], state: string, school = true): Profile => ({ age_band, state, school_in_session: school });
const S = (date: string, start: string, end: string, o: object = {}): ShiftInput => ({ date, start, end, tasks: [], ...o });
const stub = (rate: number, o: Partial<PaystubInput> = {}): PaystubInput =>
  ({ period_start: "2027-01-11", period_end: "2027-01-17", rate, hours: 10, gross: rate * 10, deductions: [], days_employed: 200, ...o });
const rateLine = (p: Profile, s: PaystubInput) => checkPaystub(p, s, undefined).lines.find((l) => l.key === "rate");
const TUE = "2027-01-12", FRI = "2027-01-15", SAT = "2027-01-16";

describe("one state rule fires in each new state, and stops at its limit", () => {
  const cases: [string, Profile["age_band"], string, ShiftInput, ShiftInput][] = [
    ["NJ", "16-17", "NJ.16-17.time.before_school_day", S(TUE, "18:00", "23:01"), S(TUE, "18:00", "23:00")],
    ["VA", "14-15", "VA.14-15.meal.30_after_5h", S(SAT, "09:00", "15:00", { break_min: 0 }), S(SAT, "09:00", "14:00", { break_min: 0 })],
    ["WA", "16-17", "WA.16-17.hours.day.school_night", S(TUE, "16:00", "20:01"), S(TUE, "16:00", "20:00")],
    ["TN", "16-17", "TN.16-17.time.night", S(TUE, "18:00", "22:01"), S(TUE, "18:00", "22:00")],
    ["MA", "16-17", "MA.16-17.limits", S(SAT, "08:00", "17:31", { break_min: 30 }), S(SAT, "08:00", "17:30", { break_min: 30 })],
    ["WI", "14-15", "WI.under18.meal.30_after_6h", S(SAT, "09:00", "15:01", { break_min: 0 }), S(SAT, "09:00", "15:00", { break_min: 0 })],
  ];
  test.each(cases)("%s %s: %s", (state, age, id, over, atLimit) => {
    const hit = checkShifts(P(age, state), [over]).findings.find((f) => f.rule_id === id);
    expect(hit?.verdict).toBe("may_break");
    expect(hit?.source_url).toMatch(/^https:\/\//);
    expect(checkShifts(P(age, state), [atLimit]).findings.map((f) => f.rule_id)).not.toContain(id);
  });
  test("MO: 7 days in a week breaks the 6-day limit, 6 days don't", () => {
    const week = (n: number) => Array.from({ length: n }, (_, i) => S(`2027-01-${11 + i}`, "16:00", "18:00"));
    const id = "MO.under16.days.max_6";
    expect(checkShifts(P("14-15", "MO"), week(7)).findings.find((f) => f.rule_id === id)?.verdict).toBe("may_break");
    expect(checkShifts(P("14-15", "MO"), week(6)).findings.map((f) => f.rule_id)).not.toContain(id);
  });
  test.each([["AZ", "AZ.wage.min", 15.14, 17], ["IN", "IN.wage.min", 7.24, 7.25], ["MD", "MD.wage.under18", 12.74, 12.75]] as const)(
    "%s pay: %s", (state, id, low, fine) => {
      const bad = rateLine(P("16-17", state), stub(low));
      expect(bad?.finding?.rule_id).toBe(id);
      expect(bad?.verdict).toBe("may_break");
      expect(rateLine(P("16-17", state), stub(fine))?.verdict).toBe("ok");
    });
});

describe("the new states are known everywhere", () => {
  test("20 states, and /method lists each new state in both languages", () => {
    expect(STATE_CODES).toHaveLength(20);
    const { rules } = getRules();
    for (const st of NEW) {
      const mine = rules.filter((r) => r.jurisdiction === st);
      expect(mine.length, st).toBeGreaterThan(0);
      for (const r of mine) {
        expect(r.plain, r.id).not.toBe("");
        expect(r.plain_es, r.id).not.toBe("");
        expect(r.cite).not.toMatch(/^[A-Z]{2} ·/);
        expect(translateCite(r.cite, "es")).toMatch(/^Regla de .+ · leído /);
      }
    }
  });
  test("the picker offers them and the 'can't tell for your state' note is gone", () => {
    for (const st of NEW) {
      expect(JSON.stringify(PICKABLE_STATES)).toContain(`"${st}"`);
      const r = checkShifts(P("16-17", st), [S(TUE, "16:00", "18:00")]);
      expect(r.notes.map((n) => n.rule_id), st).not.toContain("state.not_covered");
      expect(r.verdict, st).toBe("ok");
    }
    expect(checkShifts(P("16-17", "OR"), [S(TUE, "16:00", "18:00")]).notes.map((n) => n.rule_id)).toContain("state.not_covered");
  });
  test("the 'not yet' text names all 20 states in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      for (const st of STATE_CODES) expect(t(lang).method.notYetList[0]).toMatch(new RegExp(`\\b${st}\\b`));
      expect(t(lang).research.limits[1]).toContain("20");
    }
  });
  test("the extension's checker uses a new state's rule", () => {
    const r = checkListing(readListing("Cashier. Shifts Monday to Friday 5pm-10:30pm. Must be 16 or older."), P("16-17", "TN"));
    expect(r.items.find((i) => i.rule_id === "TN.16-17.time.night")?.verdict).toBe("may_break");
  });
});

describe("what the new tables can't settle is 'can't tell', never a silent OK", () => {
  test.each([["NJ", "16-17", 10, "NJ.wage.under18"], ["VA", "14-15", 10, "VA.wage.under18_exempt"], ["MD", "14-15", 12, "MD.wage.min"]] as const)(
    "%s %s at $%i: the state minimum may or may not cover this age", (state, age, rate, id) => {
      const r = checkPaystub(P(age, state), stub(rate), undefined);
      const l = r.lines.find((x) => x.key === "rate");
      expect(l?.verdict).toBe("cant_tell");
      expect(l?.finding?.rule_id).toBe(id);
      expect(r.adds_up).toBe(false);
      expect(r.owed).toBe(0);
    });
  test("at or above the state's own number it is OK; under $7.25 it still may break", () => {
    expect(rateLine(P("16-17", "NJ"), stub(16.48))?.verdict).toBe("ok");
    expect(rateLine(P("16-17", "NJ"), stub(16.47))?.verdict).toBe("cant_tell");
    expect(rateLine(P("16-17", "NJ"), stub(7))?.verdict).toBe("may_break");
  });
  test("gross pay under the federal floor is still caught when the rate line is can't tell", () => {
    const r = checkPaystub(P("16-17", "NJ"), stub(10, { gross: 60 }), undefined);
    expect(r.lines.find((l) => l.key === "effective")?.verdict).toBe("may_break");
  });
  test("a youth rate is compared with the state's own number, not $7.25", () => {
    expect(rateLine(P("14-15", "WA"), stub(16))?.finding?.rule_id).toBe("WA.wage.under16");
  });
  test("Arizona: just above the 2026 minimum is can't tell in 2027, OK in 2026", () => {
    expect(rateLine(P("16-17", "AZ"), stub(15.2))?.verdict).toBe("cant_tell");
    expect(rateLine(P("16-17", "AZ"), stub(15.2, { period_start: "2026-12-14", period_end: "2026-12-20" }))?.verdict).toBe("ok");
  });
  test.each([
    ["MA", "16-17", FRI, "18:00", "23:30", null], ["MA", "16-17", FRI, "18:00", "23:45", "cant_tell"], ["MA", "16-17", FRI, "18:00", "00:30", "may_break"],
    ["NJ", "16-17", "2027-07-15", "19:00", "23:00", null], ["NJ", "16-17", "2027-07-15", "19:00", "00:30", "cant_tell"], ["NJ", "16-17", "2027-07-15", "21:00", "03:30", "may_break"],
    ["MA", "14-15", "2027-06-28", "16:00", "19:00", null], ["MA", "14-15", "2027-06-28", "16:00", "20:30", "cant_tell"], ["MA", "14-15", "2027-07-05", "16:00", "20:30", null],
  ] as const)("%s %s on %s, %s–%s → %s", (state, age, date, start, end, want) => {
    const r = checkShifts(P(age, state, date === FRI), [S(date, start, end, { break_min: 30 })]);
    expect(r.findings.find((f) => f.evidence.kind === "time_window")?.verdict ?? null).toBe(want);
    if (want) expect(r.verdict).toBe(want);
  });
});
