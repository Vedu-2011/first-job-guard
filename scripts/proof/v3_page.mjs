// Writes lib/proofResultsV3.json (what /research shows) from the saved v3 results. No model call, nothing re-scored.
// Run: node scripts/proof/v3_page.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const OUT = path.join(ROOT, "docs", "proof", "v3");
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

export function pageData(run = "20261225T145422Z-v3") {
  const summary = readJson(path.join(OUT, "runs", run, "summary.json"));
  const rows = readJson(path.join(OUT, "runs", run, "rows.json"));
  const errors = readJson(path.join(OUT, "errors.json"));
  const { facts, weeks } = summary;
  const side = (s) => ({ found: s.found, precision: s.precision, cant_tell: s.cant_tell });
  const nine = facts.app.per_code.H_AFTER_9PM;
  return {
    run_date: "2026-12-25",
    cases: new Set(rows.facts.map((f) => f.case_id)).size,
    facts_total: facts.total,
    facts_with_age: facts.age_stated,
    app: side(facts.app),
    base: side(facts.base),
    ageNotStated: { n: facts.age_not_stated.n, baseNamedARule: facts.age_not_stated.base_named_a_rule },
    weeks: {
      n: weeks.n,
      states: new Set(rows.weeks.map((w) => w.state)).size,
      atLimit: rows.weeks.filter((w) => w.limits_touched.length > 0).length,
      story: { false_alarms: weeks.story.false_alarms.k, cant_tell: weeks.story.cant_tell.k },
      typed: { false_alarms: weeks.typed.false_alarms.k, cant_tell: weeks.typed.cant_tell.k },
      base: { false_alarms: weeks.base.false_alarms.k, cant_tell: weeks.base.cant_tell.k },
    },
    misses: errors.misses,
    missedTotal: errors.missed_total,
    reads: errors.fact_reads,
    readsUnreadable: errors.fact_reads_unreadable,
    after9pm: { found: nine.tp, n: nine.labelled_facts },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = path.join(ROOT, "lib", "proofResultsV3.json");
  fs.writeFileSync(file, JSON.stringify(pageData(), null, 1) + "\n");
  console.log(fs.readFileSync(file, "utf8"));
}
