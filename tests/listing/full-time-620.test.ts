import { describe, expect, test } from "vitest";
import type { Profile } from "@/lib/schema";
import { readFullTime, readListing } from "@/lib/listing/read";
import { checkListing } from "@/lib/listing/check";
import { decodeCheck, encodeCheck } from "@/lib/listing/share";
import { buildQuestions } from "@/lib/listing/questions";

/** Job 620: "full-time" in the school year may break a rule at 14 or 15 only. Every line here is made up. */
const P = (age_band: Profile["age_band"], state = "", school_in_session = true): Profile => ({ age_band, state, school_in_session });
const check = (text: string, p: Profile) => checkListing(readListing(text), p);
const week = (text: string, p: Profile) => check(text, p).items.filter((i) => i.topic === "week");
const AD = "Cashier. This is a full-time position.";

describe("full-time at 14 or 15 in the school year", () => {
  test("may break a rule, says why, and shows the federal 18-hour rule", () => {
    const r = check(AD, P("14-15"));
    expect(r.verdict).toBe("may_break");
    const [i] = week(AD, P("14-15"));
    expect(i.rule_id).toBe("US.14-15.hours.week.school_week");
    expect(i.verdict).toBe("may_break");
    expect(i.text.en).toBe("The listing says full-time. That usually means 35 hours a week or more. At 14 or 15, the limit is 18 hours in a school week.");
    expect(i.text.es).toMatch(/tiempo completo.*35 horas.*18 horas en una semana con escuela/);
    expect(i.quote).toMatch(/18 hours in any 1 week/);
    expect(i.url).toMatch(/^https:\/\/www\.ecfr\.gov/);
    expect(r.items.some((x) => x.rule_id === "listing.late_words")).toBe(false);
  });

  test("a state with a lower limit shows its own number", () => {
    expect(week(AD, P("14-15", "FL"))[0].text.en).toContain("the limit is 15 hours");
  });

  test.each([
    ["16 or 17", P("16-17")], ["16 or 17 in New York", P("16-17", "NY")], ["14 or 15 in summer", P("14-15", "", false)], ["under 14", P("under-14")],
  ])("%s: stays can't tell for hours", (_, p) => {
    const r = check(AD, p);
    expect(week(AD, p)).toEqual([]);
    expect(r.items.find((i) => i.rule_id === "listing.late_words")?.verdict).toBe("cant_tell");
  });

  test("adults get no hours item", () => {
    expect(check(AD, P("18+")).items.some((i) => i.topic === "week" || i.topic === "late")).toBe(false);
  });

  test("closing shifts are still asked about", () => {
    const late = check("Cashier. Full-time position. Closing shifts.", P("14-15")).items.find((i) => i.rule_id === "listing.late_words");
    expect(late?.text.en).toContain("closing");
    expect(late?.text.en).not.toContain("full-time");
  });

  test("weekly hours in the ad win over the word", () => {
    expect(week("Cashier, full-time. Up to 15 hours a week.", P("14-15"))).toEqual([]);
    expect(check("Cashier, full-time. Up to 15 hours a week.", P("14-15")).verdict).toBe("cant_tell");
    expect(week("Cashier, full-time. 40 hours a week.", P("14-15"))[0].text.en).toContain("up to 40 hours a week");
  });

  test("the draft link and the question keep it", () => {
    const p = P("14-15");
    const back = decodeCheck(encodeCheck({ profile: p, facts: readListing(AD), lang: "en" }), "en")!;
    const r = checkListing(back.facts, back.profile);
    expect(r.verdict).toBe("may_break");
    expect(buildQuestions(r, p, "en")).toContain("While school is in session, could I work 18 hours a week or less?");
    expect(buildQuestions(r, p, "es")).toContain("¿podría trabajar 18 horas por semana o menos?");
  });
});

describe("when the ad plainly calls the job full-time", () => {
  test.each([
    "Cashier - Full Time - Elm Street", "Full Time Cashier", "Cashier (Full-Time)", "Food and Beverage /Full Time /On-Site", "Job type: Full-time",
    "This is a full time position that needs weekend shifts.", "We are hiring full-time team members.", "Cashier. Full-time.", "You will work full-time.",
    "Join us in a full-time role.", "Seeking a full-time cashier.", "No experience needed. Full-time.", "Full-time position with health benefits", "Cashier - Full-time\nSimilar jobs\nLine cook",
  ])("yes: %s", (t) => expect(readFullTime(t)).toBe(true));

  test.each([
    "Full-time or part-time", "Job type: Full-time, Part-time", "Two years of full-time paid experience", "Health benefits (for full-time employees)",
    "Full-time employees must have weekend availability", "This is not a full-time job", "This isn't a full-time job", "Summer job. Full-time.",
    "Full-time during school breaks", "Students may be employed full-time during their vacation", "Can become a full-time job",
    "Open to a full-time student", "Full-time available", "You can work full-time after you turn 18", "Weekend cashier",
    "Full-time experience in a store is a plus",
    // Found by the reviewer: each of these was read as a full-time job.
    "Cashier (Part/Full Time)", "Cashier (Part / Full-Time)", "Cashier, part or full-time", "Cashier, Full Time/PT", "Full-time, PT",
    "We are not hiring full-time", "You will not work full-time", "You won't be working full-time", "This is not considered a full-time position",
    "Our full-time chef will train you", "You report to a full-time manager", "Work alongside our full-time crew", "Is this a full-time job? No.",
    "We have a full-time manager on site.", "You will assist the full-time baker each morning.", "Full-time not required.", "Cashier, Full-time/pt",
    "Seeking full-time or weekend help", "Hiring full-time and weekend cashiers", "Job Types: Full-time, Internship", "Full-time or flexible hours", "Cashier\nJobs you might like\nLine cook - Full-time", "Cashier\nPeople also viewed\nLine cook - Full-time",
    "Benefits: Health insurance, full-time only", "Weekend cashier\nSimilar jobs\nLine cook - Full-time",
  ])("no: %s", (t) => expect(readFullTime(t)).toBe(false));
});
