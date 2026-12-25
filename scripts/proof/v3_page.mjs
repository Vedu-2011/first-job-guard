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
  const reads = Object.values(readJson(path.join(OUT, "story-cache.json")));
  // "After 9" facts where the app read a shift ending 9 p.m. or later on a non-school day and still did not name the code.
  const readNotFlagged = rows.facts.filter((f) => f.age_stated && f.labels.includes("H_AFTER_9PM") && !f.app.predicted.includes("H_AFTER_9PM")
    && reads.some((c) => c.tag === `fact:${f.case_id}:${f.fact_idx}:${f.age}` && c.parsed?.shifts.some((s) => s.school_day === false && s.end >= "21:00"))).length;
  // Worked out after the run, not in the plan: the same precision, leaving out facts that carry no label.
  const labelled = rows.facts.filter((f) => f.age_stated && f.labels.length > 0);
  const precision = (who, key) => ({
    k: labelled.reduce((n, f) => n + new Set(f[who][key].filter((c) => f.labels.includes(c))).size, 0),
    n: labelled.reduce((n, f) => n + new Set(f[who][key]).size, 0),
  });
  return {
    run_date: "2026-12-25",
    cases: new Set(rows.facts.map((f) => f.case_id)).size,
    facts_total: facts.total,
    facts_with_age: facts.age_stated,
    app: side(facts.app),
    labelledOnly: { facts: labelled.length, app: { precision: precision("app", "predicted") }, base: { precision: precision("base", "codes") } },
    plainAiCodes: readJson(path.join(OUT, "plain-ai-prompt.json")).facts_codes.length,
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
    after9pm: { found: nine.tp, n: nine.labelled_facts, readNotFlagged },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = path.join(ROOT, "lib", "proofResultsV3.json");
  fs.writeFileSync(file, JSON.stringify(pageData(), null, 1) + "\n");
  console.log(fs.readFileSync(file, "utf8"));
}
