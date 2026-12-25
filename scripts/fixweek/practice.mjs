// Runs the solver on the 100 practice weeks and prints what it did. Never reads the test weeks.
import { load, weeksOf, judgeInput } from "./load.mjs";
import { quantile } from "./score.mjs";
const { solveWeek } = await load("lib/fixweek/solve.ts");
const { makeJudge } = await load("lib/fixweek/judge.ts");
const weeks = weeksOf("practice");
solveWeek(judgeInput(weeks[0]));
const rows = weeks.map((w) => {
  const input = judgeInput(w);
  const t0 = performance.now();
  const fix = solveWeek(input);
  const ms = performance.now() - t0;
  const again = solveWeek(input);
  return { id: w.id, ms, fix, same: JSON.stringify(fix) === JSON.stringify(again), passes: makeJudge(input).check(fix.times).breaks.length === 0, unblocked: fix.touched - fix.blocked.length };
});
const count = (f) => rows.filter(f).length;
console.log({ weeks: rows.length, passes: count((r) => r.passes), smallest: count((r) => r.fix.status === "smallest"), same_twice: count((r) => r.same), no_reason: rows.filter((r) => r.unblocked).map((r) => r.id),
  ms_median: quantile(rows.map((r) => r.ms), 0.5).toFixed(1), ms_p95: quantile(rows.map((r) => r.ms), 0.95).toFixed(1), ms_max: Math.max(...rows.map((r) => r.ms)).toFixed(1),
  calls_max: Math.max(...rows.map((r) => r.fix.engineCalls)), nodes_max: Math.max(...rows.map((r) => r.fix.nodes)), moved: count((r) => r.fix.times.some((t, i) => t && t.start < weeks.find((w) => w.id === r.id).shifts.map((s) => +s.start.slice(0, 2) * 60 + +s.start.slice(3))[i])) });
if (process.argv.includes("--slow")) console.log(rows.sort((a, b) => b.ms - a.ms).slice(0, 5).map((r) => [r.id, r.ms.toFixed(0), r.fix.engineCalls, r.fix.nodes]));
