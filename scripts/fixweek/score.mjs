// How one answer is scored. Committed before any solver result. See SCORING.md.
/**
 * @param {{ times?: any, why?: string }} answer
 * `times`: one entry per shift (null = dropped), or null when there is no readable answer.
 * `engine` / `second`: functions (times) -> true when that checker finds no hour, night, school-time or day-count rule that may be broken.
 */
export function scoreAnswer({ times = null, why = undefined }, original, { engine, second, doubts }, change) {
  if (!times) return { answered: false, why: why ?? "no answer", allowed: false, engine: false, second: false, minutes: null, touched: null, cant_tell: null };
  const bad = original.map((t, i) => change.notAllowed(t, times[i])).find(Boolean) ?? null;
  const minutes = original.reduce((sum, t, i) => sum + change.minutesChanged(t, times[i]), 0);
  const touched = original.filter((t, i) => !change.sameTimes(t, times[i])).length;
  return {
    answered: true, why: bad, allowed: !bad,
    engine: !bad && engine(times), second: !bad && second(times),
    minutes: bad ? null : minutes, touched: bad ? null : touched, cant_tell: bad ? null : doubts(times) > 0,
  };
}

/** "As small as the solver's": the answer passes the engine and changes no more minutes than the solver's finished answer. */
export const asSmall = (row, solver) => Boolean(row.engine && solver?.proven && row.minutes <= solver.minutes);

export function quantile(xs, q) { // nearest rank
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.max(0, Math.ceil(q * s.length) - 1)];
}
