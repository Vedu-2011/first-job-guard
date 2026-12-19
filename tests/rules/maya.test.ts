import { describe, expect, test } from "vitest";
import { checkPaystub, checkShifts, getRules } from "@/lib/rules";
import { MAYA_PAYSTUB, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";

describe("Maya (made-up 15-year-old, federal rules)", () => {
  const r = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);

  test("shift summary is 2 may break, 3 ok, 1 can't tell", () => {
    expect(r.summary).toEqual({ ok: 3, cant_tell: 1, may_break: 2 });
  });

  test("the week adds up to 25.5 hours against an 18-hour school-week limit", () => {
    expect(r.weeks[0]).toMatchObject({ hours: 25.5, limit: 18, verdict: "may_break" });
  });

  test("late shifts name the rule's own latest time", () => {
    const late = r.findings.filter((f) => f.rule_id === "US.14-15.time.default");
    expect(late.map((f) => f.evidence.date)).toEqual(["2027-01-12", "2027-01-15"]);
    expect(late[0].plain_words).toContain("7:00 PM");
  });

  test("an unknown end time is never a may-break", () => {
    expect(r.findings.find((f) => f.rule_id === "shift.end_unknown")?.verdict).toBe("cant_tell");
  });

  test("every finding has an official link and a cite", () => {
    for (const f of r.findings) {
      expect(f.source_url).toMatch(/^https:\/\//);
      expect(f.cite.length).toBeGreaterThan(3);
    }
  });

  test("paystub: 3.5 missing hours cost $25.38 and the minimum wage is met", () => {
    const p = checkPaystub(MAYA_PROFILE, MAYA_PAYSTUB, MAYA_SHIFTS);
    expect(p.owed).toBeCloseTo(25.38, 2);
    expect(p.lines.find((l) => l.key === "rate")?.verdict).toBe("ok");
    expect(p.verdict).toBe("may_break");
  });
});

describe("paystub rules", () => {
  const teen = { age_band: "16-17" as const, state: "CA", school_in_session: false };
  const stub = { period_start: "2027-01-04", period_end: "2027-01-10", rate: 10, hours: 20, ot_hours: 0, gross: 200, deductions: [], net: 200 };

  test("a CA rate under the state minimum may break the rule", () => {
    const p = checkPaystub(teen, stub, undefined);
    expect(p.lines.find((l) => l.key === "rate")?.verdict).toBe("may_break");
    expect(p.owed).toBeGreaterThan(0);
  });

  test("a week over 40 hours with no overtime on the stub may break the rule", () => {
    const p = checkPaystub({ age_band: "18+", state: "", school_in_session: false }, { ...stub, rate: 10, hours: 45, gross: 450, net: 450 }, undefined);
    expect(p.lines.find((l) => l.key === "overtime")?.verdict).toBe("may_break");
  });
});

describe("rules list", () => {
  test("is live, not sample, and every rule has a link and a date", () => {
    const { rules, isSample } = getRules();
    expect(isSample).toBe(false);
    expect(rules.length).toBeGreaterThan(100);
    for (const r of rules) {
      expect(r.source_url).toMatch(/^https:\/\//);
      expect(r.read_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
