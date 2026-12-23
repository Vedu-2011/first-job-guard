import { describe, expect, test, vi } from "vitest";
import { readErrorText } from "@/lib/i18n/readError";
import { t } from "@/lib/i18n";
import { nothingToCheck, storyTasks } from "@/lib/hybrid/storyFacts";
import { StoryRead } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { SAMPLE_STORY_PROFILE, sampleStory } from "@/lib/sample/story";
import type { Profile } from "@/lib/schema";

const read = (x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact",
  week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], ...x,
});
const teen = (age_band: Profile["age_band"]): Profile => ({ age_band, state: "", school_in_session: true });

describe("N3: a task the reader files under 'other' still gets checked", () => {
  test("cleaning the meat slicer at 16-17 is checkable and flagged", () => {
    const r = read({ other_tasks: ["cleaning the meat slicer"] });
    expect(nothingToCheck(r)).toBe(false);
    expect(storyTasks(r).other).toEqual([]);
    expect(storyTasks(r).tasks.length).toBeGreaterThan(0);
    expect(verifyStory(teen("16-17"), r).codeFound.some((f) => f.verdict === "may_break")).toBe(true);
  });
  test("work no rule knows stays listed as work I can't check", () => {
    const r = read({ other_tasks: ["folding napkins"] });
    expect(nothingToCheck(r)).toBe(true);
    expect(storyTasks(r).other).toEqual(["folding napkins"]);
  });
});

describe("N5: limit messages say what to do", () => {
  for (const lang of ["en", "es"] as const) {
    test(`${lang}: too many requests says wait a minute; the story page never talks about photos`, () => {
      const d = t(lang);
      const wait = lang === "en" ? /wait a minute/i : /espera un minuto/i;
      expect(readErrorText("rate_limited", d.camera)).toMatch(wait);
      expect(readErrorText("rate_limited", d.story)).toMatch(wait);
      for (const e of ["daily_cap", "rate_limited", "offline", "server", "unreadable"] as const) {
        expect(readErrorText(e, d.story)).not.toMatch(/photo|foto/i);
      }
    });
  }
});

describe("N7: ages", () => {
  test("18 or older covers 18, 20 and 45, not 17", () => {
    for (const age of [18, 20, 45]) expect(verifyStory(teen("18+"), read({ age })).ageMismatch).toBeNull();
    expect(verifyStory(teen("18+"), read({ age: 17 })).ageMismatch).toBe(17);
  });
  test("a 14-15 profile with a story age of 17 blames the age, not missing facts", () => {
    const shifts: StoryRead["shifts"] = [{ weekday: "tue", date: null, start: "16:00", start_q: "exact", end: "18:00", end_q: "exact", hours: null, hours_q: "exact", school_day: true }];
    const proposals = [{ rule_id: "US.14-15.time.default", relied_on: "4 to 6" }];
    const off = verifyStory(teen("14-15"), read({ age: 17, shifts, proposals }));
    expect(off.cleared).toEqual([]);
    expect(off.ask).toHaveLength(1);
    expect(off.ask[0].because_age).toBe(true);
    const same = verifyStory(teen("14-15"), read({ age: 15, shifts, proposals }));
    expect(same.cleared).toHaveLength(1);
  });
  test("missing facts still ask for the facts", () => {
    const r = verifyStory(teen("14-15"), read({ age: 17, proposals: [{ rule_id: "US.14-15.time.default", relied_on: "late" }] }));
    expect(r.ask[0].because_age).toBeUndefined();
  });
});

describe("item 9: the sample story", () => {
  for (const lang of ["en", "es"] as const) {
    test(`${lang}: a valid read, checked live, no network`, () => {
      const net = vi.spyOn(globalThis, "fetch");
      const { text, read: r } = sampleStory(lang);
      expect(StoryRead.safeParse(r).success).toBe(true);
      const out = verifyStory(SAMPLE_STORY_PROFILE, r, text);
      expect(out.ageMismatch).toBeNull();
      expect(out.verified.filter((f) => f.verdict === "may_break").map((f) => f.evidence.kind).sort()).toEqual(["daily_hours", "time_window"]);
      expect(out.verified.every((f) => /^https:\/\//.test(f.source_url))).toBe(true);
      expect(out.ask).toHaveLength(1);
      expect(out.ask[0].relied_on).not.toBe("");
      expect(out.dropped).toEqual([]);
      expect(net).not.toHaveBeenCalled();
      net.mockRestore();
    });
  }
});
