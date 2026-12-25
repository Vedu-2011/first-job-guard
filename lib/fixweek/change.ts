import { DAY_MIN, toMin } from "@/lib/rules/time";

/** Times in minutes after midnight of the shift's own date. `end` can pass 1440 when it ends the next day. null = dropped. */
export interface Times { start: number; end: number }
export type NewTimes = Times | null;

/** A shift that stays lasts at least this long, unless it was shorter to begin with. */
export const MIN_SHIFT = 60;
export const STEP = 15;

export const timesOf = (s: { start: string; end: string }): Times => {
  const start = toMin(s.start);
  const end = toMin(s.end);
  return { start, end: end > start ? end : end + DAY_MIN };
};
export const clockOf = (min: number): string => {
  const m = ((min % DAY_MIN) + DAY_MIN) % DAY_MIN;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

export const sameTimes = (a: Times, b: NewTimes): boolean => b !== null && a.start === b.start && a.end === b.end;
/** How far a shift slides into hours the person was not down for. 0 when it was only cut. */
export const slideOf = (a: Times, b: Times): number => Math.max(0, a.start - b.start, b.end - a.end);

/** Minutes changed: minutes cut plus minutes it slides. A dropped shift costs its whole length on the clock. */
export function minutesChanged(a: Times, b: NewTimes): number {
  const length = a.end - a.start;
  return b === null ? length : length - (b.end - b.start) + slideOf(a, b);
}

/** Why a new time is not one of the allowed changes, or null when it is fine. Quarter hours are asked for but not judged here. */
export function notAllowed(a: Times, b: NewTimes): "longer" | "too_short" | "bad_times" | null {
  if (b === null) return null;
  const length = b.end - b.start;
  if (!Number.isInteger(b.start) || !Number.isInteger(b.end) || b.start < 0 || b.start >= DAY_MIN || length <= 0) return "bad_times";
  if (length > a.end - a.start) return "longer";
  return length < Math.min(MIN_SHIFT, a.end - a.start) ? "too_short" : null;
}
