import { afterEach, describe, expect, test } from "vitest";
import { checkPaystub, checkShifts } from "@/lib/rules";
import { parseStates } from "@/lib/states";
import { handleRead, overDailyCap, resetDailyCap, type ParseClient } from "@/lib/ai/read";

/* Job 040 known gaps. Made-up teens only. 2027-01-04 is a Monday, 2027-01-09 a Saturday. */
const teen = (state: string, o: object = {}) => ({ age_band: "14-15" as const, state, school_in_session: true, ...o });
const shift = (date: string, start: string, end: string) => ({ date, start, end, tasks: [] });
const stub = (o: object) => ({ period_start: "2027-01-04", period_end: "2027-01-10", rate: 8, hours: 20, gross: 160, deductions: [], ...o });

describe("Illinois: work + school together against 8 hours", () => {
  test("with a guessed school day the combined limit is can't tell, with its own wording", () => {
    const r = checkShifts(teen("IL"), [shift("2027-01-05", "16:00", "18:30")]);
    const f = r.findings.find((x) => x.evidence?.kind === "work_plus_school");
    expect(f?.verdict).toBe("cant_tell");
    expect(f?.plain_words).toContain("work plus a 6-hour school day");
    expect(f?.rule_id).toBe("IL.14-15.hours.day.school_day");
  });

  test("more than 3 hours of work on a school day is still may break", () => {
    const r = checkShifts(teen("IL"), [shift("2027-01-05", "15:30", "19:00")]);
    const f = r.findings.find((x) => x.rule_id === "IL.14-15.hours.day.school_day" && x.evidence?.kind === "daily_hours");
    expect(f?.verdict).toBe("may_break");
  });

  test("2 hours after school stays within both limits", () => {
    const r = checkShifts(teen("IL"), [shift("2027-01-05", "16:00", "18:00")]);
    expect(r.findings.filter((x) => x.rule_id.startsWith("IL.") && x.verdict !== "ok")).toEqual([]);
  });
});

describe("Michigan: the 3-hour school-week limit on a Saturday", () => {
  test("Saturday in a school week is can't tell, not may break", () => {
    const r = checkShifts(teen("MI"), [shift("2027-01-09", "10:00", "15:00")]);
    const f = r.findings.find((x) => x.rule_id === "MI.under16.hours.day.school_week");
    expect(f?.verdict).toBe("cant_tell");
  });

  test("a weekday in a school week is still may break", () => {
    const r = checkShifts(teen("MI"), [shift("2027-01-05", "15:30", "19:00")]);
    const f = r.findings.find((x) => x.rule_id === "MI.under16.hours.day.school_week");
    expect(f?.verdict).toBe("may_break");
  });
});

describe("more than one state", () => {
  test("parseStates splits codes and names", () => {
    expect(parseStates("MD/WV")).toEqual(["MD", "WV"]);
    expect(parseStates("md, wv")).toEqual(["MD", "WV"]);
    expect(parseStates("Maryland and West Virginia")).toEqual(["MD", "WV"]);
    expect(parseStates("New York")).toEqual(["NY"]);
    expect(parseStates("ZZ")).toEqual([]);
  });

  test("checks both states and keeps findings from each", () => {
    const shifts = [shift("2027-01-05", "15:30", "20:30")];
    const both = checkShifts(teen("MD", { also_states: ["WV"] }), shifts);
    const md = checkShifts(teen("MD"), shifts);
    const wv = checkShifts(teen("WV"), shifts);
    expect(both.states).toEqual(["MD", "WV"]);
    const ids = new Set(both.findings.map((f) => f.rule_id));
    for (const f of [...md.findings, ...wv.findings].filter((x) => x.verdict !== "ok")) expect(ids.has(f.rule_id)).toBe(true);
    expect(both.verdict).toBe("may_break");
  });
});

describe("the overall answer honours the no-state note", () => {
  test("no state + clean shifts is can't tell overall", () => {
    const r = checkShifts(teen(""), [shift("2027-01-09", "10:00", "12:00")]);
    expect(r.notes.some((n) => n.rule_id.startsWith("state."))).toBe(true);
    expect(r.verdict).toBe("cant_tell");
  });

  test("paystub with no state is can't tell overall even when every line is ok", () => {
    const p = checkPaystub({ ...teen(""), age_band: "16-17" }, stub({ rate: 10, gross: 200, days_employed: 200 }), undefined);
    expect(p.findings.every((f) => f.verdict === "ok")).toBe(true);
    expect(p.verdict).toBe("cant_tell");
  });
});

describe("paystub: minimum wage from gross pay", () => {
  test("rate is fine but gross ÷ hours is under the floor → min wage named", () => {
    const p = checkPaystub({ ...teen("TX"), age_band: "16-17" }, stub({ gross: 120, days_employed: 200 }), undefined);
    const eff = p.lines.find((l) => l.key === "effective");
    expect(eff?.verdict).toBe("may_break");
    expect(eff?.finding?.rule_id).toMatch(/wage\.min/);
    expect(eff?.finding?.plain_words).toContain("$6.00 an hour");
    expect(eff?.finding?.plain_words).toContain("minimum");
  });

  test("under 20 with no start date is can't tell (youth wage may apply)", () => {
    const p = checkPaystub({ ...teen("TX"), age_band: "16-17" }, stub({ gross: 120 }), undefined);
    expect(p.lines.find((l) => l.key === "effective")?.verdict).toBe("cant_tell");
  });

  test("gross that matches the rate adds no extra line", () => {
    const p = checkPaystub({ ...teen("TX"), age_band: "16-17" }, stub({ days_employed: 200 }), undefined);
    expect(p.lines.find((l) => l.key === "effective")).toBeUndefined();
  });
});

describe("daily AI-call cap", () => {
  afterEach(() => {
    resetDailyCap();
    delete process.env.AI_DAILY_CAP;
  });

  test("counts per day and resets the next day", () => {
    const day = Date.parse("2027-01-05T12:00:00Z");
    expect(overDailyCap(day, 2)).toBe(false);
    expect(overDailyCap(day, 2)).toBe(false);
    expect(overDailyCap(day, 2)).toBe(true);
    expect(overDailyCap(day + 86_400_000, 2)).toBe(false);
  });

  test("the route answers daily_cap with a 429 and never calls the AI", async () => {
    process.env.AI_DAILY_CAP = "0";
    let called = false;
    const client = { messages: { parse: async () => { called = true; throw new Error("should not run"); } } } as unknown as ParseClient;
    const form = new FormData();
    form.set("image", new File([new Uint8Array(10)], "s.png", { type: "image/png" }));
    const req = new Request("http://x/api/read-schedule", { method: "POST", body: form, headers: { "x-forwarded-for": "10.9.9.9" } });
    const res = await handleRead("schedule", req, () => client);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ ok: false, error: "daily_cap" });
    expect(called).toBe(false);
  });
});
