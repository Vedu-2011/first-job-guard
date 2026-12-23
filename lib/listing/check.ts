import type { Finding, Profile, ShiftInput, Task, Verdict } from "@/lib/schema";
import { checkShifts, worstOf } from "@/lib/rules";
import { allRulesFor } from "@/lib/rules/live/engine";
import { fmtClock, fmtDate, type Lang } from "@/lib/rules/format";
import { TASK_TO_RULE_TAGS } from "@/lib/rules/live/adapt";
import { t } from "@/lib/i18n";
import type { ListingFacts, TimeRange } from "./read";

/**
 * Checks what a job listing says against the SAME rules the site uses (lib/rules: federal + the person's state).
 * The listing has no dates, so each shift time is checked on an example school day (or summer weekday) and an example Saturday.
 * Code decides every verdict; nothing here calls AI or the network.
 */

export type Topic = "task" | "adult" | "ruled_out" | "season" | "spanish" | "time" | "week" | "late" | "vague" | "profile";

export interface ListingItem {
  rule_id: string;
  verdict: Verdict;
  topic: Topic;
  text: Record<Lang, string>;
  why: Record<Lang, string>;
  cite: string;
  url: string;
  /** Short words copied from the official page (from the rule file), when the item comes from one rule. */
  quote: string | null;
  /** Listing tasks this item is about (task items only). */
  tasks?: Task[];
  /** Listing time range for time items, e.g. "4pm-11pm". */
  range?: string;
  /** For time and week items: what kind of limit, the example day, and the numbers (hours, or minutes after midnight). */
  fact?: { kind: string; day: DayKey | "week"; actual: number | null; limit: number | null };
}

export type DayKey = "weekday" | "summer" | "saturday" | "sunday";

export interface ListingResult {
  verdict: Verdict;
  items: ListingItem[];
  facts: ListingFacts;
  /** The job asks for an age older than the person (not a law issue, shown as a note). */
  asks_older: number | null;
}

// Example dates: a school week in January 2027 and a summer week in July 2027 (no holidays on these days).
const DAYS = {
  school: { weekday: "2027-01-12", saturday: "2027-01-16", sunday: "2027-01-17", weekStart: "2027-01-11" },
  summer: { weekday: "2027-07-13", saturday: "2027-07-17", sunday: "2027-07-18", weekStart: "2027-07-12" },
} as const;

const LOW_AGE: Record<Profile["age_band"], number> = { "under-14": 13, "14-15": 14, "16-17": 16, "18+": 18 };
const TIME_KINDS = new Set(["time_window", "daily_hours", "work_plus_school", "school_hours"]);
const hhmm = (min: number) => `${String(Math.floor((min % 1440) / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

const DAY_WORDS: Record<DayKey, Record<Lang, string>> = {
  weekday: { en: "a school day", es: "un día de escuela" },
  summer: { en: "a summer weekday", es: "un día entre semana en verano" },
  saturday: { en: "a Saturday", es: "un sábado" },
  sunday: { en: "a Sunday", es: "un domingo" },
};

/** "On Tue, Jan 12 your shift…" → "On a school day your shift…" (the listing has no real dates). */
export function undate(s: string, date: string, label: Record<Lang, string>, lang: Lang): string {
  const d = fmtDate(date, lang);
  if (lang === "es") {
    return s.replaceAll(`El ${d}`, `En ${label.es}`).replaceAll(`el ${d}`, `en ${label.es}`).replaceAll(`del ${d}`, `de ${label.es}`).replaceAll(d, label.es);
  }
  return s.replaceAll(d, label.en);
}

/**
 * One federal rule covers transport, warehouses and building work, and its saved quote is the warehouse line. The app only reaches it
 * from roofing, demolition and digging, so it quotes the building line: 29 CFR 570.33(n)(4), word for word from the saved eCFR page.
 */
const WIDE_RULE = "US.14-15.banned.transport_warehouse_utilities_construction";
const BUILDING_QUOTE = "Construction (including demolition and repair);";

function quoteFor(state: string, ruleId: string): string | null {
  if (ruleId === WIDE_RULE) return BUILDING_QUOTE;
  return allRulesFor(state).find((r) => r.id === ruleId)?.quote ?? null;
}

function toItem(f: Finding, topic: Topic, state: string, day?: { date: string; label: Record<Lang, string> }, extra?: Partial<ListingItem>): ListingItem {
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const fix = (s: string, lang: Lang) => (day ? cap(undate(s, day.date, day.label, lang)) : s);
  return {
    rule_id: f.rule_id, verdict: f.verdict, topic,
    text: { en: fix(f.plain_words, "en"), es: fix(f.plain_words_es, "es") },
    why: { en: f.why, es: f.why_es },
    cite: f.cite, url: f.source_url, quote: quoteFor(state, f.rule_id), ...extra,
  };
}

const realFindings = (fs: Finding[]) => fs.filter((f) => f.verdict !== "ok");

function checkTimes(profile: Profile, r: TimeRange): ListingItem[] {
  const days = profile.school_in_session ? DAYS.school : DAYS.summer;
  const out: ListingItem[] = [];
  const weekdayKey = profile.school_in_session ? ("weekday" as const) : ("summer" as const);
  const plan: [string, DayKey][] = [];
  if (r.days !== "weekend") plan.push([days.weekday, weekdayKey]);
  // A weekend or open-ended range is checked on a Saturday AND a Sunday: Sunday night is a school night in some states.
  if (r.days !== "weekday") plan.push([days.saturday, "saturday"], [days.sunday, "sunday"]);
  for (const [date, key] of plan) {
    const shift: ShiftInput = { id: "t", date, start: hhmm(r.start), end: hhmm(r.end), break_min: 0, tasks: [] };
    const res = checkShifts(profile, [shift]);
    for (const f of realFindings(res.findings)) {
      if (!TIME_KINDS.has(f.evidence.kind ?? "")) continue;
      const num = (v: unknown) => (typeof v === "number" ? v : null);
      const fact = { kind: f.evidence.kind ?? "", day: key, actual: num(f.evidence.actual), limit: num(f.evidence.limit) };
      // Same rule, same numbers as the Saturday finding: say it once.
      const same = (o: ListingItem) => o.rule_id === f.rule_id && o.fact?.kind === fact.kind && o.fact.actual === fact.actual && o.fact.limit === fact.limit;
      if (key === "sunday" && out.some(same)) continue;
      out.push(toItem(f, "time", profile.state, { date, label: DAY_WORDS[key] }, { range: r.text, fact }));
    }
  }
  return out;
}

/** Weekly hours spread evenly over 7 days; only the weekly total is kept from this made-up week. */
function checkWeek(profile: Profile, hours: number): ListingItem[] {
  const days = profile.school_in_session ? DAYS.school : DAYS.summer;
  // Rounded down, so 40 hours never becomes 40 hours and 1 minute.
  const perDay = Math.min(16 * 60, Math.floor((hours * 60) / 7));
  const [y, m, d] = days.weekStart.split("-").map(Number);
  const shifts: ShiftInput[] = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    const start = i < 5 ? 16 * 60 : 10 * 60;
    return { id: `w${i}`, date, start: hhmm(start), end: hhmm(start + perDay), break_min: 0, tasks: [] };
  });
  const res = checkShifts(profile, shifts);
  const weekLabel = { en: "a week like this", es: "una semana así" };
  return realFindings(res.findings).filter((f) => f.evidence.kind === "weekly_hours").map((f) => {
    const item = toItem(f, "week", profile.state, { date: days.weekStart, label: weekLabel });
    const limit = typeof f.evidence.limit === "number" ? f.evidence.limit : null;
    return {
      ...item,
      fact: { kind: "weekly_hours", day: "week" as const, actual: hours, limit },
      text: {
        en: `The listing says up to ${hours} hours a week. The limit for your age ${f.verdict === "cant_tell" ? "may be" : "is"} ${f.evidence.limit} hours in a week.`,
        es: `El anuncio dice hasta ${hours} horas por semana. El límite para tu edad ${f.verdict === "cant_tell" ? "puede ser" : "es"} ${f.evidence.limit} horas por semana.`,
      },
    };
  });
}

/** Hours a week that "full-time" usually means at the least. The law doesn't define it, so the text says "usually". */
const FULL_TIME_HOURS = 35;

/**
 * "Full-time" with no hours, at 14 or 15 in the school year: any usual full-time week is far over the school-week limit (federal: 18 hours),
 * so it may break a rule. At other ages, and in summer (federal limit 40), it can fit the law, so it stays "can't tell" (planner, job 620).
 */
function fullTimeItems(profile: Profile): ListingItem[] {
  return checkWeek(profile, FULL_TIME_HOURS).map((i) => ({
    ...i,
    fact: { kind: "full_time", day: "week" as const, actual: null, limit: i.fact?.limit ?? null },
    text: {
      en: `The listing says full-time. That usually means ${FULL_TIME_HOURS} hours a week or more. At 14 or 15, the limit is ${i.fact?.limit} hours in a school week.`,
      es: `El anuncio dice tiempo completo (full-time). Eso suele ser ${FULL_TIME_HOURS} horas por semana o más. A los 14 o 15 años, el límite es ${i.fact?.limit} horas en una semana con escuela.`,
    },
  }));
}

const FULL_TIME_WORD = /^full[- ]time$/i;

/** One example Saturday shift with every task the listing names; task findings and the profile notes come from it. */
function checkTasks(profile: Profile, tasks: Task[]): { items: ListingItem[]; notes: ListingItem[] } {
  const days = profile.school_in_session ? DAYS.school : DAYS.summer;
  const date = days.saturday;
  const res = checkShifts(profile, [{ id: "k", date, start: "10:00", end: "12:00", break_min: 0, tasks }]);
  const items = realFindings(res.findings).filter((f) => f.evidence.kind === "task").map((f) => {
    const item = toItem(f, "task", profile.state, { date, label: DAY_WORDS.saturday });
    const ruleTask = (allRulesFor(profile.state).find((r) => r.id === f.rule_id)?.check as { task?: string } | undefined)?.task;
    // The 14–15 "some cooking" can't-tell comes from the grill/fryer tag, which has no rule tag of its own.
    const cooking = ruleTask === "baking_and_most_cooking" && f.verdict === "cant_tell" && tasks.includes("cooking_grill_fryer");
    const named = cooking ? (["cooking_grill_fryer"] as Task[]) : tasks.filter((k) => ruleTask !== undefined && TASK_TO_RULE_TAGS[k].includes(ruleTask));
    if (!named.length) return item;
    const list = (lang: Lang) => named.map((k) => t(lang).tasks[k].toLowerCase()).join(", ");
    const text = f.verdict === "may_break"
      ? { en: `The listing mentions: ${list("en")}. That may not be allowed at your age.`, es: `El anuncio menciona: ${list("es")}. Puede que no esté permitido a tu edad.` }
      : { en: `The listing mentions: ${list("en")}. Some of this is allowed at your age and some isn't.`, es: `El anuncio menciona: ${list("es")}. Una parte está permitida a tu edad y otra no.` };
    return { ...item, text, tasks: named };
  });
  const notes = res.notes.filter((n) => n.verdict !== "ok").map((n) => toItem(n, "profile", profile.state));
  return { items, notes };
}

function lateItem(profile: Profile, words: string[]): ListingItem {
  const url = allRulesFor(profile.state).find((r) => (r.check as { type?: string }).type === "time_window")?.url
    ?? "https://www.dol.gov/agencies/whd/child-labor";
  const list = words.join(", ");
  return {
    verdict: "cant_tell", topic: "late",
    text: {
      en: `The listing mentions “${list}”. I can't tell the exact hours from that.`,
      es: `El anuncio menciona “${list}”. Con eso no puedo saber las horas exactas.`,
    },
    why: {
      en: "Teens have limits on hours and how late they can work. Ask what days and times you would work, then check them here.",
      es: "Los menores tienen límites de horas y de qué tan tarde pueden trabajar. Pregunta qué días y horas trabajarías y revísalos aquí.",
    },
    rule_id: "listing.late_words", cite: "", url, quote: null,
  };
}

/** "Must be 18 to use the baler": the employer keeps it for adults. Not a problem in the ad, but worth asking about. */
function adultItem(tasks: Task[]): ListingItem {
  const list = (lang: Lang) => tasks.map((k) => t(lang).tasks[k].toLowerCase()).join(", ");
  return {
    rule_id: "listing.adult_tasks", verdict: "cant_tell", topic: "adult",
    text: {
      en: `The listing says you must be 18 for some work: ${list("en")}.`,
      es: `El anuncio dice que hay que tener 18 años para algunas tareas: ${list("es")}.`,
    },
    why: {
      en: "That's a good sign. Ask if the job works without those tasks, so you're never asked to do them.",
      es: "Eso es buena señal. Pregunta si el trabajo se puede hacer sin esas tareas, para que nunca te las pidan.",
    },
    cite: "", url: DOL_CHILD_LABOR, quote: null, tasks,
  };
}

/** "Does not involve driving": the employer says so, and a teen should hear it from them too. */
function ruledOutItem(tasks: Task[]): ListingItem {
  const list = (lang: Lang) => tasks.map((k) => t(lang).tasks[k].toLowerCase()).join(", ");
  return {
    rule_id: "listing.ruled_out_tasks", verdict: "cant_tell", topic: "ruled_out",
    text: {
      en: `The listing seems to say this is not part of the job: ${list("en")}.`,
      es: `El anuncio parece decir que esto no es parte del trabajo: ${list("es")}.`,
    },
    why: {
      en: "Read that line yourself, then ask to be sure. The rules for your age may not allow it.",
      es: "Lee esa línea y pregunta para estar seguro. Puede que las reglas para tu edad no lo permitan.",
    },
    cite: "", url: DOL_CHILD_LABOR, quote: null, tasks,
  };
}

/** Weekly hours named only for the other part of the year. */
function seasonItem(school: boolean): ListingItem {
  return {
    rule_id: "listing.other_season", verdict: "cant_tell", topic: "season",
    text: school
      ? { en: "The listing gives weekly hours for summer, but not for school weeks.", es: "El anuncio da las horas por semana del verano, pero no las de semanas con escuela." }
      : { en: "The listing gives weekly hours for the school year, but not for summer.", es: "El anuncio da las horas por semana del año escolar, pero no las del verano." },
    why: {
      en: "The limits can change when school is in session. Ask how many hours you would work now.",
      es: "Los límites pueden cambiar cuando hay clases. Pregunta cuántas horas trabajarías ahora.",
    },
    cite: "", url: DOL_CHILD_LABOR, quote: null,
  };
}

const SPANISH: ListingItem = {
  rule_id: "listing.spanish", verdict: "cant_tell", topic: "spanish",
  text: {
    en: "Some of this listing looks like Spanish. I only read job tasks in English, so I may have missed some.",
    es: "Parte de este anuncio parece estar en español. Solo leo las tareas en inglés, así que puede que me falten algunas.",
  },
  why: {
    en: "Read the tasks yourself. Then add them to a shift in the app to check them.",
    es: "Lee las tareas. Luego agrégalas a un turno en la app para revisarlas.",
  },
  cite: "", url: "https://www.dol.gov/agencies/whd/child-labor", quote: null,
};

const DOL_CHILD_LABOR = "https://www.dol.gov/agencies/whd/child-labor";

const VAGUE: ListingItem = {
  rule_id: "listing.vague", verdict: "cant_tell", topic: "vague",
  text: {
    en: "The listing doesn't name tasks or shift times I can check.",
    es: "El anuncio no nombra tareas ni horarios que yo pueda revisar.",
  },
  why: {
    en: "Ask what you would do and what hours you would work. Then check again or log the shifts in the app.",
    es: "Pregunta qué harías y en qué horario. Luego revisa otra vez o anota los turnos en la app.",
  },
  cite: "", url: DOL_CHILD_LABOR, quote: null,
};

/** Under 18 and the listing shows no shift times or weekly hours: hour limits can't be checked, so never "Looks OK". */
const NO_HOURS: ListingItem = {
  rule_id: "listing.no_hours", verdict: "cant_tell", topic: "vague",
  text: {
    en: "The listing doesn't show shift times or weekly hours I can check.",
    es: "El anuncio no muestra horarios ni horas por semana que yo pueda revisar.",
  },
  why: {
    en: "Teens have limits on hours and how late they can work. Ask what hours you would work, then check them here.",
    es: "Los menores tienen límites de horas y de qué tan tarde pueden trabajar. Pregunta en qué horario trabajarías y revísalo aquí.",
  },
  cite: "", url: DOL_CHILD_LABOR, quote: null,
};

/** The listing asks for an age above the person's: not a law problem, but never a plain "Looks OK" either. */
function asksOlderItem(age: number): ListingItem {
  return {
    rule_id: "listing.asks_older", verdict: "cant_tell", topic: "profile",
    text: {
      en: `The listing asks for age ${age} or older, so this job may not be open to you.`,
      es: `El anuncio pide ${age} años o más, así que es posible que este trabajo no esté abierto para ti.`,
    },
    why: {
      en: "This is the employer's own rule, not a law. You can ask if they hire younger workers for some roles.",
      es: "Es una regla del empleador, no una ley. Puedes preguntar si contratan a menores para algunos puestos.",
    },
    cite: "", url: DOL_CHILD_LABOR, quote: null,
  };
}

function unclearItem(times: string[]): ListingItem {
  const list = times.join(", ");
  return {
    rule_id: "listing.unclear_times", verdict: "cant_tell", topic: "time",
    text: {
      en: `The listing shows times without AM or PM (“${list}”), so I can't check them.`,
      es: `El anuncio muestra horas sin AM ni PM (“${list}”), así que no puedo revisarlas.`,
    },
    why: {
      en: "Ask if those times are morning or evening. Then check again or log the shifts in the app.",
      es: "Pregunta si esas horas son de mañana o de tarde. Luego revisa otra vez o anota los turnos en la app.",
    },
    cite: "", url: DOL_CHILD_LABOR, quote: null,
  };
}

/** The weekly hours that fit now: the season the ad names, or the plain number. A summer-only number says nothing about a school week. */
export function weeklyFor(facts: ListingFacts, school: boolean): number | null {
  const ok = [facts.weekly_hours, school ? facts.weekly_school : facts.weekly_summer].filter((n) => n !== null);
  return ok.length ? Math.max(...ok) : null;
}

const itemKey = (i: ListingItem) => `${i.rule_id}|${i.topic}|${i.verdict}|${i.text.en}`;

export function checkListing(facts: ListingFacts, profile: Profile): ListingResult {
  const tasks = facts.tasks.filter((t) => t !== "other");
  const { items: taskItems, notes } = checkTasks(profile, tasks);
  const youth = profile.age_band !== "18+";
  const items: ListingItem[] = [...taskItems];
  for (const r of facts.ranges) items.push(...checkTimes(profile, r));
  const weekly = weeklyFor(facts, profile.school_in_session);
  if (weekly !== null) items.push(...checkWeek(profile, weekly));
  const adult = facts.adult_tasks.filter((k) => k !== "other" && !tasks.includes(k));
  if (youth && adult.length) items.push(adultItem(adult));
  const ruledOut = facts.ruled_out_tasks.filter((k) => k !== "other" && !tasks.includes(k) && !adult.includes(k));
  // Only tasks a rule limits at this age are worth a question: "no cashier work" isn't.
  const limited = youth ? ruledOut.filter((k) => checkTasks(profile, [k]).items.length > 0) : [];
  if (limited.length) items.push(ruledOutItem(limited));
  if (youth && facts.spanish) items.push(SPANISH);
  if (youth && weekly === null && (facts.weekly_summer ?? facts.weekly_school) !== null) items.push(seasonItem(profile.school_in_session));
  const unclear = facts.unclear_times ?? [];
  // Weekly hours in the ad say more than the word "full-time", so the word counts only when there are none.
  const noWeekly = weekly === null && facts.weekly_summer === null && facts.weekly_school === null;
  const fullTime = facts.full_time && noWeekly && profile.age_band === "14-15" && profile.school_in_session ? fullTimeItems(profile) : [];
  items.push(...fullTime);
  const late = fullTime.length ? facts.late_words.filter((w) => !FULL_TIME_WORD.test(w)) : facts.late_words;
  if (youth && late.length > 0) items.push(lateItem(profile, late));
  if (youth && unclear.length > 0) items.push(unclearItem(unclear));
  const noHours = facts.ranges.length === 0 && weekly === null && facts.late_words.length === 0 && !fullTime.length && unclear.length === 0;
  if (noHours && tasks.length === 0 && adult.length === 0 && ruledOut.length === 0) items.push(VAGUE);
  else if (noHours && youth) items.push(NO_HOURS);
  const asks = facts.min_age !== null && facts.min_age > LOW_AGE[profile.age_band] ? facts.min_age : null;
  if (asks !== null) items.push(asksOlderItem(asks));
  items.push(...notes);
  const unique = [...new Map(items.map((i) => [itemKey(i), i])).values()];
  const order: Record<Verdict, number> = { may_break: 0, cant_tell: 1, ok: 2 };
  unique.sort((a, b) => order[a.verdict] - order[b.verdict]);
  return { verdict: worstOf(unique.map((i) => i.verdict)), items: unique, facts, asks_older: asks };
}

/** "4:00 PM–11:00 PM" for showing a range the listing named. */
export const rangeLabel = (r: TimeRange, lang: Lang) => `${fmtClock(r.start, lang)}–${fmtClock(r.end, lang)}`;
