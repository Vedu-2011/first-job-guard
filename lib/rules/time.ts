/** Date + time helpers for the rule engine. Pure; no Date.now(). */

export const DAY_MIN = 24 * 60;

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function parts(date: string): [number, number, number] {
  const [y, m, d] = date.split("-").map(Number);
  return [y, m, d];
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = parts(date);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return dt.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: string): number {
  const [y, m, d] = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export const isWeekday = (date: string) => {
  const w = weekday(date);
  return w >= 1 && w <= 5;
};

/** Monday of the week the date is in (we assume a Mon–Sun workweek; the real one is set by the employer). */
export function weekStart(date: string): string {
  const w = weekday(date);
  return addDays(date, w === 0 ? -6 : 1 - w);
}

/** Labor Day = first Monday in September. */
export function laborDay(year: number): string {
  const first = `${year}-09-01`;
  const w = weekday(first);
  return addDays(first, (8 - w) % 7);
}

/** Federal "summer" for 14–15 hours: June 1 through Labor Day. */
export function isSummer(date: string): boolean {
  const y = Number(date.slice(0, 4));
  return date >= `${y}-06-01` && date <= laborDay(y);
}

/** Main time zone per state (used only to count real hours across daylight-saving changes). */
const STATE_TZ: Record<string, string> = {
  AL: "America/Chicago", AK: "America/Anchorage", AZ: "America/Phoenix", AR: "America/Chicago", CA: "America/Los_Angeles",
  CO: "America/Denver", CT: "America/New_York", DE: "America/New_York", DC: "America/New_York", FL: "America/New_York",
  GA: "America/New_York", HI: "Pacific/Honolulu", ID: "America/Boise", IL: "America/Chicago", IN: "America/Indiana/Indianapolis",
  IA: "America/Chicago", KS: "America/Chicago", KY: "America/New_York", LA: "America/Chicago", ME: "America/New_York",
  MD: "America/New_York", MA: "America/New_York", MI: "America/Detroit", MN: "America/Chicago", MS: "America/Chicago",
  MO: "America/Chicago", MT: "America/Denver", NE: "America/Chicago", NV: "America/Los_Angeles", NH: "America/New_York",
  NJ: "America/New_York", NM: "America/Denver", NY: "America/New_York", NC: "America/New_York", ND: "America/Chicago",
  OH: "America/New_York", OK: "America/Chicago", OR: "America/Los_Angeles", PA: "America/New_York", RI: "America/New_York",
  SC: "America/New_York", SD: "America/Chicago", TN: "America/Chicago", TX: "America/Chicago", UT: "America/Denver",
  VT: "America/New_York", VA: "America/New_York", WA: "America/Los_Angeles", WV: "America/New_York", WI: "America/Chicago",
  WY: "America/Denver", PR: "America/Puerto_Rico",
};

export const tzForState = (state: string): string | undefined => STATE_TZ[state];

function tzOffsetMs(epoch: number, tz: string): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p: Record<string, number> = {};
  for (const x of f.formatToParts(new Date(epoch))) if (x.type !== "literal") p[x.type] = Number(x.value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - epoch;
}

/** Epoch ms for a wall-clock date+time in a time zone (no zone → treat as UTC, i.e. no daylight-saving shift). */
export function zonedEpoch(date: string, hhmm: string, tz?: string): number {
  const [y, m, d] = parts(date);
  const guess = Date.UTC(y, m - 1, d, Math.floor(toMin(hhmm) / 60), toMin(hhmm) % 60);
  if (!tz) return guess;
  const o1 = tzOffsetMs(guess, tz);
  const o2 = tzOffsetMs(guess - o1, tz);
  return guess - o2;
}

export interface Span {
  startMin: number;
  /** Wall-clock end in minutes after the START day's midnight (> 1440 when it ends the next day). null = unknown. */
  endMin: number | null;
  /** Real minutes on the clock between start and end (counts daylight-saving changes), minus the break if given. */
  workedMin: number | null;
  overnight: boolean;
}

export function shiftSpan(s: { date: string; start: string; end: string | null; break_min?: number }, tz?: string): Span {
  const startMin = toMin(s.start);
  if (s.end === null) return { startMin, endMin: null, workedMin: null, overnight: false };
  const overnight = toMin(s.end) <= startMin;
  const endDate = overnight ? addDays(s.date, 1) : s.date;
  const realMin = (zonedEpoch(endDate, s.end, tz) - zonedEpoch(s.date, s.start, tz)) / 60000;
  const endMin = toMin(s.end) + (overnight ? DAY_MIN : 0);
  return { startMin, endMin, workedMin: Math.max(0, realMin - (s.break_min ?? 0)), overnight };
}
