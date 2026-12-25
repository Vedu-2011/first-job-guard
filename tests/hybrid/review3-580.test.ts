// Job 580, third review round: every bug the fresh reviewer proved, as a test. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { youngJob } from "@/lib/hybrid/youngJobs";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Profile } from "@/lib/schema";

const read = (o: Partial<StoryShift>, x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [],
  shifts: [{ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o }], ...x,
});
const P = (age_band: Profile["age_band"], state = "", school = true) => ({ age_band, state, school_in_session: school }) as Profile;
const teen = P("14-15");
const all = (r: StoryRead, p = teen) => { const x = verifyStory(p, r); return { ...x, found: [...x.verified, ...x.codeFound], questions: x.ask.map((a) => a.question) }; };
const words = (o: Partial<StoryShift>, lang: "en" | "es" = "en") => all(read(o)).found.map((f) => (lang === "en" ? f.plain_words : f.plain_words_es)).join(" | ");

describe("a shift over 16 hours, or one that starts and ends at the same time", () => {
  const rules = ["US.14-15.hours.day.school_day", "US.14-15.hours.day.non_school_day", "US.14-15.time.default", "US.14-15.hours.outside_school"];
  const proposals = rules.map((rule_id) => ({ rule_id, relied_on: "" })) as StoryRead["proposals"];
  const odd: Partial<StoryShift>[] = [{ start: "05:00", end: "23:00" }, { start: "06:00", end: "22:01" }, { hours: 17 }, { start: "05:00", hours: 17 }, { start: "09:00", end: "09:00" }];
  test.each(odd.flatMap((o) => ([null, "mon", "sat"] as const).map((weekday) => ({ ...o, weekday }))))("%o: can't tell, never silent, never cleared", (o) => {
    for (const r of [read(o), read(o, { proposals })]) {
      const x = all(r);
      expect(x.found.map((f) => [f.rule_id, f.verdict])).toEqual([["shift.odd_times", "cant_tell"]]);
      expect(x.cleared).toEqual([]);
    }
  });
  test("the note says what is odd and shows no made-up date", () => {
    expect(words({ start: "05:00", end: "23:00" })).toBe("That shift would be more than 16 hours long. I did not count it.");
    expect(words({ start: "05:00", end: "23:00" }, "es")).toBe("Ese turno duraría más de 16 horas. No lo conté.");
    expect(words({ start: "09:00", end: "09:00" })).toBe("That shift starts and ends at 9:00 AM. I did not count it.");
    expect(words({ start: "13:00", end: "13:00" }, "es")).toBe("Ese turno empieza y termina a la 1:00 p. m. No lo conté.");
  });
  test("a normal shift next to it is still checked", () => {
    const r = read({ start: "05:00", end: "23:00", weekday: "mon" });
    r.shifts.push({ ...r.shifts[0], weekday: "tue", start: "16:00", end: "22:00" });
    expect(all(r).found.map((f) => f.evidence.kind ?? f.rule_id)).toEqual(expect.arrayContaining(["shift.odd_times", "daily_hours", "time_window"]));
  });
  test("exactly 16 hours still shows all three problems", () => expect(all(read({ start: "06:00", end: "22:00" })).found).toHaveLength(3));
});

describe("no day, during school hours", () => {
  test.each<Partial<StoryShift>>([{ start: "10:00", end: "12:00" }, { start: "10:00", hours: 2 }, { start: "09:30", end: "12:30" }, { start: "13:00", end: "16:00" }])("%o asks about the day once", (o) => {
    for (const x of [{}, { school_in_session: true }, { proposals: [{ rule_id: "US.14-15.hours.outside_school", relied_on: "" }] as StoryRead["proposals"] }]) {
      const r = all(read(o, x));
      expect(r.found).toEqual([]);
      expect(r.questions).toEqual(["Was it a school day?"]);
    }
  });
  test("summer, a day off, Saturday or after school: quiet", () => {
    const o = { start: "10:00", end: "12:00" };
    for (const r of [read(o, { school_in_session: false }), read({ ...o, school_day: false }), read({ ...o, weekday: "sat" }), read({ start: "16:00", end: "18:00" })]) {
      expect(all(r).found).toEqual([]);
      expect(all(r).questions).toEqual([]);
    }
  });
  test("a longer shift asks the same question only once", () => expect(all(read({ start: "10:00", end: "15:00" })).questions).toEqual(["Was it a school day?"]));
  test("every state: a school-hours problem on a Monday is never silence when the day is missing", () => {
    for (const state of ["", ...STATE_CODES]) for (const age of ["14-15", "16-17"] as const) for (const o of [{ start: "10:00", end: "12:00" }, { start: "09:00", end: "11:30" }]) {
      const monday = all(read({ ...o, weekday: "mon" }), P(age, state)).found.some((f) => f.verdict === "may_break" && f.evidence.kind === "school_hours");
      const open = all(read(o), P(age, state));
      expect([state, age, o.start, open.questions.length > 0 || open.found.some((f) => f.verdict === "may_break")]).toEqual([state, age, o.start, monday || open.questions.length > 0]);
    }
  });
});

describe("the words match what the story said", () => {
  test.each<[Partial<StoryShift>, RegExp, RegExp]>([
    [{ start: "08:00", start_q: "before", end: "17:00" }, /You worked more than 9 hours/, /Trabajaste más de 9 horas/],
    [{ start: "09:00", start_q: "before", end: "17:00" }, /You worked more than 8 hours/, /Trabajaste más de 8 horas/],
    [{ end: "08:00", hours: 2, hours_q: "more_than" }, /You started before 6:00 AM\./, /Empezaste antes de las 6:00 a\. m\. /],
    [{ weekday: "mon", start: "21:00", start_q: "after", end: "23:00", end_q: "before" }, /You started after 9:00 PM\. The latest allowed is 7:00 PM\./, /Empezaste después de las 9:00 p\. m\./],
    [{ weekday: "mon", start: "19:30" }, /You started at 7:30 PM\. The latest allowed is 7:00 PM\./, /Empezaste a las 7:30 p\. m\./],
    [{ weekday: "mon", end: "06:00", end_q: "before" }, /You were at work before 6:00 AM\./, /Estabas trabajando antes de las 6:00 a\. m\./],
    [{ weekday: "mon", end: "00:00", end_q: "after" }, /You worked until after 12:00 AM\./, /Trabajaste hasta después de las 12:00 a\. m\./],
    [{ weekday: "mon", start: "08:00", start_q: "before", end: "17:00" }, /You worked more than 9 hours in one day\. The limit is 3\./, /Trabajaste más de 9 horas/],
  ])("%o", (o, en, es) => {
    expect(words(o)).toMatch(en);
    expect(words(o, "es")).toMatch(es);
    expect(words(o)).not.toMatch(/\.02|:59|:01|:58/);
    expect(words(o, "es")).not.toMatch(/\.02|:59|:01|:58/);
  });
  test("exact times on a weekday keep the normal words", () => expect(words({ weekday: "mon", start: "17:00", end: "20:00" })).toMatch(/ends at 8:00 PM\. The latest allowed is 7:00 PM\./));
});

describe("13 or younger: another job next to the allowed one", () => {
  const job = (story: string) => youngJob({ tasks: [], other_tasks: [] }, story);
  test.each([
    "I mow lawns on Saturdays then work at my dad's shop", "I clean houses after I help at my mom's store", "I work in a nail salon then help at my mom's store", "i bus tables downtown then help at my dads shop",
    "I walk dogs before helping at my parents' bakery", "Besides cleaning houses I help at my mom's store", "Besides washing dishes I help at my mom's store", "I bag groceries when I'm done helping at my mom's store",
    "I flip burgers on weekdays plus help at my dad's shop on weekends", "I flip burgers & I help at my dad's shop", "I bus tables / I help at my dad's shop", "I bus tables then help at my dad's shop", "I bus tables I help at my dads shop",
    "Además de limpiar casas ayudo en la tienda de mis papás", "Corto pasto los sábados luego ayudo en el restaurante de mi mamá", "Vendo helados e igual ayudo en la tienda de mis papás", "Lavo platos después ayudo en la tienda de mi mamá",
    "i babysit at the y on saturdays", "I babysit in a school", "I babysit at my middle school", "Soy niñera en una escuela", "i babysit and at night im at 7-11", "I have a babysitter", "I need a babysitter",
  ])("%s", (s) => expect(job(s)).toBeNull());
  test.each([
    ["I stock shelves and wash dishes for my dad's shop", null], ["I stock shelves after school at my mom's store", "parents"], ["I work as a cashier at my parents' store", "parents"], ["Lavo platos en el restaurante de mis papás", "parents"],
    ["After school I help at my dad's shop", "parents"], ["I take orders at my mom's restaurant from 4 to 7", "parents"], ["I'm in middle school and I babysit", "babysitting"], ["I babysit from 7-11 on Fridays", "babysitting"],
    ["I'm a babysitter", "babysitting"], ["I have a babysitting job", "babysitting"], ["I babysit for my neighbor after school", "babysitting"],
  ])("%s → %s", (s, want) => expect(job(s as string)).toBe(want));
});
