import { describe, expect, test } from "vitest";
import { checkPaystub, checkShifts } from "@/lib/rules";
import { MAYA_PROFILE } from "@/lib/sample/maya";

const teen17 = { ...MAYA_PROFILE, age_band: "16-17" as const, state: "WA", school_in_session: false };
const caTeen = { ...MAYA_PROFILE, age_band: "16-17" as const, state: "CA", school_in_session: false };
const stub = (o: object) => ({ period_start: "2027-01-04", period_end: "2027-01-10", rate: 5, hours: 20, gross: 100, deductions: [], ...o });

describe("review fixes", () => {
  test("a $5 rate for an under-20 with no start date is can't tell, never 'at or above'", () => {
    const p = checkPaystub(teen17, stub({}), undefined);
    const rate = p.lines.find((l) => l.key === "rate");
    expect(rate?.verdict).not.toBe("ok");
    expect(rate?.finding?.plain_words).not.toContain("at or above");
  });

  test("a $5 rate after 90 days is not called ok", () => {
    const p = checkPaystub({ ...teen17, state: "TX" }, stub({ days_employed: 200, tips: "no" }), undefined);
    expect(p.lines.find((l) => l.key === "rate")?.verdict).toBe("may_break");
  });

  test("California daily overtime can't be called ok without a shift log", () => {
    const p = checkPaystub(caTeen, stub({ rate: 17, gross: 340 }), undefined);
    expect(p.lines.find((l) => l.key === "overtime")?.verdict).toBe("cant_tell");
  });

  test("stub hours above the log say so instead of 'match your log'", () => {
    const shifts = [{ date: "2027-01-05", start: "10:00", end: "14:00", tasks: [] }];
    const p = checkPaystub({ ...teen17, state: "TX" }, stub({ rate: 8, hours: 10, gross: 80, days_employed: 200 }), shifts);
    const h = p.lines.find((l) => l.key === "hours");
    expect(h?.verdict).toBe("cant_tell");
    expect(h?.finding?.plain_words).not.toContain("match");
  });

  test("two shifts on one day: a listed break on one doesn't hide the other's missing break", () => {
    const shifts = [
      { date: "2027-01-05", start: "08:00", end: "13:00", break_min: 30, tasks: [] },
      { date: "2027-01-05", start: "15:00", end: "21:00", tasks: [] },
    ];
    const r = checkShifts(caTeen, shifts);
    const meals = r.findings.filter((f) => f.rule_id.includes("meal"));
    expect(meals.map((m) => m.verdict)).toEqual(["cant_tell"]);
  });

  test("one task rule on one day never shows two opposite verdicts", () => {
    const shifts = [{ date: "2027-01-05", start: "10:00", end: "14:00", tasks: ["driving"] as never }];
    const r = checkShifts({ ...MAYA_PROFILE, age_band: "16-17", state: "TX", school_in_session: false }, shifts);
    const seen = new Map<string, string>();
    for (const f of r.findings) {
      const k = `${f.rule_id}|${f.evidence.date ?? ""}`;
      expect(seen.has(k)).toBe(false);
      seen.set(k, f.verdict);
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});
