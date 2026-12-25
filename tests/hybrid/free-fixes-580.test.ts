// Job 580, F2 (the story gives no day) and F5 (13 or younger, no hours). Written before the fixes. Made-up teens, no AI.
import { describe, expect, test } from "vitest";
import { nothingToCheck, onlyAgeToCheck } from "@/lib/hybrid/storyFacts";
import type { StoryRead, StoryShift } from "@/lib/hybrid/schema";
import { tierCounts, verifyStory } from "@/lib/hybrid/verify";
import { checkShifts } from "@/lib/rules/checkShifts";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Profile } from "@/lib/schema";

const read = (x: Partial<StoryRead> = {}): StoryRead => ({
  readable: true, age: null, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact",
  week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], ...x,
});
const sh = (o: Partial<StoryShift>): StoryShift => ({
  weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o,
});
const P = (age_band: Profile["age_band"], state = "", school = true) => ({ age_band, state, school_in_session: school }) as Profile;
const breaks = (p: Profile, r: StoryRead, story?: string) => {
  const out = verifyStory(p, r, story);
  return [...out.verified, ...out.codeFound].filter((f) => f.verdict === "may_break");
};
const places = (p: (st: string) => Profile, r: StoryRead) => STATE_CODES.filter((st) => breaks(p(st), r).length > 0);
const teen = (st: string) => P("14-15", st);

describe("F2: no day given, and every kind of day breaks a rule", () => {
  test("9 hours at 14-15 may break a rule in all 51 places, with or without an AI proposal", () => {
    expect(places(teen, read({ shifts: [sh({ hours: 9 })] }))).toEqual([...STATE_CODES]);
    const r = verifyStory(P("14-15"), read({ shifts: [sh({ hours: 9 })], proposals: [{ rule_id: "US.14-15.hours.day.school_day", relied_on: "9 hours" }] }));
    expect(r.verified).toHaveLength(1);
    expect(r.codeFound).toEqual([]);
    expect(r.ask).toEqual([]);
  });
  test("until 10 PM at 14-15 may break a rule in all 51 places", () => {
    expect(places(teen, read({ shifts: [sh({ end: "22:00" })] }))).toEqual([...STATE_CODES]);
  });
  test("starting at 4 AM at 14-15 may break a rule in all 51 places", () => {
    expect(places(teen, read({ shifts: [sh({ start: "04:00" })] }))).toEqual([...STATE_CODES]);
  });
  test("one finding that names both limits and never makes up a date", () => {
    const [f, ...more] = breaks(P("14-15"), read({ shifts: [sh({ hours: 9 })] }));
    expect(more).toEqual([]);
    expect(f.plain_words).toBe("You worked 9 hours in one day. The limit is 3 on a school day and 8 on other days.");
    expect(f.plain_words_es).toBe("Trabajaste 9 horas en un día. El límite es 3 en un día de clases y 8 en otros días.");
    expect(f.evidence).toMatchObject({ kind: "daily_hours", actual: 9, limit: 8 });
    expect(f.evidence.date).toBeUndefined();
    const [g] = breaks(P("14-15"), read({ shifts: [sh({ end: "22:00" })] }));
    expect(g.plain_words).toBe("You worked until 10:00 PM. The latest allowed is 7:00 PM in the school year and 9:00 PM in the summer.");
    expect(g.plain_words_es).toBe("Trabajaste hasta las 10:00 p. m. Se permite hasta las 7:00 p. m. en el año escolar y hasta las 9:00 p. m. en el verano.");
    expect(g.evidence.date).toBeUndefined();
  });
  test("'more than 8 hours' is said back that way, not as 8.02 hours", () => {
    const [f] = breaks(P("14-15"), read({ shifts: [sh({ hours: 8, hours_q: "more_than" })] }));
    expect(f.plain_words).toMatch(/^You worked more than 8 hours in one day\./);
    expect(f.plain_words_es).toMatch(/^Trabajaste más de 8 horas en un día\./);
  });
  test("the story says it was the school year: until 8:30 PM may break a rule in all 51 places", () => {
    expect(places(teen, read({ school_in_session: true, shifts: [sh({ end: "20:30" })] }))).toEqual([...STATE_CODES]);
  });
});

describe("F2: some kind of day is legal, so it asks", () => {
  test("5 hours at 14-15, no day: asks 'Was it a school day?', even when the AI proposed nothing", () => {
    for (const st of STATE_CODES) {
      const r = verifyStory(teen(st), read({ shifts: [sh({ hours: 5 })] }));
      expect(tierCounts(r).may_break, st).toBe(0);
      expect(r.ask.map((a) => a.question), st).toContain("Was it a school day?");
      expect(r.ask.map((a) => a.question_es), st).toContain("¿Fue un día de clases?");
      expect(r.cleared, st).toEqual([]);
    }
  });
  test("until 8:30 PM at 14-15, no day and no season: asks, never 'may break' (fine in summer in all 51 places)", () => {
    for (const st of STATE_CODES) {
      const r = verifyStory(teen(st), read({ shifts: [sh({ end: "20:30" })] }));
      expect(tierCounts(r).may_break, st).toBe(0);
      expect(r.ask.length, st).toBe(1);
      expect(r.ask[0].question, st).toMatch(/summer/);
      expect(r.ask[0].question_es, st).toMatch(/verano/);
    }
  });
  test("one card per rule, even when the AI proposed the same rule or two shifts raise it", () => {
    const r = verifyStory(P("14-15"), read({ shifts: [sh({ hours: 5 }), sh({ hours: 6 })], proposals: [{ rule_id: "US.14-15.hours.day.school_day", relied_on: "5 hours" }] }));
    expect(r.ask.map((a) => a.rule_id)).toEqual(["US.14-15.hours.day.school_day"]);
    expect(r.ask[0].relied_on).toBe("5 hours");
  });
  test("16-17 in Kentucky and New Jersey: a 9-hour day is legal in summer, so it only asks", () => {
    for (const st of ["KY", "NJ"]) {
      const r = verifyStory(P("16-17", st), read({ shifts: [sh({ hours: 9 })] }));
      expect(tierCounts(r).may_break, st).toBe(0);
      expect(r.ask.length, st).toBe(1);
    }
  });
});

describe("F2: legal shifts with no day stay quiet", () => {
  const quiet = (p: Profile, r: StoryRead, why: string) => {
    const out = verifyStory(p, r);
    expect(tierCounts(out).may_break, why).toBe(0);
    expect(out.ask, why).toEqual([]);
  };
  test("summer, 14-15: 8 hours, or until 8:30 PM, or 9 to 4 (the story or the profile says school is out)", () => {
    for (const st of STATE_CODES) for (const o of [{ hours: 7 }, { end: "20:30" }, { start: "09:00", end: "16:00" }]) {
      quiet(teen(st), read({ school_in_session: false, shifts: [sh(o)] }), `${st} story ${JSON.stringify(o)}`);
      quiet(P("14-15", st, false), read({ shifts: [sh(o)] }), `${st} profile ${JSON.stringify(o)}`);
    }
    quiet(P("14-15"), read({ school_in_session: false, shifts: [sh({ hours: 8 })] }), "8 hours");
  });
  test("not a school day, 14-15: 8 hours is fine under federal rules", () => quiet(P("14-15"), read({ shifts: [sh({ hours: 8, school_day: false })] }), "8 hours"));
  test("not a school day, no season, until 8:30 PM: asks about summer, never 'may break'", () => {
    for (const st of STATE_CODES) {
      const r = verifyStory(teen(st), read({ shifts: [sh({ end: "20:30", school_day: false })] }));
      expect(tierCounts(r).may_break, st).toBe(0);
      expect(r.ask.map((a) => a.question).join(" "), st).toMatch(/summer/);
    }
  });
  test("exactly 3 hours, or 4 to 6 PM: fine on any day under federal rules", () => {
    quiet(P("14-15"), read({ shifts: [sh({ hours: 3 })] }), "3 hours");
    quiet(P("14-15"), read({ shifts: [sh({ start: "16:00", end: "18:00" })] }), "4 to 6");
  });
  test("16-17 in Texas: 9 hours, or until 11 PM", () => {
    quiet(P("16-17", "TX"), read({ shifts: [sh({ hours: 9 })] }), "9 hours");
    quiet(P("16-17", "TX"), read({ shifts: [sh({ end: "23:00" })] }), "until 11");
  });
});

describe("F2: a flag means a school day, a weekend and a summer day all break the same kind of rule", () => {
  const DAYS = [["2027-01-11", true], ["2027-01-16", true], ["2027-07-13", false]] as const;
  const kindsOn = (band: Profile["age_band"], st: string, start: string, end: string, kind: string) =>
    DAYS.map(([date, school]) => checkShifts(P(band, st, school), [{ id: "x", date, start, end, tasks: [] }]).findings
      .some((f) => f.verdict === "may_break" && f.evidence.kind === kind));
  for (const band of ["14-15", "16-17"] as const) {
    test(`${band}: every place, 2 to 13 hours and ends from 6 PM to 1 AM`, { timeout: 120_000 }, () => {
      const wrong: string[] = [];
      for (const st of STATE_CODES) {
        for (let h = 2; h <= 13; h++) {
          const on = kindsOn(band, st, "08:00", `${String(8 + h).padStart(2, "0")}:00`, "daily_hours");
          const r = verifyStory(P(band, st), read({ shifts: [sh({ hours: h })] }));
          const flag = [...r.verified, ...r.codeFound].some((f) => f.verdict === "may_break" && f.evidence.kind === "daily_hours");
          if (flag !== on.every(Boolean)) wrong.push(`${st} ${h}h flag=${flag} days=${on}`);
          if (on.some(Boolean) && !on.every(Boolean) && !r.ask.length) wrong.push(`${st} ${h}h silent`);
        }
        for (const end of ["18:00", "19:30", "21:30", "22:30", "23:30", "01:00"]) {
          const on = kindsOn(band, st, "17:00", end, "time_window");
          const r = verifyStory(P(band, st), read({ shifts: [sh({ start: "17:00", end })] }));
          const flag = [...r.verified, ...r.codeFound].some((f) => f.verdict === "may_break" && f.evidence.kind === "time_window");
          if (flag !== on.every(Boolean)) wrong.push(`${st} until ${end} flag=${flag} days=${on}`);
          if (on.some(Boolean) && !on.every(Boolean) && !r.ask.length) wrong.push(`${st} until ${end} silent`);
        }
      }
      expect(wrong).toEqual([]);
    });
  }
});

describe("F5: 13 or younger, no hours given", () => {
  const kid = P("under-14");
  test("'I'm 13 and I work at a rink': says the rule with its exceptions, and asks for the hours", () => {
    const r = read({ age: 13, other_tasks: ["work at a rink"] });
    expect(nothingToCheck(r)).toBe(true);
    expect(onlyAgeToCheck(r, "under-14")).toBe(true);
    const out = verifyStory(kid, r, "I'm 13 and I work at a rink");
    expect(out.codeFound.map((f) => [f.rule_id, f.verdict])).toEqual([["US.min_age.14", "may_break"]]);
    expect(out.codeFound[0].why).toMatch(/newspapers.*babysitting.*parents/);
    expect(out.askHours).toBe(true);
  });
  test("a store job at 12 may break the rule, hours or not", () => {
    const some = verifyStory(kid, read({ age: 12, tasks: ["cashier"], shifts: [sh({ weekday: "sat", start: "10:00", end: "14:00" })] }), "I'm 12 and I run the register at a shop on Saturdays, 10 to 2");
    expect(some.codeFound.map((f) => f.rule_id)).toContain("US.min_age.14");
    expect(some.askHours).toBe(false);
    expect(breaks(kid, read({ age: 12, tasks: ["cashier"] }), "I'm 12 and I run the register at a shop")).toHaveLength(1);
  });
  test.each([
    ["I'm 13 and I babysit for my neighbors", ["babysitting"]],
    ["I'm 13. I deliver newspapers before school", ["delivering newspapers"]],
    ["I have a paper route", []],
    ["I'm 12 and I help at my parents' store", ["helping in parents' store"]],
    ["I work at my mom's shop after school", ["work at mom's shop"]],
    ["I'm 13 and I act in a TV commercial", ["acting in a commercial"]],
    ["Tengo 13 años y cuido niños los sábados", ["cuidar niños"]],
    ["Reparto periódicos antes de la escuela", ["repartir periódicos"]],
    ["Tengo 12 años y ayudo en la tienda de mis papás", ["ayudar en la tienda de sus papás"]],
  ])("a job the exceptions allow is not flagged: %s", (story, other_tasks) => {
    const out = verifyStory(kid, read({ age: 13, other_tasks }), story);
    expect(tierCounts(out).may_break).toBe(0);
    expect(out.allowedYoung?.source_url).toMatch(/^https:\/\//);
    expect(out.askHours).toBe(false);
  });
  test("farm work is 'can't tell', because only some of it is allowed", () => {
    const out = verifyStory(kid, read({ age: 13, other_tasks: ["picking berries on a farm"] }), "I'm 13 and I pick berries on a farm");
    expect(tierCounts(out)).toMatchObject({ may_break: 0, cant_tell: 1 });
  });
  test.each([
    ["I babysit sometimes, but I also work at a rink", ["babysitting", "work at a rink"]],
    ["I'm 13 and my mom's friend's store has me stock shelves", ["stocking at a store"]],
    ["I'm 13 and I work at my uncle's restaurant", ["work at uncle's restaurant"]],
    ["I sell newspapers and snacks at a store", ["selling at a store"]],
    ["I wash dishes at a farm-to-table restaurant", ["washing dishes"]],
    ["I don't babysit. I work at a car wash", ["work at a car wash"]],
    ["My dad got me a job at a store", ["work at a store"]],
  ])("another job next to an allowed one, or a look-alike, is still flagged: %s", (story, other_tasks) => {
    expect(breaks(kid, read({ age: 13, other_tasks }), story).map((f) => f.rule_id)).toEqual(["US.min_age.14"]);
  });
  test("an allowed job with a dangerous task is still flagged for the task", () => {
    expect(breaks(kid, read({ age: 13, tasks: ["forklift"], other_tasks: ["parents' store"] }), "I drive the forklift at my parents' store").length).toBeGreaterThan(0);
  });
  test("a story age of 13 gets past the 'nothing read' screen; older teens with nothing to check do not", () => {
    expect(onlyAgeToCheck(read({ age: 13 }), "14-15")).toBe(true);
    expect(onlyAgeToCheck(read({ age: 15 }), "14-15")).toBe(false);
    expect(onlyAgeToCheck(read({ tasks: ["cashier"] }), "under-14")).toBe(false);
  });
});
