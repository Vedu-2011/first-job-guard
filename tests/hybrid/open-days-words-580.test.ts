// Job 580, F2: words and edge cases for a shift with no day. "Before 10" is never treated as "until 10".
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Profile } from "@/lib/schema";

const read = (o: Partial<StoryShift>, x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [],
  shifts: [{ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o }], ...x,
});
const P = (age_band: Profile["age_band"], state = "", school = true) => ({ age_band, state, school_in_session: school }) as Profile;
const found = (p: Profile, r: StoryRead) => { const x = verifyStory(p, r); return [...x.verified, ...x.codeFound].filter((f) => f.verdict === "may_break"); };
const words = (p: Profile, r: StoryRead) => found(p, r).map((f) => [f.plain_words, f.plain_words_es]);

describe("a shift with no day: words", () => {
  test.each<[string, Partial<StoryShift>, string, string]>([
    ["about 10 hours", { hours: 10, hours_q: "about" }, "You worked about 10 hours in one day. The limit is 3 on a school day and 8 on other days.",
      "Trabajaste unas 10 horas en un día. El límite es 3 en un día de clases y 8 en otros días."],
    ["started at 5", { start: "05:00" }, "You started at 5:00 AM. The earliest allowed is 7:00 AM.", "Empezaste a las 5:00 a. m. Se permite desde las 7:00 a. m."],
    ["started before 6", { start: "06:00", start_q: "before" }, "You started before 6:00 AM. The earliest allowed is 7:00 AM.", "Empezaste antes de las 6:00 a. m. Se permite desde las 7:00 a. m."],
    ["after 11 at night", { end: "23:00", end_q: "after" },
      "You worked until after 11:00 PM. The latest allowed is 7:00 PM in the school year and 9:00 PM in the summer.",
      "Trabajaste hasta después de las 11:00 p. m. Se permite hasta las 7:00 p. m. en el año escolar y hasta las 9:00 p. m. en el verano."],
    ["started at 10 at night", { start: "22:00" },
      "You started at 10:00 PM. The latest allowed is 7:00 PM in the school year and 9:00 PM in the summer.",
      "Empezaste a las 10:00 p. m. Se permite hasta las 7:00 p. m. en el año escolar y hasta las 9:00 p. m. en el verano."],
    ["until 1 AM", { end: "01:00" },
      "You worked until 1:00 AM. The latest allowed is 7:00 PM in the school year and 9:00 PM in the summer.",
      "Trabajaste hasta la 1:00 a. m. Se permite hasta las 7:00 p. m. en el año escolar y hasta las 9:00 p. m. en el verano."],
  ])("%s", (_, o, en, es) => expect(words(P("14-15"), read(o))).toEqual([[en, es]]));

  test("school year or summer only: one limit where one limit is all there is", () => {
    expect(words(P("14-15"), read({ hours: 9 }, { school_in_session: false }))[0][0]).toBe("You worked 9 hours in one day. The limit is 8.");
    expect(words(P("14-15"), read({ end: "20:00" }, { school_in_session: true }))[0][0]).toBe("You worked until 8:00 PM. The latest allowed is 7:00 PM.");
  });
  test("5 AM to 10 PM shows the hours, the early start and the late end", () => {
    expect(found(P("14-15"), read({ start: "06:00", end: "21:45" })).map((f) => f.evidence.limit).sort()).toEqual([1260, 420, 8].sort());
  });
  test("no words are broken in any state (no NaN, null, undefined, double period)", () => {
    for (const st of STATE_CODES) for (const band of ["14-15", "16-17"] as const) for (const o of [{ hours: 13 }, { end: "02:00" }, { start: "03:00" }, { start: "16:00", end: "03:00" }])
      for (const [en, es] of words(P(band, st), read(o))) {
        expect(en + es, st).not.toMatch(/NaN|null|undefined|\.\.|  /);
        expect(en.endsWith(".") && es.endsWith("."), st).toBe(true);
      }
  });
});

describe("a shift with no day: words that prove nothing", () => {
  test("'done before 10 PM' and 'started after 6 AM' never flag", () => {
    expect(found(P("14-15"), read({ end: "22:00", end_q: "before" }))).toEqual([]);
    expect(found(P("14-15"), read({ start: "05:00", start_q: "after" }))).toEqual([]);
  });
  test("'started after 8 AM, done by 6 PM' proves no number of hours", () => {
    expect(found(P("14-15"), read({ start: "08:00", start_q: "after", end: "18:00" }))).toEqual([]);
  });
  test("16-17: an end after midnight is never called 'too early'", () => {
    for (const st of STATE_CODES) for (const f of found(P("16-17", st), read({ end: "00:30" }))) expect(Number(f.evidence.actual), st).toBeGreaterThan(Number(f.evidence.limit));
  });
  test("a dated or weekday shift next to it keeps its own finding", () => {
    const r = read({ hours: 2 });
    const day = { ...r.shifts[0], hours: null, weekday: "mon" as const, start: "16:00", end: "21:30" };
    expect(found(P("14-15"), { ...r, shifts: [...r.shifts, day] }).map((f) => f.evidence.date)).toEqual(["2027-01-11", "2027-01-11"]);
  });
});
