// Job 580: the no-day answers against the plain dated engine, on whole weeks the code does not use as examples. All 51 places.
import { describe, expect, test } from "vitest";
import type { StoryRead } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { checkShifts } from "@/lib/rules/checkShifts";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Finding, Profile } from "@/lib/schema";

const SCHOOL = ["2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05", "2027-02-06", "2027-02-07"]; // Mon to Sun, no holiday
const SUMMER = ["2027-07-19", "2027-07-20", "2027-07-21", "2027-07-22", "2027-07-23", "2027-07-24", "2027-07-25"];
const SHIFTS = [["09:00", "18:00"], ["15:00", "20:00"], ["16:00", "22:15"], ["16:00", "23:15"], ["17:00", "00:45"], ["05:30", "10:00"], ["15:30", "18:00"], ["12:00", "18:30"]];
type Side = "hours" | "early" | "late";
const sideOf = (f: Finding): Side | null => f.evidence.kind === "daily_hours" ? "hours" : f.evidence.kind === "time_window" ? (Number(f.evidence.actual) > Number(f.evidence.limit) ? "late" : "early") : null;
const read = (start: string, end: string): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [],
  shifts: [{ weekday: null, date: null, start, start_q: "exact", end, end_q: "exact", hours: null, hours_q: "exact", school_day: null }],
});
/** What each school-year day must be, for the question to be the right one. */
const PREDICTS: Record<string, (today: boolean, next: boolean) => boolean> = {
  "Was it a school day?": (a) => a,
  "Was there school the next day?": (_, b) => b,
  "Was it a school day, with school the next day too?": (a, b) => a && b,
  "Was it a school day, or was there school the next day?": (a, b) => a || b,
};

describe.each(["14-15", "16-17"] as const)("no day given, %s", (age_band) => {
  test("a flag holds on every day of both weeks, silence on none, and the question splits the school week", () => {
    const wrong: string[] = [];
    let flags = 0, asks = 0;
    for (const state of STATE_CODES) for (const [start, end] of SHIFTS) {
      const profile = { age_band, state, school_in_session: true } as Profile;
      const broken = (date: string, school: boolean) => new Set(checkShifts({ ...profile, school_in_session: school }, [{ date, start, end, tasks: [] }]).findings
        .filter((f) => f.verdict === "may_break").map(sideOf));
      const inYear = SCHOOL.map((d) => broken(d, true));
      const inSummer = SUMMER.map((d) => broken(d, false));
      const r = verifyStory(profile, read(start, end));
      const flagged = new Set([...r.verified, ...r.codeFound].filter((f) => f.verdict === "may_break").map(sideOf));
      const where = `${state} ${start}-${end}`;
      for (const side of ["hours", "early", "late"] as const) {
        const days = [...inYear, ...inSummer].map((x) => x.has(side));
        if (flagged.has(side)) { flags++; if (!days.every(Boolean)) wrong.push(`${where} ${side}: flagged, but fine on some day`); }
        else if (days.every(Boolean)) wrong.push(`${where} ${side}: broken every day, not flagged`);
        else if (days.some(Boolean) && !r.ask.length && !flagged.size) wrong.push(`${where} ${side}: broken on some day, nothing said`);
      }
      const sides = (["hours", "early", "late"] as const).filter((x) => !flagged.has(x) && inYear.some((d) => d.has(x)));
      if (r.ask.length !== 1 || sides.length !== 1 || !PREDICTS[r.ask[0].question]) continue;
      asks++;
      SCHOOL.forEach((_, i) => {
        const [today, next] = [i < 5, i < 4 || i === 6];
        if (inYear[i].has(sides[0]) !== PREDICTS[r.ask[0].question](today, next)) wrong.push(`${where} ${sides[0]} day ${i}: "${r.ask[0].question}"`);
      });
    }
    expect(flags).toBeGreaterThan(10);
    expect(asks).toBeGreaterThan(20);
    expect(wrong).toEqual([]);
  }, 60_000);
});
