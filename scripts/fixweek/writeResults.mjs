// Turns RESULTS.json into RESULTS.md. Every number on the page comes from the file. Only the "What this shows" part is written by hand.
import fs from "node:fs";
import path from "node:path";
import { DIR } from "./load.mjs";
const r = JSON.parse(fs.readFileSync(path.join(DIR, "RESULTS.json"), "utf8"));
const browser = JSON.parse(fs.readFileSync(path.join(DIR, "BROWSER-TIME.json"), "utf8"));
const hand = path.join(DIR, "WHAT-IT-SHOWS.md");
const p1 = (x) => (100 * x).toFixed(1);
const ci = (w) => `${w.k} of ${w.n} = **${p1(w.p)}%** (${p1(w.lo)}–${p1(w.hi)}%)`;
const n1 = (x) => (x === null ? "n/a" : Number(x.toFixed(1)));
const NAMES = { solver: "Solver (the app)", trim: "Trim rule", llm: "Plain AI, one prompt" };

function table(set) {
  const ways = Object.keys(set);
  const row = (name, f) => `| ${name} | ${ways.map((w) => f(set[w], w)).join(" | ")} |`;
  return [
    `| ${set.solver.weeks} weeks | ${ways.map((w) => NAMES[w]).join(" | ")} |`, `|---|${ways.map(() => "---").join("|")}|`,
    row("Follows the allowed changes", (t) => ci(t.allowed)),
    row("Passes the engine (the solver's own judge)", (t) => ci(t.passes_engine)),
    row("Passes the second checker (AI-made)", (t) => ci(t.passes_second)),
    row("As small a change as the solver's", (t) => ci(t.as_small_as_solver)),
    row("Smaller than the solver's", (t, w) => (w === "solver" ? "-" : t.smaller_than_solver)),
    row("Minutes changed, median / mean, when it passes the engine", (t) => `${n1(t.minutes_changed.median)} / ${n1(t.minutes_changed.mean)}`),
    row("The solver on those same weeks", (t) => `${n1(t.solver_minutes_same_weeks.median)} / ${n1(t.solver_minutes_same_weeks.mean)}`),
    row("Shifts touched, mean (the solver on those weeks)", (t) => `${n1(t.shifts_touched.mean)} (${n1(t.solver_touched_same_weeks.mean)})`),
    row("Skips every shift", (t) => t.skips_every_shift),
    row("New week still has a \"can't tell\" about hours", (t) => t.cant_tell),
    row("Ran out of time", (t, w) => (w === "solver" ? t.out_of_time : "-")),
    row("Time per week, median / 95th percentile", (t) => (t.ms_median === undefined ? "not timed (batch)" : `${n1(t.ms_median)} ms / ${n1(t.ms_p95)} ms`)),
    row("Price per week", (t) => (t.dollars_per_week === undefined ? "$0" : `$${t.dollars_per_week.toFixed(4)}`)),
  ].join("\n");
}
const errors = (way) => {
  const all = Object.entries(r.errors[way] ?? {});
  if (!all.length) return "None.";
  const lines = all.slice(0, 12).map(([why, x]) => `| ${why.replace(/\|/g, "/")} | ${x.weeks} | ${x.example.week}, ${x.example.state}, age ${x.example.age}, ${x.example.school ? "school" : "summer"} week. **Before:** ${x.example.before}. **Answer:** ${x.example.after ?? "none"}.${x.example.solver && x.example.solver !== x.example.after ? ` **Solver:** ${x.example.solver}.` : ""} |`);
  const rest = all.slice(12);
  return ["| What went wrong | Weeks | First example |", "|---|---|---|", ...lines, ...(rest.length ? [`| ${rest.length} other reasons | ${rest.reduce((a, x) => a + x[1].weeks, 0)} | in \`rows.json\` |`] : [])].join("\n");
};
const md = `# Fix my week: the test, run once

Scored ${r.scored.slice(0, 10)} on ${r.weeks} made-up weeks that were frozen first (plan, weeks, prompt, trim rule and scoring: \`FROZEN.json\` and the git history).
Ranges are 95% Wilson ranges. Information, not legal advice. "Passes" means a checker finds no hour, night, school-time or day-count rule that may be broken. It does not mean a week is legal.

**Read this first.** The engine is the solver's own judge, so its 'passes the engine' share is close to certain by design. The second checker was written by a
separate AI from the rule words, without seeing the engine or the solver. It is an AI-made check, not a lawyer's (\`CHECKERS.md\`). The weeks are made up and
each has at least one problem, so these numbers are not about real schedules.

## All ${r.weeks} weeks

${table(r.all_weeks)}

## With the plain AI${r.ai === "NOT RUN" ? "\n\nNOT RUN." : `: ${r.ai.weeks} weeks

One frozen prompt, one try per week, no rule table, \`${r.ai.model}\`, ${r.ai.effort} effort, batch price${r.ai.plan?.why ? ` (${r.ai.plan.why})` : ""}. API calls that gave no answer (left out, not counted against the AI): ${r.ai.calls_broke}.

${table(r.ai_weeks)}`}

${fs.existsSync(hand) ? fs.readFileSync(hand, "utf8").trim() : ""}

## What went wrong, with real examples

Dates are month-day. Every week and every answer is in \`rows.json\`.

### Solver
${errors("solver")}

### Trim rule
${errors("trim")}

### Plain AI
${errors("llm")}

## Speed

- Node on a ${r.machine.cpu}, busy with other work (load ${r.machine.load_average.join(", ")}): in the tables above.
- In the browser with the CPU slowed 4 times (a slowed-down laptop, not a phone): tap to answer on screen, median ${browser.practice_weeks_tap.median_ms} ms, 95th percentile ${browser.practice_weeks_tap.p95_ms} ms
  on ${browser.practice_weeks_tap.n} practice weeks; ${browser.sample_week_tap.median_ms} ms on the sample week (median of ${browser.sample_week_tap.n}).

Run it yourself: \`node scripts/fixweek/run300.mjs practice\` (free). The 300 are scored once, so \`run300.mjs test\` refuses to run again.
`;
fs.writeFileSync(path.join(DIR, "RESULTS.md"), md);
console.log("wrote RESULTS.md");
