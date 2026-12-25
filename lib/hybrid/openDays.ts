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
} as const;
type DayKind = keyof typeof DAYS;
export type OpenDay = (typeof DAYS)[DayKind];

/** The three things one shift alone can break: too many hours, too early, too late. */
type Side = "hours" | "early" | "late";
const SIDES: Side[] = ["hours", "early", "late"];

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
  if (inSchool !== false) kinds.push(...(s.school_day === false ? ["other" as const] : ["school" as const, "other" as const]));
  if (inSchool !== true) kinds.push("summer");
  return kinds;
}

const num = (x: unknown) => (typeof x === "number" ? x : 0);
const sideOf = (f: Finding): Side | null =>
  f.evidence.kind === "daily_hours" ? "hours"
    : f.evidence.kind === "time_window" ? (num(f.evidence.actual) > num(f.evidence.limit) ? "late" : "early") : null;

/** "before 10" is no proof of a late end, and "after 6" is no proof of an early start: the words only bound the time from the wrong side. */
function provable(s: StoryShift, side: Side): boolean {
  if (side === "late") return !(s.end && s.end_q === "before");
  if (side === "early") return !(s.start && s.start_q === "after");
  return s.hours !== null || (s.start_q !== "after" && s.end_q !== "before");
}

/** The strictest limit on one kind of day. A start that is too early: the later limit is the stricter one. */
const strictest = (fs: Finding[], side: Side) =>
  fs.reduce((a, b) => (side === "early" ? num(b.evidence.limit) > num(a.evidence.limit) : num(b.evidence.limit) < num(a.evidence.limit)) ? b : a);

/** `check` runs the rule engine on this one shift, placed on one day, and returns only what the stated facts prove. */
export function checkOpenShifts(read: StoryRead, profile: Profile, check: (s: StoryShift, day: OpenDay) => Finding[]): OpenChecks {
  const found = new Map<string, OpenChecks["found"][number]>();
  const asks = new Map<string, OpenAsk>();
  for (const s of read.shifts.filter(dayIsOpen)) {
    const kinds = dayKinds(s, read, profile);
    const runs = kinds.map((k) => check(s, DAYS[k]));
    for (const side of SIDES) {
      if (!provable(s, side)) continue;
      const perDay = runs.map((fs) => fs.filter((f) => sideOf(f) === side));
      const broken = kinds.flatMap((k, i) => (perDay[i].length ? [{ k, f: strictest(perDay[i], side) }] : []));
      if (!broken.length) continue;
      const ids = new Set(perDay.flat().map((f) => f.rule_id));
      if (broken.length < kinds.length) {
        const card = broken[0].f;
        if (!asks.has(card.rule_id)) asks.set(card.rule_id, { finding: card, ids, ...question(broken.map((b) => b.k), kinds) });
        continue;
      }
      const finding = dateless(s, side, broken);
      const key = `${finding.rule_id}|${side}`;
      const before = found.get(key)?.finding.evidence.actual;
      const worse = before === undefined || (side === "early" ? num(finding.evidence.actual) < num(before) : num(finding.evidence.actual) > num(before));
      if (worse) found.set(key, { finding, ids });
    }
  }
  const foundIds = new Set([...found.values()].map((x) => x.finding.rule_id));
  return { found: [...found.values()], asks: [...asks.values()].filter((a) => !foundIds.has(a.finding.rule_id)) };
}

function question(broken: DayKind[], kinds: DayKind[]): { question: string; question_es: string } {
  const has = (k: DayKind) => broken.includes(k);
  if (!kinds.includes("summer") || (has("school") && !has("other") && !has("summer"))) return { question: "Was it a school day?", question_es: "¿Fue un día de clases?" };
  if (has("other") && !has("summer") && (has("school") || !kinds.includes("school")))
    return { question: "Was it during the school year or in the summer?", question_es: "¿Fue durante el año escolar o en el verano?" };
  return {
    question: "Was it a school day, a day off in the school year, or in the summer?",
    question_es: "¿Fue un día de clases, un día libre del año escolar o en el verano?",
  };
}

type PerDay = { k: DayKind; f: Finding }[];

/** Every kind of day breaks a rule: one finding with the limit for each kind, resting on the most lenient one. */
function dateless(s: StoryShift, side: Side, days: PerDay): Finding {
  const byLimit = [...days].sort((a, b) => (num(b.f.evidence.limit) - num(a.f.evidence.limit)) * (side === "early" ? -1 : 1));
  const base = byLimit[0].f;
  const rules = [...new Map([base, ...days.map((d) => d.f)].map((f) => [f.rule_id, f])).values()];
  const [en, es] = side === "hours" ? hoursWords(s, days) : side === "late" ? lateWords(s, days) : earlyWords(s, days);
  return {
    ...base, plain_words: en, plain_words_es: es,
    why: rules.map((r) => r.why).join(" "), why_es: rules.map((r) => r.why_es).join(" "),
    evidence: { scope: base.evidence.scope, kind: base.evidence.kind, actual: base.evidence.actual, limit: base.evidence.limit },
  };
}

/** "3 on a school day and 8 on other days": each limit once, with the days it is for. */
function limitWords(days: PerDay, show: (n: number) => string, lang: "en" | "es"): string {
  const at = (k: DayKind) => { const d = days.find((x) => x.k === k); return d ? show(num(d.f.evidence.limit)) : null; };
  const [school, other, summer] = [at("school"), at("other"), at("summer")];
  const en = lang === "en";
  const and = en ? "and" : "y";
  const parts: [string | null, string][] =
    new Set([school, other, summer].filter(Boolean)).size === 1 ? [[school ?? other ?? summer, ""]]
      : school === null || school === other ? [[other, en ? " in the school year" : " en el año escolar"], [summer, en ? " in the summer" : " en el verano"]]
      : other === summer || summer === null ? [[school, en ? " on a school day" : " en un día de clases"], [other, en ? " on other days" : " en otros días"]]
      : [[school, en ? " on a school day" : " en un día de clases"], [other, en ? " on a day off in the school year" : " en un día libre del año escolar"],
        [summer, en ? " in the summer" : " en el verano"]];
  const said = parts.map(([l, w]) => `${l}${w}`);
  return said.length < 3 ? said.join(` ${and} `) : `${said.slice(0, -1).join(", ")} ${and} ${said.at(-1)}`;
}
/** Spanish clock times end in "p. m.", which already brings the period. */
const stop = (x: string) => (x.endsWith(".") ? x : `${x}.`);
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

function hoursWords(s: StoryShift, days: PerDay): [string, string] {
  const span = s.hours === null;
  const n = fmtHours(span ? num(days[0].f.evidence.actual) : (s.hours as number));
  const more = !span && s.hours_q === "more_than";
  const about = span ? s.start_q === "about" || s.end_q === "about" : s.hours_q === "about";
  return [
    `You worked ${more ? "more than " : about ? "about " : ""}${n} hours in one day. The limit is ${limitWords(days, fmtHours, "en")}.`,
    `Trabajaste ${more ? "más de " : about ? "unas " : ""}${n} horas en un día. El límite es ${limitWords(days, fmtHours, "es")}.`,
  ];
}

const until = (days: PerDay): [string, string] => [
  `The latest allowed is ${limitWords(days, (l) => fmtClock(l), "en")}.`,
  stop(`Se permite ${limitWords(days, (l) => `hasta ${clockEs(l)}`, "es")}`),
];
const from = (days: PerDay): [string, string] => [
  `The earliest allowed is ${limitWords(days, (l) => fmtClock(l), "en")}.`,
  stop(`Se permite ${limitWords(days, (l) => `desde ${clockEs(l)}`, "es")}`),
];
const Q = { before: ["before ", "antes de "], after: ["after ", "después de "], about: ["about ", "como "], exact: ["", ""] } as const;

function lateWords(s: StoryShift, days: PerDay): [string, string] {
  const [en, es] = until(days);
  // Only a start is known, and it is already past the limit.
  if (!s.end && s.hours === null && s.start) return started(s, en, es);
  const m = s.end ? minutes(s.end) : num(days[0].f.evidence.actual);
  const q = s.end ? s.end_q : "exact";
  return [
    `You worked until ${Q[q][0]}${fmtClock(m)}. ${en}`,
    `Trabajaste hasta ${q === "after" ? "después de " : q === "about" ? "como " : ""}${clockEs(m)} ${es}`,
  ];
}

function started(s: StoryShift, en: string, es: string): [string, string] {
  const m = minutes(s.start as string);
  return [`You started ${s.start_q === "exact" ? "at " : Q[s.start_q][0]}${fmtClock(m)}. ${en}`,
    `Empezaste ${s.start_q === "exact" ? "a " : s.start_q === "about" ? "como a " : Q[s.start_q][1]}${clockEs(m)} ${es}`];
}

function earlyWords(s: StoryShift, days: PerDay): [string, string] {
  const [en, es] = from(days);
  if (s.start) return started(s, en, es);
  // Only an end is known ("I was done at 5 AM"), or an end and the hours: the start is worked out from them.
  const known = s.hours !== null;
  const m = known ? num(days[0].f.evidence.actual) : minutes(s.end as string);
  return known
    ? [`You started at about ${fmtClock(m)}. ${en}`, `Empezaste como a ${clockEs(m)} ${es}`]
    : [`You were at work before ${fmtClock(m)}. ${en}`, `Estabas trabajando antes de ${clockEs(m)} ${es}`];
}
