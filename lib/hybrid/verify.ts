/**
 * Hybrid mode, part 3: CODE checks every AI proposal. Facts from the story become shifts; the normal rule
 * engine (checkShifts) runs on them. A proposal becomes a finding only if the engine itself says "may break"
 * for that rule AND every fact the finding rests on was stated in the story (not filled in by code).
 * Everything else becomes an "Ask about this" card with a question. The AI can never create a finding.
 */
import { mergeTasks } from "@/lib/rules/taskWords";
import type { Finding, Profile, Shift } from "@/lib/schema";
import { checkShifts, oddStoryNote, youngFarmNote, youngNote } from "@/lib/rules/checkShifts";
import { agesFor, engineInput, groupByWeek, ruleWords } from "@/lib/rules/live/adapt";
import { MAX_SHIFT_HOURS, shiftTimeProblem } from "@/lib/rules/sanity";
import { ruleApplies } from "@/lib/rules/live/engine";
import type { Rule } from "@/lib/rules/data/rules";
import { candidateRules, questionFor } from "./catalog";
import { checkOpenShifts, dayIsOpen, inStoryWords, provable, sumInStoryWords, weekInStoryWords, sideOf, type OpenAsk, type Side } from "./openDays";
import { nothingToCheck } from "./storyFacts";
import { YOUNG_JOB_WORDS, youngJob } from "./youngJobs";
import { WEEKDAYS, type AskCard, type StoryRead, type StoryShift } from "./schema";

/* Reference weeks (Mon..Sun) used when the story gives a weekday but no date. Same weeks as the proof mapping. */
const SCHOOL_WEEK = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15", "2027-01-16", "2027-01-17"];
const SUMMER_WEEK = ["2027-07-12", "2027-07-13", "2027-07-14", "2027-07-15", "2027-07-16", "2027-07-17", "2027-07-18"];
const APPROX_MINUTES = 30;
const APPROX_HOURS = 0.5;
const LUNCH_MINUTES = 60;
const LONGEST = MAX_SHIFT_HOURS * 60;
const DAY_MIN = 1440;
const SMALL_HOURS = 5 * 60;
/** Rule check type -> the evidence kind the engine reports for it. */
const KIND_OF: Record<string, string> = {
  max_hours_day: "daily_hours", max_hours_week: "weekly_hours", time_window: "time_window",
  outside_school_hours: "school_hours", banned_task: "task", hazardous_task: "task", max_days_week: "days_week",
};

type Kind = NonNullable<Finding["evidence"]["kind"]>;
const ALL_KINDS: Kind[] = ["daily_hours", "work_plus_school", "weekly_hours", "days_week", "time_window", "school_hours", "task", "meal"];
const HOUR_KINDS: Kind[] = ["daily_hours", "work_plus_school", "weekly_hours", "days_week", "task"];

/** What code knows about one built shift: which kinds of finding it may support, and whether a number was "about". */
interface Built {
  shift: Shift;
  allowed: Set<Kind>;
  approx: boolean;
  /** A number that is only a bound ("after 6", "more than 2 hours"): fine for proving a problem, never for clearing one. */
  open: boolean;
  /** The story's own words for this shift: "before 10" is no proof of a late end. null = built from a task or a weekly total. */
  said: StoryShift | null;
}

export interface HybridResult {
  /** AI proposals the engine confirmed from stated facts (normal findings with the law link). */
  verified: Finding[];
  /** "May break" findings the engine found on the same facts that the AI did not propose. Still code's verdict. */
  codeFound: Finding[];
  /** Proposals the facts can't prove either way: a question, never a verdict. */
  ask: AskCard[];
  /** Proposals the stated shifts fully answer with no problem: code checked them and they look OK. */
  cleared: { rule_id: string; rule_words: string; rule_words_es: string; source_url: string }[];
  /** Proposals that named a rule that isn't in the table for this person. Dropped. */
  dropped: { rule_id: string; relied_on: string }[];
  /** The shifts code built from the story (shown on the confirm screen). */
  shifts: Shift[];
  /** True when code had to place a shift without a stated day and checked it both as a school day and not. */
  placedBothWays: boolean;
  /** The age the story states when it doesn't fit the profile's age band (then nothing is cleared). */
  ageMismatch: number | null;
  /** 13 or younger, and the story gives no hours at all: the page says the age rule and asks for them. */
  askHours: boolean;
  /** 13 or younger, in a job the federal age rule leaves out (babysitting, newspapers, acting, the parents' own business). Not an "OK". */
  allowedYoung: { job: string; job_es: string; source_url: string } | null;
}

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (m: number) => {
  const x = ((Math.round(m) % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const nudge = (q: string) => (q === "before" ? -1 : q === "after" ? 1 : 0);
const hoursMin = (h: number, q: string) => Math.round(h * 60) + (q === "more_than" ? 1 : 0);

/** Start, end and hours are all given, and the hours are fewer than the clock span: the rest was an unpaid break. "More than 2 hours" says nothing about one. */
function breakOf(s: StoryShift, start: number, end: number): number {
  if (!s.start || !s.end || s.hours === null || s.hours_q === "more_than") return 0;
  const span = end > start ? end - start : end + DAY_MIN - start;
  return Math.max(0, span - hoursMin(s.hours, s.hours_q));
}
/** The break above is only good for counting hours. How long the meal break really was is not in the story. */
const breakPart = (min: number) => (min > 0 ? { break_min: min } : {});
const NO_MEAL: Kind[] = ALL_KINDS.filter((k) => k !== "meal");

/** One story shift -> start/end minutes + what it can prove. null = nothing to build. */
function times(s: StoryShift, schoolDay: boolean): { start: number; end: number; allowed: Kind[]; approx: boolean; open: boolean } | null {
  const approx = s.start_q === "about" || s.end_q === "about" || s.hours_q === "about";
  const open = (s.start !== null && (s.start_q === "before" || s.start_q === "after"))
    || (s.end !== null && (s.end_q === "before" || s.end_q === "after"))
    || (s.hours !== null && s.hours_q === "more_than");
  const st = s.start ? toMin(s.start) + nudge(s.start_q) : null;
  const en = s.end ? toMin(s.end) + nudge(s.end_q) : null;
  // Over 23 hours would wrap around the clock into a short shift. Capped, it is still "too long" for the engine.
  const len = s.hours !== null ? Math.min(hoursMin(s.hours, s.hours_q), 23 * 60) : null;
  if (st !== null && en !== null) return { start: st, end: en, allowed: breakOf(s, st, en) ? NO_MEAL : ALL_KINDS, approx, open };
  if (st !== null && len !== null) return { start: st, end: st + len, allowed: ALL_KINDS, approx, open };
  if (en !== null && len !== null) return { start: en - len, end: en, allowed: ALL_KINDS, approx, open };
  // Only one edge is known: a one-minute shift proves a time-window rule and nothing else.
  if (st !== null) return { start: st, end: st + 1, allowed: ["time_window", "task"], approx, open };
  // An end in the small hours belongs to a shift from the evening before, so it can prove "too late", never "too early".
  if (en !== null) return { start: en > 0 && en <= SMALL_HOURS ? -1 : en - 1, end: en, allowed: ["time_window", "task"], approx, open };
  // Only the hours are known: the clock times are code's guess, so only hour rules count.
  if (len !== null) {
    const start = schoolDay ? toMin("15:00") : toMin("07:00");
    return { start, end: start + len, allowed: HOUR_KINDS, approx, open };
  }
  return null;
}

/** Build every shift for one scenario. `unplacedSchool` = how to treat shifts with no day stated. */
function buildShifts(read: StoryRead, school: boolean, unplacedSchool: boolean): Built[] {
  const week = school ? SCHOOL_WEEK : SUMMER_WEEK;
  const used = new Set<string>();
  const out: Built[] = [];
  const placed = read.shifts.map((s) => (s.date ? s.date : s.weekday ? week[WEEKDAYS.indexOf(s.weekday)] : null));
  placed.forEach((d) => d && used.add(d));
  const freeOrder = unplacedSchool ? [0, 1, 2, 3, 4, 5, 6] : [5, 6, 0, 1, 2, 3, 4];
  read.shifts.forEach((s, i) => {
    let date = placed[i];
    let schoolDay: boolean | undefined = s.school_day ?? (read.week_is_school_week === false ? false : undefined);
    if (!date) {
      const free = freeOrder.map((k) => week[k]).find((d) => !used.has(d)) ?? week[1];
      date = free;
      used.add(free);
      schoolDay = s.school_day ?? (school ? unplacedSchool : false);
    }
    const isSchool = schoolDay ?? (school && WEEKDAYS.indexOf(s.weekday ?? "tue") < 5);
    const t = times(s, isSchool);
    if (!t) return;
    const shift: Shift = {
      id: `story-${i}`, date, start: hhmm(t.start), end: hhmm(t.end), tasks: [...read.tasks], ...breakPart(breakOf(s, t.start, t.end)),
      ...(schoolDay !== undefined ? { school_day: schoolDay } : {}),
    };
    out.push({ shift, allowed: new Set(t.allowed), approx: t.approx, open: t.open, said: s });
  });
  if (out.length === 0 && read.tasks.length) {
    const date = week[1];
    out.push({ shift: { id: "story-task", date, start: school ? "16:00" : "10:00", end: school ? "17:00" : "11:00", tasks: [...read.tasks] }, allowed: new Set<Kind>(["task"]), approx: false, open: false, said: null });
  }
  return out;
}

/** A stated weekly total with no day-by-day hours: spread over Mon–Fri. Only the weekly-hours rule may use it. */
function weekShifts(read: StoryRead, school: boolean, realMinutes: number): { built: Built[]; school: boolean } | null {
  if (read.week_hours === null) return null;
  const total = hoursMin(read.week_hours, read.week_hours_q);
  if (realMinutes >= total) return null;
  const inSchool = read.week_is_school_week ?? school;
  const week = inSchool ? SCHOOL_WEEK : SUMMER_WEEK;
  // The engine skips a day over 16 hours, so a very long week uses all 7 days, 16 hours each at most. That still proves the break.
  const days = total > 5 * LONGEST ? 7 : 5;
  const base = Math.floor(total / days);
  const built = Array.from({ length: days }, (_, k): Built => {
    const len = Math.min(LONGEST, base + (k === 0 ? total - base * days : 0));
    const start = inSchool ? toMin("15:00") : toMin("07:00");
    return {
      shift: { id: `story-week-${k}`, date: week[k], start: hhmm(start), end: hhmm(start + len), tasks: [], school_day: inSchool },
      allowed: new Set<Kind>(["weekly_hours"]),
      approx: read.week_hours_q === "about",
      open: read.week_hours_q === "more_than",
      said: null,
    };
  });
  return { built, school: inSchool };
}

const shiftMinutes = (s: Shift) => {
  const a = toMin(s.start);
  const b = s.end ? toMin(s.end) : a;
  return (b > a ? b - a : b + DAY_MIN - a) - (s.break_min ?? 0);
};

/** Far enough from the limit that an "about" number can't flip it. */
function clearOfLimit(f: Finding): boolean {
  const a = typeof f.evidence.actual === "number" ? f.evidence.actual : null;
  const l = typeof f.evidence.limit === "number" ? f.evidence.limit : null;
  if (a === null || l === null) return false;
  const gap = Math.abs(a - l);
  return f.evidence.kind === "time_window" ? gap >= APPROX_MINUTES : gap >= APPROX_HOURS;
}

/** Does this shift's words prove the finding, and is it the shift that starts or ends at that time? */
function shows(f: Finding, side: Side, b: Built): boolean {
  if (b.said !== null && !provable(b.said, side, Number(f.evidence.limit))) return false;
  return side === "hours" || toMin((side === "late" ? b.shift.end : b.shift.start) ?? b.shift.start) === Number(f.evidence.actual) % DAY_MIN;
}

/** Does every built fact this finding rests on support its kind? */
function supported(f: Finding, built: Built[]): boolean {
  const kind = f.evidence.kind;
  if (!kind) return false;
  const ev = f.evidence;
  const onDate = ev.date ? built.filter((b) => b.shift.date === ev.date) : [];
  const inWeek = ev.week_start ? built.filter((b) => b.shift.date >= ev.week_start! && b.shift.date < addDays(ev.week_start!, 7)) : [];
  const pool = onDate.length ? onDate : inWeek.length ? inWeek : built;
  if (!pool.length) return false;
  if (!pool.every((b) => b.allowed.has(kind))) return false;
  const side = sideOf(f);
  // For the clock, one shift that ends (or starts) at that time is enough. For the hours, every shift that day counts.
  if (side && !(side === "hours" ? pool.every((b) => shows(f, side, b)) : pool.some((b) => shows(f, side, b)))) return false;
  if (pool.some((b) => b.approx) && !clearOfLimit(f)) return false;
  return true;
}

/** The words for a finding that rests on one shift with a time the story only bounds. */
function worded(f: Finding, built: Built[]): Finding {
  const side = sideOf(f);
  const week = f.evidence.kind === "weekly_hours" ? f.evidence.week_start : undefined;
  if (!side && !week) return f;
  // The engine leaves impossible shifts out of the sum, so they stay out of the words.
  const pool = built.filter((b) => !shiftTimeProblem(b.shift) && (week ? b.shift.date >= week && b.shift.date < addDays(week, 7) : b.shift.date === f.evidence.date));
  if (!pool.length) return f;
  if (week || (side === "hours" && pool.length > 1)) return pool.every((b) => b.said) ? sumInStoryWords(f, pool.map((b) => b.said as StoryShift)) : f;
  const from = side === "hours" ? pool[0] : pool.find((b) => shows(f, side as Side, b));
  return from?.said ? inStoryWords(f, from.said) : f;
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Engine "may break" findings that rest only on stated facts. Keyed by rule id + what was checked, so one rule
 *  can prove several things (e.g. a state rule that covers both the clock hours and the daily hours). */
function provenFindings(profile: Profile, built: Built[], school: boolean): Map<string, Finding> {
  const out = new Map<string, Finding>();
  if (!built.length) return out;
  let findings: Finding[];
  try {
    findings = checkShifts({ ...profile, school_in_session: school }, built.map((b) => b.shift)).findings;
  } catch {
    return out;
  }
  for (const f of findings) {
    const key = `${f.rule_id}|${f.evidence.kind ?? ""}|${String(f.evidence.limit ?? "")}`;
    if (f.verdict !== "may_break" || out.has(key)) continue;
    if (supported(f, built)) out.set(key, worded(f, built));
  }
  // The engine names one time per day. If that came from a vague shift ("done before 10:30"), an exact one that day still counts by itself.
  if (built.length > 1)
    for (const b of built) for (const [key, f] of provenFindings(profile, [b], school)) if (f.evidence.kind === "time_window" && !out.has(key)) out.set(key, f);
  return out;
}

/** The two kinds whose limit depends on the day. A shift with no day stated is checked for them on its own (openDays.ts), on every kind of day. */
const DAY_KINDS: (Finding["evidence"]["kind"])[] = ["daily_hours", "time_window"];

/** What one placement of the story proves. Shifts with no day stated count for the week and the tasks here, not for DAY_KINDS. */
function provenOnPlacedDays(profile: Profile, built: Built[], open: Set<string>, school: boolean): Map<string, Finding> {
  if (!open.size) return provenFindings(profile, built, school);
  const placed = provenFindings(profile, built.filter((b) => !open.has(b.shift.id as string)), school);
  const out = new Map([...placed].filter(([, f]) => DAY_KINDS.includes(f.evidence.kind)));
  for (const [id, f] of provenFindings(profile, built, school)) if (!DAY_KINDS.includes(f.evidence.kind)) out.set(id, f);
  return out;
}

/** Kinds a story can clear: the engine checked them on fully stated shifts and found nothing. */
const CLEARABLE: Kind[] = ["daily_hours", "time_window", "school_hours"];

/** Which kinds the stated facts fully answer with no problem. Weekly totals clear only when the story gives one. */
function clearKinds(profile: Profile, built: Built[], school: boolean, weekStated: boolean): Set<Kind> {
  const out = new Set<Kind>();
  // The engine skips a shift with impossible times, so its silence there is no "OK".
  if (!built.length || built.some((b) => shiftTimeProblem(b.shift))) return out;
  let findings: Finding[];
  try {
    findings = checkShifts({ ...profile, school_in_session: school }, built.map((b) => b.shift)).findings;
  } catch {
    return out;
  }
  const flagged = new Set(findings.filter((f) => f.verdict !== "ok").map((f) => f.evidence.kind));
  const kinds: Kind[] = weekStated ? [...CLEARABLE, "weekly_hours"] : CLEARABLE;
  for (const k of kinds) {
    // A one-edge shift ("started at 4") can prove a late finish but never clear one: clearing needs both ends.
    const usable = built.filter((b) => b.allowed.has(k) && (k === "weekly_hours" || b.allowed.has("daily_hours")) && (k === "daily_hours" || k === "weekly_hours" || b.allowed.has("time_window")));
    if (k !== "weekly_hours" && usable.length !== built.length) continue;
    if (!usable.length || usable.some((b) => b.approx || b.open) || flagged.has(k)) continue;
    out.add(k);
  }
  return out;
}

/** Did the engine actually test this rule on these shifts (its season, school and day conditions held)? */
function testedOn(rule: Rule, profile: Profile, built: Built[], school: boolean): boolean {
  if (!built.length) return false;
  const p = { ...profile, school_in_session: school };
  return groupByWeek(built.map((b) => b.shift)).some((wk) =>
    agesFor(profile.age_band).some((age) => ruleApplies(rule, engineInput(wk, p, age, "1900-01-01"))));
}

const squash = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The AI's "based on these words" is shown only if those words really are in the story. */
function quoteFrom(story: string | undefined, reliedOn: string): string {
  if (story === undefined) return reliedOn;
  const q = squash(reliedOn);
  return q.length > 0 && squash(story).includes(q) ? reliedOn : "";
}

function intersect(maps: Map<string, Finding>[]): Map<string, Finding> {
  const [first, ...rest] = maps;
  const out = new Map<string, Finding>();
  for (const [id, f] of first ?? []) if (rest.every((m) => m.has(id))) out.set(id, f);
  return out;
}

/**
 * A shift whose start, end and hours don't fit together (e.g. "before 7 a.m., more than 3 hours, after 7 p.m."
 * folded into one 07:00–19:00 entry) is several facts, not one shift. Code splits it into one piece per fact on
 * separate days, so no rule fires on a 12-hour span nobody described. Up to an hour less than the clock span is just an unpaid lunch.
 */
export function splitIfInconsistent(s: StoryShift): StoryShift[] {
  if (!s.start || !s.end || s.hours === null) return [s];
  const raw = toMin(s.end) - toMin(s.start);
  const span = raw > 0 ? raw : raw + DAY_MIN;
  const want = s.hours * 60;
  const fits = s.hours_q === "more_than" ? span >= want && span - want <= 4 * 60 : span - want <= LUNCH_MINUTES && want - span <= APPROX_MINUTES;
  if (fits) return [s];
  // The pieces can't share the day (their hours would add up), but a weekend stays "not a school day".
  const weekend = s.date ? [0, 6].includes(new Date(`${s.date}T00:00:00Z`).getUTCDay()) : s.weekday === "sat" || s.weekday === "sun";
  const piece = { ...s, weekday: null, date: null, school_day: s.school_day ?? (weekend ? false : null) };
  return [
    { ...piece, end: null, hours: null },
    { ...piece, start: null, hours: null },
    { ...piece, start: null, end: null },
  ];
}

/** Check one story read for one profile. Pure: no AI, no network. */
export function verifyStory(profile: Profile, input: StoryRead, story?: string): HybridResult {
  // Tasks the read put in other_tasks ("meat slicer", "roofing") are mapped to task tags by code, so they reach their rules.
  const read: StoryRead = { ...input, shifts: input.shifts.flatMap(splitIfInconsistent), tasks: mergeTasks(input.tasks, input.other_tasks.join("; ")) };
  const school = read.school_in_session ?? profile.school_in_session;
  const needsBoth = school && read.shifts.some((s) => !s.date && !s.weekday && s.school_day === null && (s.start || s.end || s.hours !== null));
  const scenarios = needsBoth ? [true, false] : [school];
  const openIds = new Set(read.shifts.flatMap((s, i) => (dayIsOpen(s) ? [`story-${i}`] : [])));
  const runs = scenarios.map((unplaced) => {
    const built = buildShifts(read, school, unplaced);
    const proven = provenOnPlacedDays(profile, built, openIds, school);
    const wk = weekShifts(read, school, built.filter((b) => b.allowed.has("weekly_hours")).reduce((n, b) => n + shiftMinutes(b.shift), 0));
    if (wk) for (const [id, f] of provenFindings(profile, wk.built, wk.school)) if (!proven.has(id)) proven.set(id, weekInStoryWords(f, read.week_hours ?? 0, read.week_hours_q));
    const weekStated = read.week_hours !== null;
    const clear = clearKinds(profile, wk ? [...built, ...wk.built] : built, wk?.school ?? school, weekStated);
    const all = wk ? [...built, ...wk.built] : built;
    return { built, proven, clear, tested: (r: Rule) => testedOn(r, profile, all, wk?.school ?? school) };
  });
  const open = checkOpenShifts(read, profile, (s, day) => {
    const t = times(s, day.school_day);
    if (!t) return [];
    const shift: Shift = { id: "open", date: day.date, start: hhmm(t.start), end: hhmm(t.end), tasks: [], ...breakPart(breakOf(s, t.start, t.end)), school_day: day.school_day };
    return [...provenFindings(profile, [{ shift, allowed: new Set(t.allowed), approx: t.approx, open: t.open, said: s }], day.school).values()];
  }, new Set([...intersect(runs.map((r) => r.proven)).values()].map((f) => f.rule_id)));
  /** Every rule an open-day finding rests on (its school-day and its summer rule can differ). */
  const openRules = new Map(open.found.map((o) => [o.finding, o.ids]));
  const proven = [...intersect(runs.map((r) => r.proven)).values(), ...openRules.keys()];
  // "13 or younger" covers every age under 14, and "18 or older" every age from 18 up, not only 13 and 18.
  const fits = (age: number) =>
    profile.age_band === "under-14" ? age < 14 : profile.age_band === "18+" ? age >= 18 : agesFor(profile.age_band).includes(age);
  const ageMismatch = read.age !== null && !fits(read.age) ? read.age : null;
  // A story age that doesn't fit the profile: the profile's rules may be the wrong ones, so nothing is cleared.
  const answered = new Set(CLEARABLE.concat("weekly_hours").filter((k) => runs.every((r) => r.clear.has(k))));
  const cleared: HybridResult["cleared"] = [];

  const rules = new Map(candidateRules(profile).map((r) => [r.id, r]));
  const verified: Finding[] = [];
  const ask: AskCard[] = [];
  const dropped: HybridResult["dropped"] = [];
  const seen = new Set<string>();
  const openAsks = new Set(open.asks);
  const askOpen = (a: OpenAsk, relied_on: string) => {
    openAsks.delete(a);
    const f = a.finding;
    ask.push({ rule_id: f.rule_id, rule_words: f.why, rule_words_es: f.why_es, question: a.question, question_es: a.question_es, relied_on, source_url: f.source_url });
  };
  for (const p of read.proposals) {
    if (seen.has(p.rule_id)) continue;
    seen.add(p.rule_id);
    const rule = rules.get(p.rule_id);
    if (!rule) {
      dropped.push({ rule_id: p.rule_id, relied_on: p.relied_on });
      continue;
    }
    // The proposed rule itself, or a stricter rule of the same kind the engine used in its place (the engine
    // keeps only the strictest rule per check, e.g. a state limit instead of the federal one). Either way the
    // finding shown is code's own, with its own law link.
    const own = proven.filter((f) => f.rule_id === p.rule_id || openRules.get(f)?.has(p.rule_id));
    // Tasks never stand in for each other: a fryer proposal is not proven by a slicer finding.
    const kind = KIND_OF[rule.check.type];
    const stricter = own.length || kind === "task" ? [] : proven.filter((f) => f.evidence.kind === kind);
    const hits = own.length ? own : stricter;
    if (hits.length) {
      for (const f of hits) if (!verified.includes(f)) verified.push(f);
      continue;
    }
    // The day decides this one: ask for the day, once.
    const sameKind = open.asks.filter((a) => a.ids.has(p.rule_id) || a.finding.evidence.kind === kind);
    if (sameKind.length) {
      const next = sameKind.find((a) => openAsks.has(a));
      if (next) askOpen(next, quoteFrom(story, p.relied_on));
      continue;
    }
    // Only a rule the engine really tested in every scenario can be "checked, looks OK".
    const wouldClear = kind !== "task" && answered.has(kind as Kind) && runs.every((r) => r.tested(rule));
    if (wouldClear && ageMismatch === null) {
      cleared.push({ rule_id: rule.id, rule_words: ruleWords(rule, "en"), rule_words_es: ruleWords(rule, "es"), source_url: rule.url });
      continue;
    }
    const q = questionFor(rule);
    ask.push({
      rule_id: rule.id, rule_words: ruleWords(rule, "en"), rule_words_es: ruleWords(rule, "es"),
      question: q.en, question_es: q.es, relied_on: quoteFrom(story, p.relied_on), source_url: rule.url,
      ...(wouldClear ? { because_age: true as const } : {}),
    });
  }
  // Code asks for a missing day even when the AI proposed nothing. A rule that is already a finding needs no question.
  for (const a of open.asks) if (openAsks.has(a) && !proven.some((f) => f.rule_id === a.finding.rule_id)) askOpen(a, "");
  // At 13 or younger most jobs aren't allowed yet: the age alone (from the profile or the story) settles that note, so code always adds it.
  // A job the rule leaves out gets no note, unless a task in it may break a rule. Farm work gets "can't tell".
  const jobStated = !nothingToCheck(input) || input.other_tasks.length > 0;
  const minAge = youngNote(read.age !== null && read.age < 14 ? { age_band: "under-14" } : profile, jobStated);
  const kind = minAge ? youngJob(read, story) : null;
  const job = kind !== "farm" && proven.some((f) => f.evidence.kind === "task") ? null : kind;
  const young = job === "farm" ? youngFarmNote() : job ? null : minAge;
  const allowedYoung = minAge && job && job !== "farm" ? { job: YOUNG_JOB_WORDS[job].en, job_es: YOUNG_JOB_WORDS[job].es, source_url: minAge.source_url } : null;
  const askHours = young !== null && read.week_hours === null && !read.shifts.some((s) => s.start || s.end || s.hours !== null);
  const odd = [...new Map(runs[0].built.flatMap((b) => (b.said && b.said.hours !== 0 && shiftTimeProblem(b.shift) ? [oddStoryNote(b.said.start === b.said.end ? b.said.start : null)] : [])).map((f) => [f.plain_words, f])).values()];
  const codeFound = [...proven.filter((f) => !verified.includes(f)), ...odd, ...(young && !verified.some((f) => f.rule_id === young.rule_id) ? [young] : [])];
  return { verified, codeFound, ask, cleared, dropped, shifts: runs[0].built.map((b) => b.shift), placedBothWays: needsBoth, ageMismatch, askHours, allowedYoung };
}

/** Counts per tier. "Worth asking about" (ask) is its own tier: never counted as "may break a rule". */
export function tierCounts(r: Pick<HybridResult, "verified" | "codeFound" | "ask" | "cleared">): { may_break: number; cant_tell: number; worth_asking: number; looks_ok: number } {
  const found = [...r.verified, ...r.codeFound];
  return {
    may_break: found.filter((f) => f.verdict === "may_break").length,
    cant_tell: found.filter((f) => f.verdict === "cant_tell").length,
    worth_asking: r.ask.length,
    looks_ok: r.cleared.length,
  };
}
