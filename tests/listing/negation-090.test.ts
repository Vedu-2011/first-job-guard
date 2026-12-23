import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { Profile } from "@/lib/schema";
import { readListing } from "@/lib/listing/read";
import { checkListing } from "@/lib/listing/check";
import { decodeCheck, encodeCheck } from "@/lib/listing/share";
import { buildQuestions } from "@/lib/listing/questions";

const P = (age_band: Profile["age_band"], state: string, school_in_session = true): Profile => ({ age_band, state, school_in_session });
const HOURS = " Saturday 10am-2pm, 8 hours per week.";
const run = (text: string, p = P("16-17", "TX")) => checkListing(readListing(text), p);

describe("N1: tasks the ad rules out are not flagged", () => {
  test.each([
    "Server assistant. This job does not involve driving or using a forklift.",
    "Cashier. Applicants under 18 may not operate the meat slicer.",
    "Cashier. Minors may not use the baler or the meat slicer.",
    "Cashier. You will not drive, use the slicer, or climb ladders.",
    "Cashier. No driving.",
    "Cashier. No driving, forklifts, or roofing.",
    "Cashier. This is not a driving job.",
    "Cashier. Driving is not required.",
    "Cashier. Forklift use isn't part of this job.",
    "Cashier. You won’t operate a forklift.",
    "Cashier. No one under 18 may operate the slicer.",
    "Cashier. You may not use the slicer until you turn 18.",
    "Cashier. Employees can't use the slicer if they are under 18.",
    "Cashier. You will not have to drive.", "Cashier. Under 18 may not operate the slicer.", "Cashier. No slicers: this is a counter job.",
  ])("%s → softened: no flag, but a question, never a silent OK", (ad) => {
    const r = run(ad + HOURS);
    expect(r.facts.tasks.filter((k) => k !== "cashier")).toEqual([]);
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.map((i) => i.rule_id).filter((id) => id !== "listing.ruled_out_tasks" && id !== "listing.adult_tasks")).toEqual([]);
    expect(run(ad + HOURS, P("18+", "TX")).verdict).toBe("ok");
  });
  test("the message asks the employer, and the draft link keeps the ruled-out task", () => {
    const r = run("Cashier. This job does not involve driving." + HOURS);
    expect(r.facts.ruled_out_tasks).toEqual(["driving"]);
    expect(r.items[0].text.en).toMatch(/^The listing seems to say this is not part of the job: driv/);
    expect(buildQuestions(r, P("16-17", "TX"), "en")).toContain("Is that right?");
    expect(buildQuestions(r, P("16-17", "TX"), "es")).toContain("¿Es así?");
    const back = decodeCheck(encodeCheck({ profile: P("16-17", "TX"), facts: r.facts, lang: "en" }), "en");
    expect(back && checkListing(back.facts, back.profile).items).toEqual(r.items);
  });

  test("'must be 18 to use the baler or drive' is softened: can't tell, with a question, and not a job-wide age", () => {
    const r = run("Grocery clerk. Employees must be 18 to use the baler or drive." + HOURS);
    expect(r.facts.tasks).toEqual([]);
    expect(r.facts.adult_tasks.sort()).toEqual(["baler_compactor", "driving"]);
    expect(r.facts.min_age).toBeNull();
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.map((i) => i.rule_id)).toEqual(["listing.adult_tasks"]);
    for (const lang of ["en", "es"] as const) expect(buildQuestions(r, P("16-17", "TX"), lang)).toMatch(/18/);
    expect(checkListing(r.facts, P("18+", "TX")).items).toEqual([]);
    expect(decodeCheck(encodeCheck({ profile: P("16-17", "TX"), facts: r.facts, lang: "en" }), "en")?.facts.adult_tasks.sort()).toEqual(["baler_compactor", "driving"]);
  });
});

describe("N1 the other way: a real task is never dropped", () => {
  test.each([
    ["You will not only drive but also stock shelves.", "driving"],
    ["No experience needed to operate the forklift.", "forklift"],
    ["No experience? No problem. Operate the forklift daily.", "forklift"],
    ["Experience required? No\nForklift operator", "forklift"],
    ["You may not use the slicer without training.", "food_slicer"],
    ["Must not be afraid of ladders.", "ladder"],
    ["If you don't drive, please don't apply.", "driving"],
    ["Applicants who cannot drive need not apply.", "driving"],
    ["Does not require a license to operate the forklift.", "forklift"],
    ["This job does not involve cooking but you will drive the van.", "driving"],
    ["No nights, drive our van.", "driving"],
    ["No weekends. Drive our van.", "driving"],
    ["You will not drive alone.", "driving"],
    ["No driving, operate the slicer or baler.", "food_slicer"],
    ["No driving. Clean the meat slicer every night.", "food_slicer"],
    ["Must be 18 to apply. Operate the forklift.", "forklift"],
    ["Must be 16 to drive our carts.", "driving"],
    ["Employees under 16 may not operate the slicer.", "food_slicer"],
    ["Drive our van. Must be 18 to drive.", "driving"],
    ["You will not be bored driving our van.", "driving"],
    ["Don't miss out: driving jobs open now.", "driving"],
  ])("%s keeps %s", (ad, task) => {
    expect(readListing(ad + HOURS).tasks).toContain(task);
    expect(run(ad + HOURS, P("14-15", "TX")).verdict).not.toBe("ok");
  });
  // From the job 090 review: each of these was once dropped to "Looks OK".
  test.each([
    "No car needed to drive for us.", "No interview needed for roofing crew.", "No résumé needed for roofing helper.",
    "No drug test for forklift operators.", "No lifting for the forklift operator.",
    "Never operate the forklift faster than 5 mph.", "Never use the slicer with bare hands.",
    "You will not operate the slicer in your first week.", "Driving is not required for the first month.",
    "No highway driving.", "No interstate driving, local deliveries.",
    "We do not have a forklift operator, so you will run it.", "We don't have enough forklift drivers.",
    "No roofing job too big or small!", "This is not a seasonal roofing job.",
    "You don't need to know how to use a slicer.", "You don't need a car to drive for us.",
    "You must not have a criminal record for driving our van.", "Drivers are not required to load trucks.",
    "Tools for roofing are not included.",
    "No se requiere experiencia para operar el forklift.", "No necesitas experiencia para usar el slicer.",
    "No importa si nunca has usado el forklift.", "No tengas miedo al roofing.", "No esperes más y trabaja en roofing.",
    "You don't have to be 18 to operate the forklift.", "No need to be 18 to use the baler.", "Do not need to be 18+ to drive.",
    "Must be 18 to drive or have parent permission.", "Must be 18 to operate the forklift or 16 with training.",
    "You will not drive, at first.", "No driving? Not a deal: forklift work.", "Driving is not required but preferred.",
    "Can't drive? You can't drive the forklift? We teach you.", "No forklift, no problem, we train you.",
    "You will not drive, except on Fridays.", "No driving (except on weekends).", "You will not operate the slicer daily.",
    "18+ may operate the forklift and minors can too.", "Must be 18 to use the slicer, but teens can use it too.",
    "Must be 18 to use the slicer. Teens can use it with a manager.", "Must be 18 to operate the forklift, but 16 year olds can with training.",
    "Must be 18 to operate the forklift, though 16 is fine too.", "Must be 18 to operate the forklift, but we can waive that.",
    "Must be 18 to use the slicer (we make exceptions).",
    "You will drive in our truck.", "Driving in the city every day.", "Must enjoy driving in our delivery van.", "Pizza delivery, driving in your own car.",
    "You will not be required to drive in your first month.",
    "You will not clean the slicer. You will run it.", "Forklift not required and you will be trained on it.", "You will not drive. Except on weekends.",
    "No driving required. Unless we are short staffed.", "You will not operate the slicer. After 30 days you will.", "Driving is not part of the job, it is the job.",
    "Never drive the forklift.", "Do you have to be 18 to drive? Nope.", "You will not drive but you may later.",
  ])("%s is still flagged", (ad) => {
    const r = run(ad + HOURS);
    expect(r.facts.ruled_out_tasks).toEqual([]);
    expect(r.facts.adult_tasks).toEqual([]);
    expect(r.verdict).toBe("may_break");
  });
  test("'you don't have to be 18' asks for no age", () => {
    expect(readListing("You don't have to be 18 to operate the forklift.").min_age).toBeNull();
    expect(readListing("No need to be 18 to apply.").min_age).toBeNull();
  });
  test.each(["Operador de montacargas, techos y demolición.", "Manejar la camioneta y limpiar la rebanadora de carne.", "Chofer de reparto.", "Operario de grúa.", "Techado y construcción.", "Trabajador de construcción.", "Se solicitan choferes y albañiles.", "OPERADOR DE MONTACARGAS."])("Spanish ad %s is never Looks OK", (ad) => {
    const r = run(ad + HOURS);
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.map((i) => i.rule_id)).toContain("listing.spanish");
  });
  test.each([
    "Cashier in Los Angeles, near La Brea. Se habla español. El Pollo Loco.", "Cashier at Puesto in La Jolla.", "Sierra Nevada resort gift shop cashier.",
    "Hostess at La Parrilla Mexican Restaurant.", "Cashier, Santo Domingo Pueblo gift shop.",
    "Counter help: tacos al pastor, pico de gallo, chips con queso and tortas a la plancha.",
  ])("English ad %s is not called Spanish", (ad) => {
    expect(readListing(ad).spanish).toBe(false);
  });
  test("a drive-in or drive-thru is a place, not driving", () => {
    for (const ad of ["Carhop at a drive-in.", "Drive in theater cashier.", "Work the drive-thru window.", "Drive through cashier."]) expect(readListing(ad).tasks).not.toContain("driving");
  });
  test("an ad that asks for 16 next to an 18-only task is still softened", () => {
    expect(readListing("Must be 18 to operate the slicer. Must be 16 to apply.")).toMatchObject({ tasks: [], adult_tasks: ["food_slicer"], min_age: 16 });
  });
  test("a very long ad is read quickly", () => {
    for (const w of ["no driving ", "no driving, ", "must be 18 to drive or ", "30 hours a week in summer and "]) {
      const t0 = performance.now();
      readListing(w.repeat(2000));
      expect(performance.now() - t0).toBeLessThan(2000);
    }
  });
  test("a job-wide age is still read", () => {
    expect(readListing("Must be 18 to apply.").min_age).toBe(18);
    expect(readListing("Must be at least 18 years old.").min_age).toBe(18);
    expect(readListing("Must be 18 or older to work here and operate the slicer.").min_age).toBe(18);
  });
});

describe("N8: weekly hours tied to a season", () => {
  const ad = "Cashier, Saturday 10am-2pm. 40 hrs/wk in summer, 15 hrs/wk in school year.";
  test("school in session uses 15, summer uses 40", () => {
    expect(readListing(ad)).toMatchObject({ weekly_hours: null, weekly_summer: 40, weekly_school: 15 });
    expect(run(ad, P("14-15", "TX")).items.filter((i) => i.topic === "week")).toEqual([]);
    expect(run(ad, P("14-15", "TX", false)).items.filter((i) => i.topic === "week")).toEqual([]);
    expect(run(ad.replace("15 hrs", "25 hrs"), P("14-15", "TX")).items.find((i) => i.topic === "week")?.fact).toMatchObject({ actual: 25, limit: 18 });
  });
  test("other word orders", () => {
    expect(readListing("During the school year: 12 hours per week. Summer: 35 hours per week.")).toMatchObject({ weekly_summer: 35, weekly_school: 12 });
    expect(readListing("Up to 30 hours in the summer and up to 15 hours during school.")).toMatchObject({ weekly_summer: 30, weekly_school: 15 });
    expect(readListing("20-25 hours a week")).toMatchObject({ weekly_hours: 25, weekly_summer: null, weekly_school: null });
  });
  test("a summer-only number says nothing about a school week: can't tell", () => {
    const r = run("Cashier. 40 hours per week in summer.", P("14-15", "TX"));
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.map((i) => i.rule_id)).toEqual(expect.arrayContaining(["listing.no_hours", "listing.other_season"]));
    expect(run("Cashier, Saturday 10am-2pm. 40 hours per week in summer.", P("14-15", "TX")).verdict).toBe("cant_tell");
  });
  test.each([
    "30 hours per week year-round including summer.", "30 hours per week in summer and during the school year.",
    "Summer hire 30 hours per week, continues in fall.", "Not a summer job: 30 hours per week.", "Work after summer 30 hours per week.",
    "In summer, 30 hours per week and the same in fall.",
    "During the school year and summer, 30 hours per week.", "School year and summer: 30 hours per week.", "School year / summer: 30 hours per week.",
    "Hiring for school year and summer, 30 hours per week.", "Summer: 30 hours per week, and the school year too.",
    "In summer, 30 hours per week, and in the school year.", "Summer, 30 hours per week, more during the school year.",
    "30 hours per week in summer, all year really.", "All year, summer, 30 hours per week.", "Weekends and summer, 30 hours per week.",
    "30 hrs. per week.", "30h/week.", "30 hours in a week.", "30 hours of work per week.", "30 weekly hours.", "Weekly hours: 30.", "Thirty hours per week.",
  ])("%s counts for a school week too", (h) => {
    expect(readListing(h)).toMatchObject({ weekly_hours: 30, weekly_summer: null });
    expect(run(`Cashier. ${h} Saturday 10am-2pm.`, P("14-15", "TX")).verdict).toBe("may_break");
  });
  test("100 hours a week is not ignored", () => {
    expect(run("Cashier. Saturday 10am-2pm. 100 hours per week.", P("14-15", "TX")).verdict).toBe("may_break");
  });
  test("one number for both seasons counts in summer too", () => {
    expect(run("Cashier. Saturday 10am-2pm. During the school year, 45 hours per week, and summer.", P("14-15", "TX", false)).verdict).toBe("may_break");
  });
  test.each([
    "40 hours per week in summer! 15 hours per week during the school year!", "40 hours per week in the summer (June-August). 15 hours per week in the school year.",
    "40 hours per week in summer, 15 hours per week in fall.",
  ])("%s: each number stays in its season", (h) => {
    expect(readListing(h)).toMatchObject({ weekly_hours: null, weekly_summer: 40, weekly_school: 15 });
  });
  test.each(["40 hours per week this summer.", "Up to 40 hours per week in summer\nIncludes free meals"])("%s is summer only", (h) => {
    expect(readListing(h)).toMatchObject({ weekly_hours: null, weekly_summer: 40 });
  });
  test.each(["when school is out", "when school is not in session", "when not in school"])("hours %s are summer hours", (w) => {
    expect(readListing(`45 hours a week ${w}.`)).toMatchObject({ weekly_summer: 45, weekly_school: null, weekly_hours: null });
    expect(run(`Cashier. Saturday 10am-2pm. 45 hours a week ${w}.`, P("14-15", "TX", false)).verdict).toBe("may_break");
    expect(run(`Cashier. Saturday 10am-2pm. 45 hours a week ${w}.`, P("14-15", "TX")).verdict).toBe("cant_tell");
  });
  test("the draft link carries both numbers", () => {
    const f = readListing(ad);
    expect(decodeCheck(encodeCheck({ profile: P("14-15", "TX"), facts: f, lang: "en" }), "en")?.facts).toMatchObject({ weekly_hours: null, weekly_summer: 40, weekly_school: 15 });
  });
});

test("hours exactly at the weekly limit are fine; one more hour is not", () => {
  const week = (n: number, school: boolean) => run(`Cashier, Saturday 10am-2pm, ${n} hours per week.`, P("14-15", "TX", school)).items.filter((i) => i.topic === "week").length;
  expect([week(18, true), week(19, true), week(40, false), week(41, false)]).toEqual([0, 1, 0, 1]);
});

test("N9: roofing at 14-15 quotes the building line of the rule, not the warehouse one", () => {
  const items = run("Roofing helper." + HOURS, P("14-15", "TX")).items.filter((i) => i.topic === "task");
  expect(items.length).toBeGreaterThan(0);
  expect(items.map((i) => i.quote).join()).not.toMatch(/warehous/i);
  expect(items.map((i) => i.quote)).toContain("Construction (including demolition and repair);");
});

test("N9: the popup names a source only when there is one, in the picked language", () => {
  const src = readFileSync("extension/src/popup.ts", "utf8");
  expect(src).toContain("translateCite(cite, lang)");
  expect(src).not.toContain("${S[lang].source}: ${i.cite}");
});
