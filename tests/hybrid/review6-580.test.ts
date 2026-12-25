// Job 580, last review: every regression the fresh reviewer proved, as a test. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { youngJob } from "@/lib/hybrid/youngJobs";
import type { Profile } from "@/lib/schema";

const shift = (o: Partial<StoryShift>): StoryShift => ({ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o });
const read = (shifts: Partial<StoryShift>[]): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], shifts: shifts.map(shift),
});
const job = (s: string) => youngJob({ tasks: [], other_tasks: [] }, s);
const week = ["mon", "tue", "wed", "thu", "fri"] as const;

describe("one job with a day and a time of day is one job", () => {
  test.each([
    "I wash dishes at my mom's restaurant on Saturday mornings from 9 to 11", "I stock shelves at my parents' store on weekday afternoons", "I clean tables at my dad's diner Monday to Friday",
    "I run the cash register at my parents' store on Friday nights", "I sweep floors at my dad's shop Saturday afternoon", "I wash dishes on Saturday mornings at my mom's restaurant",
    "I stock shelves at my mom's store two days a week", "I clean tables at my dad's diner every day of the week",
    "Lavo platos en el restaurante de mis papás los sábados por la mañana", "Limpio mesas en el restaurante de mi mamá tres días a la semana", "Limpio mesas en el restaurante de mi mamá de lunes a viernes",
    "Acomodo cajas en la tienda de mi papá los sábados por la tarde",
  ])("%s → parents", (s) => expect(job(s)).toBe("parents"));
  test.each(["I feed the chickens on our farm on Saturday mornings", "I feed the animals on our farm every day in the morning", "I feed the animals in the morning on our farm every day"])("%s → farm", (s) => expect(job(s)).toBe("farm"));
  test("the age note does not show for the family restaurant on Saturday mornings", () => {
    const r = verifyStory({ age_band: "under-14", state: "", school_in_session: true } as Profile, read([{ weekday: "sat", start: "09:00", end: "11:00" }]), "I wash dishes at my mom's restaurant on Saturday mornings from 9 to 11");
    expect([...r.verified, ...r.codeFound]).toEqual([]);
    expect(r.allowedYoung).toBeTruthy();
  });
});

describe("a second job with a relative or neighbor keeps the age note", () => {
  test.each([
    "I work at my mom's store on Saturdays and with my uncle on Sundays", "I work at my mom's store and with my uncle on Sundays", "I work at my mom's store on Saturdays and with my neighbor on Sundays",
    "I help at my mom's store, and on weekends with my aunt", "I work at my mom's store on Saturdays with my uncle on Sundays", "I sell clothes on Fridays at my mom's store on Sundays",
    "Trabajo en la tienda de mi mamá los sábados y con mi tío los domingos", "Trabajo en la tienda de mi mamá y los domingos con mi tío", "I babysit weekdays at my aunt's weekends at my uncle's",
  ])("%s → null", (s) => expect(job(s)).toBe(null));
  test.each(["I work at my mom's store on Saturdays with my brother", "My brother and I help at my parents' store on Sundays", "Ayudo en la tienda de mi mamá los sábados con mi hermana"])("%s → parents", (s) => expect(job(s)).toBe("parents"));
});

/** Careful on purpose, as before: with someone's name before the shop, code can't be sure who works there, so the note that lists the exceptions stays. */
test("a name before the shop keeps the age note", () => expect(job("I work with my sister at my mom's store on Saturday mornings")).toBe(null));

describe("a week is never 'more than' when a time in the story makes it less", () => {
  const words = (shifts: Partial<StoryShift>[]) => {
    const r = verifyStory({ age_band: "14-15", state: "", school_in_session: true } as Profile, read(shifts));
    return [...r.verified, ...r.codeFound].find((f) => f.evidence.kind === "weekly_hours");
  };
  test.each([
    [week.map((weekday) => ({ weekday, start: "15:00", start_q: "after" as const, end: "19:00" })), "20"],
    [week.map((weekday) => ({ weekday, start: "15:30", end: "19:30", end_q: "before" as const })), "20"],
    [week.map((weekday, i) => ({ weekday, start: "15:00", start_q: i ? "before" as const : "after" as const, end: "19:00" })), "20"],
  ])("%#", (shifts, n) => {
    const f = words(shifts);
    expect(f?.plain_words).toBe(`You worked about ${n} hours in one week. The limit is 18.`);
    expect(f?.plain_words_es).toBe(`Trabajaste unas ${n} horas en una semana. El límite es 18.`);
  });
  test("starting before 3 and leaving after 7 is still 'more than'", () =>
    expect(words(week.map((weekday) => ({ weekday, start: "15:00", start_q: "before" as const, end: "19:00", end_q: "after" as const })))?.plain_words).toMatch(/more than 20/));
});

describe("a list of days with someone from the family is still one job", () => {
  test.each([
    "I work at my mom's store on Saturdays and Sundays with my brother", "I help at my parents' restaurant on Saturdays and Sundays with my sister", "I'm 13 and I help at my dad's shop Monday, Wednesday and Friday with my brother",
    "I help my parents at their restaurant on Saturdays and Sundays with my brother", "My parents own a restaurant and I help there on Saturdays and Sundays with my sister", "I work at my mom's store after school and on weekends with my cousin",
    "I help at my parents' store on weekends, with my sister", "I work at my mom's store on weekdays for 3 hours a day with my brother", "I work at my mom's store on Saturdays or Sundays with my brother",
    "I help at my mom's store on Sundays with my older sister", "I help at my mom's store Sat and Sun with my brother", "I work at my dad's shop 3 hours a day, 5 days a week with my brother", "I work at my dad's shop Mondays, Tuesdays, and Fridays with my brother",
    "Ayudo en la tienda de mi mamá los sábados y domingos con mi hermana", "Ayudo en la tienda de mi mamá los sábados y los domingos con mi hermana", "Trabajo en el restaurante de mis papás los viernes y sábados con mi primo", "Ayudo en la tienda de mi mamá los sábados 3 horas al día con mi hermana",
  ])("%s → parents", (s) => expect(job(s)).toBe("parents"));
  test.each(["I work on our farm on Saturdays and Sundays with my brother", "I pick apples on Saturdays and Sundays with my cousins"])("%s → farm", (s) => expect(job(s)).toBe("farm"));
  test.each([
    "I work at my mom's store on Saturdays, with my uncle on Sundays", "I work at my mom's store on Saturdays and Sundays and with my uncle on Mondays", "I work at my mom's store on Saturdays and Sundays with my uncle on Mondays", "I work at my mom's store on Saturdays and Sundays and at my uncle's", "I work at my mom's store on Saturdays, and on Thursdays with my aunt",
  ])("%s → null", (s) => expect(job(s)).toBe(null));
});

test("a week never reads 'about 18, the limit is 18'", () => {
  const shifts = [...week, "sat" as const].map((weekday, i) => shift({ weekday, start: "15:00", start_q: i ? "before" : "after", end: "18:00" }));
  const r = verifyStory({ age_band: "14-15", state: "", school_in_session: true } as Profile, read(shifts));
  expect([...r.verified, ...r.codeFound].map((f) => f.plain_words).join()).not.toMatch(/about 18 /);
});
