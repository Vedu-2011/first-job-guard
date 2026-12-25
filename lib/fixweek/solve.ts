import type { Hit } from "@/lib/rules/live/engine";
import { MIN_SHIFT, STEP, minutesChanged, sameTimes, slideOf, timesOf, type NewTimes, type Times } from "./change";
import { makeJudge, newDoubts, oldWarnings, type Judge, type JudgeInput } from "./judge";

/**
 * "Fix my week": the closest week that breaks no rule the engine checks. Branch and bound over the shifts of one week.
 * docs/proof/fixweek/PLAN.md says what may change, what "closest" means, and why the search may skip what it skips.
 */
export interface Blocked { shift: number; hit: Hit }
export interface Fix {
  /** "smallest": the search finished. "one_option": time ran out; it passes, but a smaller change may exist. "fine": nothing to fix. */
  status: "fine" | "smallest" | "one_option";
  times: NewTimes[];
  minutes: number;
  touched: number;
  /** For each changed shift: the rule that comes back when 15 of its minutes are given back. */
  blocked: Blocked[];
  /** Times the rule engine was asked, and week plans looked at. */
  engineCalls: number;
  nodes: number;
}
export interface SolveOptions { timeLimitMs?: number; now?: () => number }

interface Option { t: NewTimes; net: number; cost: number; touched: 0 | 1; dropped: 0 | 1; moved: 0 | 1; startChanged: 0 | 1; length: number }
/** Six numbers: minutes, touched, dropped, moved, starts changed, and minus the length of the shortest shift that stays. */
const NONE_KEPT = -100000;
const plus = (r: Rank, o: Option): Rank => [r[0] + o.cost, r[1] + o.touched, r[2] + o.dropped, r[3] + o.moved, r[4] + o.startChanged, o.t ? Math.max(r[5], -o.length) : r[5]];
const join = (a: Rank, b: Rank): Rank => [a[0] + b[0], a[1] + b[1], a[2] + b[2], a[3] + b[3], a[4] + b[4], Math.max(a[5], b[5])];
const orderOf = (x: Option): Rank => [-x.length, x.t ? x.t.start : 0];
/** Smaller is better, first number first (PLAN.md, "What closest means"). */
type Rank = number[];
const less = (a: Rank, b: Rank): boolean => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i];
  return false;
};

const breakOf = (s: { break_min?: number }) => s.break_min ?? 0;
const toOption = (o: Times, t: NewTimes, brk: number): Option => {
  const length = t ? t.end - t.start : 0;
  return {
    t, length, net: t ? length - brk : 0, cost: minutesChanged(o, t), touched: sameTimes(o, t) ? 0 : 1, dropped: t ? 0 : 1,
    moved: t && slideOf(o, t) > 0 ? 1 : 0, startChanged: t && t.start !== o.start ? 1 : 0,
  };
};

/** Every quarter hour from `lo` to `hi`, plus the old time if it lies between them. */
function grid(lo: number, hi: number, old: number): number[] {
  const out = new Set<number>();
  for (let t = Math.ceil(lo / STEP) * STEP; t <= hi; t += STEP) out.add(t);
  if (old >= lo && old <= hi) out.add(old);
  return [...out].sort((a, b) => a - b);
}

/** A shift that stays: at least an hour (or its old length), and always some work time after its break. */
export const minLength = (o: Times, brk: number): number => Math.min(o.end - o.start, Math.max(MIN_SHIFT, brk + STEP));

/**
 * The options of one shift that pass on their own. A shift alone in the week can only break the clock, school-hour or daily rules, and what breaks
 * alone also breaks with other shifts next to it (fact A). Shorter pieces of a passing time pass too (fact B), so per length only one cut is kept.
 */
function optionsFor(i: number, o: Times, brk: number, judge: Judge, count: number, old: Set<string>): Option[] {
  const minLen = minLength(o, brk);
  const passes = (t: Times): boolean => {
    const times: (NewTimes | undefined)[] = Array(count).fill(undefined);
    times[i] = t;
    const v = judge.check(times);
    return v.breaks.length === 0 && [...v.doubts].every((d) => old.has(d));
  };
  const byLength = new Map<number, Option>();
  const ends = grid(o.start + minLen, o.end, o.end);
  const starts = grid(o.start, Math.min(o.end - minLen, 1439), o.start);
  // `j` = how many of the ends pass for this start. By fact B they are the first ones, so the first start can be halved, and later starts only add ends.
  let j = 0;
  if (passes(o)) j = ends.length;
  else for (let lo = 0, hi = ends.length - 1; lo < hi;) {
    const mid = (lo + hi) >> 1;
    if (passes({ start: o.start, end: ends[mid] })) { j = mid + 1; lo = mid + 1; } else hi = mid;
  }
  for (const start of starts) {
    while (j < ends.length && (ends[j] - start < minLen || passes({ start, end: ends[j] }))) j++;
    for (let e = j - 1; e >= 0 && ends[e] - start >= minLen; e--) {
      const opt = toOption(o, { start, end: ends[e] }, brk);
      if (!byLength.has(opt.length)) byLength.set(opt.length, opt); // starts go up, so the first one keeps the earliest start
    }
  }
  const out = [...byLength.values(), toOption(o, null, brk)];
  // A slide costs the old length minus the shared part. If the shared part could stand alone it is as good a cut, and any cut that is no longer than
  // the slid shift costs less and leaves the week no fuller. So only slides shorter than the shortest passing cut can win.
  const shortestCut = Math.min(...byLength.keys());
  const longest = Math.min(o.end - o.start, shortestCut - 1);
  if (longest >= minLen) {
    const shares = new Map<string, boolean>();
    for (const start of grid(Math.max(0, o.start - longest), Math.min(1439, o.end), o.start)) {
      for (const end of grid(start + minLen, start + longest, o.end)) {
        const t = { start, end };
        const shared = { start: Math.max(start, o.start), end: Math.min(end, o.end) };
        if (slideOf(o, t) === 0) continue;
        if (shared.end <= shared.start) {
          // Nothing shared: it costs at least as much as a drop. Only an equal cost can win, because a kept shift beats a dropped one.
          if (minutesChanged(o, t) === o.end - o.start && passes(t)) out.push(toOption(o, t, brk));
          continue;
        }
        const k = `${shared.start}|${shared.end}`;
        if (!shares.has(k)) shares.set(k, passes(shared)); // fact B: a slid shift can't pass if the part it shares does not
        if (shares.get(k) && passes(t)) out.push(toOption(o, t, brk));
      }
    }
  }
  return out;
}

/**
 * The best any shifts from `i` on can do, by how many worked days and work minutes they may still use. Day limits and overlaps are ignored, and a date
 * with two shifts is not counted as a day, so it is a floor. floors[i][days] goes from few minutes to many and only keeps an entry that beats all
 * entries with fewer minutes.
 */
interface Floor { net: number; rank: Rank }
function floorsFor(opts: Option[][], soloDate: boolean[]): Floor[][][] {
  const n = opts.length;
  const out: Floor[][][] = Array(n + 1);
  out[n] = Array.from({ length: n + 1 }, () => [{ net: 0, rank: [0, 0, 0, 0, 0, NONE_KEPT] }]);
  for (let i = n - 1; i >= 0; i--) {
    out[i] = Array.from({ length: n + 1 }, (_, days) => {
      const all = opts[i].flatMap((o) => {
        const left = days - (o.t && soloDate[i] ? 1 : 0);
        return left < 0 ? [] : out[i + 1][left].map((f): Floor => ({ net: o.net + f.net, rank: plus(f.rank, o) }));
      });
      all.sort((a, b) => a.net - b.net || (less(a.rank, b.rank) ? -1 : less(b.rank, a.rank) ? 1 : 0));
      const keep: Floor[] = [];
      for (const f of all) if (!keep.length || less(f.rank, keep[keep.length - 1].rank)) keep.push(f);
      return keep;
    });
  }
  return out;
}
/** The last entry that fits in `room` minutes. */
function fit(list: Floor[], room: number): Floor | null {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].net <= room) lo = mid + 1; else hi = mid; }
  return lo ? list[lo - 1] : null;
}

/** The day, week and day-count limits, read from the engine by asking it about far too much work. Fewer days never mean a lower limit (fact A). */
interface Limits { week: number; days: number; day: number[] }
function limitReader(input: JudgeInput, judge: Judge) {
  const dates = [...new Set(input.known.map((s) => s.date))].sort();
  const dateOf = input.known.map((s) => dates.indexOf(s.date));
  const memo = new Map<number, Limits>();
  /** `mask`: which dates have work. Hours in minutes; Infinity when no rule sets a limit. */
  const limits = (mask: number): Limits => {
    let l = memo.get(mask);
    if (!l) {
      l = { week: Infinity, days: Infinity, day: dates.map(() => Infinity) };
      for (const h of judge.tooMuch(dates.filter((_, d) => mask & (1 << d)))) {
        const limit = h.limit ?? Infinity;
        if (h.kind === "weekly_hours") l.week = Math.min(l.week, Math.round(limit * 60));
        if (h.kind === "days_week") l.days = Math.min(l.days, limit);
        if (h.kind === "daily_hours") { const d = dates.indexOf(h.date as string); l.day[d] = Math.min(l.day[d], Math.round(limit * 60)); }
      }
      memo.set(mask, l);
    }
    return l;
  };
  return { dates, dateOf, limits };
}

export function solveWeek(input: JudgeInput, options: SolveOptions = {}): Fix {
  const now = options.now ?? (() => performance.now());
  const stopAt = now() + (options.timeLimitMs ?? 2000);
  const judge = makeJudge(input);
  const originals = input.known.map((s) => timesOf({ start: s.start, end: s.end as string }));
  const n = originals.length;
  const asIs = judge.check(originals);
  const old = oldWarnings(asIs);
  const result = (status: Fix["status"], times: NewTimes[], nodes: number): Fix => ({
    status, times, nodes, minutes: originals.reduce((a, o, i) => a + minutesChanged(o, times[i]), 0),
    touched: originals.filter((o, i) => !sameTimes(o, times[i])).length,
    blocked: status === "fine" ? [] : blockers(originals, times, judge), engineCalls: judge.calls(),
  });
  if (!asIs.breaks.length) return result("fine", originals, 0);

  const opts = originals.map((o, i) => optionsFor(i, o, breakOf(input.known[i]), judge, n, old));
  const { limits, dateOf, dates } = limitReader(input, judge);
  const abs = input.known.map((s) => (Date.parse(s.date) / 86_400_000) * 1440);
  const apart = (i: number, a: NewTimes, k: number, b: NewTimes) => !a || !b || abs[i] + a.end <= abs[k] + b.start || abs[k] + b.end <= abs[i] + a.start;

  const soloDate = dateOf.map((d) => dateOf.filter((x) => x === d).length === 1);
  const maxDays = Math.min(n, limits((1 << dates.length) - 1).days); // a day-count limit does not depend on which days
  const floors = floorsFor(opts, soloDate);
  let best: Option[] | null = null;
  let bestRank: Rank = [];
  let nodes = 0;
  let late = false;
  const chosen: Option[] = [];
  const dayNet = dates.map(() => 0);

  const daysIn = (mask: number) => dates.reduce((a, _, d) => a + ((mask >> d) & 1), 0);
  const visit = (i: number, sum: Rank, net: number, mask: number): void => {
    if (i === n) {
      // The engine has the last word on the whole week.
      const v = judge.check(chosen.map((x) => x.t));
      if (v.breaks.length || newDoubts(v, old).length) return;
      best = [...chosen];
      bestRank = [...sum, ...chosen.flatMap(orderOf)];
      return;
    }
    const d = dateOf[i];
    const tries: { o: Option; rank: Rank; mask: number }[] = [];
    for (const o of opts[i]) {
      const m = o.t ? mask | (1 << d) : mask;
      const lim = limits(m);
      if (dayNet[d] + o.net > lim.day[d] || daysIn(m) > maxDays || chosen.some((c, k) => !apart(i, o.t, k, c.t))) continue;
      // Limits only get lower with more days worked (fact A), so today's week limit is the most room the rest can have.
      const rest = fit(floors[i + 1][maxDays - daysIn(m)], lim.week - net - o.net);
      if (rest) tries.push({ o, mask: m, rank: [...join(plus(sum, o), rest.rank), ...orderOf(o)] });
    }
    tries.sort((a, b) => (less(a.rank, b.rank) ? -1 : less(b.rank, a.rank) ? 1 : 0)); // most promising first
    for (const { o, rank, mask: m } of tries) {
      nodes++;
      if (!late && now() > stopAt) late = true;
      if (late && best) return;
      if (best && less(bestRank, [...rank.slice(0, 6), ...chosen.flatMap(orderOf), ...orderOf(o)])) return; // sorted, so the rest is no better
      chosen.push(o);
      dayNet[d] += o.net;
      visit(i + 1, plus(sum, o), net + o.net, m);
      dayNet[d] -= o.net;
      chosen.pop();
    }
  };
  visit(0, [0, 0, 0, 0, 0, NONE_KEPT], 0, 0);
  const times = best ? (best as Option[]).map((x) => x.t) : originals.map(() => null);
  return result(late ? "one_option" : "smallest", times, nodes);
}

/** Give 15 minutes back to each changed shift and ask the engine what comes back. This is the reason shown on the screen. */
function blockers(originals: Times[], times: NewTimes[], judge: Judge): Blocked[] {
  return originals.flatMap((o, i): Blocked[] => {
    const t = times[i];
    if (sameTimes(o, t)) return [];
    const tries: Times[] = t === null
      ? [{ start: o.start, end: Math.min(o.end, o.start + MIN_SHIFT) }]
      : [...(t.end < o.end ? [{ start: t.start, end: Math.min(o.end, t.end + STEP) }] : []), ...(t.start > o.start ? [{ start: Math.max(o.start, t.start - STEP), end: t.end }] : [])];
    for (const more of tries) {
      const hit = strictest(judge.check(times.map((x, k) => (k === i ? more : x))).breaks);
      if (hit) return [{ shift: i, hit }];
    }
    return [];
  });
}

const RANK: Partial<Record<Hit["kind"], number>> = { school_hours: 0, time_window: 1, daily_hours: 2, days_week: 3, weekly_hours: 4 };
/** For a start that is too early, the later limit is the stricter one. Everywhere else it is the smaller one. */
const tight = (h: Hit): number => (h.side === "early" ? -1 : 1) * (h.limit ?? 0);
const strictest = (hits: Hit[]): Hit | undefined =>
  [...hits].sort((a, b) => (RANK[a.kind] ?? 9) - (RANK[b.kind] ?? 9) || tight(a) - tight(b) || (a.rule.id < b.rule.id ? -1 : 1))[0];
