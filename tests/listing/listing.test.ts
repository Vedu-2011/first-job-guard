import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import type { Profile } from "@/lib/schema";
import { readListing, readRanges, readWeeklyHours, readMinAge, cleanListing } from "@/lib/listing/read";
import { checkListing, undate } from "@/lib/listing/check";
import { decodeCheck, encodeCheck } from "@/lib/listing/share";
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
  });
});

describe("draft link + questions", () => {
  test("encode → decode keeps the facts and never carries listing text", () => {
    const facts = readListing(listing("hazard-deli.html"));
    const q = encodeCheck({ profile: P("16-17", "TX"), facts, job: "Deli Clerk", lang: "en" });
    expect(q).not.toMatch(/Brightway|slice meats/i);
    const back = decodeCheck(q, "en");
    expect(back?.facts.tasks).toEqual(facts.tasks);
    expect(back?.facts.ranges.map((r) => [r.start, r.end, r.days])).toEqual(facts.ranges.map((r) => [r.start, r.end, r.days]));
    expect(back?.profile).toEqual(P("16-17", "TX"));
  });

  test("a hand-edited link can't break it", () => {
    expect(decodeCheck("a=99", "en")).toBeNull();
    const d = decodeCheck("a=16-17&s=tx&t=food_slicer,<script>,nope&r=900-1260-any,abc,9999-1-any&w=500&j=<b>hi</b>", "en");
    expect(d?.profile.state).toBe("TX");
    expect(d?.facts.tasks).toEqual(["food_slicer"]);
    expect(d?.facts.ranges).toHaveLength(1);
    expect(d?.facts.weekly_hours).toBeNull();
    expect(d?.job).not.toContain("<");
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
