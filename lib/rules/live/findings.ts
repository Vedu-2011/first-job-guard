import type { Finding, Profile, Shift, Verdict } from "@/lib/schema";
import type { Jurisdiction, Rule } from "../data/rules";
import { FEDERAL_PAGE } from "../common";
import { clockEs, fmtClock, fmtDate, fmtHours } from "../format";

/** "termina a las 11:30 p. m." with its closing period, which "p. m." already brings. */
const endsEs = (min: number): string => `termina a ${clockEs(min)}${min >= 1440 ? " del día siguiente." : ""}`;
import { toMin } from "../time";
import { citeFor, ruleWords, sevToVerdict } from "./adapt";
import type { Hit, OvertimeGap } from "./engine";

/** A finding about a pseudo-rule (not one of the rules in lib/rules/data or lib/rules/extra): the app's own note, with a real link. */
export function noteFinding(id: string, verdict: Verdict, en: string, es: string, why: string, whyEs: string, evidence: Finding["evidence"], url = FEDERAL_PAGE): Finding {
  return { rule_id: id, verdict, plain_words: en, plain_words_es: es, why, why_es: whyEs, cite: "My check", source_url: url, evidence };
}

export function ruleFinding(rule: Rule, verdict: Verdict, en: string, es: string, evidence: Finding["evidence"]): Finding {
  return {
    rule_id: rule.id, verdict, plain_words: en, plain_words_es: es,
    why: ruleWords(rule, "en"), why_es: ruleWords(rule, "es"),
    cite: citeFor(rule), source_url: rule.url, evidence,
  };
}

const workedMin = (s: Shift): number | null => {
  if (!s.end) return null;
  const a = toMin(s.start);
  let b = toMin(s.end);
  if (b <= a) b += 1440;
  return b - a - (s.break_min ?? 0);
};

/** The shift a "meal" hit is about: the one on that date whose worked time matches the hit (two shifts a day must not be mixed up). */
export function mealShiftFor(h: Hit, shifts: Shift[]): Shift | undefined {
  const onDate = shifts.filter((s) => s.date === h.date);
  if (onDate.length <= 1) return onDate[0];
  return onDate.find((s) => h.actual !== undefined && workedMin(s) !== null && Math.abs((workedMin(s) as number) - h.actual * 60) < 1);
}

/** Turn one engine hit about shifts (not pay) into a finding in plain words (EN + ES). */
export function hitToFinding(h: Hit, shifts: Shift[], weekStartDate: string): Finding {
  const r = h.rule;
  const v = sevToVerdict(h.severity);
  const date = h.date ?? undefined;
  const onDate = shifts.filter((s) => s.date === h.date);
  const shift = h.kind === "meal" ? mealShiftFor(h, shifts)
    : onDate.find((s) => h.kind === "time_window" && s.end && h.actual === (h.side === "early" ? toMin(s.start) : minutesEnd(s))) ?? onDate[0];
  const d = date ? fmtDate(date) : "";
  const dEs = date ? fmtDate(date, "es") : "";
  const ev = (scope: Finding["evidence"]["scope"], more: Partial<Finding["evidence"]> = {}): Finding["evidence"] => ({
    scope, kind: h.kind === "pay" ? undefined : h.kind, ...(date ? { date } : {}), ...(shift?.id ? { shift_id: shift.id } : {}), ...more,
  });

  if (h.kind === "daily_hours" && v === "cant_tell") {
    // Only the "school week" day limit (MI) on a day without school gets here: the law doesn't say if that day counts.
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
    // A limit that holds only for some jobs (unsureLimitHits: NM, NH).
    if (r.check.type !== "max_hours_day") return ruleFinding(r, v,
      `${d} adds up to ${fmtHours(a)} hours. For some jobs the limit is ${fmtHours(l)}, so I can't tell if this is OK.`,
      `El ${dEs} suma ${fmtHours(a)} horas. Para algunos trabajos el límite es ${fmtHours(l)}, así que no puedo saber si está bien.`,
      { scope: "day", kind: "daily_hours", date, actual: a, limit: l });
    return ruleFinding(r, v,
      `${d} adds up to ${fmtHours(a)} hours. In a school week the limit is ${fmtHours(l)} a day, and the law doesn't say if a day off school counts.`,
      `El ${dEs} suma ${fmtHours(a)} horas. En una semana de clases el límite es ${fmtHours(l)} al día, y la ley no dice si cuenta un día sin clases.`,
      { scope: "day", kind: "daily_hours", date, actual: a, limit: l });
  }
  if (h.kind === "work_plus_school") {
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
    return ruleFinding(r, v,
      v === "cant_tell"
        ? `On ${d} work plus a 6-hour school day would be ${fmtHours(a)} hours. Work and school together can't pass ${fmtHours(l)}. I guessed your school day, so I can't tell.`
        : `On ${d} work plus school adds up to ${fmtHours(a)} hours. Together they can't pass ${fmtHours(l)}.`,
      v === "cant_tell"
        ? `El ${dEs} el trabajo más un día de clases de 6 horas serían ${fmtHours(a)} horas. Juntos no pueden pasar de ${fmtHours(l)}. Supuse tu día de clases, así que no puedo saber.`
        : `El ${dEs} el trabajo más las clases suman ${fmtHours(a)} horas. Juntos no pueden pasar de ${fmtHours(l)}.`,
      { scope: "day", kind: "work_plus_school", date, actual: a, limit: l });
  }
  if (h.kind === "daily_hours") {
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
    return ruleFinding(r, v,
      `${d} adds up to ${fmtHours(a)} hours. The limit is ${fmtHours(l)}.`,
      `El ${dEs} suma ${fmtHours(a)} horas. El límite es ${fmtHours(l)}.`,
      { scope: "day", kind: "daily_hours", date, actual: a, limit: l });
  }
  if (h.kind === "weekly_hours") {
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
    const w = fmtDate(weekStartDate);
    return ruleFinding(r, v,
      v === "cant_tell" ? `The week of ${w} adds up to ${fmtHours(a)} hours. The limit may be ${fmtHours(l)}, so I can't tell if this is OK.`
        : `The week of ${w} adds up to ${fmtHours(a)} hours. The limit is ${fmtHours(l)}.`,
      v === "cant_tell" ? `La semana del ${fmtDate(weekStartDate, "es")} suma ${fmtHours(a)} horas. El límite puede ser ${fmtHours(l)}, así que no puedo saber si está bien.`
        : `La semana del ${fmtDate(weekStartDate, "es")} suma ${fmtHours(a)} horas. El límite es ${fmtHours(l)}.`,
      { scope: "week", kind: "weekly_hours", week_start: weekStartDate, actual: a, limit: l });
  }
  if (h.kind === "days_week") {
    const w = fmtDate(weekStartDate);
    return ruleFinding(r, v,
      `You're down for ${h.actual} days in the week of ${w}. The limit is ${h.limit}.`,
      `Te pusieron ${h.actual} días de trabajo en la semana del ${fmtDate(weekStartDate, "es")}. El límite es ${h.limit}.`,
      { scope: "week", kind: "days_week", week_start: weekStartDate, actual: h.actual, limit: h.limit });
  }
  if (h.kind === "time_window") {
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
    if (h.side === "late") {
      if (v === "cant_tell") {
        // Only unsureLateHits and unsureLimitHits get here: the earlier limit may be the one that counts.
        if (h.at18) return ruleFinding(r, v,
          `Your shift on ${d} ends at ${fmtClock(a)}${a >= 1440 ? " the next day" : ""}. If you're 18 and still in high school, the latest may be ${fmtClock(l)}, so I can't tell if this is OK.`,
          `Tu turno del ${dEs} ${endsEs(a)} Si tienes 18 y sigues en la preparatoria, puede que solo se permita hasta ${clockEs(l)}, así que no puedo saber si está bien.`,
          ev("shift", { actual: a, limit: l }));
        return ruleFinding(r, v,
          `Your shift on ${d} ends at ${fmtClock(a)}${a >= 1440 ? " the next day" : ""}. The latest may be ${fmtClock(l)}, so I can't tell if this is OK.`,
          `Tu turno del ${dEs} ${endsEs(a)} Puede que solo se permita hasta ${clockEs(l)}, así que no puedo saber si está bien.`,
          ev("shift", { actual: a, limit: l }));
      }
      return ruleFinding(r, v,
        `Your shift on ${d} ends at ${fmtClock(a)}${a >= 1440 ? " the next day" : ""}. The latest allowed is ${fmtClock(l)}.`,
        `Tu turno del ${dEs} ${endsEs(a)} Se permite hasta ${clockEs(l)}`,
        ev("shift", { actual: a, limit: l }));
    }
    if (v === "cant_tell") {
      return ruleFinding(r, v,
        `Your shift on ${d} starts at ${fmtClock(a)}. ${h.at18 ? "If you're 18 and still in high school, the" : "The"} earliest may be ${fmtClock(l)}, so I can't tell if this is OK.`,
        `Tu turno del ${dEs} empieza a ${clockEs(a)} ${h.at18 ? "Si tienes 18 y sigues en la preparatoria, puede" : "Puede"} que solo se permita desde ${clockEs(l)}, así que no puedo saber si está bien.`,
        ev("shift", { actual: a, limit: l }));
    }
    return ruleFinding(r, v,
      `Your shift on ${d} starts at ${fmtClock(a)}. The earliest allowed is ${fmtClock(l)}.`,
      `Tu turno del ${dEs} empieza a ${clockEs(a)} Se permite desde ${clockEs(l)}`,
      ev("shift", { actual: a, limit: l }));
  }
  if (h.kind === "school_hours") {
    return ruleFinding(r, v,
      `Your shift on ${d} overlaps school hours.`, `Tu turno del ${dEs} se cruza con tu horario de clases.`, ev("shift"));
  }
  if (h.kind === "meal") {
    const hours = fmtHours(h.actual ?? 0);
    if (!shift || shift.break_min === undefined) {
      return ruleFinding(r, "cant_tell",
        `Your ${hours}-hour shift on ${d} has no break listed.`, `Tu turno de ${hours} horas del ${dEs} no muestra descanso.`,
        ev("shift", { actual: "none listed" }));
    }
    const brk = shift?.break_min ?? 0;
    return ruleFinding(r, v,
      `Your ${hours}-hour shift on ${d} has ${brk === 0 ? "no break" : `a ${brk}-minute break`}. This rule asks for a longer one.`,
      `Tu turno de ${hours} horas del ${dEs} ${brk === 0 ? "no tiene descanso" : `tiene un descanso de ${brk} minutos`}. Esta regla pide ${brk === 0 ? "uno" : "uno más largo"}.`,
      ev("shift", { actual: brk }));
  }
  // task
  return ruleFinding(r, v,
    v === "cant_tell"
      ? `On ${d} one of your tasks may or may not be allowed at your age.`
      : `On ${d} one of your tasks may not be allowed at your age.`,
    v === "cant_tell"
      ? `El ${dEs} una de tus tareas puede o no estar permitida a tu edad.`
      : `El ${dEs} una de tus tareas puede que no esté permitida a tu edad.`,
    ev("shift"));
}

function minutesEnd(s: Shift): number {
  const a = toMin(s.start);
  const b = toMin(s.end as string);
  return b <= a ? b + 1440 : b;
}

/** "Can't tell for your state" note (federal only), shown for under-18 workers. */
export function stateNote(profile: Profile, covered: boolean, topic: "hours" | "pay"): Finding | null {
  const es = topic === "hours" ? "horas" : "pago";
  if (profile.state === "")
    return noteFinding("state.not_set", "cant_tell",
      `You didn't pick a state, so I only checked federal ${topic} rules.`,
      `No elegiste un estado, así que solo revisé las reglas federales de ${es}.`,
      "Your state may have stricter rules. Add your state to check them.",
      "Tu estado puede tener reglas más estrictas. Agrega tu estado para revisarlas.", { scope: "profile" });
  if (covered) return null;
  // Mississippi: a state file with only a few rules in it (isCoveredState).
  if (profile.state === "MS") return noteFinding("state.not_covered", "cant_tell",
    `Can't tell for your state: Mississippi's law site wouldn't open for me, so I only have a few of its rules. I checked the federal ${topic} rules.`,
    `No puedo saberlo para tu estado: el sitio de leyes de Misisipi no me abrió, así que solo tengo unas pocas de sus reglas. Revisé las reglas federales de ${es}.`,
    "Federal rules still apply. Your state may add stricter ones.",
    "Las reglas federales siguen aplicando. Tu estado puede tener reglas más estrictas.", { scope: "profile" });
  return noteFinding("state.not_covered", "cant_tell",
    `Can't tell for your state: I only know federal ${topic} rules for ${profile.state} so far.`,
    `No puedo saberlo para tu estado: por ahora solo conozco las reglas federales de ${es} para ${profile.state}.`,
    "Federal rules still apply. Your state may add stricter ones.",
    "Las reglas federales siguen aplicando. Tu estado puede tener reglas más estrictas.", { scope: "profile" });
}

/**
 * Connecticut at 14-15 (job 640): the state asks for 16 in most jobs, and lets younger teens do the rest mostly in school vacations.
 * The kind of job is unknown, so no shift there can be a plain "Looks OK".
 */
export function mostJobsAt16Note(rule: Rule): Finding {
  return ruleFinding(rule, "cant_tell",
    "In Connecticut, most jobs are for 16 and up. Under 16, many of the others are only OK in a school vacation. I can't see your kind of job, so I can't tell.",
    "En Connecticut, la mayoría de los trabajos son para personas de 16 años o más. Con menos de 16, muchos de los otros solo se permiten en vacaciones escolares. No veo qué trabajo tienes, así que no puedo saberlo.",
    { scope: "profile" });
}

/** Overtime the tables only list as a gap (AK, CO, NV by the day; KY, CT for a 7th day). The words come from the state page the gap points to. */
export function overtimeGapFinding(gap: OvertimeGap, why: "long_day" | "no_log" | "seventh" | "seventh_no_log", evidence: Finding["evidence"]): Finding {
  const cite = citeFor({ url: gap.url, jurisdiction: gap.state as Jurisdiction, read_on: gap.read_on });
  const seventh = why === "seventh";
  return {
    rule_id: seventh || why === "seventh_no_log" ? "paystub.seventh_day" : "paystub.daily_overtime", verdict: "cant_tell",
    plain_words: seventh ? `You worked 7 days in a row. ${gap.name} asks for extra pay on the 7th day in some jobs, so some pay may be missing.`
      : why === "seventh_no_log" ? `${gap.name} asks for extra pay in some jobs when you work 7 days in a row. I can't check that without a full shift log.`
      : why === "long_day" ? `${gap.name} also pays many workers overtime after ${gap.daily} hours in a day, so some overtime may be missing.`
      : `${gap.name} also pays many workers overtime after ${gap.daily} hours in a day. I can't check that without a full shift log.`,
    plain_words_es: seventh ? `Trabajaste 7 días seguidos. ${gap.name} pide pago extra por el séptimo día en algunos trabajos, así que puede faltar pago.`
      : why === "seventh_no_log" ? `${gap.name} pide pago extra en algunos trabajos cuando trabajas 7 días seguidos. No puedo revisarlo sin un registro completo de turnos.`
      : why === "long_day" ? `${gap.name} también exige pagar horas extra a muchos trabajadores después de ${gap.daily} horas en un día, así que puede faltar pago extra.`
      : `${gap.name} también exige pagar horas extra a muchos trabajadores después de ${gap.daily} horas en un día. No puedo revisarlo sin un registro completo de turnos.`,
    why: "Some jobs are left out of this rule, and I can't see which kind yours is. The state page explains who it covers.",
    why_es: "Algunos trabajos quedan fuera de esta regla, y no veo de qué tipo es el tuyo. La página del estado explica a quién cubre.",
    cite, source_url: gap.url, evidence,
  };
}

/** Fewer hours off than the state asks for between two shifts, or between a late shift and school (DE). */
export function restFinding(rule: Rule, need: number, gap: number, s: { id?: string; date: string }, before: "shift" | "school"): Finding {
  const d = fmtDate(s.date);
  const dEs = fmtDate(s.date, "es");
  return ruleFinding(rule, "cant_tell",
    before === "shift"
      ? `You have ${fmtHours(gap)} hours off before your shift on ${d}. You may need ${fmtHours(need)}, so I can't tell if this is OK.`
      : `After your late shift on ${d} you have about ${fmtHours(gap)} hours before school. You may need ${fmtHours(need)}. I guessed school starts at 8 AM, so I can't tell.`,
    before === "shift"
      ? `Tienes ${fmtHours(gap)} horas libres antes de tu turno del ${dEs}. Puede que necesites ${fmtHours(need)}, así que no puedo saber si está bien.`
      : `Después de tu turno del ${dEs}, que termina tarde, tienes unas ${fmtHours(gap)} horas antes de la escuela. Puede que necesites ${fmtHours(need)}. Supuse que la escuela empieza a las 8 a. m., así que no puedo saberlo.`,
    { scope: "shift", kind: "rest", date: s.date, shift_id: s.id, actual: gap, limit: need });
}

/**
 * 13 or younger (job 060): federal law sets 14 as the usual minimum age for non-farm jobs (29 CFR 570.2), with a few exceptions.
 * jg2's table marks this "can't tell"; I show "may break" with the exceptions spelled out, because a typical first job
 * (store, restaurant) is not one of them. Flagged for Vedhanth/jg2 in the job 060 handoff.
 */
export function underFourteenNote(rule: Rule, jobStated = true): Finding {
  const [en, es] = jobStated ? ["This job may", "Este trabajo puede"] : ["If you have a job now, it may", "Si ya tienes un trabajo, puede"];
  return {
    rule_id: rule.id, verdict: "may_break",
    plain_words: `At 13 or younger, most jobs aren't allowed yet. ${en} break that rule unless it's one of the exceptions.`,
    plain_words_es: `A los 13 años o menos, la mayoría de los trabajos todavía no están permitidos. ${es} romper esa regla, a menos que sea una de las excepciones.`,
    why: "Federal law usually starts most jobs at 14. Exceptions: delivering newspapers, acting, babysitting, some farm work, and working in your parents' own business.",
    why_es: "Por ley federal, la edad mínima para la mayoría de los trabajos es 14 años. Excepciones: repartir periódicos, actuar, cuidar niños, algunos trabajos de campo y trabajar en el negocio de tus padres.",
    cite: citeFor(rule), source_url: rule.url, evidence: { scope: "profile" },
  };
}

/** 13 or younger on a farm (job 580): the federal age rule leaves out some farm work, and a story doesn't show which kind it is. */
export function underFourteenFarmNote(rule: Rule): Finding {
  return {
    ...underFourteenNote(rule), verdict: "cant_tell",
    plain_words: "At 13 or younger, some farm work is allowed and some isn't. I can't see which kind yours is, so I can't tell.",
    plain_words_es: "A los 13 años o menos, algunos trabajos de campo están permitidos y otros no. No veo de qué tipo es el tuyo, así que no puedo saberlo.",
  };
}
