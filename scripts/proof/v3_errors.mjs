// Why did the app miss what it missed? Written AFTER the v3 score (job 650). It reads the saved rows and answers,
// makes no model call, and changes no score. Run: node scripts/proof/v3_errors.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "proof", "v3");
const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

/** Where one missed label came from. `reads` = the saved parsed answers for that fact, one per age band. */
export function missKind(app, reads) {
  if (app.no_answer) return reads.every((r) => !r.readable) ? "unreadable" : "nothing_to_check";
  if (app.asked) return "asked";
  return app.flagged ? "flagged_other" : "said_nothing";
}

export function errors(rows, cache) {
  const reads = {};
  for (const v of Object.values(cache)) (reads[v.tag.split(":").slice(0, 3).join(":")] ??= []).push(v.parsed);
  const misses = { unreadable: 0, nothing_to_check: 0, asked: 0, flagged_other: 0, said_nothing: 0 };
  const wrong_flags = [];
  const outside = [];
  const stated = rows.facts.filter((f) => f.age_stated);
  for (const f of stated) {
    const missed = f.labels.filter((l) => !f.app.predicted.includes(l));
    if (missed.length) misses[missKind(f.app, reads[`fact:${f.case_id}:${f.fact_idx}`] ?? [])] += missed.length;
    const extra = f.app.predicted.filter((c) => !f.labels.includes(c));
    if (extra.length) wrong_flags.push({ case_id: f.case_id, fact_idx: f.fact_idx, codes: extra });
    if (f.app.outside.length) outside.push({ case_id: f.case_id, fact_idx: f.fact_idx, rules: f.app.outside });
  }
  const factReads = Object.values(cache).filter((v) => v.tag.startsWith("fact:"));
  const alarms = rows.weeks.flatMap((w) => ["story", "typed", "base"].filter((k) => w[k].flagged).map((k) => ({ id: w.id, who: k, state: w.state })));
  return {
    misses,
    missed_total: Object.values(misses).reduce((a, b) => a + b, 0),
    fact_reads: factReads.length,
    fact_reads_unreadable: factReads.filter((v) => !v.parsed.readable).length,
    wrong_flags,
    outside_the_labels: outside,
    legal_week_alarms: alarms,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const run = fs.readdirSync(path.join(OUT, "runs")).filter((d) => d.endsWith("-v3")).sort().at(-1);
  const result = errors(readJson(path.join(OUT, "runs", run, "rows.json")), readJson(path.join(OUT, "story-cache.json")));
  fs.writeFileSync(path.join(OUT, "errors.json"), JSON.stringify(result, null, 1) + "\n");
  console.log(JSON.stringify({ ...result, wrong_flags: result.wrong_flags.length, outside_the_labels: result.outside_the_labels.length }, null, 1));
}
