import type { Profile } from "@/lib/schema";
import { clockEs, fmtClock, fmtHours, type Lang } from "@/lib/rules/format";
import { translateCite } from "@/lib/rules/live/adapt";
import { t } from "@/lib/i18n";
import type { DayKey, ListingItem, ListingResult } from "./check";

/**
 * Builds a short, polite message with questions for the employer, from the listing check (code only, no AI).
 * The person edits, copies and sends it themselves; nothing is sent by the app or the extension.
 */

const AGE_WORDS: Record<Lang, Record<Profile["age_band"], string>> = {
  en: { "under-14": "13 or younger", "14-15": "14 or 15", "16-17": "16 or 17", "18+": "18 or older" },
  es: { "under-14": "13 años o menos", "14-15": "14 o 15 años", "16-17": "16 o 17 años", "18+": "18 años o más" },
};

const DAYS_PLURAL: Record<DayKey, Record<Lang, string>> = {
  weekday: { en: "school days", es: "días de escuela" },
  summer: { en: "summer weekdays", es: "días entre semana en verano" },
  saturday: { en: "weekends", es: "fines de semana" },
  sunday: { en: "Sundays", es: "domingos" },
};

function taskWords(i: ListingItem, lang: Lang): string {
  if (!i.tasks?.length) return lang === "en" ? "some of the tasks listed" : "algunas de las tareas del anuncio";
  return i.tasks.map((k) => t(lang).tasks[k].toLowerCase()).join(lang === "en" ? " and " : " y ");
}

/** One question per item, in the person's own voice. Null = nothing worth asking (e.g. a note about the state). */
export function questionFor(i: ListingItem, lang: Lang): string | null {
  const en = lang === "en";
  const cite = i.cite ? ` (${translateCite(i.cite, lang)})` : "";
  if (i.topic === "task") {
    const what = taskWords(i, lang);
    if (i.verdict === "may_break") {
      return en ? `The listing mentions ${what}. Would I be asked to do that? The rules for my age may not allow it${cite}.`
        : `El anuncio menciona ${what}. ¿Me pedirían hacer eso? Puede que las reglas para mi edad no lo permitan${cite}.`;
    }
    return en ? `Would I work with ${what}? Some of that is allowed at my age and some isn't, so I want to check first.`
      : `¿Trabajaría con ${what}? Una parte está permitida a mi edad y otra no, así que quiero revisar primero.`;
  }
  if ((i.topic === "time" || i.topic === "week") && i.fact) {
    const { kind, day, actual, limit } = i.fact;
    const range = i.range ?? "";
    const rangeEs = range.replace(/\.$/, ""); // "p.m." ends the Spanish sentence, so the period would double
    if (kind === "weekly_hours" && limit !== null) {
      return en ? `The listing says up to ${actual} hours a week. Could I work ${fmtHours(limit)} hours a week or less?${cite}`
        : `El anuncio dice hasta ${actual} horas por semana. ¿Podría trabajar ${fmtHours(limit)} horas por semana o menos?${cite}`;
    }
    if (kind === "full_time" && limit !== null) {
      return en ? `The listing says full-time. While school is in session, could I work ${fmtHours(limit)} hours a week or less?${cite}`
        : `El anuncio dice tiempo completo. Mientras hay clases, ¿podría trabajar ${fmtHours(limit)} horas por semana o menos?${cite}`;
    }
    if (day === "week") return null;
    const days = DAYS_PLURAL[day][lang];
    if (kind === "time_window" && actual !== null && limit !== null) {
      const late = actual > limit;
      if (en) return `The listing shows ${range} shifts. On ${days}, could my shift ${late ? "end by" : "start at"} ${fmtClock(limit, lang)} ${late ? "" : "or later"}?${cite}`.replace(" ?", "?");
      return `El anuncio muestra turnos de ${rangeEs}. En ${days}, ¿mi turno podría ${late ? "terminar a más tardar a" : "empezar a"} ${clockEs(limit)}${late ? "" : " o más tarde"}?${cite}`;
    }
    if (kind === "daily_hours" && limit !== null) {
      return en ? `The listing shows ${range} shifts. On ${days}, could I work ${fmtHours(limit)} hours or less?${cite}`
        : `El anuncio muestra turnos de ${rangeEs}. En ${days}, ¿podría trabajar ${fmtHours(limit)} horas o menos?${cite}`;
    }
    return en ? `The listing shows ${range} shifts. On ${days}, would my hours fit around school and the limits for my age?${cite}`
      : `El anuncio muestra turnos de ${rangeEs}. En ${days}, ¿mi horario respetaría la escuela y los límites para mi edad?${cite}`;
  }
  if (i.topic === "adult") {
    const what = taskWords(i, lang);
    return en ? `The listing says some work is for people 18 or older (${what}). Can I do this job without that?`
      : `El anuncio dice que algunas tareas son para mayores de 18 (${what}). ¿Puedo hacer este trabajo sin eso?`;
  }
  if (i.topic === "ruled_out") {
    const what = taskWords(i, lang);
    return en ? `The listing seems to say the job doesn't include ${what}. Is that right?`
      : `El anuncio parece decir que el trabajo no incluye ${what}. ¿Es así?`;
  }
  if (i.topic === "season") return en ? "How many hours a week would I work at this time of year?" : "¿Cuántas horas por semana trabajaría en esta época del año?";
  if (i.topic === "spanish") return en ? "What tasks would I do?" : "¿Qué tareas haría?";
  if (i.topic === "late") return en ? "What time do the late or closing shifts end?" : "¿A qué hora terminan los turnos de noche o de cierre?";
  if (i.topic === "vague") return en ? "What tasks would I do, and what days and hours would I work?" : "¿Qué tareas haría y qué días y horas trabajaría?";
  return null;
}

export function buildQuestions(result: ListingResult, profile: Profile, lang: Lang, job?: string): string {
  const en = lang === "en";
  const qs = [...new Set(result.items.map((i) => questionFor(i, lang)).filter((q): q is string => q !== null))];
  const age = AGE_WORDS[lang][profile.age_band];
  const jobName = job?.trim() ? job.trim().slice(0, 80) : null;
  const hello = en ? `Hi! I saw your listing${jobName ? ` for ${jobName}` : ""} and I'm interested.` : `¡Hola! Vi su anuncio${jobName ? ` de ${jobName}` : ""} y me interesa.`;
  if (!qs.length) {
    return en ? [hello, `I'm ${age}. Is this job open to someone my age? Thanks!`, "— [your name]"].join("\n\n")
      : [hello, `Tengo ${age}. ¿Este trabajo está abierto para alguien de mi edad? ¡Gracias!`, "— [tu nombre]"].join("\n\n");
  }
  const bullets = qs.map((q) => `• ${q}`).join("\n");
  return en
    ? [hello, `I'm ${age}, so before I apply I'd like to ask a few things:`, bullets, "Thank you!", "— [your name]"].join("\n\n")
    : [hello, `Tengo ${age}, así que antes de solicitar el trabajo quiero preguntar algunas cosas:`, bullets, "¡Gracias!", "— [tu nombre]"].join("\n\n");
}
