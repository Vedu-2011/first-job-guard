import { describe, expect, test } from "vitest";
import { appOutcome, bandsFor, baseOutcome, shiftEntries, shiftsOutcome, summarize } from "../../scripts/proof/v3.mjs";

const late = { rule_id: "US.14-15.time.default", verdict: "may_break", evidence: { kind: "time_window", limit: 1140, actual: 1200 } };
const meal = { rule_id: "XX.meal", verdict: "may_break", evidence: { kind: "meal" } };
const result = (over: object) => ({ result: { verified: [], codeFound: [], ask: [], cleared: [], ...over } });

describe("v3 counting rules", () => {
  test("reads two ages as two bands and vague words as none", () => {
    expect(bandsFor("12 and 15")).toEqual(["under-14", "14-15"]);
    expect(bandsFor("under 18")).toEqual(["14-15", "16-17"]);
    expect(bandsFor("children")).toEqual([]);
  });

  test("counts verified and code-found may-breaks, and keeps ones with no label code", () => {
    const out = appOutcome([result({ verified: [late], codeFound: [meal] })], ["H_AFTER_7PM"]);
    expect(out).toMatchObject({ predicted: ["H_AFTER_7PM"], outside: ["XX.meal"], flagged: true, cant_tell: false });
  });

  test("an ask card alone is can't tell, never may break", () => {
    const out = appOutcome([result({ ask: [{ rule_id: "a" }] })]);
    expect(out).toMatchObject({ flagged: false, cant_tell: true, asked: true, no_answer: false });
  });

  test("an unreadable story is no answer, not a clean result", () => {
    expect(appOutcome([{ unreadable: true }])).toMatchObject({ flagged: false, cant_tell: true, no_answer: true });
  });

  test("plain AI: any code is may break; CANT_TELL and NONE are not", () => {
    expect(baseOutcome({ ok: true, codes: ["STATE_OTHER"] }).flagged).toBe(true);
    expect(baseOutcome({ ok: true, codes: ["CANT_TELL"] })).toMatchObject({ flagged: false, cant_tell: true });
    expect(baseOutcome({ ok: true, codes: ["NONE"] })).toMatchObject({ flagged: false, cant_tell: false });
    expect(baseOutcome({ ok: false, codes: [] })).toMatchObject({ no_answer: true, cant_tell: true });
  });

  test("types two blocks of one day as one entry with the gap as the break", () => {
    const at = (t: string) => `2027-07-12T${t}`;
    const week = {
      tasks: ["cashier"],
      days: [{ date: "2027-07-12", school_day: false, shifts: [{ start: at("09:00"), end: at("13:00") }, { start: at("13:30"), end: at("17:30") }] }, { date: "2027-07-13", school_day: false, shifts: [] }],
    };
    expect(shiftEntries(week)).toEqual([{ date: "2027-07-12", start: "09:00", end: "17:30", tasks: ["cashier"], school_day: false, break_min: 30 }]);
    expect(shiftsOutcome({ verdict: "cant_tell", findings: [], notes: [] })).toMatchObject({ flagged: false, cant_tell: true });
  });

  test("summary scores stated ages only, keeps unstated apart and counts false alarms on weeks", () => {
    const fact = (over: object) => ({ case_id: "c1", fact_idx: 0, labels: ["H_AFTER_7PM"], age_stated: true, app: { predicted: ["H_AFTER_7PM"], cant_tell: false, no_answer: false }, base: { codes: [], flagged: false, cant_tell: true, no_answer: false }, ...over });
    const clean = { flagged: false, cant_tell: false, no_answer: false };
    const s = summarize(
      [fact({}), fact({ fact_idx: 1, age_stated: false, base: { codes: ["H_AFTER_9PM"], flagged: true, cant_tell: false } })],
      [{ id: "w1", story: clean, typed: clean, base: { ...clean, flagged: true } }],
    );
    expect(s.facts.app.found).toMatchObject({ k: 1, n: 1 });
    expect(s.facts.base.found).toMatchObject({ k: 0, n: 1 });
    expect(s.facts.base.cant_tell).toMatchObject({ k: 1, n: 1 });
    expect(s.facts.age_not_stated).toMatchObject({ n: 1, base_named_a_rule: 1 });
    expect(s.weeks.base.false_alarms).toMatchObject({ k: 1, n: 1 });
    expect(s.weeks.story.false_alarms).toMatchObject({ k: 0, n: 1 });
  });
});
