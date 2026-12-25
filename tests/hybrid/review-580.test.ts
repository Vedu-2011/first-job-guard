// Job 580, second round: every bug the fresh reviewer proved, as a test. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { verifyStory } from "@/lib/hybrid/verify";
import { youngJob } from "@/lib/hybrid/youngJobs";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Profile, Task } from "@/lib/schema";

const read = (o: Partial<StoryShift> | null, x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [],
  shifts: o ? [{ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o }] : [], ...x,
});
const P = (age_band: Profile["age_band"], state = "", school = true) => ({ age_band, state, school_in_session: school }) as Profile;
const teen = P("14-15");
const found = (p: Profile, r: StoryRead, story?: string) => { const x = verifyStory(p, r, story); return [...x.verified, ...x.codeFound].filter((f) => f.verdict === "may_break"); };
const questions = (p: Profile, r: StoryRead) => verifyStory(p, r).ask.map((a) => a.question);

describe("stated hours beat the clock span (an unpaid lunch)", () => {
  const lunch = { start: "09:00", end: "17:30", hours: 8 };
  test("no day: asks, does not flag", () => {
    expect(found(teen, read(lunch))).toEqual([]);
    expect(questions(teen, read(lunch))).toEqual(["Was it a school day?"]);
  });
  test("summer, Saturday, or a day off: quiet", () => {
    for (const r of [read(lunch, { school_in_session: false }), read({ ...lunch, weekday: "sat" }), read({ ...lunch, school_day: false })]) {
      expect(found(teen, r)).toEqual([]);
      expect(questions(teen, r)).toEqual([]);
    }
  });
  test("still flags when the stated hours are too many", () => {
    expect(found(teen, read({ start: "09:00", end: "18:15", hours: 9 })).map((f) => f.evidence.kind)).toEqual(["daily_hours"]);
    expect(found(teen, read({ ...lunch, weekday: "mon" }, { school_in_session: true })).map((f) => f.evidence.actual)).toContain(8);
  });
});

describe("a time known from one side only", () => {
  test.each<[string, Partial<StoryShift>]>([
    ["started before 3 PM, 5 hours", { start: "15:00", start_q: "before", hours: 5 }], ["started before 10 PM", { start: "22:00", start_q: "before" }],
    ["done after 2 PM, 7 hours", { end: "14:00", end_q: "after", hours: 7.5 }], ["done before 10 PM", { end: "22:00", end_q: "before" }],
  ])("%s proves no clock problem, with or without a weekday", (_, o) => {
    for (const weekday of [null, "mon", "sat"] as const) expect(found(teen, read({ ...o, weekday })).filter((f) => f.evidence.kind === "time_window")).toEqual([]);
  });
  test("the other end can still prove it", () => {
    const clock = (r: StoryRead) => found(teen, r).filter((f) => f.evidence.kind === "time_window");
    for (const weekday of [null, "mon"] as const) {
      expect(clock(read({ weekday, start: "21:30", end: "23:00", end_q: "before" }))).toHaveLength(1);
      expect(clock(read({ weekday, start: "22:30", end: "02:00", end_q: "before" }))).toHaveLength(1);
      expect(clock(read({ weekday, start: "04:00", start_q: "after", end: "06:30" }))).toHaveLength(1);
      expect(clock(read({ weekday, start: "16:00", end: "22:00", end_q: "before" }))).toEqual([]);
    }
    expect(clock(read({ start: "21:30", end: "23:00", end_q: "before" }))[0].plain_words).toMatch(/^You started at 9:30 PM\./);
    expect(clock(read({ start: "04:00", start_q: "after", end: "06:30" }))[0].plain_words).toMatch(/^You were at work before 6:30 AM\./);
  });
  test("one vague shift doesn't silence an exact one on the same day", () => {
    const exact = read({ weekday: "mon", start: "16:00", end: "22:00" });
    for (const end of ["07:30", "22:30"]) {
      const vague = read({ weekday: "mon", end, end_q: "before" }).shifts[0];
      for (const shifts of [[vague, ...exact.shifts], [...exact.shifts, vague]]) expect(found(teen, { ...exact, shifts }).filter((f) => f.evidence.kind === "time_window").map((f) => f.evidence.actual)).toEqual([1320]);
    }
  });
  test("more hours than the story's 'more than' are counted from the clock", () => {
    const f = found(teen, read({ weekday: "mon", start: "15:00", end: "19:00", hours: 2, hours_q: "more_than" }));
    expect(f.map((x) => x.evidence.actual)).toContain(4);
    expect(found(teen, read({ start: "08:00", end: "17:00", hours: 8, hours_q: "more_than" }))[0].plain_words).toMatch(/^You worked 9 hours/);
  });
  test("the side it does prove still flags", () => {
    expect(found(teen, read({ start: "19:30", start_q: "after", hours: 3 })).some((f) => f.evidence.kind === "time_window")).toBe(true);
    expect(found(teen, read({ end: "22:00", end_q: "after", weekday: "mon" })).some((f) => f.evidence.kind === "time_window")).toBe(true);
    expect(found(teen, read({ start: "06:00", start_q: "before", weekday: "sat" })).some((f) => f.evidence.kind === "time_window")).toBe(true);
  });
  test("a worked-out end is not said as an exact time", () => {
    const f = found(teen, read({ start: "15:00", hours: 7, hours_q: "more_than" })).find((x) => x.evidence.kind === "time_window")!;
    expect(f.plain_words).toMatch(/^You worked until after 10:00 PM\./);
    expect(f.plain_words_es).toMatch(/^Trabajaste hasta después de las 10:00 p\. m\./);
  });
});

describe("rules about school the next day ask about the next day", () => {
  const NEXT = ["AL", "AR", "CA", "CT", "FL", "KY", "LA", "MA", "ME", "MN", "NC", "NJ", "NV", "OH", "RI", "TN", "WA"];
  test("16-17, a late end that only a school night breaks", () => {
    let asked = 0;
    for (const st of NEXT) for (const end of ["22:20", "22:45", "23:15", "23:45"]) for (const q of questions(P("16-17", st), read({ end }))) {
      asked++;
      expect(q, `${st} ${end}`).toBe("Was there school the next day?");
    }
    expect(asked).toBeGreaterThanOrEqual(NEXT.length);
  });
  test("California: the limits are for the night before school, in both languages", () => {
    const [f] = found(P("16-17", "CA"), read({ end: "00:45" }));
    expect(f.plain_words).toBe("You worked until 12:45 AM. The latest allowed is 10:00 PM before a school day and 12:30 AM on other nights.");
    expect(f.plain_words_es).toContain("antes de un día de clases");
  });
  test("California daily hours depend on both days", () => {
    expect(questions(P("16-17", "CA"), read({ hours: 6 }))).toEqual(["Was it a school day, with school the next day too?"]);
  });
  test("Maine at 16-17 has a third limit for the last school day of the week: 'up to 10'", () => {
    const [f] = found(P("16-17", "ME"), read({ hours: 11 }));
    expect(f.plain_words).toBe("You worked 11 hours in one day. The limit is 6 on a school day before another school day and up to 10 on other days.");
    expect(questions(P("16-17", "ME"), read({ hours: 9 }))).toEqual(["Was it a school day?"]);
  });
  test("Florida at 14-15: a Friday counts too (the federal rule), so it asks about that day", () => expect(questions(P("14-15", "FL"), read({ hours: 5 }))).toEqual(["Was it a school day?"]));
  test("a plain school-day rule still asks about that day", () => expect(questions(teen, read({ hours: 6 }))).toEqual(["Was it a school day?"]));
});

describe("a day the story already gave", () => {
  test("Saturday 9 to 6 with an hour of lunch: quiet", () => {
    const r = read({ weekday: "sat", start: "09:00", end: "18:00", hours: 8 });
    expect(found(teen, r)).toEqual([]);
    expect(questions(teen, r)).toEqual([]);
  });
  test("a split Saturday is still not a school day (also by date)", () => {
    for (const day of [{ weekday: "sat" as const }, { date: "2027-01-16" }])
      expect(questions(teen, read({ ...day, start: "09:00", end: "18:30", hours: 6 }))).toEqual([]);
  });
  test("'it wasn't a school week' rules out a school day", () => {
    const r = read({ hours: 7 }, { week_is_school_week: false });
    expect(found(teen, r)).toEqual([]);
    expect(questions(teen, r)).toEqual([]);
  });
});

describe("a day off, before a school day or not", () => {
  test("California 16-17: a Sunday until 11 PM asks about the next day, also when lunch splits the shift", () => {
    for (const r of [read({ weekday: "sun", start: "13:00", end: "23:00", hours: 6 }), read({ school_day: false, end: "23:00" })])
      expect(questions(P("16-17", "CA"), r)).toEqual(["Was there school the next day?"]);
  });
  test("until 12:45 AM on a day off names both limits", () => {
    expect(found(P("16-17", "CA"), read({ school_day: false, end: "00:45" }))[0].plain_words).toBe("You worked until 12:45 AM. The latest allowed is 10:00 PM before a school day and 12:30 AM on other nights.");
  });
  test("'not a school week' counts for a named weekday too", () => {
    const r = read({ weekday: "mon", start: "09:00", end: "16:00" }, { week_is_school_week: false });
    expect(found(teen, r)).toEqual([]);
  });
});

describe("13 in the story", () => {
  test("a 14-15 profile still gets the age rule the page promises, next to the age mismatch", () => {
    const r = verifyStory(teen, read(null, { age: 13 }), "I'm 13 and I have a job");
    expect(r.codeFound.map((f) => f.rule_id)).toEqual(["US.min_age.14"]);
    expect(r.ageMismatch).toBe(13);
  });
  test("a question about jobs is not told 'this job'", () => {
    const [f] = found(P("under-14"), read(null, { age: 13 }), "I'm 13. What jobs can I get?");
    expect(f.plain_words + f.plain_words_es).not.toMatch(/This job|Este trabajo/);
    expect(f.plain_words).toContain("If you have a job now, it may break that rule");
    expect(found(P("under-14"), read(null, { age: 13, other_tasks: ["work at a rink"] }))[0].plain_words).toContain("This job may break that rule");
  });
  test("a dangerous task at the parents' store: the age note, never the 'leaves out' card", () => {
    const r = verifyStory(P("under-14"), read(null, { age: 13, tasks: ["forklift"], other_tasks: ["parents' store"] }), "I drive the forklift at my parents' store");
    expect(r.allowedYoung).toBeNull();
    expect(r.codeFound.map((f) => f.rule_id)).toContain("US.min_age.14");
  });
  test("every state: 16-17 with no problem stays quiet", () => {
    for (const st of STATE_CODES) expect(found(P("16-17", st), read({ start: "16:00", end: "19:00", hours: 3 })), st).toEqual([]);
  });
});

const job = (story: string, other_tasks: string[] = [], tasks: Task[] = []) => youngJob({ tasks, other_tasks }, story);
describe("jobs that must not be called allowed", () => {
  test.each([
    "My parents' store closed, so now I bag groceries at Target", "I don't work at my parents' store anymore. Now I bag groceries at Target", "I used to work at my mom's store. Now I mow lawns",
    "My friend Jake and I stock shelves at his mom's store", "I wash cars next to my dad's shop", "I walk to my mom's office after I bus tables", "Ya no trabajo en la tienda de mis papás, ahora vendo helados",
    "I babysit and clean tables at Wendy's", "My sister babysits and I clean houses", "Mi hermana cuida niños y yo limpio casas", "I can't babysit anymore so I scoop ice cream",
    "I was babysitting last year, now I scoop ice cream at Culver's", "Antes cuidaba niños, ahora vendo helados", "I babysit at KinderCare", "I deliver newspapers and bag groceries at Kroger",
    "i babysit and bag groceries at kroger", "My sister is babysitting and I mow lawns", "Jake is babysitting", "I work for my mom's store manager", "I work at my dad's office", "I work at my mom's work place",
    "My brother works at my dad's shop and I bus tables", "I bus tables and my brother works at my dad's shop", "I babysit for the Boys & Girls Club", "I babysit, and I sell candy",
    "I work for State Farm answering phones", "I work at Knott's Berry Farm", "I live on a farm and I bus tables", "Trabajo en un campo de golf", "Cuido niños en McDonald's",
    "My parents own a restaurant and I work at a car wash", "My aunt's friend and her parents own a restaurant and I help there", "I help my mom at her work",
  ])("%s", (s) => expect(job(s)).toBeNull());
  test.each([
    "i work at my moms sisters store", "I work at my dads brothers shop", "i help at my moms boyfriends restaurant", "i work for my dads business partner", "I work at my mom's favorite restaurant",
    "i help at my moms store and work at five guys", "i work at my dads shop and at 7-eleven", "i work at my dads shop and at home depot", "i babysit and work at five guys", "i babysit and work at 7 eleven",
    "i babysit at home depot", "i babysit and work at family dollar", "I wanted to work at my mom's store but I flip burgers instead", "I want to work at my mom's store", "I worked at my mom's store until June, now I flip burgers",
    "I worked at my mom's store until June", "Emma works at my dad's shop and I flip burgers", "Emma works at my dad's shop", "Ayudo en la tienda de mis papás y trabajo de mesero los sábados",
    "I work at my dad's store. He is the manager there", "Trabajo en la tienda de mi papá. Él es el gerente", "I work for a babysitting agency", "i babysit my neighbors dogs", "Cuido niños y trabajo de mesera",
    "I babysit and wait tables", "I deliver paper towels", "I babysit at school", "I babysit and work on Fridays", "I work at a diner for my dad's shop", "i work at in and out and i babysit", "I pick berries on a farm and work at five guys",
  ])("second round: %s", (s) => { expect(job(s)).toBeNull(); expect(job(s, ["babysitting"])).toBeNull(); });
  test("the reader's words alone don't make a job the story doesn't show", () => {
    expect(job("My sister babysits. I mow lawns", ["babysitting"])).toBeNull();
    expect(job("I babysit and clean tables", [], ["cleaning"])).toBeNull();
  });
});
describe("jobs the rule leaves out, said other ways", () => {
  test.each([
    ["My parents own a restaurant and I help there", "parents"], ["I help my parents at their restaurant", "parents"], ["I work at my parents' pizza place", "parents"], ["I work at my parents store", "parents"],
    ["My mom lets me help at my dad's shop", "parents"], ["Ayudo a mis papás en su restaurante", "parents"], ["Trabajo en la tienda de mis papas", "parents"],
    ["I babysit for the Smiths", "babysitting"], ["I babysit for Mrs. Lee on Fridays", "babysitting"], ["I babysit in my building", "babysitting"], ["I babysit at Jake's house for two kids", "babysitting"],
    ["Soy niñera los fines de semana", "babysitting"], ["Cuido a mi hermanito", "babysitting"], ["I deliver the Sunday paper", "newspapers"], ["Reparto periódicos antes de la escuela", "newspapers"],
    ["im 13 and i help at my moms store on saturdays from 9 to 2 and she pays me 10 dollars an hour. is that ok", "parents"], ["i babysit my little cousins every friday night until 11 pm, is that legal?", "babysitting"],
    ["I stock shelves at my mom and dad's grocery store after school, 3 hours a day", "parents"], ["Tengo 13 años y ayudo en el restaurante de mi mamá los sábados, de 10 a 2", "parents"],
    ["I work on my uncle’s farm", "farm"], ["Trabajo en el campo", "farm"],
  ])("%s → %s", (s, want) => expect(job(s)).toBe(want));
  test("no pattern is slow on long text", () => {
    const t0 = performance.now();
    for (const w of ["I babysit ", "my parents' ", "at my mom's own big ", "my parents own a ", "cuido a ", "aaaa "]) job(w.repeat(150).slice(0, 1200));
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
