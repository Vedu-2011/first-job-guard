import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { minutesChanged, notAllowed, sameTimes, timesOf, type NewTimes, type Times } from "@/lib/fixweek/change";
import { makeJudge, newDoubts, oldWarnings, type JudgeInput } from "@/lib/fixweek/judge";
import { minLength, solveWeek } from "@/lib/fixweek/solve";
import type { Shift } from "@/lib/schema";

interface Week { id: string; made_up: true; state: string; age: 14 | 15 | 16 | 17; week_start: string; school_in_session: boolean; shifts: Shift[] }
// The practice weeks only. The 300 test weeks are not for tuning or tests.
const weeks: Week[] = JSON.parse(fs.readFileSync("docs/proof/fixweek/weeks/practice.json", "utf8"));
const inputOf = (w: Week, shifts = w.shifts): JudgeInput => ({
  profile: { age_band: w.age < 16 ? "14-15" : "16-17", state: w.state, school_in_session: w.school_in_session },
  ages: [w.age], states: [w.state], week_start: w.week_start, known: shifts, all: shifts,
});
const timesFor = (w: Week): Times[] => w.shifts.map((s) => timesOf({ start: s.start, end: s.end as string }));
const made = (state: string, age: Week["age"], shifts: [string, string, string][], school = true): JudgeInput =>
  inputOf({ id: "t", made_up: true, state, age, week_start: "2027-01-11", school_in_session: school, shifts: shifts.map(([date, start, end]) => ({ date, start, end, tasks: ["cashier"] })) });

/** Same numbers every run. */
function random(seed: number) {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** A random allowed change of one shift, on the quarter hour. */
function anyChange(o: Times, brk: number, rnd: () => number): NewTimes {
  if (rnd() < 0.15) return null;
  if (rnd() < 0.3) return o;
  const min = minLength(o, brk);
  const start = Math.max(0, Math.ceil(o.start / 15) * 15 + 15 * Math.floor(rnd() * 24 - 8));
  const end = Math.floor((start + min + rnd() * (o.end - o.start - min)) / 15) * 15;
  const t = { start, end };
  return end - start < min || start > 1439 || notAllowed(o, t) ? o : t;
}
const hitKey = (h: { rule: { id: string }; date?: string | null }) => `${h.rule.id}|${h.date}`;

describe("the solver on the practice weeks", () => {
  const solved = weeks.map((w) => ({ w, input: inputOf(w), fix: solveWeek(inputOf(w), { timeLimitMs: 30_000 }) }));
  it("finishes, and every new week passes the engine with only allowed changes and no new doubt", () => {
    for (const { w, input, fix } of solved) {
      const judge = makeJudge(input);
      const v = judge.check(fix.times);
      expect([w.id, fix.status, v.breaks.length]).toEqual([w.id, "smallest", 0]);
      expect(newDoubts(v, oldWarnings(judge.check(timesFor(w))))).toEqual([]);
      timesFor(w).forEach((o, i) => expect(notAllowed(o, fix.times[i])).toBeNull());
      expect(fix.minutes).toBe(timesFor(w).reduce((a, o, i) => a + minutesChanged(o, fix.times[i]), 0));
    }
  });
  it("names a rule for every shift it changed", () => {
    for (const { fix } of solved) expect(fix.blocked).toHaveLength(fix.touched);
  });
  it("gives the same answer twice", () => {
    for (const { input, fix } of solved) expect(solveWeek(input, { timeLimitMs: 30_000 })).toEqual(fix);
  });
  it("is not beaten by 100 random allowed changes of each full week", () => {
    const rnd = random(660);
    for (const { w, input, fix } of solved) {
      const judge = makeJudge(input);
      const old = oldWarnings(judge.check(timesFor(w)));
      for (let k = 0; k < 100; k++) {
        // Start from the answer and change one to three shifts, so the tries are close to it.
        const times = [...fix.times];
        for (let c = 0; c < 1 + Math.floor(rnd() * 3); c++) { const i = Math.floor(rnd() * times.length); times[i] = anyChange(timesFor(w)[i], w.shifts[i].break_min ?? 0, rnd); }
        const cost = timesFor(w).reduce((a, o, i) => a + minutesChanged(o, times[i]), 0);
        if (cost >= fix.minutes) continue;
        const v = judge.check(times);
        expect([w.id, v.breaks.length + newDoubts(v, old).length > 0]).toEqual([w.id, true]);
      }
    }
  });
});

describe("the two facts the search leans on (PLAN.md), on random weeks", () => {
  it("A and B: dropping or shortening a shift never adds a rule that may be broken", () => {
    const rnd = random(1);
    for (const w of weeks) {
      const judge = makeJudge(inputOf(w));
      for (let k = 0; k < 20; k++) {
        const before = timesFor(w).map((o, i) => anyChange(o, w.shifts[i].break_min ?? 0, rnd));
        const i = Math.floor(rnd() * before.length);
        const t = before[i];
        if (!t) continue;
        const cut = Math.floor((rnd() * (t.end - t.start - 60)) / 15) * 15;
        const less: NewTimes = k % 2 || cut <= 0 ? null : rnd() < 0.5 ? { start: t.start, end: t.end - cut } : { start: Math.min(1439, t.start + cut), end: t.end };
        const had = new Set(judge.check(before).breaks.map(hitKey));
        const now = judge.check(before.map((x, n) => (n === i ? less : x))).breaks.map(hitKey);
        expect([w.id, now.filter((h) => !had.has(h))]).toEqual([w.id, []]);
      }
    }
  });
});

describe("single cases", () => {
  it("leaves a week alone when nothing may be broken", () => {
    const fix = solveWeek(made("TX", 15, [["2027-01-16", "10:00", "14:00"]]));
    expect(fix).toMatchObject({ status: "fine", minutes: 0, touched: 0, blocked: [] });
  });
  it("ends a late school night at 7 pm for a 15-year-old, and says which rule blocks more", () => {
    const fix = solveWeek(made("TX", 15, [["2027-01-12", "16:00", "23:30"]]));
    expect(fix.times).toEqual([{ start: 960, end: 1140 }]);
    expect(fix).toMatchObject({ status: "smallest", minutes: 270, touched: 1 });
    expect(["daily_hours", "time_window"]).toContain(fix.blocked[0].hit.kind);
  });
  it("moves a shift that is wholly in the night instead of dropping it when that changes less", () => {
    const input = made("TX", 15, [["2027-01-16", "19:00", "22:00"]]);
    const fix = solveWeek(input);
    // 7 pm to 10 pm: sliding 3 hours costs 180, a drop costs 180. Same minutes and shifts, so the kept shift wins.
    expect(fix.minutes).toBe(180);
    expect(fix.times).toEqual([{ start: 960, end: 1140 }]);
  });
  it("says one option, not smallest, when time runs out, and the option still passes", () => {
    let clock = 0;
    const w = weeks.map((x) => ({ x, n: solveWeek(inputOf(x)).nodes })).sort((a, b) => b.n - a.n)[0].x;
    const many: Week = { ...w };
    const fix = solveWeek(inputOf(many), { timeLimitMs: 1, now: () => (clock += 5) });
    expect(fix.status).toBe("one_option");
    expect(makeJudge(inputOf(many)).check(fix.times).breaks).toEqual([]);
  });
  it("does not change the shifts it was given", () => {
    const input = inputOf(weeks[0]);
    const copy = structuredClone(input);
    solveWeek(input);
    expect(input).toEqual(copy);
    expect(sameTimes({ start: 1, end: 2 }, null)).toBe(false);
  });
});
