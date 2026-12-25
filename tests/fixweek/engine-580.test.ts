import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { StoryRead } from "@/lib/hybrid/schema";
import { checkShifts } from "@/lib/rules";
import type { Profile, ShiftInput } from "@/lib/schema";
import { clockOf } from "@/lib/fixweek/change";
import { whyText } from "@/lib/fixweek/copy";
import { makeJudge } from "@/lib/fixweek/judge";
import { planWeek, recheck } from "@/lib/fixweek/plan";
import { solveWeek } from "@/lib/fixweek/solve";

/** Job 690: "Fix my week" on the engine of job 580, where a start that is too early and an end that is too late are two findings. */
const MON = "2027-01-11";
const who = (state: string, age_band = "14-15"): Profile => ({ age_band, state, school_in_session: true }) as Profile;

describe("a shift that starts too early and ends too late", () => {
  const shifts: ShiftInput[] = [{ id: "a", date: "2027-01-16", start: "05:00", end: "19:45", tasks: [] }]; // a Saturday
  const plan = planWeek(who("TX"), shifts, MON)!;
  it("the solver's judge sees both problems, as the page does", () => {
    const sides = (xs: (string | undefined)[]) => [...new Set(xs.filter(Boolean))].sort();
    expect(sides(makeJudge(plan.input).check(plan.old).breaks.map((h) => h.side))).toEqual(["early", "late"]);
    expect(checkShifts(who("TX"), shifts).findings.filter((f) => f.verdict === "may_break" && f.evidence.kind === "time_window")).toHaveLength(2);
  });
  it("one fix clears both", () => {
    const fix = solveWeek(plan.input);
    const [now] = fix.times;
    expect(fix.status).toBe("smallest");
    expect(now!.start, clockOf(now!.start)).toBeGreaterThanOrEqual(420);
    expect(now!.end, clockOf(now!.end)).toBeLessThanOrEqual(1140);
    expect(recheck(who("TX"), shifts, plan, fix.times).breaks).toBe(0);
  });
  it("each reason names the limit of its own side", () => {
    const said = makeJudge(plan.input).check(plan.old).breaks.filter((h) => h.side).map((h) => whyText(h, "en"));
    expect(new Set(said)).toEqual(new Set(["Work can't start before 7:00 AM that day.", "Work can't go past 7:00 PM that day."]));
  });
});

it("the 56 made-up legal weeks get no Fix my week button", () => {
  const V3 = "docs/proof/v3";
  const json = (p: string) => JSON.parse(readFileSync(`${V3}/${p}`, "utf8"));
  const run = readdirSync(`${V3}/runs`).find((d) => d.endsWith("-v3")) as string;
  const saved = Object.values(json("story-cache.json") as Record<string, { tag: string; parsed: unknown }>);
  const weeks = json(`runs/${run}/rows.json`).weeks as { id: string; age: number; state: string }[];
  expect(weeks).toHaveLength(56);
  for (const w of weeks) {
    const read = StoryRead.parse(saved.find((s) => s.tag === `week:${w.id}`)?.parsed);
    const profile = { ...who(w.state, w.age <= 15 ? "14-15" : "16-17"), school_in_session: read.school_in_session ?? true };
    const shifts = read.shifts.flatMap((s, i): ShiftInput[] => (s.date && s.start && s.end
      ? [{ id: `w${i}`, date: s.date, start: s.start, end: s.end, tasks: read.tasks, ...(s.school_day === null ? {} : { school_day: s.school_day }) }] : []));
    const starts = checkShifts(profile, shifts).weeks.map((x) => x.week_start);
    expect(starts.length, w.id).toBeGreaterThan(0);
    for (const start of starts) expect(planWeek(profile, shifts, start), w.id).toBeNull();
  }
});
