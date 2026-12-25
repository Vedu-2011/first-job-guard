// Job 580: the 56 made-up legal weeks from the v3 test, run through today's checker as a guard. This is not a v3 score: only "did a legal
// week get flagged?" is looked at. The reads are the app's saved ones (docs/proof/v3/story-cache.json), so no AI runs.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { StoryRead } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { checkShifts } from "@/lib/rules/checkShifts";
import type { Profile } from "@/lib/schema";

const V3 = join(__dirname, "../../docs/proof/v3");
const json = (p: string) => JSON.parse(readFileSync(join(V3, p), "utf8"));
const run = readdirSync(join(V3, "runs")).find((d) => d.endsWith("-v3")) as string;
const saved = Object.values(json("story-cache.json") as Record<string, { tag: string; parsed: unknown }>);
const weeks = (json(`runs/${run}/rows.json`).weeks as { id: string; age: number; state: string }[]).map((w) => {
  const read = StoryRead.parse(saved.find((s) => s.tag === `week:${w.id}`)?.parsed);
  const profile: Profile = { age_band: w.age <= 15 ? "14-15" : "16-17", state: w.state, school_in_session: read.school_in_session ?? true } as Profile;
  return { id: w.id, read, profile };
});

describe("56 legal weeks: 0 false alarms", () => {
  test("all 56 saved reads are here", () => expect(weeks).toHaveLength(56));
  test("story page", () => {
    const bad = weeks.filter((w) => { const r = verifyStory(w.profile, w.read); return [...r.verified, ...r.codeFound].some((f) => f.verdict === "may_break"); });
    expect(bad.map((w) => w.id)).toEqual([]);
  });
  test("the same shifts typed on the Shifts page", () => {
    const bad = weeks.filter((w) => {
      const shifts = w.read.shifts.flatMap((s, i) => (s.date && s.start && s.end
        ? [{ id: `w${i}`, date: s.date, start: s.start, end: s.end, tasks: w.read.tasks, ...(s.school_day === null ? {} : { school_day: s.school_day }) }] : []));
      expect(shifts.length, w.id).toBeGreaterThan(0);
      const r = checkShifts(w.profile, shifts);
      return r.verdict === "may_break" || [...r.findings, ...r.notes].some((f) => f.verdict === "may_break");
    });
    expect(bad.map((w) => w.id)).toEqual([]);
  });
});
