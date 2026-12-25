// Job 580, fourth review round: every bug the fresh reviewer proved, as a test. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { youngJob } from "@/lib/hybrid/youngJobs";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import type { Profile } from "@/lib/schema";

const shift = (o: Partial<StoryShift>): StoryShift => ({ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o });
const read = (shifts: Partial<StoryShift>[], x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], shifts: shifts.map(shift), ...x,
});
const teen = { age_band: "14-15", state: "", school_in_session: true } as Profile;
const run = (r: StoryRead) => { const x = verifyStory(teen, r); return { found: [...x.verified, ...x.codeFound], questions: x.ask.map((a) => a.question) }; };
const job = (story: string) => youngJob({ tasks: [], other_tasks: [] }, story);

describe("the card stays true even when a second job is missed", () => {
  test("it says any other job may break the rule, and that it is not a full OK", () => {
    expect(en.story.allowedYoung("babysitting")).toContain("If you also do any other job, that one may break the rule.");
    expect(en.story.allowedYoung("babysitting")).toContain("not a full OK");
    expect(es.story.allowedYoung("cuidar niños")).toContain("Si también haces otro trabajo, ese puede romper la regla.");
  });
});

describe("a second job at someone else's place", () => {
  test.each([
    "I work at my dad's shop on Saturdays and at my uncle's on Sundays", "I help at my mom's store and my grandma's", "I help at my mom's store then my uncle's", "I help at my parents' restaurant and for my neighbor on Sundays",
    "i help at my moms salon or my aunts", "I help at my dad's garage and my brother's on Fridays", "I help my dad at his shop and my uncle on weekends", "Ayudo en la tienda de mi mamá y en la de mi tío",
    "Trabajo en el taller de mi papá y en el de mi primo", "Ayudo a mis papás en su tienda y a mi tío los domingos", "Ayudo a mi mamá en su tienda y a mi abuela en su casa",
    "I deliver newspapers and at night im at my uncles", "I babysit on Fridays and on Sundays I'm at my uncle's",
    "I wash cars on weekends or help at my dad's shop", "I wash cars on Fridays also help at my dad's shop", "I'm a cashier on weekdays also help at my dad's shop on weekends", "I serve food Fridays or help at my mom's restaurant Saturdays",
    "I feed my neighbor's animals or work at my mom's shop", "Soy mesera los viernes o ayudo en la tienda de mi mamá", "Vendo comida los viernes también ayudo en la tienda de mi mamá",
    "Soy cajera entre semana también ayudo en el restaurante de mi mamá los domingos", "I work in a kitchen on Fridays helping at my dad's shop Sundays", "I sell clothes some days other days help at my mom's store",
    "Cuido niños en la escuela después de clases", "Soy niñera en la escuela de mi hermana", "I babysit in school", "I babysit at an after school", "i babysit and im at big lots on saturdays",
    "I have the same babysitter", "My old babysitter pays me", "Is 12 old enough for a babysitter",
  ])("%s", (s) => expect(job(s)).toBeNull());
  test.each([
    ["I babysit for my aunt on Saturdays", "babysitting"], ["I babysit at my aunt's house", "babysitting"], ["I'm a babysitter for my neighbor", "babysitting"], ["I work as a babysitter", "babysitting"],
    ["On Saturdays I wash dishes at my mom's restaurant", "parents"], ["I also help at my dad's shop", "parents"], ["Also I babysit my cousin", "babysitting"], ["También ayudo en la tienda de mi mamá", "parents"],
  ])("still %s → %s", (s, want) => expect(job(s)).toBe(want));
});

describe("impossible shifts: the note says only what the story said", () => {
  test.each<[Partial<StoryShift>, string]>([
    [{ hours: 24 }, "That shift would be more than 16 hours long. I did not count it."], [{ hours: 24, hours_q: "more_than" }, "That shift would be more than 16 hours long. I did not count it."],
    [{ start: "09:00", hours: 24, hours_q: "more_than" }, "That shift would be more than 16 hours long. I did not count it."],
    [{ start: "09:00", start_q: "before", end: "09:00", end_q: "before" }, "That shift starts and ends at 9:00 AM. I did not count it."], [{ start: "17:00", start_q: "after", end: "17:00", end_q: "after" }, "That shift starts and ends at 5:00 PM. I did not count it."],
  ])("%o", (o, want) => { for (const weekday of [null, "mon"] as const) expect(run(read([{ ...o, weekday }])).found.map((f) => f.plain_words)).toEqual([want]); });
  test("zero hours: no note with a made-up time", () => expect(run(read([{ hours: 0 }])).found).toEqual([]));
});

describe("two shifts in one day, and weekly totals, in the story's words", () => {
  test("two shifts on Saturday", () => {
    const [f] = run(read([{ weekday: "sat", start: "08:00", start_q: "before", end: "12:00" }, { weekday: "sat", start: "13:00", end: "18:00" }])).found;
    expect(f.plain_words).toBe("You worked more than 9 hours in one day. The limit is 8.");
    expect(f.plain_words_es).toBe("Trabajaste más de 9 horas en un día. El límite es 8.");
  });
  test("a weekly total of more than 18", () => {
    const [f] = run(read([], { week_hours: 18, week_hours_q: "more_than" })).found;
    expect(f.plain_words).toBe("You worked more than 18 hours in one week. The limit is 18.");
    expect(f.plain_words_es).toBe("Trabajaste más de 18 horas en una semana. El límite es 18.");
  });
  test("the day question shows once, whatever the order", () => {
    const two = [{ start: "10:00", end: "12:00" }, { start: "15:00", end: "18:30" }];
    for (const s of [two, [...two].reverse()]) expect(run(read(s)).questions).toEqual(["Was it a school day?"]);
  });
});
