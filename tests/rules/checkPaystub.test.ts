import { describe, expect, it } from "vitest";
import { checkPaystub } from "@/lib/rules";
import { SAMPLE_RULES } from "@/lib/rules/data/sample";
import type { PaystubInput, Profile } from "@/lib/schema";
import { MAYA_PAYSTUB, MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";

const R = SAMPLE_RULES;
const adult: Profile = { age_band: "18+", state: "TX", school_in_session: false };
const base: PaystubInput = { period_start: "2027-01-04", period_end: "2027-01-10", rate: 12, hours: 30, gross: 360, deductions: [] };
const line = (res: ReturnType<typeof checkPaystub>, key: string) => res.lines.find((l) => l.key === key);

describe("checkPaystub", () => {
  it("a correct stub adds up", () => {
    const res = checkPaystub(adult, base, undefined, R);
    expect(res.verdict).toBe("ok");
    expect(res.owed).toBe(0);
    expect(res.notes.map((n) => n.rule_id)).toContain("paystub.no_log");
  });

  it("flags pay below the federal minimum and counts what's owed", () => {
    const res = checkPaystub({ ...adult }, { ...base, rate: 7, gross: 210, days_employed: 200 }, undefined, R);
    expect(line(res, "rate")?.verdict).toBe("may_break");
    expect(line(res, "gross")?.verdict).toBe("may_break");
    expect(res.owed).toBe(7.5); // 30 h × $0.25
  });

  it("youth wage: under $7.25 but at least $4.25 with unknown start date → can't tell", () => {
    const res = checkPaystub(MAYA_PROFILE, { ...base, rate: 5, gross: 150 }, undefined, R);
    expect(line(res, "rate")?.verdict).toBe("cant_tell");
    expect(line(res, "rate")?.finding?.why).toContain("first 90 days");
    expect(res.owed).toBe(0);
  });

  it("flags unpaid overtime in a one-week stub", () => {
    const res = checkPaystub(adult, { ...base, hours: 45, gross: 540 }, undefined, R);
    expect(line(res, "overtime")).toMatchObject({ verdict: "may_break" });
    expect(res.owed).toBe(30); // 5 h × $12 × 0.5
  });

  it("two-week stub over 40 hours without shifts → can't tell for overtime", () => {
    const res = checkPaystub(adult, { ...base, period_end: "2027-01-17", hours: 60, gross: 720 }, undefined, R);
    expect(line(res, "overtime")?.verdict).toBe("cant_tell");
  });

  it("two-week stub with shifts checks each week", () => {
    const shifts = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"].map((date) => ({ date, start: "08:00", end: "18:00" }));
    const res = checkPaystub(adult, { ...base, period_end: "2027-01-17", hours: 50, gross: 600 }, shifts, R);
    expect(line(res, "overtime")).toMatchObject({ verdict: "may_break", should: "10" });
  });

  it("flags a uniform deduction as can't tell and taxes as OK", () => {
    const res = checkPaystub(adult, { ...base, deductions: [{ label: "Medicare", amount: 5.22 }, { label: "Uniform", amount: 20 }] }, undefined, R);
    const d = res.lines.filter((l) => l.key === "deduction");
    expect(d.map((l) => l.verdict)).toEqual(["ok", "cant_tell"]);
  });

  it("flags a net pay that doesn't add up", () => {
    const res = checkPaystub(adult, { ...base, deductions: [{ label: "Medicare", amount: 5 }], net: 300 }, undefined, R);
    expect(line(res, "net")?.verdict).toBe("cant_tell");
  });

  it("rejects a pay period that ends before it starts", () => {
    expect(() => checkPaystub(adult, { ...base, period_end: "2027-01-01" }, undefined, R)).toThrow();
  });

  it("Maya's SAMPLE stub: 3.5 logged hours missing → may be owed $25.38", () => {
    const res = checkPaystub(MAYA_PROFILE, MAYA_PAYSTUB, MAYA_SHIFTS, R);
    expect(line(res, "hours")).toMatchObject({ verdict: "may_break", stub: "22", should: "25.5" });
    expect(line(res, "rate")?.verdict).toBe("ok");
    expect(res.owed).toBe(25.38);
    expect(res.verdict).toBe("may_break");
  });
});
