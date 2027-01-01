/**
 * Message drafts built by code from findings (no AI). The person edits and sends them; the app never sends anything.
 */
import type { Finding, Profile } from "@/lib/schema";
import type { Lang } from "@/lib/rules/format";
import { clockEs, fmtClock, fmtDate, fmtHours, fmtMoney } from "@/lib/rules/format";
import { translateCite } from "@/lib/rules/live/adapt";

export type DraftKind = "manager" | "office" | "school" | "times" | "save";
export type Tone = "friendly" | "facts";
export interface DraftInput { profile: Profile | null; findings: Finding[]; owed: number; employer?: string; /** Only for "times" (Fix my week). */ week?: WeekChange }
export interface WeekChange { week_start: string; lines: string[]; /** Shifts with no end time on the schedule. */ noEnd: string[] }

const AGE_WORDS: Record<Lang, Record<Profile["age_band"], string>> = {
  en: { "under-14": "13 or younger", "14-15": "14 or 15", "16-17": "16 or 17", "18+": "18 or older" },
  es: { "under-14": "13 años o menos", "14-15": "14 o 15 años", "16-17": "16 o 17 años", "18+": "18 años o más" },
};

/** Swap "you/your" to "I/my" for findings that have no structured evidence. */
function firstPerson(s: string, lang: Lang): string {
  if (lang === "es") return s.replace(/\b(t)(us|u|e)\b/gi, (_, t: string, rest: string) => (t === "T" ? "M" : "m") + ({ us: "is", u: "i", e: "e" }[rest.toLowerCase()] ?? rest));
  return s.replace(/\bYou're\b/g, "I'm").replace(/\byou're\b/g, "I'm").replace(/\bYour\b/g, "My").replace(/\byour\b/g, "my").replace(/\bYou\b/g, "I").replace(/\byou\b/g, "me");
}

/** One first-person line per finding, e.g. "Tue, Jan 12: 7.5 hours on a school day (the limit is 3)". */
export function factLine(f: Finding, lang: Lang): string {
  const e = f.evidence;
  const num = (v: unknown) => (typeof v === "number" ? v : null);
  const actual = num(e.actual);
  const limit = num(e.limit);
  const kind = f.evidence.kind ?? "";
  if (kind === "daily_hours" && e.date && actual !== null && limit !== null) {
    return lang === "en" ? `${fmtDate(e.date, lang)}: ${fmtHours(actual)} hours in one day (the limit is ${fmtHours(limit)})`
      : `${fmtDate(e.date, lang)}: ${fmtHours(actual)} horas en un día (el límite es ${fmtHours(limit)})`;
  }
  if (kind === "time_window" && e.date && actual !== null && limit !== null) {
    const late = actual > limit;
    if (lang === "en") return `${fmtDate(e.date, lang)}: shift ${late ? "ends" : "starts"} at ${fmtClock(actual, lang)} (allowed ${late ? "until" : "from"} ${fmtClock(limit, lang)})`;
    return `${fmtDate(e.date, lang)}: el turno ${late ? "termina" : "empieza"} a ${clockEs(actual)} (se permite ${late ? "hasta" : "desde"} ${clockEs(limit)})`;
  }
  if (kind === "weekly_hours" && e.week_start && actual !== null && limit !== null) {
    return lang === "en" ? `Week of ${fmtDate(e.week_start, lang)}: ${fmtHours(actual)} hours (the limit is ${fmtHours(limit)})`
      : `Semana del ${fmtDate(e.week_start, lang)}: ${fmtHours(actual)} horas (el límite es ${fmtHours(limit)})`;
  }
  const words = firstPerson(lang === "en" ? f.plain_words : f.plain_words_es, lang).replace(/(?<! [ap]\. m)\.$/, "");
  return e.date && !words.includes(fmtDate(e.date, lang)) ? `${fmtDate(e.date, lang)}: ${words}` : words;
}

export const flagged = (findings: Finding[]) => findings.filter((f) => f.verdict === "may_break");

export function buildDraft(kind: DraftKind, tone: Tone, lang: Lang, input: DraftInput): string {
  const items = flagged(input.findings);
  const bullets = items.map((f) => `• ${factLine(f, lang)}${tone === "facts" ? ` (${translateCite(f.cite, lang)})` : ""}`).join("\n");
  const age = input.profile ? AGE_WORDS[lang][input.profile.age_band] : null;
  const owed = input.owed > 0 ? fmtMoney(input.owed) : null;
  const sources = [...new Set(items.map((f) => f.source_url))].join("\n");
  const en = lang === "en";

  if (kind === "times") {
    const { week_start, lines, noEnd } = input.week ?? { week_start: "", lines: [], noEnd: [] };
    const week = week_start ? fmtDate(week_start, lang) : "";
    const days = noEnd.map((d) => fmtDate(d, lang)).join(", ");
    return (en
      ? [`Hi! Could we change my hours for the week of ${week}?`, `${age ? `I'm ${age}. ` : ""}I looked up the hour rules for my age, and this week may go past them. These times fit the rules I checked${days ? ", not counting a shift with no end time" : ""}:`,
          lines.map((l) => `• ${l}`).join("\n"), days ? `I also don't see an end time for ${days}. When ${noEnd.length > 1 ? "do those shifts" : "does that shift"} end?` : "", `Could that work? Thanks!`, `— [your name]`]
      : [`¡Hola! ¿Podemos cambiar mis horas de la semana del ${week}?`, `${age ? `Tengo ${age}. ` : ""}Busqué las reglas de horas para mi edad y puede que esta semana las pase. Estas horas cumplen las reglas que revisé${days ? ", sin contar un turno sin hora de salida" : ""}:`,
          lines.map((l) => `• ${l}`).join("\n"), days ? `Tampoco veo la hora de salida del ${days}. ¿A qué hora ${noEnd.length > 1 ? "terminan esos turnos" : "termina ese turno"}?` : "", `¿Se puede? ¡Gracias!`, `— [tu nombre]`]).filter(Boolean).join("\n\n");
  }

  if (kind === "manager") {
    if (tone === "friendly") {
      return en
        ? [`Hi! Quick question about my schedule and pay.`, age ? `I'm ${age}, and I looked up the work rules for my age.` : `I looked up the work rules for my job.`,
            `A few things may not fit them:`, bullets, owed ? `My pay may be short about ${owed}.` : "", `Could we look at this together? I like working here and want to do it the right way. Thanks!`, `— [your name]`]
            .filter(Boolean).join("\n\n")
        : [`¡Hola! Tengo una pregunta sobre mi horario y mi pago.`, age ? `Tengo ${age} y busqué las reglas de trabajo para mi edad.` : `Busqué las reglas de trabajo para mi empleo.`,
            `Puede que algunas cosas no cumplan las reglas:`, bullets, owed ? `Puede que me falten unos ${owed} de pago.` : "", `¿Podemos revisarlo juntos? Me gusta trabajar aquí y quiero hacerlo bien. ¡Gracias!`, `— [tu nombre]`]
            .filter(Boolean).join("\n\n");
    }
    return en
      ? [`Hello,`, age ? `I am ${age}. I checked my schedule and pay against the rules for my age. These items may not follow them:` : `I checked my schedule and pay against the rules. These items may not follow them:`,
          bullets, owed ? `Amount that may be owed: ${owed}.` : "", `Sources:\n${sources}`, `Please let me know how we can fix this. Thank you.`, `— [your name]`].filter(Boolean).join("\n\n")
      : [`Hola:`, age ? `Tengo ${age}. Revisé mi horario y mi pago con las reglas para mi edad. Puede que estas cosas no cumplan las reglas:` : `Revisé mi horario y mi pago con las reglas. Puede que estas cosas no cumplan las reglas:`,
          bullets, owed ? `Cantidad que puede que me deban: ${owed}.` : "", `Fuentes:\n${sources}`, `Por favor díganme cómo lo podemos arreglar. Gracias.`, `— [tu nombre]`].filter(Boolean).join("\n\n");
  }

  if (kind === "school") {
    return en
      ? [`Hello,`, `I'm a student with a work permit from our school${age ? `, and I'm ${age}` : ""}. My schedule or pay at ${input.employer ?? "[employer name]"} may not follow the rules for my age:`,
          bullets, tone === "facts" ? `Sources:\n${sources}` : "", `Could you help me with the next step? Thank you.`, `— [your name], [grade]`].filter(Boolean).join("\n\n")
      : [`Hola:`, `Soy estudiante y tengo el permiso de trabajo para menores que da la escuela${age ? `, y tengo ${age}` : ""}. Puede que mi horario o mi pago en ${input.employer ?? "[nombre del empleador]"} no sigan las reglas para mi edad:`,
          bullets, tone === "facts" ? `Fuentes:\n${sources}` : "", `¿Me pueden ayudar con el siguiente paso? Gracias.`, `— [tu nombre], [grado]`].filter(Boolean).join("\n\n");
  }

  // office: a fact sheet the person copies into the official form themselves
  return en
    ? [kind === "save" ? "My saved facts (nothing sent):" : `Facts for my complaint (I will send this myself):`, `Age: ${age ?? "[your age]"}`, `State: ${input.profile?.state || "[your state]"}`, `Employer: ${input.employer ?? "[employer name and address]"}`,
        `What may be wrong:\n${items.map((f) => `• ${factLine(f, lang)} (${f.cite})`).join("\n")}`, owed ? `Pay that may be owed: ${owed}` : "", `Sources:\n${sources}`].filter(Boolean).join("\n\n")
    : [kind === "save" ? "Mis datos guardados (no se ha enviado nada):" : `Datos para mi queja (yo la enviaré):`, `Edad: ${age ?? "[tu edad]"}`, `Estado: ${input.profile?.state || "[tu estado]"}`, `Empleador: ${input.employer ?? "[nombre y dirección del empleador]"}`,
        `Lo que puede estar mal:\n${items.map((f) => `• ${factLine(f, lang)} (${translateCite(f.cite, lang)})`).join("\n")}`, owed ? `Pago que puede que me deban: ${owed}` : "", `Fuentes:\n${sources}`].filter(Boolean).join("\n\n");
}

export const draftSubject = (kind: DraftKind, lang: Lang) =>
  kind === "times" ? (lang === "en" ? "New hours for my week" : "Horas nuevas para mi semana") : lang === "en" ? (kind === "manager" ? "Question about my schedule and pay" : kind === "school" ? "Work permit question" : "Wage and hour facts")
    : kind === "manager" ? "Pregunta sobre mi horario y pago" : kind === "school" ? "Pregunta sobre mi permiso de trabajo para menores" : "Datos de salario y horas";
