import { z } from "zod";
import { Profile, Shift, type Finding, type ShiftInput, type Verdict } from "@/lib/schema";
import { isCoveredState } from "./data/rules";
import { FEDERAL_PAGE, parseOrThrow, worstOf } from "./common";
import { addDays, isWeekday, shiftSpan, tzForState, type Span } from "./time";
import { shiftTimeProblem, trimOverlaps, MAX_SHIFT_HOURS, spanMinutes, type TimeProblem } from "./sanity";
import { clockEs, fmtClock, fmtDate, fmtHours } from "./format";
import { agesFor, engineInput, groupByWeek, strictestHits } from "./live/adapt";
import { allRulesFor, evaluateShifts, hitKey, restRuleFor, studentLimitsAt18, unsureLateHits, unsureLimitHits, weeklyLimit, type Hit } from "./live/engine";
import { hitToFinding, mealShiftFor, mostJobsAt16Note, noteFinding, restFinding, ruleFinding, stateNote, underFourteenFarmNote, underFourteenNote } from "./live/findings";

export interface ShiftVerdict {
  shift: Shift; span: Span; school_day: boolean; verdict: Verdict; findings: Finding[];
  /** Minutes that were added up for this shift. Less than the shift's own time when it overlaps another one; null when the times can't be used. */
  counted_min: number | null;
}
export interface WeekTotal { week_start: string; hours: number; unknown: boolean; limit: number | null; school_week: boolean; verdict: Verdict }
export interface ShiftResult {
  findings: Finding[];
  shifts: ShiftVerdict[];
  weeks: WeekTotal[];
  /** Counts per shift (worst verdict of each shift); the weekly total is counted separately in `weeks`. */
  summary: Record<Verdict, number>;
  notes: Finding[];
  /** One answer for the whole check: the worst shift or week, and "can't tell" when no state (or an uncovered one) was picked. */
  verdict: Verdict;
  /** The states that were checked (more than one when the person works in two states). */
  states: string[];
}

const JOB_START_UNKNOWN = "1900-01-01";
const UNDER_16 = (age: number) => age < 16;

/** Check a person's shifts against every rule that applies (federal + the state's; see lib/rules/live/engine.ts).
 * With `also_states` (works in two states), each state is checked and the answers are merged. */
export function checkShifts(profileIn: unknown, shiftsIn: ShiftInput[]): ShiftResult {
  const profile = parseOrThrow(Profile, profileIn);
  const shifts = parseOrThrow(z.array(Shift), shiftsIn).map((s, i) => ({ ...s, id: s.id ?? `s${i + 1}` }));
  const picked = [...new Set([profile.state, ...(profile.also_states ?? [])].filter((x) => x !== ""))];
  const states = picked.length ? picked : [""];
  const runs = states.map((st) => checkOneState({ ...profile, state: st, also_states: undefined }, shifts));
  return runs.length === 1 ? runs[0] : mergeStates(runs, states);
}

/** Overall verdict: worst shift / week, plus the profile notes ("no state", "state not covered", "13 or younger"). */
export function overallVerdict(r: Pick<ShiftResult, "shifts" | "weeks" | "notes">): Verdict {
  const stateNotes = r.notes.filter((n) => n.evidence.scope === "profile").map((n) => n.verdict);
  return worstOf([...r.shifts.map((s) => s.verdict), ...r.weeks.map((w) => w.verdict), ...stateNotes]);
}

const findingKey = (f: Finding) =>
  `${f.rule_id}|${f.verdict}|${f.evidence.date ?? ""}|${f.evidence.week_start ?? ""}|${f.evidence.shift_id ?? ""}|${f.plain_words}`;
const uniqueFindings = (fs: Finding[]) => [...new Map(fs.map((f) => [findingKey(f), f])).values()];

function mergeStates(runs: ShiftResult[], states: string[]): ShiftResult {
  const findings = uniqueFindings(runs.flatMap((r) => r.findings));
  const shifts = runs[0].shifts.map((sv, i) => {
    const real = uniqueFindings(runs.flatMap((r) => r.shifts[i].findings).filter((f) => f.rule_id !== "shift.ok"));
    const verdict = worstOf(runs.map((r) => r.shifts[i].verdict));
    return { ...sv, verdict, findings: real.length ? real : sv.findings };
  });
  const weeks = runs[0].weeks.map((w, i) => {
    const limits = runs.map((r) => r.weeks[i].limit).filter((l): l is number => l !== null);
    return { ...w, limit: limits.length ? Math.min(...limits) : null, verdict: worstOf(runs.map((r) => r.weeks[i].verdict)) };
  });
  const summary: Record<Verdict, number> = { ok: 0, cant_tell: 0, may_break: 0 };
  for (const v of shifts) summary[v.verdict] += 1;
  const notes = uniqueFindings(runs.flatMap((r) => r.notes));
  return { findings, shifts, weeks, summary, notes, states, verdict: overallVerdict({ shifts, weeks, notes }) };
}

function checkOneState(profile: Profile, shifts: Shift[]): ShiftResult {
  const tz = tzForState(profile.state);
  const ages = agesFor(profile.age_band);
  // Impossible times (same start and end, or over 16 h) are not counted: they are reported as "can't tell" instead.
  const odd = new Map<string, TimeProblem>();
  const cleaned = shifts.map((s) => {
    const problem = shiftTimeProblem(s);
    if (!problem) return s;
    odd.set(s.id as string, problem);
    return { ...s, end: null };
  });
  // Time two shifts share is counted once.
  const { counted, countedMin, overlaps } = trimOverlaps(cleaned);
  const weeksIn = groupByWeek(counted);
  const schoolOn = (s: Shift) => s.school_day ?? (profile.school_in_session && isWeekday(s.date));

  const findings: Finding[] = [];
  const weeks: WeekTotal[] = [];
  const weekFindings = new Map<string, Finding[]>();

  for (const wk of weeksIn) {
    const hits: Hit[] = [];
    let limit: number | null = null;
    for (const age of ages) {
      const input = engineInput(wk, profile, age, JOB_START_UNKNOWN);
      hits.push(...evaluateShifts(input).hits, ...unsureLateHits(input), ...unsureLimitHits(input));
      const l = weeklyLimit(input);
      if (l !== null) limit = limit === null ? l : Math.min(limit, l);
    }
    // The same rule can fire for both ages in a band: keep one copy, then keep the stricter rule per day/week.
    const seen = new Set<string>();
    const unique = hits.filter((h) => {
      const k = hitKey(h);
      return seen.has(k) ? false : (seen.add(k), true);
    });
    const fs: Finding[] = [];
    for (const h of strictestHits(unique)) {
      // No break on the schedule is "can't tell", not "may break": the person may just not have typed it.
      const hit = h.kind === "meal" && mealShiftFor(h, wk.known)?.break_min === undefined ? { ...h, severity: "cant_tell" as const } : h;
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
      const problem = odd.get(s.id as string);
      if (problem) { fs.push(oddTimesFinding(shifts.find((x) => x.id === s.id) as Shift, problem)); continue; }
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

  findings.push(...shortRest(profile, ages, counted, schoolOn));
  for (const o of overlaps) findings.push(overlapFinding(o.earlier, o.later));
  const youthRulesApply = profile.age_band !== "18+";
  // Mississippi: most of its own rules are missing, so a shift that passes the federal ones is still not a plain "Looks OK".
  const stateMissing = youthRulesApply && profile.state !== "" && !isCoveredState(profile.state);
  const federalHoursUrl = allRulesFor("").find((r) => (r.check as { type?: string }).type === "max_hours_day")?.url ?? FEDERAL_PAGE;
  const shiftVerdicts: ShiftVerdict[] = shifts.map((s) => {
    const own = findings.filter((f) => f.evidence.shift_id === s.id || (f.evidence.scope === "day" && f.evidence.date === s.date));
    const list = own.length ? own : [stateMissing
      ? noteFinding("shift.state_missing", "cant_tell",
        "This shift is inside the federal rules I checked. Most of your state's own rules are missing here, so I can't tell.",
        "Este turno cumple las reglas federales que revisé. Aquí faltan casi todas las reglas de tu estado, así que no puedo saberlo.",
        "I checked federal daily and weekly hours, the clock and tasks.", "Revisé las horas federales por día y por semana, el horario y las tareas.",
        { scope: "shift", date: s.date, shift_id: s.id }, federalHoursUrl)
      : youthRulesApply
      ? noteFinding("shift.ok", "ok",
        "Nothing I checked is outside the rules for this shift.", "Nada de lo que revisé está fuera de las reglas para este turno.",
        "I checked daily and weekly hours, the clock, meal breaks and tasks. Other rest breaks aren't checked.", "Revisé horas por día y por semana, el horario, descansos para comer y tareas. Los otros descansos no se revisan.",
        { scope: "shift", date: s.date, shift_id: s.id }, federalHoursUrl)
      : noteFinding("shift.ok", "ok",
        studentLimitsAt18(profile.state) ? "Nothing I checked is outside the rules for this shift. At 18, only students still in high school have night limits here."
          : "No youth-hour rules apply at 18 or older. Nothing else I checked is outside the rules for this shift.",
        studentLimitsAt18(profile.state) ? "Nada de lo que revisé está fuera de las reglas para este turno. A los 18, aquí solo tienen límites de noche quienes siguen en la preparatoria."
          : "A los 18 años o más no hay reglas de horas para menores. Nada más de lo que revisé está fuera de las reglas para este turno.",
        "I checked meal breaks where your state gives a clear number. Other breaks aren't checked. Pay rules (minimum wage, overtime) still apply; check a paystub for those.", "Revisé los descansos para comer si tu estado da un número claro. Los otros descansos no se revisan. Las reglas de pago (salario mínimo, horas extra) siguen; revisa un talón de pago para eso.",
        { scope: "shift", date: s.date, shift_id: s.id }, federalHoursUrl)];
    const shownSpan = shiftSpan(odd.has(s.id as string) ? { ...s, end: null } : s, tz);
    return {
      shift: s, span: shownSpan, school_day: schoolOn(s), findings: list, verdict: worstOf(list.map((f) => f.verdict)),
      counted_min: odd.has(s.id as string) || s.end === null ? null : (countedMin.get(s.id as string) ?? shownSpan.workedMin),
    };
  });
  const summary: Record<Verdict, number> = { ok: 0, cant_tell: 0, may_break: 0 };
  for (const v of shiftVerdicts) summary[v.verdict] += 1;
  const note = profile.age_band === "18+" ? null : stateNote(profile, isCoveredState(profile.state), "hours");
  const young = shifts.length > 0 ? youngNote(profile) : null;
  const mostAt16 = shifts.length > 0 ? sixteenNote(profile) : null;
  const notes = [young, mostAt16, note].filter((n): n is Finding => n !== null);
  return { findings, shifts: shiftVerdicts, weeks, summary, notes, states: [profile.state], verdict: overallVerdict({ shifts: shiftVerdicts, weeks, notes }) };
}

/** The "13 or younger" note (most jobs start at 14), or null for older teens. Story mode and the act page use it too. `jobStated` = false when a story names no job. */
export function youngNote(profile: Pick<Profile, "age_band">, jobStated = true): Finding | null {
  if (profile.age_band !== "under-14") return null;
  const minAge = allRulesFor("").find((r) => r.id === "US.min_age.14");
  return minAge ? underFourteenNote(minAge, jobStated) : null;
}

/** The same note for farm work at 13 or younger ("can't tell"). Story mode only: the other pages don't know the kind of job. */
export function youngFarmNote(): Finding | null {
  const minAge = allRulesFor("").find((r) => r.id === "US.min_age.14");
  return minAge ? underFourteenFarmNote(minAge) : null;
}

/** Connecticut's "most jobs need 16" note at 14-15, or null. */
function sixteenNote(profile: Profile): Finding | null {
  if (profile.age_band !== "14-15") return null;
  const rule = allRulesFor(profile.state).find((r) => r.check.type === "min_age" && r.check.scope === "most_jobs" && r.check.age === 16);
  return rule ? mostJobsAt16Note(rule) : null;
}

const DAY_MS = 86400000;
const SCHOOL_STARTS = 8 * 60;
/**
 * Too few hours off between shifts (LA, RI, DE, MD), across week lines too. "Can't tell": the tables only show these rules as reminders.
 * DE and MD count school too, once a day ("each 24-hour day"): a shift that starts after midnight comes 8 or more hours after school let
 * out, so only the school day after a late shift is looked at.
 */
function shortRest(profile: Profile, ages: number[], shifts: Shift[], schoolOn: (s: Shift) => boolean): Finding[] {
  const rest = restRuleFor(profile.state, ages);
  if (!rest) return [];
  const known = shifts.filter((s) => s.end !== null).map((s) => {
    const a = Date.parse(s.date) / DAY_MS * 1440 + toMinOf(s.start);
    const len = toMinOf(s.end as string) - toMinOf(s.start);
    return { s, a, b: a + (len <= 0 ? len + 1440 : len) };
  }).sort((x, y) => x.a - y.a);
  const out: Finding[] = [];
  known.forEach((x, i) => {
    const next = known[i + 1];
    const gap = next ? (next.a - x.b) / 60 : Infinity;
    // No gap at all is one long stretch (a shift split in two), not a short night.
    if (next && gap > 0 && gap < rest.hours && (rest.sameDay || next.s.date !== x.s.date)) out.push(restFinding(rest.rule, rest.hours, gap, next.s, "shift"));
    if (!rest.school) return;
    const tomorrow = addDays(x.s.date, 1);
    const sameDate = shifts.find((s) => s.date === tomorrow);
    const school = sameDate ? schoolOn(sameDate) : profile.school_in_session && isWeekday(tomorrow);
    const free = (Date.parse(tomorrow) / DAY_MS * 1440 + SCHOOL_STARTS - x.b) / 60;
    if (school && free > 0 && free < rest.hours) out.push(restFinding(rest.rule, rest.hours, free, x.s, "school"));
  });
  return out;
}

/** Used by the headline: how many weeks (by their total hours) may break a rule or can't be told. */
export function weekCounts(r: Pick<ShiftResult, "weeks">): { may_break: number; cant_tell: number } {
  return {
    may_break: r.weeks.filter((w) => w.verdict === "may_break").length,
    cant_tell: r.weeks.filter((w) => w.verdict === "cant_tell").length,
  };
}

const clockRange = (s: Shift, lang: "en" | "es"): string =>
  `${fmtClock(toMinOf(s.start), lang)}–${s.end === null ? "?" : fmtClock(toMinOf(s.end), lang)}`;
const toMinOf = (hhmm: string): number => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

function oddTimesFinding(s: Shift, problem: TimeProblem): Finding {
  const hours = fmtHours((spanMinutes(s) ?? 0) / 60);
  const en = problem === "same_time"
    ? `Your shift on ${fmtDate(s.date)} starts and ends at ${fmtClock(toMinOf(s.start), "en")}. I did not count it.`
    : `Your shift on ${fmtDate(s.date)} (${clockRange(s, "en")}) would be ${hours} hours long. I did not count it.`;
  const es = problem === "same_time"
    ? `Tu turno del ${fmtDate(s.date, "es")} empieza y termina a ${clockEs(toMinOf(s.start))} No lo conté.`
    : `Tu turno del ${fmtDate(s.date, "es")} (${clockRange(s, "es")}) duraría ${hours} horas. No lo conté.`;
  return noteFinding("shift.odd_times", "cant_tell", en, es,
    `A shift can't be longer than ${MAX_SHIFT_HOURS} hours here. Check the start and end times, and AM and PM, then fix the shift.`,
    `Aquí un turno no puede durar más de ${MAX_SHIFT_HOURS} horas. Revisa las horas de entrada y salida, y AM y PM, y corrige el turno.`,
    { scope: "shift", date: s.date, shift_id: s.id });
}

/** The same note for a story: its shift may have no real date, so the words name none. */
export function oddStoryNote(s: Pick<Shift, "start" | "end">): Finding | null {
  const problem = shiftTimeProblem(s);
  if (!problem) return null;
  const same = problem === "same_time";
  return noteFinding("shift.odd_times", "cant_tell",
    same ? `That shift starts and ends at ${fmtClock(toMinOf(s.start))}. I did not count it.` : `That shift would be more than ${MAX_SHIFT_HOURS} hours long. I did not count it.`,
    same ? `Ese turno empieza y termina a ${clockEs(toMinOf(s.start))} No lo conté.` : `Ese turno duraría más de ${MAX_SHIFT_HOURS} horas. No lo conté.`,
    "Check the start and end times, and AM and PM, then tell me again.", "Revisa las horas de entrada y salida, y AM y PM, y cuéntame otra vez.",
    { scope: "shift" });
}

function overlapFinding(a: Shift, b: Shift): Finding {
  return noteFinding("shift.overlap", "cant_tell",
    `Two of your shifts on ${fmtDate(b.date)} overlap (${clockRange(a, "en")} and ${clockRange(b, "en")}). I counted the shared time once.`,
    `Dos de tus turnos del ${fmtDate(b.date, "es")} se cruzan (${clockRange(a, "es")} y ${clockRange(b, "es")}). Conté el tiempo compartido una sola vez.`,
    "You can't work two shifts at once. If you typed the same shift twice, delete one. If both are real, check the times.",
    "No se pueden trabajar dos turnos a la vez. Si escribiste el mismo turno dos veces, borra uno. Si los dos son reales, revisa las horas.",
    { scope: "shift", date: b.date, shift_id: b.id });
}
