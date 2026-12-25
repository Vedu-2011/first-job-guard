// The app's engine against the second checker, on the 100 practice weeks: as made, after the solver, after the trim rule. Never reads the test weeks.
//   node scripts/fixweek/compareCheckers.mjs [--save]
import { judgeInput, load, weeksOf, writeJson } from "./load.mjs";
import { askersFor, say } from "./ask.mjs";
import { trimRule } from "./trimRule.mjs";
const { solveWeek } = await load("lib/fixweek/solve.ts");

const out = [];
for (const w of weeksOf("practice")) {
  const a = askersFor(w);
  const sets = { "as made": a.original, "after the solver": solveWeek(judgeInput(w)).times, "after the trim rule": trimRule(a.judge, w.shifts, a.original) };
  for (const [name, times] of Object.entries(sets)) {
    const engine = a.engineRules(times);
    const { breaks: second, unsure } = a.secondRules(times);
    out.push({ week: w.id, state: w.state, age: w.age, weeks: name, engine_ok: !engine.length, second_ok: !second.length,
      only_engine: engine.filter((x) => !second.includes(x)), only_second: second.filter((x) => !engine.includes(x)), second_unsure: unsure, times: say(w, times) });
  }
}
const summary = {};
for (const name of new Set(out.map((r) => r.weeks))) {
  const rows = out.filter((r) => r.weeks === name);
  const n = (f) => rows.filter(f).length;
  summary[name] = { weeks: rows.length, both_ok: n((r) => r.engine_ok && r.second_ok), both_flag: n((r) => !r.engine_ok && !r.second_ok),
    only_engine_flags: n((r) => !r.engine_ok && r.second_ok), only_second_flags: n((r) => r.engine_ok && !r.second_ok), same_rules: n((r) => !r.only_engine.length && !r.only_second.length) };
}
const tally = (k) => out.flatMap((r) => r[k]).reduce((a, id) => ({ ...a, [id]: (a[id] ?? 0) + 1 }), {});
const result = { note: "Practice weeks only. The second checker was written by a separate AI from the rule table's words. It is an AI-made check, not a lawyer's.",
  summary, rules_only_engine: tally("only_engine"), rules_only_second: tally("only_second"), differences: out.filter((r) => r.only_engine.length || r.only_second.length) };
console.log(JSON.stringify({ ...result, differences: result.differences.length }, null, 1));
if (process.argv.includes("--save")) writeJson("CHECKERS.json", result);
