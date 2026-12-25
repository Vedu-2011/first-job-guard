import { MIN_SHIFT, STEP, timesOf, type NewTimes, type Times } from "./change";
import { makeJudge, newDoubts, oldWarnings, type JudgeInput } from "./judge";
import { minLength } from "./solve";

const EARLY = 6 * MIN_SHIFT; // never offer a start before 6 AM that was not there
/**
 * For a week where the smallest change is to skip every shift (say one shift from 8 to 10 PM when work ends at 7).
 * Takes the shifts in order and keeps each one as long as it can, as close to its old start as it can, on the same day.
 * It is an option, not "the smallest change". null = no hours that day pass either.
 */
export function keepWork(input: JudgeInput): NewTimes[] | null {
  const judge = makeJudge(input);
  const olds = input.known.map((s) => timesOf({ start: s.start, end: s.end as string }));
  const warned = oldWarnings(judge.check(olds));
  const day = input.known.map((s) => (Date.parse(s.date) / 86_400_000) * 1440);
  const out: NewTimes[] = olds.map(() => null);
  olds.forEach((o, i) => {
    const clear = (x: Times) => out.every((y, k) => !y || day[i] + x.end <= day[k] + y.start || day[k] + y.end <= day[i] + x.start);
    const latest = Math.max(1440, o.end);
    const min = minLength(o, input.known[i].break_min ?? 0);
    const starts = Array.from({ length: 1440 / STEP }, (_, k) => k * STEP).filter((m) => m >= Math.min(EARLY, o.start));
    starts.sort((a, b) => Math.abs(a - o.start) - Math.abs(b - o.start) || a - b);
    for (let length = o.end - o.start; length >= min; length = Math.min(length - 1, Math.floor((length - 1) / STEP) * STEP)) {
      for (const start of starts) {
        const x = { start, end: start + length };
        if (x.end > latest || !clear(x)) continue;
        const v = judge.check(out.map((y, k) => (k === i ? x : y)));
        if (!v.breaks.length && !newDoubts(v, warned).length) { out[i] = x; return; }
      }
    }
  });
  return out.some((x) => x !== null) ? out : null;
}
