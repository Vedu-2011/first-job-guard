import type { Finding, Profile, Shift, ShiftInput } from "@/lib/schema";
import { checkShifts, type ShiftResult } from "@/lib/rules";
import { addDays } from "@/lib/rules/time";
import { shiftTimeProblem, trimOverlaps } from "@/lib/rules/sanity";
import { agesFor, groupByWeek } from "@/lib/rules/live/adapt";
import { clockOf, timesOf, type NewTimes, type Times } from "./change";
import { makeJudge, type JudgeInput } from "./judge";

/** One week of the shift log, ready for the solver. */
export interface WeekPlan {
  week_start: string;
  /** "fix": new times can help. "overlap": two shifts share time, so the times must be corrected first. */
  kind: "fix" | "overlap";
  input: JudgeInput;
  /** The shifts that may change, in order, with their old times. */
  shifts: Shift[];
  old: Times[];
  /** Shifts left alone: no end time, or times that can't be real. Their hours are not counted. */
  skipped: Shift[];
}

/**
 * The plan for one week, or null when there is nothing for new hours to fix.
 * 13 or younger gets none: most jobs start at 14, so "work these hours instead" would be the wrong answer.
 */
export function planWeek(profile: Profile, shiftsIn: readonly ShiftInput[], week_start: string): WeekPlan | null {
  if (profile.age_band === "under-14") return null;
  const all: Shift[] = shiftsIn.map((s) => ({ ...s, tasks: s.tasks ?? [] }));
  const cleaned = all.map((s) => (shiftTimeProblem(s) ? { ...s, end: null } : s));
  const week = groupByWeek(cleaned).find((w) => w.week_start === week_start);
  if (!week?.known.length) return null;
  const states = [...new Set([profile.state, ...(profile.also_states ?? [])].filter((x) => x !== ""))];
  const input: JudgeInput = {
    profile, ages: agesFor(profile.age_band), states: states.length ? states : [""], week_start, known: week.known, all: week.all,
    // Only the days right next to this week matter for the hours off between shifts.
    around: cleaned.filter((s) => s.end !== null && (s.date === addDays(week_start, -1) || s.date === addDays(week_start, 7))),
  };
  const old = week.known.map((s) => timesOf({ start: s.start, end: s.end as string }));
  if (!makeJudge(input).check(old).breaks.length) return null;
  const crossed = trimOverlaps(cleaned).overlaps.some((o) => week.known.includes(o.earlier) || week.known.includes(o.later));
  return { week_start, kind: crossed ? "overlap" : "fix", input, shifts: week.known, old, skipped: week.unknownEnd };
}

/** "May break" findings of this week that new hours can't fix: a banned task or a missing meal break. */
export function leftFor(result: Pick<ShiftResult, "findings">, week_start: string): Finding[] {
  const end = addDays(week_start, 7);
  return result.findings.filter((f) => f.verdict === "may_break" && (f.evidence.kind === "task" || f.evidence.kind === "meal")
    && !!f.evidence.date && f.evidence.date >= week_start && f.evidence.date < end);
}

/**
 * Checks the new week the same way the shift page does (checkShifts, not the solver), and returns what is still open.
 * `breaks` must be 0 before the screen says the week breaks no rule. `left`: tasks and meal breaks that are still a problem with the new hours.
 */
export function recheck(profile: Profile, shiftsIn: readonly ShiftInput[], plan: WeekPlan, times: readonly NewTimes[]): { breaks: number; doubts: Finding[]; left: Finding[] } {
  const ids = shiftsIn.map((s, i) => ({ ...s, id: s.id ?? `s${i + 1}` }));
  const isPlanned = (s: ShiftInput) => plan.shifts.findIndex((p) => p.date === s.date && p.start === s.start && p.end === s.end);
  const marks: ShiftInput[] = [];
  const shifts = ids.flatMap((s): ShiftInput[] => {
    const i = isPlanned(s);
    if (i < 0) return [s];
    const t = times[i];
    if (!t && s.school_day !== undefined) marks.push(s);
    return t ? [{ ...s, start: clockOf(t.start), end: clockOf(t.end) }] : [];
  });
  if (!shifts.length) return { breaks: 0, doubts: [], left: [] };
  // "No school that day" is written on the shift. When that shift is dropped, the day is still a day off, so a stand-in with no hours keeps the mark.
  const empty = new Set<string>();
  for (const m of marks) {
    const same = shifts.filter((s) => s.date === m.date);
    if (same.some((s) => s.school_day !== undefined)) continue;
    if (same.length) same[0].school_day = m.school_day;
    else { empty.add(m.date); shifts.push({ id: `${m.id}-off`, date: m.date, start: "12:00", end: null, tasks: [], school_day: m.school_day }); }
  }
  const inWeek = (f: Finding) => {
    const d = f.evidence.date ?? f.evidence.week_start;
    return !!d && d >= plan.week_start && d < addDays(plan.week_start, 7) && !(f.evidence.date && empty.has(f.evidence.date));
  };
  const result = checkShifts(profile, shifts);
  const found = result.findings.filter((f) => inWeek(f) && HOURS.has(f.evidence.kind ?? ""));
  return { breaks: found.filter((f) => f.verdict === "may_break").length, doubts: found.filter((f) => f.verdict === "cant_tell"), left: leftFor(result, plan.week_start) };
}
const HOURS: ReadonlySet<string> = new Set(["daily_hours", "weekly_hours", "days_week", "time_window", "school_hours", "work_plus_school", "rest"]);
