import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { Profile } from "@/lib/schema";
import { readListing, readRanges, readWeeklyHours, readMinAge, cleanListing } from "@/lib/listing/read";
import { checkListing, undate } from "@/lib/listing/check";
import { decodeCheck, encodeCheck } from "@/lib/listing/share";
import { fmtDate } from "@/lib/rules/format";
import { buildQuestions } from "@/lib/listing/questions";

/** The saved test listings as text, with block tags turned into line breaks (like a browser's innerText). */
const listing = (f: string) => readFileSync(`test-data/listings/${f}`, "utf8")
  .replace(/<style[\s\S]*?<\/style>/g, "")
  .replace(/<\/(li|p|h[1-6]|div|ul|section)>|<br\s*\/?>/gi, "\n")
  .replace(/<[^>]+>/g, " ");
const P = (age_band: Profile["age_band"], state: string, school_in_session = true): Profile => ({ age_band, state, school_in_session });

describe("readListing", () => {
  test("reads clock ranges in common job-ad formats", () => {
    expect(readRanges("Shifts 4pm-10pm").map((r) => [r.start, r.end])).toEqual([[960, 1320]]);
    expect(readRanges("4:00 PM – 11:30 PM").map((r) => [r.start, r.end])).toEqual([[960, 1410]]);
    expect(readRanges("16:00-22:00").map((r) => [r.start, r.end])).toEqual([[960, 1320]]);
    expect(readRanges("from 5 to 9 p.m.").map((r) => [r.start, r.end])).toEqual([[1020, 1260]]);
    expect(readRanges("noon to 8pm").map((r) => [r.start, r.end])).toEqual([[720, 1200]]);
    expect(readRanges("close 6pm-2am").map((r) => [r.start, r.end])).toEqual([[1080, 120]]);
  });

  test("skips numbers that are not clock times", () => {
    expect(readRanges("1-2 years of experience, $15-18 per hour, 3-5 days")).toEqual([]);
  });

  test("ties a time to weekdays or weekends from the same line", () => {
    const r = readRanges(cleanListing("Weekday shifts 4:00 PM - 7:00 PM\nSaturday shifts 9:00 AM - 3:00 PM\nShifts 3pm-9pm"));
    expect(r.map((x) => x.days)).toEqual(["weekday", "weekend", "any"]);
  });

  test("weekly hours and asked age", () => {
    expect(readWeeklyHours("20-25 hours a week")).toBe(25);
    expect(readWeeklyHours("Up to 15 hours per week")).toBe(15);
    expect(readWeeklyHours("no hours given")).toBeNull();
    expect(readMinAge("Must be at least 16 years old")).toBe(16);
    expect(readMinAge("Ages 14+ welcome")).toBe(14);
    expect(readMinAge("We have 25 years of history")).toBeNull();
  });

  test("ad phrases that only look like tasks don't raise alarms", () => {
    const f = readListing("Help drive sales and guest loyalty. Self-driven, reliable transportation. Register online today. Clean background check.");
    expect(f.tasks).toEqual([]);
  });
});

describe("checkListing on the three saved listings", () => {
  test("fine listing: 15, California, school in session → ok", () => {
    const r = checkListing(readListing(listing("fine-cashier.html")), P("14-15", "CA"));
    expect(r.verdict).toBe("ok");
    expect(r.items).toEqual([]);
    expect(r.facts.ranges.map((x) => x.days)).toEqual(["weekday", "weekend"]);
  });

  test("hazard listing: 16, Texas → may_break for slicer and baler, each with source and quote", () => {
    const r = checkListing(readListing(listing("hazard-deli.html")), P("16-17", "TX"));
    expect(r.verdict).toBe("may_break");
    const tasks = r.items.filter((i) => i.topic === "task" && i.verdict === "may_break");
    expect(tasks.flatMap((i) => i.tasks)).toEqual(expect.arrayContaining(["food_slicer", "baler_compactor"]));
    for (const i of tasks) {
      expect(i.url).toMatch(/^https:\/\/www\.ecfr\.gov\//);
      expect(i.quote).toBeTruthy();
      expect(i.text.es.length).toBeGreaterThan(10);
    }
    // 3pm-9pm is fine at 16 in Texas (no federal or Texas hour limits at 16-17).
    expect(r.items.some((i) => i.topic === "time")).toBe(false);
  });

  test("hazard listing at 14-15 in California adds the late-hour and weekly-hour limits", () => {
    const r = checkListing(readListing(listing("hazard-deli.html")), P("14-15", "CA"));
    expect(r.items.some((i) => i.topic === "time" && i.fact?.kind === "time_window")).toBe(true);
    expect(r.items.find((i) => i.topic === "week")?.fact).toMatchObject({ kind: "weekly_hours", actual: 25, limit: 18 });
    expect(r.asks_older).toBe(16);
  });

  test("vague listing → cant_tell", () => {
    const r = checkListing(readListing(listing("vague-team.html")), P("16-17", "TX"));
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.map((i) => i.topic)).toContain("vague");
  });

  test("closing shifts with no clock time → cant_tell for a teen", () => {
    const r = checkListing(readListing("Cashier. Must be able to work closing shifts and weekends."), P("16-17", "CA"));
    expect(r.items.map((i) => i.topic)).toContain("late");
    expect(r.verdict).toBe("cant_tell");
  });

  test("no state picked → the site's 'pick your state' note makes it cant_tell", () => {
    const r = checkListing(readListing(listing("fine-cashier.html")), P("16-17", ""));
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.some((i) => i.topic === "profile")).toBe(true);
  });

  test("18+ → nothing to flag in the youth rules", () => {
    const r = checkListing(readListing(listing("hazard-deli.html")), P("18+", "TX"));
    expect(r.verdict).toBe("ok");
  });

  test("dates in the engine's words become 'a school day' / 'a Saturday'", () => {
    expect(undate("Your shift on Tue, Jan 12 ends at 9:00 PM.", "2027-01-12", { en: "a school day", es: "un día de escuela" }, "en"))
      .toBe("Your shift on a school day ends at 9:00 PM.");
    // Job 710: "del mar, 12 ene" used to turn into "den un día de escuela".
    const es = undate(`Tu turno del ${fmtDate("2027-01-12", "es")} termina a las 21:00.`, "2027-01-12", { en: "a school day", es: "un día de escuela" }, "es");
    expect(es).toBe("Tu turno de un día de escuela termina a las 21:00.");
  });
});

describe("draft link + questions", () => {
  test("encode → decode keeps the facts and never carries listing text", () => {
    const facts = readListing(listing("hazard-deli.html"));
    const q = encodeCheck({ profile: P("16-17", "TX"), facts, lang: "en" });
    expect(q).not.toMatch(/Brightway|slice meats|Deli/i);
    expect(q).not.toMatch(/(^|&)j=/);
    const back = decodeCheck(q, "en");
    expect(back?.facts.tasks).toEqual(facts.tasks);
    expect(back?.facts.ranges.map((r) => [r.start, r.end, r.days])).toEqual(facts.ranges.map((r) => [r.start, r.end, r.days]));
    expect(back?.profile).toEqual(P("16-17", "TX"));
  });

  test("a hand-edited link can't break it", () => {
    expect(decodeCheck("a=99", "en")).toBeNull();
    const d = decodeCheck("a=16-17&s=tx&t=food_slicer,<script>,nope&r=900-1260-any,abc,9999-1-any&w=500&lw=closing|<b>hi</b>|buy now&u=7:00-9:30|<i>", "en");
    expect(d?.profile.state).toBe("TX");
    expect(d?.facts.tasks).toEqual(["food_slicer"]);
    expect(d?.facts.ranges).toHaveLength(1);
    expect(d?.facts.weekly_hours).toBeNull();
    expect(d?.facts.late_words).toEqual(["closing"]);
    expect(d?.facts.unclear_times).toEqual(["7:00-9:30"]);
  });

  test("questions name the task and the rule, in English and Spanish", () => {
    const r = checkListing(readListing(listing("hazard-deli.html")), P("16-17", "TX"));
    const en = buildQuestions(r, P("16-17", "TX"), "en", "Deli Clerk");
    expect(en).toContain("Deli Clerk");
    expect(en).toMatch(/food slicer/);
    expect(en).toMatch(/570\.|U\.S\. rule/);
    const es = buildQuestions(r, P("16-17", "TX"), "es", "Deli Clerk");
    expect(es).toContain("Tengo 16 o 17 años");
  });

  test("time questions use the limit", () => {
    const r = checkListing(readListing(listing("hazard-deli.html")), P("14-15", "CA"));
    const en = buildQuestions(r, P("14-15", "CA"), "en");
    expect(en).toMatch(/end by 7:00 PM/);
    expect(en).toMatch(/18 hours a week or less/);
  });
});

describe("review fixes: never a false 'Looks OK' (job 070 review)", () => {
  const verdict = (text: string, p = P("14-15", "CA")) => checkListing(readListing(text), p).verdict;
  test.each([
    "Cashier. Shifts 4pm-close on school nights.",
    "Cashier. Work until 11pm on weekdays.",
    "Cashier. Must work late, until midnight.",
    "Cashier. Shifts 7:00-9:30.",
    "Cashier. Hours 7a-3p or 3p-11p.",
    "Cashier. Shifts 1600-2300.",
    "Cashier. 40 hours weekly, full-time.",
    "Cashier. Full time position, Monday-Friday 9-5.",
    "Cashier needed. Friendly team!",
  ])("%s → not OK for a 14-year-old", (text) => {
    expect(verdict(text)).not.toBe("ok");
  });

  test("a range found does not hide closing words", () => {
    const r = checkListing(readListing("Cashier. Saturday 10am-2pm, plus closing shifts."), P("16-17", "TX"));
    expect(r.items.some((i) => i.rule_id === "listing.late_words")).toBe(true);
    expect(r.verdict).toBe("cant_tell");
  });

  test("times with no AM/PM are unclear, never guessed", () => {
    const f = readListing("Cashier. Shifts 7:00-9:30, also 10:00-2:00 Saturdays.");
    expect(f.ranges).toEqual([]);
    expect(f.unclear_times).toEqual(["7:00-9:30", "10:00-2:00"]);
    expect(readRanges("Shifts 16:00-22:00")).toHaveLength(1);
  });

  test("midnight and crossing ends pick the short forward reading", () => {
    expect(readRanges("Shifts 6pm-12").map((r) => [r.start, r.end])).toEqual([[1080, 0]]);
    expect(readRanges("Shifts 5pm-12:00").map((r) => [r.start, r.end])).toEqual([[1020, 0]]);
    expect(readRanges("Shifts 11-7am").map((r) => [r.start, r.end])).toEqual([[1380, 420]]);
    expect(readRanges("Shifts 7a-3p").map((r) => [r.start, r.end])).toEqual([[420, 900]]);
    expect(readRanges("Shifts 10-2pm").map((r) => [r.start, r.end])).toEqual([[600, 840]]);
  });

  test("each time takes the nearest day word, even across a comma", () => {
    const r = readRanges("Weekdays 4-9pm, Saturday 10am-6pm");
    expect(r.map((x) => x.days)).toEqual(["weekday", "weekend"]);
    expect(readRanges("Saturday, 9am-3pm").map((x) => x.days)).toEqual(["weekend"]);
  });

  test("interview and lunch times are not shifts", () => {
    expect(readRanges("Walk-in interviews 1-2 pm. Lunch 12-1pm.")).toEqual([]);
  });

  test("an adult is never told 'can't tell' only because hours are missing", () => {
    expect(verdict("Cashier needed. Friendly team!", P("18+", "CA"))).toBe("ok");
  });

  test("the three saved listings keep their verdicts", () => {
    expect(checkListing(readListing(listing("fine-cashier.html")), P("14-15", "CA")).verdict).toBe("ok");
    expect(checkListing(readListing(listing("hazard-deli.html")), P("16-17", "TX")).verdict).toBe("may_break");
    expect(checkListing(readListing(listing("vague-team.html")), P("16-17", "CA")).verdict).toBe("cant_tell");
  });
});

test("'Afternoon and weekend shifts, 3pm-9pm' is checked on both kinds of day", () => {
  expect(readRanges("Afternoon and weekend shifts, typically 3pm-9pm.").map((r) => r.days)).toEqual(["any"]);
});

describe("second review pass (job 070)", () => {
  const v = (text: string, p: Profile) => checkListing(readListing(text), p).verdict;
  const PROFILES = [P("14-15", "TX"), P("14-15", "TX", false), P("16-17", "CA")];
  test.each([
    "Saturday 9am-3pm. Weeknights 5pm-10pm with a break.",
    "Weekend shifts 9am-3pm. Weekday shifts 3pm-10pm, paid breaks.",
    "Saturday 9am-3pm. Weeknights 4pm-close.",
    "Shifts 4pm-10:30pm Sun-Thurs.",
    "Shifts 4pm-10:30pm Sunday through Thursday.",
    "Shifts 4pm-10:30pm Saturday, Sunday and school nights.",
    "Saturday 9am-3pm. Full-time position.",
    "Saturday 9am-3pm. 25-30 hours.",
    "Cashier. Shifts 10am-11.",
  ])("%s → never OK for any teen profile", (text) => {
    for (const p of PROFILES) expect(v(text, p), `${p.age_band} ${p.state} school=${p.school_in_session}`).not.toBe("ok");
  });

  test("a lunch shift is still a shift; an interview time is not", () => {
    expect(readRanges("Lunch shifts 11am-2pm weekdays")).toHaveLength(1);
    expect(readRanges("Saturday 9am-3pm. Lunch shifts 11am-2pm weekdays.").map((r) => r.days)).toEqual(["weekend", "weekday"]);
    expect(readRanges("Walk-in interviews Tuesday 1-2 pm.")).toEqual([]);
  });

  test("'20-25 hours a week' is weekly hours, not a vague word", () => {
    const f = readListing("Cashier. 20-25 hours a week.");
    expect(f.weekly_hours).toBe(25);
    expect(f.late_words).toEqual([]);
  });
});

describe("job 080 review fixes", () => {
  const run = (text: string, p: Profile) => checkListing(readListing(text), p);

  test("driving jobs worded 'drive customer…', 'drive guest…' or 'driving to deliver…' still count as driving", () => {
    for (const text of ["Drive customer orders to homes. 4pm-8pm", "Drive guest shuttle. 4pm-8pm", "Driving to deliver pizzas. 4pm-8pm"]) {
      const r = run(text, P("16-17", "TX"));
      expect(r.facts.tasks, text).toContain("driving");
      expect(r.verdict, text).toBe("may_break");
    }
  });

  test("abstract 'drive customer satisfaction' and 'driving to work' are still not driving tasks", () => {
    expect(readListing("Drive customer satisfaction and sales. 4pm-8pm").tasks).not.toContain("driving");
    expect(readListing("Reliable transport needed for driving to work. 4pm-8pm").tasks).not.toContain("driving");
  });

  test("a Sunday-evening or weekend range is also checked on a Sunday (a school night in some states)", () => {
    const sun = run("Cashier Sunday 5pm-11:30pm", P("16-17", "OH"));
    expect(sun.verdict).toBe("may_break");
    expect(sun.items.some((i) => i.topic === "time" && i.fact?.day === "sunday")).toBe(true);
    expect(run("Cashier weekend shifts 5pm-11:30pm", P("16-17", "OH")).verdict).toBe("may_break");
  });

  test("the same weekend finding is not said twice (Saturday and Sunday give the same numbers)", () => {
    const r = run("Cashier weekend shifts 9am-11pm", P("14-15", "CA"));
    const keys = r.items.filter((i) => i.topic === "time").map((i) => `${i.rule_id}|${i.fact?.kind}|${i.fact?.actual}|${i.fact?.limit}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test("a listing that asks for an older age is never a plain 'Looks OK'", () => {
    const r = run("Must be 18 or older. Cashier 4pm-8pm Mon", P("16-17", "CA"));
    expect(r.asks_older).toBe(18);
    expect(r.verdict).toBe("cant_tell");
    expect(r.items.some((i) => i.rule_id === "listing.asks_older")).toBe(true);
  });

  test("a fine listing for an old-enough teen still says ok", () => {
    expect(run("Cashier 4pm-8pm Mon-Thu. Must be 16 or older.", P("16-17", "CA")).verdict).toBe("ok");
  });
});
