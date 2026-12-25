import type { Hit } from "@/lib/rules/live/engine";
import { clockEs, fmtClock, fmtDate, fmtHours, type Lang } from "@/lib/rules/format";
import { toMin, weekday } from "@/lib/rules/time";
import type { NewTimes, Times } from "./change";

/** Everything the "Fix my week" panel and its message say, English and Spanish. It says "breaks no rule I check", never "legal" alone. */

const DAYS: Record<Lang, string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
};
export const dayName = (date: string, lang: Lang): string => DAYS[lang][weekday(date)];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Spanish times already end in a period ("p. m."), so the sentence needs no second one. */
const stop = (s: string) => (s.endsWith(".") ? s : `${s}.`);

export const rangeText = (t: Times, lang: Lang): string =>
  lang === "en" ? `${fmtClock(t.start, lang)} to ${fmtClock(t.end, lang)}` : `${fmtClock(t.start, lang)} a ${fmtClock(t.end, lang)}`;

export interface Change { date: string; old: Times; now: NewTimes; /** Another shift is on the same date, so the day alone does not say which one. */ twice?: boolean }

/** One changed shift in plain words: "Tuesday ends at 7:00 PM, not 11:30 PM." */
export function changeText({ date, old, now, twice }: Change, lang: Lang): string {
  const day = dayName(date, lang);
  if (lang === "en") {
    const who = twice ? `${day}'s ${fmtClock(old.start)} shift` : day;
    if (now === null) return twice ? `Skip ${who}.` : `No work on ${day}.`;
    if (now.start === old.start) return `${who} ends at ${fmtClock(now.end)}, not ${fmtClock(old.end)}.`;
    if (now.end === old.end) return `${who} starts at ${fmtClock(now.start)}, not ${fmtClock(old.start)}.`;
    return `${who} is ${rangeText(now, lang)}, not ${rangeText(old, lang)}.`;
  }
  const who = twice ? `El turno del ${day} de ${clockEs(old.start)}` : `El ${day}`;
  if (now === null) return twice ? stop(`No trabajes el turno del ${day} de ${clockEs(old.start)}`) : `El ${day} no se trabaja.`;
  if (now.start === old.start) return stop(`${who} termina a ${clockEs(now.end)}, no a ${clockEs(old.end)}`);
  if (now.end === old.end) return stop(`${who} empieza a ${clockEs(now.start)}, no a ${clockEs(old.start)}`);
  return stop(`${who} es de ${clockEs(now.start)} a ${clockEs(now.end)}, no de ${clockEs(old.start)} a ${clockEs(old.end)}`);
}

/** Why the shift can't keep 15 more minutes: the limit it would pass. */
export function whyText(h: Pick<Hit, "kind" | "limit" | "actual"> & { rule?: Pick<Hit["rule"], "check"> }, lang: Lang): string {
  const n = h.limit ?? 0;
  const hours = fmtHours(n);
  const en = lang === "en";
  if (h.kind === "weekly_hours") return en ? `The most for this week is ${hours} hours.` : `El máximo para esta semana es de ${hours} horas.`;
  if (h.kind === "daily_hours") return en ? `The most for that day is ${hours} hours.` : `El máximo para ese día es de ${hours} horas.`;
  if (h.kind === "days_week") return en ? `The most is ${hours} days a week.` : `El máximo es de ${hours} días por semana.`;
  if (h.kind === "school_hours") return en ? "More time would run into school hours." : "Más tiempo caería en horas de clases.";
  // The engine reports the end of the shift and the latest time, also when the start is the problem. Then the earliest time is in the rule.
  if (h.limit !== undefined && (h.actual ?? 0) > n) return en ? `Work can't go past ${fmtClock(n)} that day.` : stop(`Ese día no se puede trabajar después de ${clockEs(n)}`);
  const earliest = (h.rule?.check as { earliest?: string } | undefined)?.earliest;
  if (!earliest) return en ? "More time would pass the hours allowed that day." : "Más tiempo pasaría las horas permitidas ese día.";
  return en ? `Work can't start before ${fmtClock(toMin(earliest))} that day.` : stop(`Ese día no se puede empezar antes de ${clockEs(toMin(earliest))}`);
}

const list = (xs: string[], lang: Lang) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${lang === "en" ? "and" : "y"} ${xs[xs.length - 1]}`);
const daysOf = (dates: string[], lang: Lang) => list([...new Set(dates)].map((d) => (lang === "en" ? dayName(d, lang) : `el ${dayName(d, lang)}`)), lang);

const en = {
  button: "Fix my week", again: "Show my old times", back: "Show the new times", working: "Working it out…",
  before: "These hours may break a rule.",
  beforeSub: "One tap finds the closest week that breaks no rule I check.",
  done: "This week breaks no rule I check.",
  hoursDone: "These hours break no rule I check.",
  openDone: "The shifts with an end time break no rule I check.",
  open: "A shift with no end time is not counted, so this can still change.",
  smallest: "In 15-minute steps, it is the smallest change that does it.",
  kept: "Skipping all the work is a smaller change. This keeps work in the week.",
  doubtBelow: "I can't tell about everything. See below.",
  week: (date: string) => `Week of ${date}`,
  one: "This is one option. I ran out of time before I could look at every other one.",
  hours: (now: string, old: string) => (now === old ? `Still ${now} hours.` : `${now} hours, not ${old}.`),
  off: "Off",
  was: (r: string) => `was ${r}`,
  overlap: "Two of these shifts overlap. Fix their times first, then I can fix the week.",
  none: "I found no hours on these days that break no rule I check.",
  unsure: "I can't find new hours I'm sure about. Check the times of these shifts first.",
  federal: "I only checked the federal rules, because no state is picked. Your state may have stricter ones.",
  missing: "Most of your state's own rules are missing here, so this is mostly the federal rules.",
  skipped: (dates: string[]) => `I left ${daysOf(dates, "en")} alone, because I don't know when ${dates.length > 1 ? "those shifts end" : "it ends"}. Those hours are not counted, so add the end time and fix the week again.`,
  task: "New hours don't fix a task. Ask to swap this one:",
  meal: "New hours don't fix a missing break. Ask for this one:",
  doubt: "I still can't tell about this:",
  message: "Message to your manager (you can edit it)",
  copy: "Copy message", copied: "Copied!", sms: "Open in Messages", lang: "Message language",
  send: "You send it. The app never does. This is information, not legal advice.",
};
const es: typeof en = {
  button: "Arreglar mi semana", again: "Ver mis horas de antes", back: "Ver las horas nuevas", working: "Buscando…",
  before: "Puede que estas horas no cumplan una regla.",
  beforeSub: "Con un toque busco la semana más parecida que no rompe ninguna regla que reviso.",
  done: "Esta semana no rompe ninguna regla que reviso.",
  hoursDone: "Estas horas no rompen ninguna regla que reviso.",
  openDone: "Los turnos con hora de salida no rompen ninguna regla que reviso.",
  open: "Un turno sin hora de salida no está contado, así que esto todavía puede cambiar.",
  smallest: "En pasos de 15 minutos, es el cambio más pequeño que lo logra.",
  kept: "No trabajar nada es un cambio más pequeño. Así sigues con trabajo esta semana.",
  doubtBelow: "No puedo saberlo todo. Mira abajo.",
  week: (date) => `Semana del ${date}`,
  one: "Esta es una opción. Se acabó el tiempo antes de poder ver todas las demás.",
  hours: (now, old) => (now === old ? `Siguen siendo ${now} horas.` : `${now} horas, no ${old}.`),
  off: "Libre",
  was: (r) => `antes ${r}`,
  overlap: "Dos de estos turnos se cruzan. Corrige primero sus horas y luego arreglo la semana.",
  none: "No encontré horas en estos días que no rompan ninguna regla que reviso.",
  unsure: "No encuentro horas nuevas seguras. Revisa primero las horas de estos turnos.",
  federal: "Solo revisé las reglas federales, porque no hay un estado elegido. Tu estado puede tener reglas más estrictas.",
  missing: "Aquí faltan casi todas las reglas de tu estado, así que esto usa sobre todo las reglas federales.",
  skipped: (dates) => `No cambié ${daysOf(dates, "es")}, porque no sé a qué hora ${dates.length > 1 ? "terminan esos turnos" : "termina"}. Esas horas no están contadas: agrega la hora de salida y arregla la semana otra vez.`,
  task: "Cambiar las horas no arregla una tarea. Pide cambiar esta:",
  meal: "Cambiar las horas no arregla un descanso que falta. Pide este:",
  doubt: "Todavía no puedo saber esto:",
  message: "Mensaje para tu gerente (lo puedes cambiar)",
  copy: "Copiar mensaje", copied: "¡Copiado!", sms: "Abrir en Mensajes", lang: "Idioma del mensaje",
  send: "Tú lo envías. La app nunca lo hace. Esto es información, no consejo legal.",
};
export const fixCopy: Record<Lang, typeof en> = { en, es };

/** The lines the manager reads: new time first, then what it is now. */
export const messageLine = ({ date, old, now }: Change, lang: Lang): string => {
  const day = cap(fmtDate(date, lang));
  if (lang === "en") return `${day}: ${now ? rangeText(now, lang) : "off"} (now ${rangeText(old, lang)})`;
  return `${day}: ${now ? rangeText(now, lang) : "libre"} (ahora ${rangeText(old, lang)})`;
};
export { cap };
