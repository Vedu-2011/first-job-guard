// The simple rule the solver is compared with: cut what the checker flags, one finding at a time, 15 minutes at a time. No search.
// Written before the solver. It only cuts and drops. It never moves a shift.
const STEP = 15;
const MIN = 60;
const NOON = 720;

/** `judge.check(times)` says what may break. Returns the new times, one per shift (null = dropped). */
export function trimRule(judge, shifts, original) {
  const times = original.map((t) => ({ ...t }));
  const minLen = original.map((t) => Math.min(MIN, t.end - t.start));
  const last = (idx) => idx.reduce((a, b) => (shifts[b].date + String(times[b].start).padStart(4, "0") >= shifts[a].date + String(times[a].start).padStart(4, "0") ? b : a));
  const cut = (i, side) => {
    const t = side === "start"
      ? { start: (Math.floor(times[i].start / STEP) + 1) * STEP, end: times[i].end }
      : { start: times[i].start, end: (Math.ceil(times[i].end / STEP) - 1) * STEP };
    times[i] = t.end - t.start < minLen[i] || t.start >= 1440 ? null : t;
  };
  for (;;) {
    const { breaks } = judge.check(times);
    if (!breaks.length) return times;
    // Findings about a day first, in date order; then the whole week.
    const f = [...breaks].sort((a, b) => ((a.date ?? "9") < (b.date ?? "9") ? -1 : (a.date ?? "9") > (b.date ?? "9") ? 1 : 0))[0];
    const kept = times.flatMap((t, i) => (t ? [i] : []));
    const today = kept.filter((i) => shifts[i].date === f.date);
    if (f.kind === "days_week") times[last(kept)] = null; // too many days: drop the last one
    else if (f.kind === "weekly_hours") cut(last(kept), "end"); // too many hours in the week: cut the end of the last shift
    else if (f.kind === "daily_hours") cut(last(today), "end");
    else if (f.kind === "school_hours") {
      const i = today.reduce((a, b) => (times[b].start < times[a].start ? b : a));
      cut(i, "start");
    } else {
      // Outside the clock window: the earliest shift if it starts in the morning before the window, or the latest if it ends too late.
      const i = today.find((x) => judge.check(times.map((t, k) => (k === x ? t : undefined))).breaks.some((b) => b.kind === "time_window"));
      cut(i, times[i].end > NOON + 300 ? "end" : "start");
    }
  }
}
