import type { Finding, Profile, Shift, Verdict } from "@/lib/schema";
import type { Rule } from "../data/rules";
import { FEDERAL_PAGE } from "../common";
import { fmtClock, fmtDate, fmtHours } from "../format";
import { toMin } from "../time";
import { citeFor, ruleWords, sevToVerdict } from "./adapt";
import type { Hit } from "./engine";


/** A finding about a pseudo-rule (not one of jg2's 371 or the 3 extra hazardous orders): the app's own note, with a real link. */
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
    : onDate.find((s) => h.kind === "time_window" && s.end && h.actual === minutesEnd(s)) ?? onDate[0];
  const d = date ? fmtDate(date) : "";
  const dEs = date ? fmtDate(date, "es") : "";
  const ev = (scope: Finding["evidence"]["scope"], more: Partial<Finding["evidence"]> = {}): Finding["evidence"] => ({
    scope, kind: h.kind === "pay" ? undefined : h.kind, ...(date ? { date } : {}), ...(shift?.id ? { shift_id: shift.id } : {}), ...more,
  });

  if (h.kind === "daily_hours" && v === "cant_tell") {
    // Only the "school week" day limit (MI) on a day without school gets here: the law doesn't say if that day counts.
    const a = h.actual ?? 0;
    const l = h.limit ?? 0;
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
      `The week of ${w} adds up to ${fmtHours(a)} hours. The limit is ${fmtHours(l)}.`,
      `La semana del ${fmtDate(weekStartDate, "es")} suma ${fmtHours(a)} horas. El límite es ${fmtHours(l)}.`,
      { scope: "week", kind: "weekly_hours", week_start: weekStartDate, actual: a, limit: l });
  }
  if (h.kind === "days_week") {
    const w = fmtDate(weekStartDate);
    return ruleFinding(r, v,
      `You're down for ${h.actual} days in the week of ${w}. The limit is ${h.limit}.`,
      `Tienes ${h.actual} días en la semana del ${fmtDate(weekStartDate, "es")}. El límite es ${h.limit}.`,
      { scope: "week", kind: "days_week", week_start: weekStartDate, actual: h.actual, limit: h.limit });
  }
  if (h.kind === "time_window") {
    const late = h.limit !== undefined && (h.actual ?? 0) > h.limit;
    if (late) {
      const a = h.actual as number;
      const l = h.limit as number;
      if (v === "cant_tell") {
        // Only unsureLateHits gets here: the earlier limit may be the one that counts.
        return ruleFinding(r, v,
          `Your shift on ${d} ends at ${fmtClock(a)}${a >= 1440 ? " the next day" : ""}. The latest may be ${fmtClock(l)}, so I can't tell if this is OK.`,
          `Tu turno del ${dEs} termina a las ${fmtClock(a, "es")}${a >= 1440 ? " del día siguiente" : ""}. Lo más tarde puede ser las ${fmtClock(l, "es")}, así que no puedo saber si está bien.`,
          ev("shift", { actual: a, limit: l }));
      }
      return ruleFinding(r, v,
        `Your shift on ${d} ends at ${fmtClock(a)}${a >= 1440 ? " the next day" : ""}. The latest allowed is ${fmtClock(l)}.`,
        `Tu turno del ${dEs} termina a las ${fmtClock(a, "es")}${a >= 1440 ? " del día siguiente" : ""}. Lo más tarde permitido es ${fmtClock(l, "es")}.`,
        ev("shift", { actual: a, limit: l }));
    }
    const earliest = toMin((r.check as { earliest?: string }).earliest ?? "00:00");
    const start = shift ? toMin(shift.start) : 0;
    return ruleFinding(r, v,
      `Your shift on ${d} starts at ${fmtClock(start)}. The earliest allowed is ${fmtClock(earliest)}.`,
      `Tu turno del ${dEs} empieza a las ${fmtClock(start, "es")}. Lo más temprano permitido es ${fmtClock(earliest, "es")}.`,
      ev("shift", { actual: start, limit: earliest }));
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
      `Tu turno de ${hours} horas del ${dEs} tiene ${brk === 0 ? "ningún descanso" : `un descanso de ${brk} minutos`}. Esta regla pide uno más largo.`,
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
  return noteFinding("state.not_covered", "cant_tell",
    `Can't tell for your state: I only know federal ${topic} rules for ${profile.state} so far.`,
    `No puedo saberlo para tu estado: por ahora solo conozco las reglas federales de ${es} para ${profile.state}.`,
    "Federal rules still apply. Your state may add stricter ones.",
    "Las reglas federales siguen aplicando. Tu estado puede tener reglas más estrictas.", { scope: "profile" });
}

/**
 * 13 or younger (job 060): federal law sets 14 as the usual minimum age for non-farm jobs (29 CFR 570.2), with a few exceptions.
 * jg2's table marks this "can't tell"; I show "may break" with the exceptions spelled out, because a typical first job
 * (store, restaurant) is not one of them. Flagged for Vedhanth/jg2 in the job 060 handoff.
 */
export function underFourteenNote(rule: Rule): Finding {
  return {
    rule_id: rule.id, verdict: "may_break",
    plain_words: "At 13 or younger, most jobs aren't allowed yet. This job may break that rule unless it's one of the exceptions.",
    plain_words_es: "A los 13 años o menos, la mayoría de los trabajos todavía no están permitidos. Este trabajo puede romper esa regla, a menos que sea una de las excepciones.",
    why: "Federal law usually starts most jobs at 14. Exceptions: delivering newspapers, acting, babysitting, some farm work, and working in your parents' own business.",
    why_es: "La ley federal casi siempre empieza la mayoría de los trabajos a los 14. Excepciones: repartir periódicos, actuar, cuidar niños, algunos trabajos de campo y trabajar en el negocio de tus padres.",
    cite: citeFor(rule), source_url: rule.url, evidence: { scope: "profile" },
  };
}
