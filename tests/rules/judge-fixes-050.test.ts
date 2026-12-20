import { describe, expect, test } from "vitest";
import { checkShifts, type ShiftResult } from "@/lib/rules";
import { weekCounts } from "@/lib/rules/checkShifts";
import { shiftTimeProblem, trimOverlaps } from "@/lib/rules/sanity";
import { MAYA_PROFILE } from "@/lib/sample/maya";
import type { Shift } from "@/lib/schema";

const ca1415 = { ...MAYA_PROFILE, age_band: "14-15" as const, state: "CA", school_in_session: true };
const sh = (date: string, start: string, end: string | null, o: object = {}) => ({ date, start, end, tasks: [], ...o });
const ids = (r: ShiftResult) => r.findings.map((f) => f.rule_id);

describe("B1/B2: the weekly breach is counted", () => {
  // 19 hours in a school week (limit 18), no single day over its own limit.
  const week = [
    sh("2027-01-11", "16:00", "19:00"), sh("2027-01-12", "16:00", "19:00"), sh("2027-01-13", "16:00", "19:00"),
    sh("2027-01-14", "16:00", "19:00"), sh("2027-01-15", "16:00", "19:00"), sh("2027-01-16", "10:00", "13:00"),
    sh("2027-01-17", "10:00", "11:00"),
  ];
  test("the week may break a rule and the counts say so", () => {
    const r = checkShifts(ca1415, week);
    expect(r.weeks[0].hours).toBe(19);
    expect(r.weeks[0].verdict).toBe("may_break");
    expect(r.verdict).toBe("may_break");
    expect(weekCounts(r)).toEqual({ may_break: 1, cant_tell: 0 });
  });
  test("a legal week has no week breach", () => {
    const r = checkShifts(ca1415, week.slice(0, 5));
    expect(weekCounts(r).may_break).toBe(0);
  });
});

describe("B3: overlapping shifts are counted once", () => {
  const two = [sh("2027-01-12", "15:00", "17:00", { id: "a" }), sh("2027-01-12", "16:00", "18:00", { id: "b" })];
  test("15:00–17:00 and 16:00–18:00 is 3 hours, not 4, with a warning", () => {
    const r = checkShifts({ ...ca1415, school_in_session: false }, two);
    expect(r.weeks[0].hours).toBe(3);
    expect(ids(r)).toContain("shift.overlap");
    const later = r.shifts.find((s) => s.shift.id === "b")!;
    expect(later.counted_min).toBe(60);
    expect(later.findings.some((f) => f.rule_id === "shift.overlap" && f.verdict === "cant_tell")).toBe(true);
    expect(r.shifts.find((s) => s.shift.id === "a")!.counted_min).toBe(120);
  });
  test("a shift fully inside another adds no time", () => {
    const r = checkShifts({ ...ca1415, school_in_session: false }, [sh("2027-01-12", "15:00", "19:00", { id: "a" }), sh("2027-01-12", "16:00", "17:00", { id: "b" })]);
    expect(r.weeks[0].hours).toBe(4);
    expect(r.shifts.find((s) => s.shift.id === "b")!.counted_min).toBe(0);
    expect(ids(r)).toContain("shift.overlap");
  });
  test("back-to-back shifts (one ends when the next starts) are not an overlap", () => {
    const r = checkShifts({ ...ca1415, school_in_session: false }, [sh("2027-01-12", "10:00", "12:00"), sh("2027-01-12", "12:00", "14:00")]);
    expect(ids(r)).not.toContain("shift.overlap");
    expect(r.weeks[0].hours).toBe(4);
  });
  test("an overnight shift overlapping the next morning's shift is found across midnight", () => {
    const { overlaps, counted } = trimOverlaps([
      sh("2027-01-15", "22:00", "02:00", { id: "n" }), sh("2027-01-16", "01:00", "03:00", { id: "m" }),
    ] as Shift[]);
    expect(overlaps).toHaveLength(1);
    expect(counted.find((s) => s.id === "m")?.start).toBe("02:00");
  });
  test("the input shifts are not changed", () => {
    const input = [sh("2027-01-12", "15:00", "17:00", { id: "a" }), sh("2027-01-12", "16:00", "18:00", { id: "b" })] as Shift[];
    const copy = JSON.stringify(input);
    trimOverlaps(input);
    expect(JSON.stringify(input)).toBe(copy);
  });
});

describe("B4: impossible times are not counted and say why", () => {
  test("start = end is a problem, not a 24 hour shift", () => {
    expect(shiftTimeProblem({ start: "16:00", end: "16:00" })).toBe("same_time");
    const r = checkShifts(ca1415, [sh("2027-01-12", "16:00", "16:00", { id: "x" })]);
    expect(r.weeks[0].hours).toBe(0);
    expect(ids(r)).toContain("shift.odd_times");
    expect(ids(r)).not.toContain("shift.end_unknown");
    expect(r.shifts[0].verdict).toBe("cant_tell");
    expect(r.shifts[0].counted_min).toBeNull();
    expect(r.findings[0].plain_words).toMatch(/I did not count it/);
    expect(r.findings[0].plain_words_es).toMatch(/No lo conté/);
  });
  test("16:00–15:00 (23 hours) is a problem; an overnight 22:00–06:00 is fine", () => {
    expect(shiftTimeProblem({ start: "16:00", end: "15:00" })).toBe("too_long");
    expect(shiftTimeProblem({ start: "22:00", end: "06:00" })).toBeNull();
    expect(shiftTimeProblem({ start: "08:00", end: "00:00" })).toBeNull(); // exactly 16 h
    expect(shiftTimeProblem({ start: "08:00", end: "00:30" })).toBe("too_long");
    expect(shiftTimeProblem({ start: "08:00", end: null })).toBeNull();
  });
});

describe("B5: 18+ is not told 'I checked breaks and tasks'", () => {
  test("an 18+ shift says no youth-hour rules apply", () => {
    const r = checkShifts({ ...MAYA_PROFILE, age_band: "18+" as const, state: "TX", school_in_session: false }, [sh("2027-01-12", "08:00", "19:30")]);
    expect(r.shifts[0].verdict).toBe("ok");
    const f = r.shifts[0].findings[0];
    expect(f.plain_words).toMatch(/No youth-hour rules apply at 18/);
    expect(f.why).not.toMatch(/breaks and tasks/);
    expect(f.plain_words_es).toMatch(/18 años/);
  });
  test("a minor still gets the normal 'I checked' line", () => {
    const r = checkShifts({ ...ca1415, school_in_session: false }, [sh("2027-01-12", "10:00", "12:00")]);
    expect(r.shifts[0].findings[0].why).toMatch(/breaks and tasks/);
  });
});

describe("review fixes: overnight overlap and ZIP+4", () => {
  test("two overnight shifts that overlap count the whole 20:00-06:00 once", async () => {
    const { trimOverlaps } = await import("@/lib/rules/sanity");
    const mk = (id: string, start: string, end: string) => ({ id, date: "2027-01-12", start, end, break_min: 0, tasks: [] }) as never;
    const r = trimOverlaps([mk("a", "20:00", "02:00"), mk("b", "22:00", "06:00")]);
    const total = [...r.countedMin.values()].reduce((x, y) => x + y, 0);
    expect(total).toBe(600);
  });
  test("a full ZIP+4 is not flagged", async () => {
    const { zipProblem } = await import("@/lib/zip");
    expect(zipProblem("94601-1234")).toBeNull();
  });
});
