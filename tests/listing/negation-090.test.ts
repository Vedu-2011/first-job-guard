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
  ])("%s → Looks OK", (ad) => {
    const r = run(ad + HOURS);
    expect(r.facts.tasks).not.toContain("driving");
    expect(r.items).toEqual([]);
    expect(r.verdict).toBe("ok");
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
    expect(r.items.map((i) => i.rule_id)).toContain("listing.no_hours");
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
