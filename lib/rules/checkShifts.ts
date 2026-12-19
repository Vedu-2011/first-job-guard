import { z } from "zod";
import { Profile, Shift, type Finding, type ShiftInput, type Verdict } from "@/lib/schema";
import { isStateCode } from "./data/rules";
import { FEDERAL_PAGE, parseOrThrow, worstOf } from "./common";
import { fmtDate } from "./format";
import { isWeekday, shiftSpan, tzForState, type Span } from "./time";
import { agesFor, engineInput, groupByWeek, strictestHits } from "./live/adapt";
import { allRulesFor, evaluateShifts, weeklyLimit, type Hit } from "./live/engine";
import { hitToFinding, noteFinding, ruleFinding, stateNote } from "./live/findings";

export interface ShiftVerdict { shift: Shift; span: Span; school_day: boolean; verdict: Verdict; findings: Finding[] }
export interface WeekTotal { week_start: string; hours: number; unknown: boolean; limit: number | null; school_week: boolean; verdict: Verdict }
export interface ShiftResult {
  findings: Finding[];
  shifts: ShiftVerdict[];
  weeks: WeekTotal[];
  /** Counts per shift (worst verdict of each shift); the weekly total is counted separately in `weeks`. */
  summary: Record<Verdict, number>;
  notes: Finding[];
}

const JOB_START_UNKNOWN = "1900-01-01";
const UNDER_16 = (age: number) => age < 16;

/** Check a person's shifts against every rule that applies (206 rules; see lib/rules/live/engine.ts). */
export function checkShifts(profileIn: unknown, shiftsIn: ShiftInput[]): ShiftResult {
  const profile = parseOrThrow(Profile, profileIn);
  const shifts = parseOrThrow(z.array(Shift), shiftsIn).map((s, i) => ({ ...s, id: s.id ?? `s${i + 1}` }));
  const tz = tzForState(profile.state);
  const ages = agesFor(profile.age_band);
  const weeksIn = groupByWeek(shifts);
  const schoolOn = (s: Shift) => s.school_day ?? (profile.school_in_session && isWeekday(s.date));

  const findings: Finding[] = [];
  const weeks: WeekTotal[] = [];
  const weekFindings = new Map<string, Finding[]>();

  for (const wk of weeksIn) {
    const hits: Hit[] = [];
    let limit: number | null = null;
    for (const age of ages) {
      const input = engineInput(wk, profile, age, JOB_START_UNKNOWN);
      hits.push(...evaluateShifts(input).hits);
      const l = weeklyLimit(input);
      if (l !== null) limit = limit === null ? l : Math.min(limit, l);
    }
    // The same rule can fire for both ages in a band: keep one copy, then keep the stricter rule per day/week.
    const seen = new Set<string>();
    const unique = hits.filter((h) => {
      const k = `${h.rule.id}|${h.severity}|${h.date ?? ""}`;
      return seen.has(k) ? false : (seen.add(k), true);
    });
    const fs: Finding[] = [];
    for (const h of strictestHits(unique)) {
      // No break on the schedule is "can't tell", not "may break": the person may just not have typed it.
      const hit = h.kind === "meal" && wk.known.find((s) => s.date === h.date)?.break_min === undefined ? { ...h, severity: "cant_tell" as const } : h;
      fs.push(hitToFinding(hit, wk.known, wk.week_start));
    }
    // Tasks the app can't judge ("some cooking is allowed at 14–15").
    for (const s of wk.known) {
      if (s.tasks.includes("cooking_grill_fryer") && ages.some(UNDER_16)) {
        const rule = allRulesFor(profile.state).find((r) => r.id.startsWith("US.14-15") && (r.check as { task?: string }).task === "baking_and_most_cooking");
        if (rule) fs.push(ruleFinding(rule, "cant_tell",
          `On ${fmtDate(s.date)} your tasks include cooking on a grill or fryer.`,
          `El ${fmtDate(s.date, "es")} tus tareas incluyen cocinar en una parrilla o freidora.`,
          { scope: "shift", kind: "task", date: s.date, shift_id: s.id }));
      }
    }
    // Shifts with no end time: hours can't be added up.
    for (const s of wk.unknownEnd) {
      fs.push(noteFinding("shift.end_unknown", "cant_tell",
        `I couldn't tell when your shift on ${fmtDate(s.date)} ends.`,
        `No supe a qué hora termina tu turno del ${fmtDate(s.date, "es")}.`,
        "Your schedule didn't show an end time. Add it and I'll check again.",
        "Tu horario no mostraba la hora de salida. Agrégala y lo reviso otra vez.",
        { scope: "shift", date: s.date, shift_id: s.id }));
    }
    findings.push(...fs);
    weekFindings.set(wk.week_start, fs.filter((f) => f.evidence.scope === "week"));

    const hours = wk.known.reduce((a, s) => a + (shiftSpan(s, tz).workedMin ?? 0), 0) / 60;
    const unknown = wk.unknownEnd.length > 0;
    const weekVerdicts = (weekFindings.get(wk.week_start) ?? []).map((f) => f.verdict);
    weeks.push({
      week_start: wk.week_start, hours, unknown, limit,
      school_week: wk.all.some(schoolOn),
      verdict: worstOf([...weekVerdicts, ...(unknown && !weekVerdicts.includes("may_break") ? (["cant_tell"] as Verdict[]) : [])]),
    });
  }

  const federalHoursUrl = allRulesFor("").find((r) => (r.check as { type?: string }).type === "max_hours_day")?.url ?? FEDERAL_PAGE;
  const shiftVerdicts: ShiftVerdict[] = shifts.map((s) => {
    const own = findings.filter((f) => f.evidence.shift_id === s.id || (f.evidence.scope === "day" && f.evidence.date === s.date));
    const list = own.length ? own : [noteFinding("shift.ok", "ok",
      "Nothing I checked is outside the rules for this shift.", "Nada de lo que revisé está fuera de las reglas para este turno.",
      "I checked daily and weekly hours, the clock, breaks and tasks.", "Revisé horas por día y por semana, el horario, descansos y tareas.",
      { scope: "shift", date: s.date, shift_id: s.id }, federalHoursUrl)];
    return { shift: s, span: shiftSpan(s, tz), school_day: schoolOn(s), findings: own.length ? own : list, verdict: worstOf(own.map((f) => f.verdict)) };
  });
  const summary: Record<Verdict, number> = { ok: 0, cant_tell: 0, may_break: 0 };
  for (const v of shiftVerdicts) summary[v.verdict] += 1;
  const note = profile.age_band === "18+" ? null : stateNote(profile, isStateCode(profile.state), "hours");
  return { findings, shifts: shiftVerdicts, weeks, summary, notes: note ? [note] : [] };
}
