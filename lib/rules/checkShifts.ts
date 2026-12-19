import { z } from "zod";
import {
  BreakParams, DailyHoursParams, Finding, HazardParams, Profile, Rule, Shift, TimeWindowParams, Verdict, WeeklyHoursParams,
  type ShiftInput,
} from "@/lib/schema";
import { applicableRules, baseFinding, isSchoolDay, parseOrThrow, stateCoverageFinding, strictest, worstOf } from "./common";
import { fmtClock, fmtDate, fmtHours } from "./format";
import { addDays, isSummer, shiftSpan, toMin, tzForState, weekStart, type Span } from "./time";

const HOUR_KINDS = ["daily_hours", "weekly_hours", "time_window", "break", "meal", "hazardous_task"] as const;

export interface ShiftVerdict { shift: Shift; span: Span; school_day: boolean; verdict: Verdict; findings: Finding[] }
export interface WeekTotal { week_start: string; hours: number; unknown: boolean; limit: number | null; school_week: boolean; verdict: Verdict }
export interface ShiftResult {
  findings: Finding[];
  shifts: ShiftVerdict[];
  weeks: WeekTotal[];
  /** Counts per shift (worst verdict of each shift) — the weekly total is counted separately in `weeks`. */
  summary: Record<Verdict, number>;
  notes: Finding[];
}

const p = <T extends z.ZodType>(schema: T, r: Rule) => schema.parse(r.params) as z.infer<T>;

export function checkShifts(profileIn: unknown, shiftsIn: ShiftInput[], rulesIn: Rule[]): ShiftResult {
  const profile = parseOrThrow(Profile, profileIn);
  const shifts = parseOrThrow(z.array(Shift), shiftsIn).map((s, i) => ({ ...s, id: s.id ?? `s${i + 1}` }));
  const rules = applicableRules(profile, parseOrThrow(z.array(Rule), rulesIn), HOUR_KINDS);
  const tz = tzForState(profile.state);
  const byKind = (k: Rule["kind"]) => rules.filter((r) => r.kind === k);

  const info = shifts.map((s) => ({ s, span: shiftSpan(s, tz), school: isSchoolDay(s.date, profile, s.school_day) }));
  const schoolOn = (date: string) => {
    const own = info.find((x) => x.s.date === date && x.s.school_day !== undefined);
    return isSchoolDay(date, profile, own?.s.school_day);
  };
  const findings: Finding[] = [];

  // ---- daily hours (overnight hours count on the day the shift starts) ----
  const dates = [...new Set(info.map((x) => x.s.date))].sort();
  for (const date of dates) {
    const day = info.filter((x) => x.s.date === date);
    const known = day.reduce((a, x) => a + (x.span.workedMin ?? 0), 0) / 60;
    const unknown = day.some((x) => x.span.workedMin === null);
    const school = schoolOn(date);
    const nextNonSchool = !schoolOn(addDays(date, 1));
    const fs = byKind("daily_hours").flatMap((r) => {
      const prm = p(DailyHoursParams, r);
      const limit = school ? (nextNonSchool && prm.day_before_non_school ? prm.day_before_non_school : prm.school_day) : prm.non_school_day;
      if (limit === undefined) return [];
      const kindEn = school ? "a school day" : "a day with no school";
      const kindEs = school ? "un día de escuela" : "un día sin escuela";
      const ev = { scope: "day" as const, date, actual: known, limit };
      if (known > limit + 1e-9)
        return [baseFinding(r, "may_break", {
          en: `You're down for ${fmtHours(known)} hours on ${fmtDate(date)}, ${kindEn}. The limit is ${fmtHours(limit)}.`,
          es: `Tienes ${fmtHours(known)} horas el ${fmtDate(date, "es")}, ${kindEs}. El límite es ${fmtHours(limit)}.`,
        }, ev)];
      if (unknown)
        return [baseFinding(r, "cant_tell", {
          en: `I can't add up ${fmtDate(date)}: a shift has no end time.`,
          es: `No puedo sumar el ${fmtDate(date, "es")}: un turno no tiene hora de salida.`,
          why: "Your schedule didn't show an end time. Add it and I'll check again.",
          why_es: "Tu horario no mostraba la hora de salida. Agrégala y lo reviso otra vez.",
        }, ev)];
      return [baseFinding(r, "ok", {
        en: `${fmtHours(known)} hours on ${fmtDate(date)}, ${kindEn}. That's within ${fmtHours(limit)}.`,
        es: `${fmtHours(known)} horas el ${fmtDate(date, "es")}, ${kindEs}. Está dentro de ${fmtHours(limit)}.`,
      }, ev)];
    });
    if (fs.length) findings.push(strictest(fs));
  }

  // ---- per shift: time window, breaks, hazardous tasks ----
  for (const { s, span } of info) {
    const nextNonSchool = !schoolOn(addDays(s.date, 1));
    const windowFs = byKind("time_window").map((r) => {
      const prm = p(TimeWindowParams, r);
      const earliest = toMin(prm.earliest);
      let latest = toMin(isSummer(s.date) && prm.summer_latest ? prm.summer_latest : prm.latest);
      if (nextNonSchool && prm.latest_before_non_school_min) latest = prm.latest_before_non_school_min;
      const ev = { scope: "shift" as const, date: s.date, shift_id: s.id, actual: span.endMin ?? "unknown", limit: latest };
      const early = span.startMin < earliest;
      const late = span.endMin !== null && span.endMin > latest;
      if (early || late) {
        const en = [early && `starts at ${fmtClock(span.startMin)}`, late && `ends at ${fmtClock(span.endMin!)}${span.overnight ? " the next day" : ""}`].filter(Boolean).join(" and ");
        const es = [early && `empieza a las ${fmtClock(span.startMin, "es")}`, late && `termina a las ${fmtClock(span.endMin!, "es")}${span.overnight ? " del día siguiente" : ""}`].filter(Boolean).join(" y ");
        return baseFinding(r, "may_break", { en: `Your shift on ${fmtDate(s.date)} ${en}.`, es: `Tu turno del ${fmtDate(s.date, "es")} ${es}.` }, ev);
      }
      if (span.endMin === null)
        return baseFinding(r, "cant_tell", {
          en: `I couldn't tell when your shift on ${fmtDate(s.date)} ends.`,
          es: `No supe a qué hora termina tu turno del ${fmtDate(s.date, "es")}.`,
          why: "Your schedule didn't show an end time. Add it and I'll check again.",
          why_es: "Tu horario no mostraba la hora de salida. Agrégala y lo reviso otra vez.",
        }, ev);
      return baseFinding(r, "ok", {
        en: `${fmtClock(span.startMin)} to ${fmtClock(span.endMin)} on ${fmtDate(s.date)} is inside the allowed hours.`,
        es: `De ${fmtClock(span.startMin, "es")} a ${fmtClock(span.endMin, "es")} el ${fmtDate(s.date, "es")} está dentro del horario permitido.`,
      }, ev);
    });
    if (windowFs.length) findings.push(strictest(windowFs));

    for (const r of [...byKind("break"), ...byKind("meal")]) {
      const prm = p(BreakParams, r);
      if (span.workedMin === null) continue;
      const onClock = span.workedMin + (s.break_min ?? 0);
      if (onClock / 60 <= prm.after_hours) continue;
      const ev = { scope: "shift" as const, date: s.date, shift_id: s.id, actual: s.break_min ?? "none listed", limit: prm.min_minutes };
      if (s.break_min === undefined)
        findings.push(baseFinding(r, "cant_tell", {
          en: `Your ${fmtHours(onClock / 60)}-hour shift on ${fmtDate(s.date)} has no break listed.`,
          es: `Tu turno de ${fmtHours(onClock / 60)} horas del ${fmtDate(s.date, "es")} no muestra descanso.`,
          why: "Your schedule didn't show a break time. Add it and I'll check again.",
          why_es: "Tu horario no mostraba el descanso. Agrégalo y lo reviso otra vez.",
        }, ev));
      else
        findings.push(baseFinding(r, s.break_min < prm.min_minutes ? "may_break" : "ok", {
          en: `Your ${fmtHours(onClock / 60)}-hour shift on ${fmtDate(s.date)} has a ${s.break_min}-minute break.`,
          es: `Tu turno de ${fmtHours(onClock / 60)} horas del ${fmtDate(s.date, "es")} tiene ${s.break_min} minutos de descanso.`,
        }, ev));
    }

    for (const r of byKind("hazardous_task")) {
      const prm = p(HazardParams, r);
      const hit = s.tasks.filter((t) => prm.tasks.includes(t));
      if (!hit.length) continue;
      findings.push(baseFinding(r, prm.unsure ? "cant_tell" : "may_break", {
        en: `On ${fmtDate(s.date)} your tasks include ${prm.label}.`,
        es: `El ${fmtDate(s.date, "es")} tus tareas incluyen ${prm.label_es}.`,
        ...(prm.unsure ? { why: prm.unsure, why_es: prm.unsure_es ?? prm.unsure } : {}),
      }, { scope: "shift", date: s.date, shift_id: s.id, actual: hit.join(", ") }));
    }
  }

  // ---- weekly hours (Mon–Sun; the employer's real workweek may differ) ----
  const weeks: WeekTotal[] = [];
  for (const ws of [...new Set(info.map((x) => weekStart(x.s.date)))].sort()) {
    const wk = info.filter((x) => weekStart(x.s.date) === ws);
    const hours = wk.reduce((a, x) => a + (x.span.workedMin ?? 0), 0) / 60;
    const unknown = wk.some((x) => x.span.workedMin === null);
    const schoolWeek = profile.school_in_session || wk.some((x) => x.s.school_day === true);
    const fs = byKind("weekly_hours").flatMap((r) => {
      const prm = p(WeeklyHoursParams, r);
      const limit = schoolWeek ? prm.school_week : prm.non_school_week;
      if (limit === undefined) return [];
      const ev = { scope: "week" as const, week_start: ws, actual: hours, limit };
      const label = schoolWeek ? "school week" : "week with no school";
      const labelEs = schoolWeek ? "semana de escuela" : "semana sin escuela";
      if (hours > limit + 1e-9)
        return [baseFinding(r, "may_break", {
          en: `The ${label} of ${fmtDate(ws)} adds up to ${fmtHours(hours)}${unknown ? "+" : ""} hours. The limit is ${fmtHours(limit)}.`,
          es: `La ${labelEs} del ${fmtDate(ws, "es")} suma ${fmtHours(hours)}${unknown ? "+" : ""} horas. El límite es ${fmtHours(limit)}.`,
        }, ev)];
      if (unknown)
        return [baseFinding(r, "cant_tell", {
          en: `The week of ${fmtDate(ws)} has ${fmtHours(hours)} hours so far, plus a shift with no end time.`,
          es: `La semana del ${fmtDate(ws, "es")} lleva ${fmtHours(hours)} horas, más un turno sin hora de salida.`,
          why: "Add the missing end time and I'll add up the week.",
          why_es: "Agrega la hora de salida que falta y sumo la semana.",
        }, ev)];
      return [baseFinding(r, "ok", {
        en: `The week of ${fmtDate(ws)}: ${fmtHours(hours)} of ${fmtHours(limit)} hours.`,
        es: `La semana del ${fmtDate(ws, "es")}: ${fmtHours(hours)} de ${fmtHours(limit)} horas.`,
      }, ev)];
    });
    const best = fs.length ? strictest(fs) : null;
    if (best) findings.push(best);
    weeks.push({
      week_start: ws, hours, unknown, school_week: schoolWeek,
      limit: typeof best?.evidence.limit === "number" ? best.evidence.limit : null, verdict: best?.verdict ?? "ok",
    });
  }

  const shiftVerdicts: ShiftVerdict[] = info.map(({ s, span, school }) => {
    const own = findings.filter((f) => f.evidence.shift_id === s.id || (f.evidence.scope === "day" && f.evidence.date === s.date));
    return { shift: s, span, school_day: school, findings: own, verdict: worstOf(own.map((f) => f.verdict)) };
  });
  const summary: Record<Verdict, number> = { ok: 0, may_break: 0, cant_tell: 0 };
  for (const v of shiftVerdicts) summary[v.verdict] += 1;
  const note = profile.age_band === "18+" ? null : stateCoverageFinding(profile, rulesIn, HOUR_KINDS, "hours");
  return { findings, shifts: shiftVerdicts, weeks, summary, notes: note ? [note] : [] };
}
