import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildDraft, draftSubject } from "@/lib/drafts";
import { checkShifts } from "@/lib/rules";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import type { Profile, ShiftInput } from "@/lib/schema";
import { changeText, fixCopy, messageLine, whyText } from "@/lib/fixweek/copy";
import { leftFor, planWeek, recheck } from "@/lib/fixweek/plan";
import { solveWeek } from "@/lib/fixweek/solve";

const MON = "2027-01-11";
const teen: Profile = { age_band: "14-15", state: "TX", school_in_session: true } as Profile;
const shift = (date: string, start: string, end: string | null, more: Partial<ShiftInput> = {}): ShiftInput => ({ date, start, end, tasks: ["cashier"], ...more }) as ShiftInput;

describe("which weeks get the button", () => {
  it("Maya's sample week: five shifts to fix, Sunday left alone", () => {
    const plan = planWeek(MAYA_PROFILE, MAYA_SHIFTS, MON)!;
    expect(plan.kind).toBe("fix");
    expect(plan.shifts).toHaveLength(5);
    expect(plan.skipped.map((s) => s.date)).toEqual(["2027-01-17"]);
    const fix = solveWeek(plan.input);
    expect(fix.status).toBe("smallest");
    expect(recheck(MAYA_PROFILE, MAYA_SHIFTS, plan, fix.times).breaks).toBe(0);
  });
  it("no button when nothing is wrong, for 13 and under, or for a week that isn't there", () => {
    const late = [shift("2027-01-12", "16:00", "22:00")];
    expect(planWeek(teen, [shift("2027-01-12", "16:00", "18:00")], MON)).toBeNull();
    expect(planWeek({ ...teen, age_band: "under-14" }, late, MON)).toBeNull();
    expect(planWeek(teen, late, "2027-01-18")).toBeNull();
    expect(planWeek(teen, late, MON)?.kind).toBe("fix");
  });
  it("no button for a banned task alone, and the task is still named when the hours are fixed", () => {
    const fryer = [shift("2027-01-12", "16:00", "18:00", { tasks: ["fryer_manual"] })];
    expect(planWeek(teen, fryer, MON)).toBeNull();
    const both = [shift("2027-01-12", "16:00", "22:00", { tasks: ["fryer_manual"] })];
    expect(planWeek(teen, both, MON)?.kind).toBe("fix");
    expect(leftFor(checkShifts(teen, both), MON).some((f) => f.evidence.kind === "task")).toBe(true);
  });
  it("two shifts that share time: correct them first", () => {
    expect(planWeek(teen, [shift("2027-01-12", "16:00", "22:00"), shift("2027-01-12", "21:00", "23:00")], MON)?.kind).toBe("overlap");
  });
});

describe("the new week is checked again the way the shift page does it", () => {
  const weeks = JSON.parse(readFileSync("docs/proof/fixweek/weeks/practice.json", "utf8")).slice(0, 40) as { id: string; age: number; state: string; school_in_session: boolean; week_start: string; shifts: ShiftInput[] }[];
  it("40 practice weeks, age as a band: 0 'may break' about hours", () => {
    for (const w of weeks) {
      const profile = { age_band: w.age < 16 ? "14-15" : "16-17", state: w.state, school_in_session: w.school_in_session } as Profile;
      const plan = planWeek(profile, w.shifts, w.week_start)!;
      expect(plan?.kind, w.id).toBe("fix");
      const fix = solveWeek(plan.input);
      expect(recheck(profile, w.shifts, plan, plan.old).breaks, `${w.id} before`).toBeGreaterThan(0);
      expect(recheck(profile, w.shifts, plan, fix.times).breaks, `${w.id} after`).toBe(0);
    }
  });
});

describe("the words", () => {
  const old = { start: 960, end: 1410 };
  const date = "2027-01-12";
  it("says each kind of change plainly", () => {
    expect(changeText({ date, old, now: { start: 960, end: 1140 } }, "en")).toBe("Tuesday ends at 7:00 PM, not 11:30 PM.");
    expect(changeText({ date, old, now: { start: 1020, end: 1410 } }, "en")).toBe("Tuesday starts at 5:00 PM, not 4:00 PM.");
    expect(changeText({ date, old, now: null }, "en")).toBe("No work on Tuesday.");
    expect(changeText({ date, old, now: null, twice: true }, "en")).toBe("Skip Tuesday's 4:00 PM shift.");
    expect(changeText({ date, old, now: { start: 960, end: 1140 } }, "es")).toBe("El martes termina a las 7:00 p. m., no a las 11:30 p. m.");
    expect(changeText({ date, old, now: null }, "es")).toBe("El martes no se trabaja.");
  });
  it("never says a week is legal, and never has a double period", () => {
    for (const lang of ["en", "es"] as const) {
      const all = Object.values(fixCopy[lang]).map((v) => (typeof v === "string" ? v : "")).join(" ").replace(/legal advice|consejo legal/g, "");
      expect(all).not.toMatch(/legal/i);
      for (const now of [null, { start: 960, end: 1140 }, { start: 1020, end: 1410 }, { start: 900, end: 1140 }]) {
        for (const twice of [false, true]) expect(changeText({ date, old, now, twice }, lang)).not.toMatch(/\.\.|undefined|NaN/);
      }
      for (const kind of ["weekly_hours", "daily_hours", "days_week", "school_hours", "time_window"] as const) for (const side of [undefined, "early", "late"] as const) expect(whyText({ kind, limit: 6, side }, lang)).not.toMatch(/\.\.|undefined|NaN/);
    }
  });
  it("the message names the new times, the old times and the missing end time, in both languages", () => {
    for (const lang of ["en", "es"] as const) {
      const line = messageLine({ date, old, now: { start: 960, end: 1140 } }, lang);
      const text = buildDraft("times", "friendly", lang, { profile: teen, findings: [], owed: 0, week: { week_start: MON, lines: [line], noEnd: ["2027-01-17"] } });
      expect(text).toContain(line);
      expect(text).toMatch(lang === "en" ? /Sun, Jan 17/ : /dom 17 de ene/i);
      expect(text).not.toMatch(/illegal|broke the law|ilegal|undefined/i);
      expect(draftSubject("times", lang)).toBe(lang === "en" ? "New hours for my week" : "Horas nuevas para mi semana");
    }
  });
});
