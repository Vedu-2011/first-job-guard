import { describe, expect, it } from "vitest";
import * as change from "@/lib/fixweek/change";
import { makeJudge } from "@/lib/fixweek/judge";
import { costOf, promptFor, readAnswer, requestFor } from "../../scripts/fixweek/llm.mjs";
import { asSmall, quantile, scoreAnswer } from "../../scripts/fixweek/score.mjs";
import { trimRule } from "../../scripts/fixweek/trimRule.mjs";

const week = {
  id: "t", state: "TX", age: 15, week_start: "2027-01-11", school_in_session: true,
  shifts: [
    { id: "s1", date: "2027-01-12", start: "16:00", end: "23:30", tasks: ["cashier" as const], break_min: 30 },
    { id: "s2", date: "2027-01-16", start: "10:00", end: "14:00", tasks: ["cashier" as const] },
  ],
};
const original = week.shifts.map(change.timesOf);
const judge = makeJudge({
  profile: { age_band: "14-15", state: "TX", school_in_session: true }, ages: [15], states: ["TX"], week_start: week.week_start, known: week.shifts, all: week.shifts,
});
const checkers = { engine: (t: change.NewTimes[]) => judge.check(t).breaks.length === 0, second: () => true, doubts: () => 0 };

describe("minutes changed", () => {
  const a = { start: 960, end: 1200 };
  it("counts cuts, slides and drops", () => {
    expect(change.minutesChanged(a, a)).toBe(0);
    expect(change.minutesChanged(a, { start: 990, end: 1170 })).toBe(60);
    expect(change.minutesChanged(a, { start: 900, end: 1140 })).toBe(60);
    expect(change.minutesChanged(a, { start: 900, end: 1020 })).toBe(120 + 60);
    expect(change.minutesChanged(a, null)).toBe(240);
  });
  it("says which changes are not allowed", () => {
    expect(change.notAllowed(a, { start: 900, end: 1200 })).toBe("longer");
    expect(change.notAllowed(a, { start: 960, end: 1000 })).toBe("too_short");
    expect(change.notAllowed({ start: 960, end: 1000 }, { start: 900, end: 940 })).toBeNull();
    expect(change.notAllowed(a, { start: 1440, end: 1500 })).toBe("bad_times");
  });
});

describe("reading and scoring an AI answer (made-up answers, no AI is called)", () => {
  const good = JSON.stringify({ shifts: [{ id: "s2", start: "10:00", end: "14:00", dropped: false }, { id: "s1", start: "16:00", end: "19:00", dropped: false }] });
  it("puts every fact in the prompt", () => {
    const p: string = promptFor(week);
    expect(p).toContain("Age: 15");
    expect(p).toContain("State: Texas");
    expect(p).toContain("- s1: Tuesday 2027-01-12, 16:00 to 23:30, 30-minute unpaid break");
    expect(p).not.toContain("{{");
    expect(requestFor(week, "medium").output_config.effort).toBe("medium");
  });
  it("scores a good answer, whatever the order", () => {
    const r = scoreAnswer(readAnswer(good, week), original, checkers, change);
    expect(r).toMatchObject({ answered: true, allowed: true, engine: true, minutes: 270, touched: 1 });
    expect(asSmall(r, { proven: true, minutes: 270 })).toBe(true);
    expect(asSmall(r, { proven: true, minutes: 255 })).toBe(false);
  });
  it("fails a longer shift, a missing shift, bad times and text that is not JSON", () => {
    const longer = readAnswer(good.replace("14:00", "15:00"), week);
    expect(scoreAnswer(longer, original, checkers, change)).toMatchObject({ allowed: false, why: "longer", engine: false });
    expect(readAnswer(JSON.stringify({ shifts: [{ id: "s1", start: "16:00", end: "19:00", dropped: false }] }), week).ok).toBe(false);
    expect(readAnswer(good.replace("19:00", "7 PM"), week)).toEqual({ ok: false, why: "bad clock time" });
    expect(readAnswer("Sure! Here you go", week).ok).toBe(false);
    expect(scoreAnswer({ times: null, why: "refusal" }, original, checkers, change)).toMatchObject({ answered: false, engine: false });
  });
  it("fails an answer that still may break a rule", () => {
    expect(scoreAnswer({ times: original }, original, checkers, change)).toMatchObject({ allowed: true, engine: false, minutes: 0 });
  });
  it("counts money and ranks", () => {
    expect(costOf({ input_tokens: 1000, output_tokens: 1000 })).toBeCloseTo(0.012, 6);
    expect(quantile([5, 1, 3], 0.5)).toBe(3);
    expect(quantile([], 0.5)).toBeNull();
  });
});

describe("trim rule", () => {
  it("cuts the flagged end and leaves the rest", () => {
    const t = trimRule(judge, week.shifts, original);
    expect(judge.check(t).breaks).toEqual([]);
    expect(t).toEqual([{ start: 960, end: 1140 }, original[1]]);
  });
});
