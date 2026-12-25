// Scores the three ways to fix a week, as SCORING.md says.
//   node scripts/fixweek/run300.mjs practice    a rehearsal on the practice weeks (AI: the 6 pilot answers). Prints, saves nothing.
//   node scripts/fixweek/run300.mjs test        the 300 test weeks, once. Refuses to run again when RESULTS.json exists.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { wilson } from "../proof/stats.mjs";
import { DIR, judgeInput, load, weeksOf, writeJson } from "./load.mjs";
import { askersFor, change, say } from "./ask.mjs";
import { MODEL, readAnswer } from "./llm.mjs";
import { asSmall, quantile, scoreAnswer } from "./score.mjs";
import { trimRule } from "./trimRule.mjs";
const { solveWeek } = await load("lib/fixweek/solve.ts");

const split = process.argv[2];
if (split !== "practice" && split !== "test") throw new Error("say practice or test");
if (split === "test" && fs.existsSync(path.join(DIR, "RESULTS.json"))) throw new Error("The 300 were already scored. They are scored once.");
const file = path.join(DIR, "llm-answers.json");
const ai = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
const aiSplit = split === "test" ? "test" : "pilot";
const aiFor = (id) => ai?.answers.filter((x) => x.split === aiSplit && x.week === id && (split !== "test" || x.effort === ai.plan.effort)).at(-1);
/** The API gave no answer, twice. That is not the AI getting a week wrong, so the week is left out of the AI table and counted by itself. */
const BROKE = ["errored", "expired", "canceled"];
let broke = 0;

solveWeek(judgeInput(weeksOf("practice")[0])); // warm up, so the first week is not slower than the rest
const timed = (f) => { const t0 = performance.now(); const x = f(); return [x, performance.now() - t0]; };
const rows = [];
for (const w of weeksOf(split)) {
  const a = askersFor(w);
  const score = (answer) => {
    const s = scoreAnswer(answer, a.original, a, change);
    return { ...s, kept: answer.times ? answer.times.filter((x) => x !== null).length : null, times: answer.times ? say(w, answer.times) : null,
      engine_rules: s.allowed ? a.engineRules(answer.times) : [], second_rules: s.allowed ? a.secondRules(answer.times).breaks : [] };
  };
  const [fix, ms] = timed(() => solveWeek(judgeInput(w)));
  const solver = { ...score({ times: fix.times }), proven: fix.status === "smallest", ms };
  const [cut, trimMs] = timed(() => trimRule(a.judge, w.shifts, a.original));
  const trim = { ...score({ times: cut }), ms: trimMs };
  const got = aiFor(w.id);
  let llm = null;
  if (got && BROKE.includes(got.stop)) broke++;
  else if (got) {
    const read = got.stop === "end_turn" ? readAnswer(got.text, w) : { ok: false, why: `stopped: ${got.stop}` };
    llm = { ...score(read.ok ? { times: read.times } : { why: read.why }), dollars: got.dollars };
  }
  const small = (r) => r && { ...r, as_small: asSmall(r, solver), smaller: Boolean(r.engine && r.minutes < solver.minutes) };
  rows.push({ week: w.id, state: w.state, age: w.age, school: w.school_in_session, shifts: w.shifts.length, before: say(w, a.original), solver: small(solver), trim: small(trim), llm: small(llm) });
}

const mean = (xs) => (xs.length ? xs.reduce((a, x) => a + x, 0) / xs.length : null);
function table(set, way) {
  const mine = set.map((r) => r[way]);
  const share = (f) => wilson(mine.filter(f).length, mine.length);
  const ok = set.filter((r) => r[way].engine);
  const mid = (xs) => ({ median: quantile(xs, 0.5), mean: mean(xs) });
  const ms = mine.map((r) => r.ms).filter((x) => x !== undefined);
  return {
    weeks: mine.length, answered: share((r) => r.answered), allowed: share((r) => r.allowed), passes_engine: share((r) => r.engine), passes_second: share((r) => r.second), passes_both: share((r) => r.engine && r.second),
    as_small_as_solver: share((r) => r.as_small), smaller_than_solver: mine.filter((r) => r.smaller).length,
    minutes_changed: mid(ok.map((r) => r[way].minutes)), solver_minutes_same_weeks: mid(ok.map((r) => r.solver.minutes)),
    shifts_touched: mid(ok.map((r) => r[way].touched)), solver_touched_same_weeks: mid(ok.map((r) => r.solver.touched)),
    skips_every_shift: mine.filter((r) => r.answered && r.allowed && r.kept === 0).length,
    cant_tell: mine.filter((r) => r.cant_tell).length,
    ...(way === "solver" ? { out_of_time: mine.filter((r) => !r.proven).length } : {}),
    ...(ms.length ? { ms_median: quantile(ms, 0.5), ms_p95: quantile(ms, 0.95), ms_max: Math.max(...ms) } : {}),
    ...(way === "llm" ? { dollars_per_week: mean(mine.map((r) => r.dollars)) } : {}),
  };
}
const reason = (r) => (!r.answered || !r.allowed ? `answer not allowed: ${r.why}` : !r.engine ? `engine: ${r.engine_rules[0]}` : !r.second ? `second checker only: ${r.second_rules[0]}` : r.as_small ? null : "passes, but changes more than the solver");
function errors(set, way) {
  const by = {};
  for (const r of set) {
    const why = reason(r[way]);
    if (!why) continue;
    by[why] ??= { weeks: 0, example: { week: r.week, state: r.state, age: r.age, school: r.school, before: r.before, after: r[way].times, solver: way === "solver" ? undefined : r.solver.times, minutes: r[way].minutes, solver_minutes: r.solver.minutes } };
    by[why].weeks++;
  }
  return Object.fromEntries(Object.entries(by).sort((a, b) => b[1].weeks - a[1].weeks));
}
const withAi = rows.filter((r) => r.llm);
const result = {
  split, scored: new Date().toISOString(), weeks: rows.length,
  machine: { cpu: os.cpus()[0].model, node: process.version, load_average: os.loadavg().map((x) => Math.round(x)) },
  ai: withAi.length ? { model: MODEL, effort: split === "test" ? ai.plan.effort : "medium", weeks: withAi.length, calls_broke: broke, plan: ai.plan } : "NOT RUN",
  all_weeks: { solver: table(rows, "solver"), trim: table(rows, "trim") },
  ...(withAi.length ? { ai_weeks: { solver: table(withAi, "solver"), trim: table(withAi, "trim"), llm: table(withAi, "llm") } } : {}),
  errors: { solver: errors(rows, "solver"), trim: errors(rows, "trim"), ...(withAi.length ? { llm: errors(withAi, "llm") } : {}) },
};
if (split === "test") {
  writeJson("RESULTS.json", result);
  fs.writeFileSync(path.join(DIR, "rows.json"), "[\n" + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");
}
console.log(JSON.stringify(result, null, 1));
