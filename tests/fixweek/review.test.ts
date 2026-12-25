import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildDraft } from "@/lib/drafts";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import type { Profile, ShiftInput } from "@/lib/schema";
import { toMin } from "@/lib/rules/time";
import { fmtClock } from "@/lib/rules/format";
import { fixCopy, whyText } from "@/lib/fixweek/copy";
import { keepWork } from "@/lib/fixweek/keep";
import { clockOf } from "@/lib/fixweek/change";
import { planWeek, recheck } from "@/lib/fixweek/plan";
import { solveWeek } from "@/lib/fixweek/solve";

/** What a fresh reviewer found on Dec 25, 2026. Each one keeps its own example. */
const MON = "2027-01-11";
const who = (state: string, age_band = "14-15"): Profile => ({ age_band, state, school_in_session: true }) as Profile;
const shift = (date: string, start: string, end: string | null, more: Partial<ShiftInput> = {}): ShiftInput => ({ date, start, end, tasks: ["cashier"], ...more }) as ShiftInput;
const fixOf = (p: Profile, shifts: ShiftInput[]) => {
  const plan = planWeek(p, shifts, MON)!;
  return { plan, fix: solveWeek(plan.input) };
};

describe("the reason for an early start is the earliest time, not the latest", () => {
  it("Texas 14-15, Saturday from 5 AM, and New York 16-17, Tuesday from 4 AM", () => {
    const tx = fixOf(who("TX"), [shift("2027-01-16", "05:00", "10:00")]).fix.blocked[0].hit;
    expect(whyText(tx, "en")).toBe("Work can't start before 7:00 AM that day.");
    expect(whyText(tx, "es")).toBe("Ese día no se puede empezar antes de las 7:00 a. m.");
    const ny = fixOf(who("NY", "16-17"), [shift("2027-01-12", "04:00", "07:30")]).fix.blocked[0].hit;
    expect(whyText(ny, "en")).toBe("Work can't start before 6:00 AM that day.");
  });
  it("every clock reason on 100 practice weeks names a time from its own rule", () => {
    const weeks = JSON.parse(readFileSync("docs/proof/fixweek/weeks/practice.json", "utf8")) as { id: string; age: number; state: string; school_in_session: boolean; week_start: string; shifts: ShiftInput[] }[];
    let early = 0;
    for (const w of weeks) {
      const plan = planWeek({ age_band: w.age < 16 ? "14-15" : "16-17", state: w.state, school_in_session: w.school_in_session } as Profile, w.shifts, w.week_start);
      for (const { hit } of plan ? solveWeek(plan.input).blocked : []) {
        if (hit.kind !== "time_window") continue;
        const said = whyText(hit, "en");
        const { earliest } = hit.rule.check as { earliest?: string };
        if (said.includes("start before")) { early++; expect(said, w.id).toContain(fmtClock(toMin(earliest!))); expect(toMin(earliest!), w.id).toBeLessThan(720); }
        else { expect(said, w.id).toContain("can't go past"); expect(hit.actual!, w.id).toBeGreaterThan(hit.limit!); }
      }
    }
    expect(early).toBeGreaterThan(0);
  }, 60_000);
});

describe("a week with a shift that has no end time is not called settled", () => {
  it("other headline, and the message says that shift is not counted", () => {
    expect(planWeek(MAYA_PROFILE, MAYA_SHIFTS, MON)!.skipped).toHaveLength(1);
    for (const lang of ["en", "es"] as const) {
      expect(fixCopy[lang].openDone).not.toBe(fixCopy[lang].done);
      const say = (noEnd: string[]) => buildDraft("times", "friendly", lang, { profile: MAYA_PROFILE, findings: [], owed: 0, week: { week_start: MON, lines: ["x"], noEnd } });
      expect(say(["2027-01-17"])).toMatch(lang === "en" ? /not counting a shift with no end time/ : /sin contar un turno sin hora de salida/);
      expect(say([])).not.toMatch(/not counting|sin contar/);
    }
  });
});

describe("when the smallest change is to skip every shift, the screen offers hours that keep the work", () => {
  it.each([["20:00", "22:00"], ["10:00", "14:00"]])("Texas 14-15, one Tuesday shift from %s to %s", (start, end) => {
    const shifts = [shift("2027-01-12", start, end)];
    const { plan, fix } = fixOf(who("TX"), shifts);
    expect(fix.times).toEqual([null]);
    const kept = keepWork(plan.input)!;
    expect(kept[0]).not.toBeNull();
    expect(kept[0]!.end - kept[0]!.start).toBeLessThanOrEqual(toMin(end) - toMin(start));
    expect(kept[0]!.end - kept[0]!.start).toBeGreaterThanOrEqual(60);
    expect(recheck(who("TX"), shifts, plan, kept).breaks).toBe(0);
  });
  it("several late shifts: keeps what it can, with no overlap, and passes the page's own check", () => {
    const shifts = [shift("2027-01-12", "20:00", "22:00"), shift("2027-01-13", "20:00", "22:00"), shift("2027-01-13", "22:00", "23:30"), shift("2027-01-14", "19:30", "22:30")];
    const { plan } = fixOf(who("TX"), shifts);
    const kept = keepWork(plan.input)!;
    expect(kept.filter((x) => x).length).toBeGreaterThan(1);
    const [a, b] = [kept[1], kept[2]];
    if (a && b) expect(a.end <= b.start || b.end <= a.start).toBe(true);
    expect(recheck(who("TX"), shifts, plan, kept).breaks, kept.map((x) => x && `${clockOf(x.start)}-${clockOf(x.end)}`).join()).toBe(0);
  });
});

it("a shift that only moved says the hours are the same", () => {
  expect(fixCopy.en.hours("2", "2")).toBe("Still 2 hours.");
  expect(fixCopy.es.hours("2", "2")).toBe("Siguen siendo 2 horas.");
  expect(fixCopy.en.hours("18", "25.5")).toBe("18 hours, not 25.5.");
});

describe("the check after the fix", () => {
  it("a dropped shift marked 'no school' keeps that day a day off", () => {
    const off = { school_day: false };
    const shifts = [...["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"].map((d) => shift(d, "09:00", "17:00", off)), shift("2027-01-15", "20:00", "22:00", off)];
    const { plan, fix } = fixOf(who("TX"), shifts);
    expect(fix.times[4]).toBeNull();
    const after = recheck(who("TX"), shifts, plan, fix.times);
    expect(after.breaks).toBe(0);
    expect(after.doubts).toEqual([]);
  });
  it("a break or a task is only listed if the new week still has the problem", () => {
    const long = [shift("2027-01-12", "16:00", "23:30", { break_min: 10 })];
    const ca = fixOf(who("CA"), long);
    expect(recheck(who("CA"), long, ca.plan, ca.plan.old).left.some((f) => f.evidence.kind === "meal")).toBe(true);
    expect(recheck(who("CA"), long, ca.plan, ca.fix.times).left).toEqual([]);
    const fryer = [shift("2027-01-12", "16:00", "22:00", { tasks: ["fryer_manual"] })];
    const tx = fixOf(who("TX"), fryer);
    expect(recheck(who("TX"), fryer, tx.plan, tx.fix.times).left.some((f) => f.evidence.kind === "task")).toBe(true);
    expect(recheck(who("TX"), fryer, tx.plan, [null]).left).toEqual([]);
  });
});
