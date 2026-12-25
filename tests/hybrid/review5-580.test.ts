// Job 580, fifth review round: every bug the fresh reviewer proved, as a test. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { youngJob } from "@/lib/hybrid/youngJobs";
import type { Profile } from "@/lib/schema";

const shift = (o: Partial<StoryShift>): StoryShift => ({ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o });
const read = (shifts: Partial<StoryShift>[], x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], shifts: shifts.map(shift), ...x,
});
const teen = { age_band: "14-15", state: "", school_in_session: true } as Profile;
const run = (r: StoryRead) => { const x = verifyStory(teen, r); return { found: [...x.verified, ...x.codeFound], questions: x.ask.map((a) => a.question) }; };
const week = ["mon", "tue", "wed", "thu", "fri"] as const;

describe("everyday sentences about one allowed job keep their card", () => {
  test.each([
    ["I babysit at my aunt's", "babysitting"], ["I babysit at my neighbor's on Fridays", "babysitting"], ["I babysit my little brother at my grandma's on weekends", "babysitting"], ["I'm my neighbor's babysitter", "babysitting"],
    ["Cuido niños cuando no estoy en la escuela", "babysitting"], ["I babysit at an apartment on my street", "babysitting"],
    ["I work at my parents' restaurant with my brother", "parents"], ["I help at my mom's store with my sister", "parents"], ["My brother and I help at my parents' store", "parents"], ["Ayudo en la tienda de mi mamá con mi hermana", "parents"],
    ["Mi hermana y yo ayudamos en la tienda de mi mamá", null], ["I wash dishes on Saturdays at my mom's restaurant", "parents"], ["I clean tables every day at my parents' restaurant", "parents"], ["Lavo platos los sábados en el restaurante de mis papás", "parents"],
    ["I pick apples with my cousins", "farm"], ["I feed the animals in the morning on our farm", "farm"],
    ["I help at my mom's store with my uncle at his garage", null], ["I help with my uncle's store and at my mom's store", null],
  ])("%s → %s", (s, want) => expect(youngJob({ tasks: [], other_tasks: [] }, s as string)).toBe(want));
});

describe("the school-day question is never lost to a card that isn't shown", () => {
  test.each([[[{ start: "10:00", end: "12:00" }, { start: "15:00", end: "18:30" }]], [[{ start: "10:00", end: "13:30" }]]])("Monday 3 to 7 plus %o", (more) => {
    const r = run(read([{ weekday: "mon", start: "15:00", end: "19:00" }, ...more]));
    expect(r.found.map((f) => f.evidence.kind)).toEqual(["daily_hours"]);
    expect(r.questions).toEqual(["Was it a school day?"]);
  });
});

describe("sums in the story's words", () => {
  const words = (r: StoryRead) => run(r).found.filter((f) => f.evidence.kind === "daily_hours" || f.evidence.kind === "weekly_hours").map((f) => f.plain_words);
  test("exact hours stay exact, even when a start is only bounded", () =>
    expect(words(read([{ weekday: "sat", start: "08:00", hours: 4 }, { weekday: "sat", start: "13:00", start_q: "after", hours: 5 }])).join()).not.toMatch(/more than/));
  test("five days of 'more than 4 hours'", () => {
    for (const o of [{ hours: 4, hours_q: "more_than" as const }, { start: "15:00", start_q: "before" as const, end: "19:00" }]) {
      const f = run(read(week.map((weekday) => ({ ...o, weekday })))).found.find((x) => x.evidence.kind === "weekly_hours");
      expect(f?.plain_words).toBe("You worked more than 20 hours in one week. The limit is 18.");
      expect(f?.plain_words_es).toBe("Trabajaste más de 20 horas en una semana. El límite es 18.");
    }
  });
  test("an impossible shift on the same day is left out of the words too", () =>
    expect(words(read([{ weekday: "sat", hours: 20 }, { weekday: "sat", hours: 9, hours_q: "more_than" }]))).toEqual(["You worked more than 9 hours in one day. The limit is 8."]));
  test("times win over 'more than' hours, as in the engine", () =>
    expect(words(read([{ weekday: "sat", start: "08:00", start_q: "before", end: "12:00" }, { weekday: "sat", start: "13:00", end: "18:00", hours: 4, hours_q: "more_than" }]))).toEqual(["You worked more than 9 hours in one day. The limit is 8."]));
  test.each([80, 81, 90, 100, 113, 120])("%i hours in a week is flagged, with that number", (week_hours) => {
    for (const [school_in_session, limit] of [[true, 18], [false, 40]] as const) {
      const f = run(read([], { week_hours, school_in_session })).found;
      expect(f.map((x) => [x.verdict, x.evidence.kind, x.evidence.actual])).toEqual([["may_break", "weekly_hours", week_hours]]);
      expect(f[0].plain_words).toMatch(new RegExp(`${week_hours} hours.*The limit is ${limit}\\.`));
    }
  });
});
