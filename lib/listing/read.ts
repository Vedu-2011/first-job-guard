import type { Task } from "@/lib/schema";
import { tasksFromWords } from "@/lib/rules/taskWords";

/**
 * Reads a job listing's text with code (no AI): the duties it names, shift times it shows, weekly hours and any age it asks for.
 * Used by the Chrome extension and by the /extension/draft page. Narrow on purpose: a word it can't place is left out, never guessed.
 */

/** A shift time range from the listing, minutes after midnight. `end` may be <= `start` when it runs past midnight. */
export interface TimeRange {
  start: number; end: number; text: string;
  /** Which days the listing ties this time to, from the words on the same line ("Saturday shifts 9 AM-3 PM" → weekend). */
  days: "weekday" | "weekend" | "any";
}

export interface ListingFacts {
  tasks: Task[];
  ranges: TimeRange[];
  /** Highest weekly hours the listing mentions ("20-25 hours a week" → 25). */
  weekly_hours: number | null;
  /** Lowest age the listing asks for ("must be 16 or older" → 16). */
  min_age: number | null;
  /** Words that mean late or overnight work without a clock time ("closing shifts", "overnight"). */
  late_words: string[];
}

export const MAX_LISTING_CHARS = 20000;

/**
 * Phrases in job ads that use a task word for something else ("drive sales", "drive-thru", "register online").
 * They are blanked before matching so they can't raise a false alarm.
 */
const NOT_TASKS: RegExp[] = [
  /\bdriv(e|es|ing)\s+(sales|results|growth|traffic|revenue|engagement|success|change|customer\s+\w+|guest\s+\w+|performance|loyalty|excellence|the\s+business|business)\b/gi,
  /\b(self|highly|results?|customer|data|goal|guest|mission|purpose|people|team)[- ]driven\b/gi,
  /\bdriv(e|ing)[- ]?(thr(u|ough)|in)\b/gi,
  /\b(valid\s+)?driver'?s?\s+licen[cs]e\s+(is\s+)?(not\s+required|not\s+needed)\b/gi,
  /\b(reliable|own)\s+transportation\b/gi,
  /\bregister(ed)?\s+(online|now|for|to|today|here)\b/gi,
  /\b(clean|cleanly)\s+(background|record|driving\s+record|criminal)\b/gi,
];

/** Keeps line breaks (they tell which day a shift time belongs to) and squeezes other spaces. */
export function cleanListing(raw: string): string {
  let s = raw.slice(0, MAX_LISTING_CHARS).replace(/\r/g, "").replace(/[^\S\n]+/g, " ").replace(/\n\s*/g, "\n");
  for (const re of NOT_TASKS) s = s.replace(re, " ");
  return s;
}

const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|am|pm)?`;
const WORD_CLOCK = String.raw`(noon|midnight)`;
const ONE = String.raw`(?:${CLOCK}|${WORD_CLOCK})`;
const RANGE = new RegExp(String.raw`(?<![\d$:.,])${ONE}[^\S\n]*(?:-|–|—|to|until|till|thru|through)[^\S\n]*${ONE}(?![\d%])`, "gi");

const WEEKEND = /\b(sat(urday)?s?|sun(day)?s?|weekends?)\b/i;
const WEEKDAY = /\b(weekdays?|week\s*nights?|mon(day)?s?\s*(-|–|to|through|thru)\s*fri(day)?s?|after[- ]school|school\s+(days?|nights?)|afternoons?|evenings?)\b/i;

/** The line around a match, cut at sentence ends, so "Weekday shifts 4-7 PM. Saturday 9-3" keeps each part apart. */
function lineAround(text: string, start: number, end: number): string {
  const before = text.slice(Math.max(0, start - 80), start);
  const after = text.slice(end, end + 40);
  const b = before.split(/\n|[.;!?•](?=\s)/).pop() ?? "";
  const a = after.split(/\n|[.;!?•](?=\s|$)/)[0] ?? "";
  return `${b} ${a}`;
}

function daysFor(context: string): TimeRange["days"] {
  const we = WEEKEND.test(context);
  const wd = WEEKDAY.test(context);
  return we && !wd ? "weekend" : wd && !we ? "weekday" : "any";
}

function toMin(h: string | undefined, m: string | undefined, ap: string | undefined, word: string | undefined): { min: number; ap: "am" | "pm" | null } | null {
  if (word) return word.toLowerCase() === "noon" ? { min: 720, ap: "pm" } : { min: 0, ap: "am" };
  if (h === undefined) return null;
  const hh = Number(h);
  const mm = m === undefined ? 0 : Number(m);
  if (hh > 23 || mm > 59) return null;
  const mer = ap ? (ap.toLowerCase().startsWith("p") ? "pm" : "am") : null;
  if (mer === null) return { min: hh * 60 + mm, ap: null };
  if (hh < 1 || hh > 12) return null;
  const h24 = (hh % 12) + (mer === "pm" ? 12 : 0);
  return { min: h24 * 60 + mm, ap: mer };
}

/** "4pm-10pm", "4:00 PM – 11:30 PM", "16:00-22:00", "5 to 9 p.m.", "noon to 8pm". A bare "3-5" with no am/pm/colon is skipped (could be "3-5 years"). */
export function readRanges(text: string): TimeRange[] {
  const out: TimeRange[] = [];
  for (const m of text.matchAll(RANGE)) {
    const [whole, h1, m1, ap1, w1, h2, m2, ap2, w2] = m;
    const a = toMin(h1, m1, ap1, w1);
    const b = toMin(h2, m2, ap2, w2);
    if (!a || !b) continue;
    const hasClockSign = Boolean(ap1 || ap2 || w1 || w2 || m1 || m2);
    if (!hasClockSign) continue;
    let start = a.min;
    let end = b.min;
    // "5 to 9 p.m." → the first time takes the second one's am/pm when that keeps the shift short and forward.
    if (a.ap === null && b.ap !== null && !m1 && h1 !== undefined) {
      const same = (Number(h1) % 12) + (b.ap === "pm" ? 12 : 0);
      const sameMin = same * 60;
      start = sameMin < end ? sameMin : start;
    }
    if (b.ap === null && a.ap !== null && !m2 && h2 !== undefined) {
      const pm = (Number(h2) % 12) + 12;
      end = pm * 60 > start ? pm * 60 : end;
    }
    const length = ((end - start + 1440) % 1440) || 1440;
    if (length > 16 * 60 || length < 60) continue;
    const at = m.index ?? 0;
    const days = daysFor(lineAround(text, at, at + whole.length));
    if (!out.some((r) => r.start === start && r.end === end && r.days === days)) out.push({ start, end, text: whole.trim().replace(/[.,;]$/, ""), days });
  }
  return out;
}

const WEEKLY = /\b(\d{1,2})(?:\s*(?:-|–|to)\s*(\d{1,2}))?\+?\s*(?:hours|hrs)\s*(?:per|a|\/|each)\s*(?:week|wk)\b/gi;
const WEEKLY_UPTO = /\bup\s+to\s+(\d{1,2})\s*(?:hours|hrs)\b/gi;

export function readWeeklyHours(text: string): number | null {
  const nums: number[] = [];
  for (const m of text.matchAll(WEEKLY)) nums.push(Number(m[2] ?? m[1]));
  for (const m of text.matchAll(WEEKLY_UPTO)) nums.push(Number(m[1]));
  const ok = nums.filter((n) => n > 0 && n <= 80);
  return ok.length ? Math.max(...ok) : null;
}

const AGE = [
  /\b(?:must|need\s+to|have\s+to)\s+be\s+(?:at\s+least\s+)?(\d{2})\s*(?:\+|years?(?:\s+of\s+age|\s+old)?|or\s+older)?/gi,
  /\b(?:ages?|aged)\s+(\d{2})\s*(?:\+|and\s+(?:up|older)|or\s+older)/gi,
  /\b(\d{2})\s*(?:\+|or\s+older|and\s+older)\s*(?:to\s+apply|only|years)/gi,
  /\bminimum\s+age(?:\s+(?:is|of|:))?\s*(\d{2})\b/gi,
];

export function readMinAge(text: string): number | null {
  const ages: number[] = [];
  for (const re of AGE) for (const m of text.matchAll(re)) ages.push(Number(m[1]));
  const ok = ages.filter((a) => a >= 12 && a <= 21);
  return ok.length ? Math.min(...ok) : null;
}

const LATE = /\b(overnight|over-night|graveyard|night\s+shifts?|closing\s+shifts?|close\s+the\s+(store|restaurant)|late\s+nights?|third\s+shift)\b/gi;

export function readLateWords(text: string): string[] {
  return [...new Set([...text.matchAll(LATE)].map((m) => m[0].toLowerCase()))];
}

export function readListing(raw: string): ListingFacts {
  const text = cleanListing(raw);
  return {
    tasks: tasksFromWords(text),
    ranges: readRanges(text),
    weekly_hours: readWeeklyHours(text),
    min_age: readMinAge(text),
    late_words: readLateWords(text),
  };
}
