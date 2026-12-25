/**
 * Hybrid mode, part 4: a shift with no day stated ("I worked 9 hours", "I closed at 10"). The limits depend on the kind of day,
 * so code tries every kind of day the story leaves open. All of them break a rule: that is a finding, whatever day it was.
 * Only some do: that is a question. None do: nothing to say. It never guesses the day and never makes up a date.
 */
import type { Finding, Profile } from "@/lib/schema";
import { clockEs, fmtClock, fmtHours } from "@/lib/rules/format";
import type { StoryRead, StoryShift } from "./schema";

/** One example day per kind. For every state and age band these three give the same answer as all 14 days of a school week and a summer week. */
const DAYS = {
  school: { date: "2027-01-11", school: true, school_day: true },
  other: { date: "2027-01-16", school: true, school_day: false },
  summer: { date: "2027-07-13", school: false, school_day: false },
  /** A day off right before a school day (a Sunday). Only tried when the story says it was a day off; else "school" covers it. */
  eve: { date: "2027-01-24", school: true, school_day: false },
} as const;
type DayKind = keyof typeof DAYS;
export interface OpenDay { date: string; school: boolean; school_day: boolean }
/** Not the week before: that Monday is a holiday. */
const FRIDAY: OpenDay = { date: "2027-01-22", school: true, school_day: true };

/** The three things one shift alone can break: too many hours, too early, too late. */
export type Side = "hours" | "early" | "late";
export const SIDES: Side[] = ["hours", "early", "late"];

export interface OpenAsk {
  /** The rule shown on the card, and every rule the check used (any of them being proposed is answered by this card). */
  finding: Finding; ids: Set<string>;
  question: string; question_es: string;
}
export interface OpenChecks { found: { finding: Finding; ids: Set<string> }[]; asks: OpenAsk[] }

/** The story gives a time or a number of hours, but no day and no "it was a school day". */
export const dayIsOpen = (s: StoryShift): boolean =>
  !s.date && !s.weekday && s.school_day !== true && Boolean(s.start || s.end || s.hours !== null);

/** The kinds of day the story (and, for summer, the profile) leaves open for this shift. */
function dayKinds(s: StoryShift, read: StoryRead, profile: Profile): DayKind[] {
  const inSchool = read.school_in_session ?? (read.week_is_school_week ? true : profile.school_in_session ? null : false);
  const kinds: DayKind[] = [];
  const freeDay = s.school_day === false || read.week_is_school_week === false;
  if (inSchool !== false) kinds.push(...(freeDay ? ["other" as const, "eve" as const] : ["school" as const, "other" as const]));
  if (inSchool !== true) kinds.push("summer");
  return kinds;
}

const num = (x: unknown) => (typeof x === "number" ? x : 0);
export const sideOf = (f: Finding): Side | null =>
  f.evidence.kind === "daily_hours" ? "hours"
    : f.evidence.kind === "time_window" ? (num(f.evidence.actual) > num(f.evidence.limit) ? "late" : "early") : null;

/** "8 PM to before 10 PM": the end proves nothing, but the start is already past the limit. */
const startedPast = (s: StoryShift, limit: number) => s.start !== null && s.start_q !== "before" && minutes(s.start) >= limit;
/** "after 4 AM to 6:30 AM": the start proves nothing, but the end is already before the limit. */
const doneBefore = (s: StoryShift, limit: number) => s.end !== null && s.end_q !== "after" && minutes(s.end) <= limit;

/**
 * "before 10" is no proof of a late end, and "after 6" is no proof of an early start: the words only bound the time from the wrong side.
 * The same goes for an end worked out from a "before" start, and a start worked out from an "after" end.
 */
export function provable(s: StoryShift, side: Side, limit: number): boolean {
  if (side === "late") return s.end && s.end_q === "before" ? startedPast(s, limit) : Boolean(s.end) || s.start_q !== "before";
  if (side === "early") return s.start && s.start_q === "after" ? doneBefore(s, limit) : Boolean(s.start) || s.end_q !== "after";
  return s.hours !== null || (s.start_q !== "after" && s.end_q !== "before");
}

/** The strictest limit on one kind of day. A start that is too early: the later limit is the stricter one. */
const strictest = (fs: Finding[], side: Side) =>
  fs.reduce((a, b) => (side === "early" ? num(b.evidence.limit) > num(a.evidence.limit) : num(b.evidence.limit) < num(a.evidence.limit)) ? b : a);

/** What the school-day limit goes with: that day, the next day ("before a school day"), both, or either one. */
type Depends = "today" | "next" | "both" | "either";
/** Asks the engine, not the rule's fields: federal and state rules overlap. Friday has school today only, Sunday only the next day. */
function dependsOn(today: boolean, next: boolean): Depends {
  return today && next ? "either" : today ? "today" : next ? "next" : "both";
}

/** `check` runs the rule engine on this one shift, placed on one day, and returns only what the stated facts prove. `proven`: rules another shift already breaks. */
export function checkOpenShifts(read: StoryRead, profile: Profile, check: (s: StoryShift, day: OpenDay) => Finding[], proven: Set<string> = new Set()): OpenChecks {
  const found = new Map<string, OpenChecks["found"][number]>();
  const asks = new Map<string, OpenAsk>();
  for (const s of read.shifts.filter(dayIsOpen)) {
    const kinds = dayKinds(s, read, profile);
    const runs = kinds.map((k) => check(s, DAYS[k]));
    let flagged = false;
    for (const side of SIDES) {
      const perDay = runs.map((fs) => fs.filter((f) => sideOf(f) === side));
      const broken = kinds.flatMap((k, i) => (perDay[i].length ? [{ k, f: strictest(perDay[i], side) }] : []));
      if (!broken.length) continue;
      const limitOn = (day: OpenDay) => {
        const fs = check(s, day).filter((f) => sideOf(f) === side);
        return fs.length ? num(strictest(fs, side).evidence.limit) : null;
      };
      const onSchool = broken.find((b) => b.k === "school");
      const [fri, sun] = onSchool ? [limitOn(FRIDAY), limitOn(DAYS.eve)] : [null, null];
      const ids = new Set(perDay.flat().map((f) => f.rule_id));
      if (broken.length < kinds.length) {
        const card = broken[0].f;
        if (!asks.has(card.rule_id)) asks.set(card.rule_id, { finding: card, ids, ...question(broken.map((b) => b.k), kinds, onSchool ? dependsOn(fri !== null, sun !== null) : "next") });
        continue;
      }
      flagged = true;
      const limits = broken.map((b) => num(b.f.evidence.limit));
      const schoolLimit = onSchool ? num(onSchool.f.evidence.limit) : null;
      const finding = dateless(s, side, broken, {
        depends: onSchool ? dependsOn(fri === schoolLimit, sun === schoolLimit) : "next",
        upTo: [fri, sun].some((l) => l !== null && !limits.includes(l)),
      });
      const key = `${finding.rule_id}|${side}`;
      const before = found.get(key)?.finding.evidence.actual;
      const worse = before === undefined || (side === "early" ? num(finding.evidence.actual) < num(before) : num(finding.evidence.actual) > num(before));
      if (worse) found.set(key, { finding, ids });
    }
    // School hours only count on a school day, so without the day they are always a question. A shift that already shows a problem needs no more of them.
    const inClass = runs.flat().filter((f) => f.evidence.kind === "school_hours");
    if (!inClass.length || !kinds.includes("other") && !kinds.includes("summer") || flagged) continue;
    asks.set(inClass[0].rule_id, { finding: inClass[0], ids: new Set(inClass.map((f) => f.rule_id)), ...ASK_SCHOOL.today });
  }
  const foundIds = new Set([...found.values()].map((x) => x.finding.rule_id));
  const open = [...asks.values()].filter((a) => !foundIds.has(a.finding.rule_id) && !proven.has(a.finding.rule_id));
  // "Was it a school day?" for the hours and for the school hours is one question: one card.
  const inClass = open.filter((a) => a.finding.evidence.kind === "school_hours");
  const same = open.find((a) => a.finding.evidence.kind !== "school_hours" && a.question === ASK_SCHOOL.today.question);
  if (same) inClass.forEach((a) => a.ids.forEach((id) => same.ids.add(id)));
  return { found: [...found.values()], asks: same ? open.filter((a) => !inClass.includes(a)) : open };
}

const ASK_SCHOOL: Record<Depends, { question: string; question_es: string }> = {
  today: { question: "Was it a school day?", question_es: "¿Fue un día de clases?" },
  next: { question: "Was there school the next day?", question_es: "¿Había clases al día siguiente?" },
  both: { question: "Was it a school day, with school the next day too?", question_es: "¿Fue un día de clases y también había clases al día siguiente?" },
  either: { question: "Was it a school day, or was there school the next day?", question_es: "¿Fue un día de clases, o había clases al día siguiente?" },
};

function question(broken: DayKind[], kinds: DayKind[], depends: Depends): { question: string; question_es: string } {
  const has = (k: DayKind) => broken.includes(k);
  if (has("eve") && !has("other") && !has("summer")) return ASK_SCHOOL.next;
  if (!kinds.includes("summer") || (has("school") && !has("other") && !has("summer"))) return ASK_SCHOOL[depends];
  if (has("other") && !has("summer") && (has("school") || !kinds.includes("school")))
    return { question: "Was it during the school year or in the summer?", question_es: "¿Fue durante el año escolar o en el verano?" };
  return {
    question: "Was it a school day, a day off in the school year, or in the summer?",
    question_es: "¿Fue un día de clases, un día libre del año escolar o en el verano?",
  };
}

type PerDay = { k: DayKind; f: Finding }[];
/** `upTo`: some other day has a limit in between (Maine, 16-17: 6 hours, 8 on the last school day of the week, 10 on days off). */
interface Wording { depends: Depends; upTo: boolean }

/** Every kind of day breaks a rule: one finding with the limit for each kind, resting on the most lenient one. */
function dateless(s: StoryShift, side: Side, days: PerDay, w: Wording): Finding {
  const byLimit = [...days].sort((a, b) => (num(b.f.evidence.limit) - num(a.f.evidence.limit)) * (side === "early" ? -1 : 1));
  const base = byLimit[0].f;
  const rules = [...new Map([base, ...days.map((d) => d.f)].map((f) => [f.rule_id, f])).values()];
  const [en, es] = side === "hours" ? hoursWords(s, days, w) : side === "late" ? lateWords(s, days, w) : earlyWords(s, days, w);
  return {
    ...base, plain_words: en, plain_words_es: es,
    why: rules.map((r) => r.why).join(" "), why_es: rules.map((r) => r.why_es).join(" "),
    evidence: { scope: base.evidence.scope, kind: base.evidence.kind, actual: base.evidence.actual, limit: base.evidence.limit },
  };
}

/** "3 on a school day and 8 on other days": each limit once, with the days it is for. */
const SCHOOL_WORDS: Record<Depends, Record<"en" | "es", [school: string, others: string]>> = {
  today: { en: [" on a school day", " on other days"], es: [" en un día de clases", " en otros días"] },
  next: { en: [" before a school day", " on other nights"], es: [" antes de un día de clases", " en otras noches"] },
  both: { en: [" on a school day before another school day", " on other days"], es: [" en un día de clases antes de otro día de clases", " en otros días"] },
  either: { en: [" on a school day or the night before one", " on other days"], es: [" en un día de clases o la noche antes de uno", " en otros días"] },
};
function limitWords(days: PerDay, show: (n: number) => string, lang: "en" | "es", { depends, upTo }: Wording): string {
  const at = (k: DayKind) => { const d = days.find((x) => x.k === k); return d ? show(num(d.f.evidence.limit)) : null; };
  const [other, summer, eve] = [at("other"), at("summer"), at("eve")];
  const school = at("school") ?? (eve !== other ? eve : null);
  const en = lang === "en";
  const and = en ? "and" : "y";
  const [onSchool, onOthers] = SCHOOL_WORDS[depends][lang];
  const parts: [string | null, string][] =
    new Set([school, other, summer].filter(Boolean)).size === 1 ? [[school ?? other ?? summer, ""]]
      : school === null || school === other ? [[other, en ? " in the school year" : " en el año escolar"], [summer, en ? " in the summer" : " en el verano"]]
      : other === summer || summer === null ? [[school, onSchool], [other && upTo ? `${en ? "up to" : "hasta"} ${other}` : other, onOthers]]
      : [[school, onSchool], [other, en ? " on a day off in the school year" : " en un día libre del año escolar"],
        [summer, en ? " in the summer" : " en el verano"]];
  const said = parts.map(([l, w]) => `${l}${w}`);
  return said.length < 3 ? said.join(` ${and} `) : `${said.slice(0, -1).join(", ")} ${and} ${said.at(-1)}`;
}
/** Spanish clock times end in "p. m.", which already brings the period. */
const stop = (x: string) => (x.endsWith(".") ? x : `${x}.`);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const mod = (m: number) => ((m % 1440) + 1440) % 1440;

/** The story only bounds a time ("before 8"), guesses it ("about 8"), or gives one end of the shift. */
const vague = (s: StoryShift) => [s.start_q, s.end_q, s.hours_q].some((q) => q !== "exact") || (s.hours === null && (!s.start || !s.end));
/** Clock times win over "more than 4 hours", as in the engine. */
const byClock = (s: StoryShift) => s.start !== null && s.end !== null && (s.hours === null || s.hours_q === "more_than");
/** How long the story says this shift was, without code's extra minute for "before" and "after". */
const saidMinutes = (s: StoryShift) => (byClock(s) ? mod(minutes(s.end as string) - minutes(s.start as string)) : s.hours !== null ? s.hours * 60 : NaN);
const amount = (qs: string[]): [string, string] => (qs.includes("about") ? ["about ", "unas "] : qs.some((q) => q !== "exact") ? ["more than ", "más de "] : ["", ""]);
const PERIOD = { daily_hours: ["day", "un día"], weekly_hours: ["week", "una semana"] } as const;
function totalWords(f: Finding, hours: number, qs: string[]): Finding {
  const [day, dia] = PERIOD[f.evidence.kind as keyof typeof PERIOD];
  const [en, es] = amount(qs);
  const [n, limit] = [fmtHours(hours), fmtHours(num(f.evidence.limit))];
  return { ...f, plain_words: `You worked ${en}${n} hours in one ${day}. The limit is ${limit}.`, plain_words_es: `Trabajaste ${es}${n} horas en ${dia}. El límite es ${limit}.` };
}
/** Several shifts added up for a day or a week, at least one with a time the story only bounds. */
export function sumInStoryWords(f: Finding, all: StoryShift[]): Finding {
  const total = all.reduce((n, s) => n + saidMinutes(s), 0);
  const qs = all.flatMap((s) => (byClock(s) ? [s.start_q, s.end_q] : [s.hours_q]));
  // Shifts that overlap count once, so the sum isn't the total: keep the engine's words.
  if (qs.every((q) => q === "exact") || !(Math.abs(total - num(f.evidence.actual) * 60) <= 2 * all.length)) return f;
  // "After 3" or "before 7" makes the shift shorter, so the sum isn't "more than".
  const less = all.some((s) => byClock(s) && (s.start_q === "after" || s.end_q === "before"));
  if (less && total / 60 <= num(f.evidence.limit)) return f;
  return totalWords(f, total / 60, less ? ["about"] : qs);
}
/** A weekly total the story gives: "more than 18", "about 18", or more than code can spread over a week. */
export function weekInStoryWords(f: Finding, hours: number, q: string): Finding {
  if (f.evidence.kind !== "weekly_hours" || (q === "exact" && f.evidence.actual === hours)) return f;
  const out = totalWords(f, hours, [q]);
  return q === "exact" ? { ...out, evidence: { ...f.evidence, actual: hours } } : out;
}
/** A finding on a known day, in the story's own words. Code nudges "after 9" to 9:01 to check it, and nobody said 9:01. */
export function inStoryWords(f: Finding, s: StoryShift): Finding {
  const side = sideOf(f);
  if (!side || !vague(s)) return f;
  const day: PerDay = [{ k: "other", f }];
  const w: Wording = { depends: "today", upTo: false };
  const [plain_words, plain_words_es] = side === "hours" ? hoursWords(s, day, w) : side === "late" ? lateWords(s, day, w) : earlyWords(s, day, w);
  return { ...f, plain_words, plain_words_es };
}

function hoursWords(s: StoryShift, days: PerDay, w: Wording): [string, string] {
  const span = s.hours === null || (s.hours_q === "more_than" && s.start !== null && s.end !== null);
  const n = fmtHours(span ? mod(minutes(s.end as string) - minutes(s.start as string)) / 60 : (s.hours as number));
  const about = span ? s.start_q === "about" || s.end_q === "about" : s.hours_q === "about";
  const more = !about && (span ? s.start_q === "before" || s.end_q === "after" : s.hours_q === "more_than");
  return [
    `You worked ${more ? "more than " : about ? "about " : ""}${n} hours in one day. The limit is ${limitWords(days, fmtHours, "en", w)}.`,
    `Trabajaste ${more ? "más de " : about ? "unas " : ""}${n} horas en un día. El límite es ${limitWords(days, fmtHours, "es", w)}.`,
  ];
}

const until = (days: PerDay, w: Wording): [string, string] => [
  `The latest allowed is ${limitWords(days, (l) => fmtClock(l), "en", w)}.`,
  stop(`Se permite ${limitWords(days, (l) => `hasta ${clockEs(l)}`, "es", w)}`),
];
const from = (days: PerDay, w: Wording): [string, string] => [
  `The earliest allowed is ${limitWords(days, (l) => fmtClock(l), "en", w)}.`,
  stop(`Se permite ${limitWords(days, (l) => `desde ${clockEs(l)}`, "es", w)}`),
];
const Q = { before: ["before ", "antes de "], after: ["after ", "después de "], about: ["about ", "como "], exact: ["", ""] } as const;

function lateWords(s: StoryShift, days: PerDay, w: Wording): [string, string] {
  const [en, es] = until(days, w);
  // Only a start is known (or an end that proves nothing), and it is already past the limit.
  if (s.start && (s.end ? s.end_q === "before" : s.hours === null)) return started(s, en, es);
  // No end stated: it is worked out from the start and the hours, so "after 3" or "more than 7 hours" makes it "after" too.
  const [m, q] = s.end ? [minutes(s.end), s.end_q] as const : workedOutEnd(s);
  return [
    `You worked until ${Q[q][0]}${fmtClock(m)}. ${en}`,
    `Trabajaste hasta ${q === "after" ? "después de " : q === "about" ? "como " : ""}${clockEs(m)} ${es}`,
  ];
}

function workedOutEnd(s: StoryShift): [number, "exact" | "after" | "about"] {
  const m = minutes(s.start as string) + Math.round((s.hours as number) * 60);
  if (s.start_q === "about" || s.hours_q === "about") return [m, "about"];
  return [m, s.start_q === "after" || s.hours_q === "more_than" ? "after" : "exact"];
}

function started(s: StoryShift, en: string, es: string): [string, string] {
  const m = minutes(s.start as string);
  return [`You started ${s.start_q === "exact" ? "at " : Q[s.start_q][0]}${fmtClock(m)}. ${en}`,
    `Empezaste ${s.start_q === "exact" ? "a " : s.start_q === "about" ? "como a " : Q[s.start_q][1]}${clockEs(m)} ${es}`];
}

function earlyWords(s: StoryShift, days: PerDay, w: Wording): [string, string] {
  const [en, es] = from(days, w);
  if (s.start && s.start_q !== "after") return started(s, en, es);
  // Only an end is known ("I was done at 5 AM"), or an end and the hours: the start is worked out from them.
  const known = s.hours !== null && !s.start;
  const m = mod(minutes(s.end as string) - (known ? Math.round((s.hours as number) * 60) : 0));
  const bound = s.end_q !== "about" && s.hours_q !== "about" && (s.end_q === "before" || s.hours_q === "more_than");
  if (known && bound) return [`You started before ${fmtClock(m)}. ${en}`, `Empezaste antes de ${clockEs(m)} ${es}`];
  return known
    ? [`You started at about ${fmtClock(m)}. ${en}`, `Empezaste como a ${clockEs(m)} ${es}`]
    : [`You were at work before ${fmtClock(m)}. ${en}`, `Estabas trabajando antes de ${clockEs(m)} ${es}`];
}
