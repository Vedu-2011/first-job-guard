import type { Shift } from "@/lib/schema";
import { toMin } from "./time";

/** A single shift longer than this is almost always a typo (AM/PM mixed up), not a real shift. */
export const MAX_SHIFT_HOURS = 16;
const DAY = 1440;

export type TimeProblem = "same_time" | "too_long";

/** Wall-clock length of a shift in minutes, before the break. End <= start means the next day; null when there is no end. */
export function spanMinutes(s: Pick<Shift, "start" | "end">): number | null {
  if (s.end === null) return null;
  const a = toMin(s.start);
  const b = toMin(s.end);
  return b > a ? b - a : b + DAY - a;
}

/** Times that cannot be a real shift: same start and end (reads as 24 h) or longer than 16 h (16:00–15:00 reads as 23 h). */
export function shiftTimeProblem(s: Pick<Shift, "start" | "end">): TimeProblem | null {
  if (s.end === null) return null;
  if (s.end === s.start) return "same_time";
  return (spanMinutes(s) ?? 0) > MAX_SHIFT_HOURS * 60 ? "too_long" : null;
}

const dayNo = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

const nextDay = (date: string): string => new Date((dayNo(date) + 1) * 86_400_000).toISOString().slice(0, 10);

const clock = (min: number): string => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export interface Overlap { earlier: Shift; later: Shift }
export interface TrimResult {
  /** Shifts to add up: overlapping time is counted once (a shift fully inside another is left out). Input is not changed. */
  counted: Shift[];
  /** Minutes counted per shift id (0 when the whole shift sits inside another one). */
  countedMin: Map<string, number>;
  overlaps: Overlap[];
}

/** Count time that two shifts share only once. Shifts with no end time or impossible times are ignored here. */
export function trimOverlaps(shifts: readonly Shift[]): TrimResult {
  const usable = shifts
    .filter((s) => s.end !== null && shiftTimeProblem(s) === null)
    .map((s) => ({ s, from: dayNo(s.date) * DAY + toMin(s.start), len: spanMinutes(s) as number }))
    .sort((a, b) => a.from - b.from);
  const counted = new Map<Shift, Shift | null>();
  const countedMin = new Map<string, number>();
  const overlaps: Overlap[] = [];
  let maxEnd = -Infinity;
  let owner: Shift | null = null;
  for (const { s, from, len } of usable) {
    const to = from + len;
    if (from >= maxEnd) {
      counted.set(s, s);
      if (s.id) countedMin.set(s.id, Math.max(0, len - (s.break_min ?? 0)));
    } else {
      if (owner) overlaps.push({ earlier: owner, later: s });
      const startsOn = dayNo(s.date) * DAY;
      const newFrom = maxEnd;
      if (to <= maxEnd) {
        counted.set(s, null);
        if (s.id) countedMin.set(s.id, 0);
      } else {
        const cut = to - newFrom;
        const into = newFrom - startsOn;
        // The kept part may begin after midnight; then it belongs to the next calendar date.
        counted.set(s, into >= DAY ? { ...s, date: nextDay(s.date), start: clock(into - DAY) } : { ...s, start: clock(into) });
        if (s.id) countedMin.set(s.id, Math.max(0, cut - (s.break_min ?? 0)));
      }
    }
    if (to > maxEnd) { maxEnd = to; owner = s; }
  }
  const out: Shift[] = [];
  for (const s of shifts) {
    if (!counted.has(s)) { out.push(s); continue; }
    const c = counted.get(s);
    if (c) out.push(c);
  }
  return { counted: out, countedMin, overlaps };
}
