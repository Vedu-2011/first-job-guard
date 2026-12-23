import { describe, expect, test } from "vitest";
import { checkPaystub } from "@/lib/rules";
import { MAYA_PAYSTUB, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import type { PaystubInput, Profile } from "@/lib/schema";

const P = (age_band: Profile["age_band"], state: string): Profile => ({ age_band, state, school_in_session: true });
const stub = (o: Partial<PaystubInput>): PaystubInput => ({ period_start: "2027-01-11", period_end: "2027-01-17", rate: 18, hours: 10, gross: 180, deductions: [], ...o });
const line = (r: ReturnType<typeof checkPaystub>, key: string) => r.lines.find((l) => l.key === key);

describe("N2: paystub math in whole cents", () => {
  test("$174.00 for 10 h at $17.40 is fine: no $17.39 line", () => {
    const r = checkPaystub(P("16-17", "CA"), stub({ rate: 17.4, gross: 174 }), undefined);
    expect(line(r, "effective")).toBeUndefined();
    expect(line(r, "rate")?.verdict).toBe("ok");
    expect(line(r, "gross")?.verdict).toBe("ok");
    expect(r.adds_up).toBe(true);
  });
  test("every correct stub at the minimum wage adds up, for many hour counts", () => {
    for (let q = 1; q <= 160; q++) {
      const hours = q / 4;
      const gross = Math.round(1740 * hours) / 100;
      const r = checkPaystub(P("18+", "CA"), stub({ rate: 17.4, hours, gross }), undefined);
      expect(line(r, "effective"), `${hours} h`).toBeUndefined();
      expect(line(r, "gross")?.verdict, `${hours} h`).toBe("ok");
    }
  });
  test("a stub that really pays under the minimum is still caught", () => {
    const r = checkPaystub(P("18+", "CA"), stub({ rate: 17.4, gross: 170, days_employed: 200 }), undefined);
    expect(line(r, "effective")?.stub).toBe("$17.00");
    expect(line(r, "effective")?.verdict).toBe("may_break");
    expect(r.owed).toBe(4);
    expect(r.adds_up).toBe(false);
  });
  test("a short overtime line rounded to the cent is not called underpaid; real straight-time overtime is", () => {
    const ok = checkPaystub(P("18+", "TX"), stub({ rate: 17.35, hours: 40.25, ot_hours: 0.25, gross: 700.5 }), undefined);
    expect(line(ok, "overtime")?.verdict).toBe("ok");
    const low = checkPaystub(P("18+", "TX"), stub({ rate: 18, hours: 45, ot_hours: 5, gross: 810 }), undefined);
    expect(line(low, "overtime")?.verdict).toBe("may_break");
  });
});

describe("B6: a correct stub says it adds up", () => {
  test("CA $18, 45 h with 5 overtime, $855: one week and two weeks", () => {
    for (const period_end of ["2027-01-17", "2027-01-24"]) {
      const r = checkPaystub(P("16-17", "CA"), stub({ hours: 45, ot_hours: 5, gross: 855, period_end }), undefined);
      expect(r.adds_up).toBe(true);
      expect(r.owed).toBe(0);
    }
  });
  test("no state picked: adds up, but the verdict stays can't tell and the note stays", () => {
    const r = checkPaystub(P("16-17", ""), stub({ rate: 7.25, gross: 72.5 }), undefined);
    expect(r.adds_up).toBe(true);
    expect(r.verdict).toBe("cant_tell");
    expect(r.notes.map((n) => n.rule_id)).toContain("state.not_set");
  });
  test("not when something real is open: a uniform charge, wrong net, possible weekly overtime, low pay, Maya", () => {
    const no = [
      stub({ deductions: [{ label: "Uniform", amount: 5 }] }),
      stub({ net: 100 }),
      stub({ hours: 60, gross: 1080, period_end: "2027-01-24" }),
      stub({ rate: 9, gross: 90 }),
    ];
    for (const s of no) expect(checkPaystub(P("16-17", "CA"), s, undefined).adds_up).toBe(false);
    expect(checkPaystub(MAYA_PROFILE, MAYA_PAYSTUB, MAYA_SHIFTS).adds_up).toBe(false);
  });
});

describe("job 090 review: 'adds up' is never said over open pay questions", () => {
  test.each([[1, 12, 240], [2, 30, 600], [3, 40, 800]])("CA, %i day(s), %i hours with no overtime: some day went over 8", (days, hours, gross) => {
    const r = checkPaystub(P("18+", "CA"), stub({ rate: 20, hours, gross, period_end: `2027-01-${10 + days}` }), undefined);
    expect(r.adds_up).toBe(false);
    expect(r.verdict).toBe("cant_tell");
    expect(line(r, "overtime")?.finding?.plain_words).toContain("more than 8 a day");
  });
  test("exactly 8 a day adds up, and so does the same stub in Texas", () => {
    expect(checkPaystub(P("18+", "CA"), stub({ rate: 20, hours: 16, gross: 320, period_end: "2027-01-12" }), undefined).adds_up).toBe(true);
    expect(checkPaystub(P("18+", "TX"), stub({ rate: 20, hours: 12, gross: 240, period_end: "2027-01-11" }), undefined).adds_up).toBe(true);
  });
  test("a long day in the shift log names the day rule, not 40 hours", () => {
    const r = checkPaystub(P("18+", "CA"), stub({ rate: 20, hours: 12, gross: 240 }), [{ id: "a", date: "2027-01-12", start: "08:00", end: "20:00", break_min: 0, tasks: [] }]);
    expect(line(r, "overtime")?.finding?.plain_words).toBe("4 hours over 8 in a day weren't paid as overtime.");
    expect(r.owed).toBe(40);
  });
  test("two weeks of four 10-hour days: the day rule, since no week passed 40", () => {
    const log = [11, 12, 13, 14, 18, 19, 20, 21].map((d) => ({ id: `d${d}`, date: `2027-01-${d}`, start: "08:00", end: "18:00", break_min: 0, tasks: [] }));
    const r = checkPaystub(P("18+", "CA"), stub({ rate: 20, hours: 80, gross: 1600, period_end: "2027-01-24" }), log);
    expect(line(r, "overtime")?.finding?.plain_words).toBe("16 hours over 8 in a day weren't paid as overtime.");
    expect(r.owed).toBe(160);
  });
  test("an overtime rate rounded to the cent still adds up", () => {
    for (const [rate, ot, gross] of [[17.35, 7.5, 889.23], [17.35, 5, 824.15], [16.55, 10, 910.3], [12.25, 5, 581.9]])
      expect(checkPaystub(P("18+", "TX"), stub({ rate, hours: 40 + ot, ot_hours: ot, gross }), undefined).adds_up, `${rate} x ${ot}`).toBe(true);
  });
  test("a log that covers only part of the hours doesn't settle daily overtime", () => {
    const r = checkPaystub(P("18+", "CA"), stub({ rate: 20, hours: 30, gross: 600, period_end: "2027-01-12" }), [{ id: "a", date: "2027-01-11", start: "08:00", end: "16:00", break_min: 0, tasks: [] }]);
    expect(line(r, "overtime")?.verdict).toBe("cant_tell");
  });
  test("gross far above the hours, or hours of 0, is can't tell", () => {
    for (const s of [stub({ gross: 500 }), stub({ hours: 0, gross: 100 })]) {
      const r = checkPaystub(P("18+", "CA"), s, undefined);
      expect(r.adds_up).toBe(false);
      expect(line(r, "gross")?.verdict).toBe("cant_tell");
    }
  });
});

describe("B4: too many hours for the pay period", () => {
  test("30 hours in one day is flagged as can't tell", () => {
    const r = checkPaystub(P("16-17", "TX"), stub({ hours: 30, gross: 540, period_end: "2027-01-11" }), undefined);
    expect(r.verdict).toBe("cant_tell");
    expect(r.adds_up).toBe(false);
    expect(r.notes[0].plain_words).toBe("This stub shows 30 hours in 1 day. That's too many to be right.");
  });
  test("30 hours in a week is not", () => {
    const r = checkPaystub(P("16-17", "TX"), stub({ hours: 30, gross: 540 }), undefined);
    expect(r.notes.map((n) => n.rule_id)).not.toContain("paystub.hours_vs_days");
  });
});
