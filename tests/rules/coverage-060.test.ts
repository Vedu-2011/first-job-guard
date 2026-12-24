import { describe, expect, test } from "vitest";
import { tasksFromWords } from "@/lib/rules/taskWords";
import { checkShifts } from "@/lib/rules/checkShifts";
import { checkPaystub } from "@/lib/rules/checkPaystub";
import { allRulesFor } from "@/lib/rules/live/engine";
import { getRules } from "@/lib/rules";
import { verifyStory } from "@/lib/hybrid/verify";
import type { StoryRead } from "@/lib/hybrid/schema";
import type { AgeBand, Task } from "@/lib/schema";

/* Job 060: new task words, new hazardous orders (3, 9, 13) and the "13 or younger" band. Made-up teens only. */
const profile = (age_band: AgeBand) => ({ age_band, state: "", school_in_session: false });
// A Saturday in summer, 10 AM to 2 PM: inside every hour rule, so only the task (or age) can fire.
const shift = (tasks: Task[]) => ({ id: "a", date: "2027-07-10", start: "10:00", end: "14:00", tasks });
const flagged = (band: AgeBand, tasks: Task[]) =>
  checkShifts(profile(band), [shift(tasks)]).findings.filter((f) => f.verdict === "may_break").map((f) => f.rule_id);

describe("task words reach the right tag", () => {
  test.each([
    ["operated a meat slicer in the deli", "food_slicer"],
    ["cleaned the dough sheeter", "dough_mixer"],
    ["used the meat grinder and the bone saw", "meat_grinder"],
    ["ran the wood chipper", "power_saw"],
    ["fed boards into a planer", "woodworking_machine"],
    ["helped on the punch press", "metal_machine"],
    ["rode the scissor lift", "crane_hoist"],
    ["drove a forklift", "forklift"],
    ["loaded the cardboard baler", "baler_compactor"],
    ["did roofing on houses", "roofing"],
    ["worked on demolition", "demolition"],
    ["dug a trench", "excavation"],
    ["stacked lumber at a sawmill", "logging_sawmill"],
    ["worked at a gravel pit", "mining"],
    ["sorted bricks at a brick factory", "brick_tile"],
    ["manually lowered the fries into the oil", "fryer_manual"],
    ["used the pizza ovens", "baking"],
  ])("%s -> %s", (words, tag) => {
    expect(tasksFromWords(words)).toContain(tag);
  });

  test("words that only look like a task do not match", () => {
    expect(tasksFromWords("worked the drive-thru window")).not.toContain("driving");
    expect(tasksFromWords("a friend of mine got me the job")).not.toContain("mining");
    expect(tasksFromWords("used the deep fryer")).toEqual(["cooking_grill_fryer"]);
    expect(tasksFromWords("")).toEqual([]);
  });
});

describe("new tasks fire their rule, with the law link", () => {
  test.each([
    ["16-17", "roofing", "US.under18.HO16.roofing"],
    ["16-17", "mining", "US.under18.HO9.mining_other_than_coal"],
    ["16-17", "mining", "US.under18.HO3.coal_mining"],
    ["16-17", "brick_tile", "US.under18.HO13.brick_tile_clay_products"],
    ["16-17", "dough_mixer", "US.under18.HO11.bakery_machines"],
    ["16-17", "meat_grinder", "US.under18.HO10.meat_slicer_or_meat_machines"],
    ["16-17", "power_saw", "US.under18.HO14.saws_and_cutting_discs"],
    ["16-17", "crane_hoist", "US.under18.HO7.forklift_crane_hoist"],
    ["16-17", "demolition", "US.under18.HO15.demolition"],
    ["16-17", "excavation", "US.under18.HO17.excavation_trenches"],
    ["16-17", "woodworking_machine", "US.under18.HO5.woodworking_machines"],
    ["16-17", "metal_machine", "US.under18.HO8.metal_forming_punching_shearing"],
    ["16-17", "logging_sawmill", "US.under18.HO4.forestry_logging_sawmill"],
    ["14-15", "fryer_manual", "US.14-15.banned.fryer_manual_broiler_rotisserie"],
    ["14-15", "dough_mixer", "US.14-15.banned.food_slicer_mixer"],
    ["14-15", "power_saw", "US.14-15.banned.power_machinery"],
  ] as const)("%s doing %s -> %s", (band, task, rule) => {
    expect(flagged(band, [task])).toContain(rule);
  });

  test("18 or older: no youth task rule fires", () => {
    expect(flagged("18+", ["roofing", "mining", "power_saw"])).toEqual([]);
  });

  test("the extra orders have an official link, a short quote and the date read, and show on the rules page", () => {
    const extra = allRulesFor("").filter((r) => /HO(3|9|13)\./.test(r.id));
    expect(extra.map((r) => r.id).sort()).toEqual([
      "US.under18.HO13.brick_tile_clay_products", "US.under18.HO3.coal_mining", "US.under18.HO9.mining_other_than_coal",
    ]);
    for (const r of extra) {
      expect(r.url).toMatch(/^https:\/\/www\.ecfr\.gov\/current\/title-29\/section-570\.(53|60|64)$/);
      expect(r.quote.split(/\s+/).length).toBeLessThanOrEqual(25);
      expect(r.read_on).toBe("2026-12-20");
    }
    const ids = getRules().rules.map((r) => r.id);
    expect(ids).toContain("US.under18.HO9.mining_other_than_coal");
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("13 or younger", () => {
  test("any job: the minimum-age note says may break, with the exceptions and the law link", () => {
    const r = checkShifts(profile("under-14"), [shift(["cashier"])]);
    expect(r.verdict).toBe("may_break");
    const note = r.notes.find((n) => n.rule_id === "US.min_age.14");
    expect(note?.verdict).toBe("may_break");
    expect(note?.why).toMatch(/newspapers/);
    expect(note?.why_es).toMatch(/periódicos/);
    expect(note?.source_url).toBe("https://www.ecfr.gov/current/title-29/section-570.2");
  });

  test("a hazardous task is flagged too; the 14-15 hour rules are not stretched to 13", () => {
    expect(flagged("under-14", ["roofing"])).toContain("US.under18.HO16.roofing");
    const late = checkShifts(profile("under-14"), [{ id: "b", date: "2027-07-10", start: "18:00", end: "22:00", tasks: [] }]);
    expect(late.findings.filter((f) => f.rule_id.startsWith("US.14-15"))).toEqual([]);
  });

  test("no shifts, no note", () => {
    expect(checkShifts(profile("under-14"), []).notes.find((n) => n.rule_id === "US.min_age.14")).toBeUndefined();
  });
});

describe("hybrid: other_tasks words reach the engine", () => {
  const read: StoryRead = {
    readable: true, age: 16, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact",
    week_is_school_week: null, tasks: [], other_tasks: ["roofing on a two-story house"],
    proposals: [{ rule_id: "US.under18.HO16.roofing", relied_on: "roofing on a two-story house" }],
  };
  test("a roofing story is verified by code, not just asked about", () => {
    const r = verifyStory(profile("16-17"), read);
    expect(r.verified.map((f) => f.rule_id)).toContain("US.under18.HO16.roofing");
    expect(r.ask).toEqual([]);
  });
});

describe("fryer without automatic basket", () => {
  test("maps to the manual fryer task", () => {
    expect(tasksFromWords("I used the fryer without an automatic basket")).toContain("fryer_manual");
  });
});

describe("task words: everyday phrases that are not the hazardous task (review fix)", () => {
  const none: Array<[string, string]> = [
    ["logging orders on the tablet", "logging_sawmill"], ["logging my hours", "logging_sawmill"],
    ["rotisserie chicken packing", "fryer_manual"], ["broiler chickens", "fryer_manual"],
    ["ice cream freezer", "freezer_meat_cooler"], ["stocking the freezer aisle", "freezer_meat_cooler"],
    ["drove to work", "driving"], ["my mom drives me", "driving"], ["driving range attendant", "driving"],
    ["driver's ed", "driving"], ["rooftop bar", "roofing"], ["data mining", "mining"],
  ];
  test.each(none)("%s is not %s", (text, tag) => {
    expect(tasksFromWords(text)).not.toContain(tag);
  });
  const hit: Array<[string, string]> = [
    ["logging crew", "logging_sawmill"], ["walk-in freezer", "freezer_meat_cooler"], ["I drive the delivery van", "driving"],
    ["roofing", "roofing"], ["coal mining", "mining"], ["put chickens on the rotisserie", "fryer_manual"],
  ];
  test.each(hit)("%s is still %s", (text, tag) => {
    expect(tasksFromWords(text)).toContain(tag);
  });
});

describe("13 or younger: review fixes", () => {
  const stub = { period_start: "2027-01-04", period_end: "2027-01-10", rate: 5, hours: 20, gross: 100, deductions: [], days_employed: 200 };
  test("a paystub still gets the minimum wage check (no age floor), same as at 14", () => {
    const young = checkPaystub(profile("under-14"), { ...stub, tips: "no" }, undefined);
    const fourteen = checkPaystub(profile("14-15"), { ...stub, tips: "no" }, undefined);
    expect(young.findings.some((f) => f.verdict === "may_break")).toBe(true);
    expect(young.findings.map((f) => [f.rule_id, f.verdict])).toEqual(fourteen.findings.map((f) => [f.rule_id, f.verdict]));
  });
  const read: StoryRead = {
    readable: true, age: 12, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact",
    week_is_school_week: null, tasks: ["cashier"], other_tasks: [], proposals: [],
  };
  test("story mode shows the 'most jobs start at 14' note", () => {
    const r = verifyStory(profile("under-14"), read);
    expect(r.codeFound.map((f) => f.rule_id)).toContain("US.min_age.14");
  });
  test("a story age of 12 fits '13 or younger'", () => {
    expect(verifyStory(profile("under-14"), read).ageMismatch).toBeNull();
    expect(verifyStory(profile("under-14"), { ...read, age: 15 }).ageMismatch).toBe(15);
  });
  test("older teens get no such note in story mode", () => {
    expect(verifyStory(profile("16-17"), { ...read, age: 16 }).codeFound.map((f) => f.rule_id)).not.toContain("US.min_age.14");
  });
});
