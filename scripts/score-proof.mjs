#!/usr/bin/env node
// First Job Guard — score the app and the plain-LLM baseline on the frozen proof set (PROOF.md v2).
//
//   node --env-file=.env.local scripts/score-proof.mjs probe            one temperature call (expected to be rejected)
//   node --env-file=.env.local scripts/score-proof.mjs run dev          stage: dev | heldout | heldout_ca | synthetic
//   node scripts/score-proof.mjs freeze                                  after dev: freeze mapping + engine before held-out
//   node --env-file=.env.local scripts/score-proof.mjs --mode hybrid --split dev|synthetic [--cache-only]   hybrid mode (job 040), dev + synthetic only
//   node scripts/score-proof.mjs report                                  rebuild docs/proof/RESULTS.md from the saved runs
//
// The app side is the app's own engine (no AI). The baseline calls are cached in docs/proof/baseline-cache.json.
// Never run a held-out stage twice: the script refuses once a stage has a finished run folder.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { REPO_ROOT, loadEngine } from "./proof/engine.mjs";
import { runFact, runWeek, runStub } from "./proof/appRun.mjs";
import * as B from "./proof/baseline.mjs";
import { LABELS } from "./proof/score.mjs";
import { buildReport, buildSummary } from "./proof/report.mjs";
import * as HY from "./proof/hybrid.mjs";
import { scoreSystem } from "./proof/score.mjs";

const DATA = path.join(os.homedir(), "Hackathons", "_data", "cosmo", "data");
const PROOF = path.join(DATA, "proof");
const OUT = path.join(REPO_ROOT, "docs", "proof");
const RUNS = path.join(OUT, "runs");
const CACHE = path.join(OUT, "baseline-cache.json");
const FREEZE = path.join(OUT, "mapping.freeze.json");
const FINGERPRINTS = {
  "cases.json": "71093d68a565c969",
  "split.json": "9ea34695b6ee1238",
  "synthetic/weeks.json": "15905b67aca381ff",
  "synthetic/paystubs.json": "e738333ade6f475b",
  "baseline_prompt.json": "94025c2b459c8a29",
};
const STAGES = ["dev", "heldout", "heldout_ca", "synthetic"];
const CONCURRENCY = 4;

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "Z");

function verifyFreeze() {
  const log = git(DATA, "log", "--oneline");
  if (!/freeze/i.test(log)) throw new Error("BLOCKED: PROOF.md not frozen (no FREEZE commit in the data repo)");
  const found = {};
  for (const [file, want] of Object.entries(FINGERPRINTS)) {
    const got = sha(fs.readFileSync(path.join(PROOF, file))).slice(0, 16);
    if (got !== want) throw new Error(`BLOCKED: ${file} fingerprint ${got} != frozen ${want}`);
    found[file] = got;
  }
  return found;
}

function renderPrompts() {
  const tmp = path.join(os.tmpdir(), `jg1-prompts-${process.pid}.json`);
  execFileSync("python3", ["-I", path.join(REPO_ROOT, "scripts/proof/render_prompts.py"), tmp], { encoding: "utf8" });
  const out = readJson(tmp);
  fs.unlinkSync(tmp);
  return out;
}

function engineState() {
  return {
    app_git_sha: git(REPO_ROOT, "rev-parse", "HEAD"),
    rules_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib/rules"),
    lib_dirty: git(REPO_ROOT, "status", "--porcelain", "--", "lib", "scripts/proof").length > 0,
    mapping_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "scripts/proof/mapping.mjs"))).slice(0, 16),
    apprun_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "scripts/proof/appRun.mjs"))).slice(0, 16),
    rules_synced: fs.readFileSync(path.join(REPO_ROOT, "lib/rules/data/SYNCED.txt"), "utf8").trim().slice(0, 300),
  };
}

function findRun(stage) {
  if (!fs.existsSync(RUNS)) return null;
  const hit = fs.readdirSync(RUNS).filter((d) => d.endsWith("-" + stage)).sort();
  return hit.length ? path.join(RUNS, hit[hit.length - 1]) : null;
}

async function pool(items, limit, fn) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  });
  await Promise.all(workers);
}

async function callBaseline(client, cache, jobs, log) {
  let done = 0;
  await pool(jobs, CONCURRENCY, async (job) => {
    const { entry, cached } = await B.ask(client, cache, job.prompt, job.tag);
    job.entry = entry;
    if (!cached) B.saveCache(CACHE, cache);
    done++;
    if (done % 10 === 0 || done === jobs.length) log(`  baseline ${done}/${jobs.length}  spent $${B.totalSpent(cache).toFixed(3)}`);
  });
}

function baseRow(entry) {
  const p = B.parseCodes(entry.text);
  const codes = p.codes.filter((c) => c !== "CANT_TELL" && c !== "NONE");
  return {
    ok: p.ok,
    codes,
    raw_codes: p.codes,
    cant_tell: p.codes.includes("CANT_TELL"),
    none: p.codes.includes("NONE"),
    stop_reason: entry.stop_reason,
    output_tokens: entry.usage?.output_tokens ?? null,
    text: entry.text,
  };
}

async function runStage(stage) {
  if (!STAGES.includes(stage)) throw new Error(`stage must be one of ${STAGES.join(", ")}`);
  const fingerprints = verifyFreeze();
  const st = engineState();
  if (stage !== "dev") {
    if (!fs.existsSync(FREEZE)) throw new Error("Refusing: no mapping.freeze.json (run dev, then `freeze`) before held-out stages");
    const fz = readJson(FREEZE);
    if (fz.mapping_sha !== st.mapping_sha || fz.apprun_sha !== st.apprun_sha || fz.rules_tree_sha !== st.rules_tree_sha || st.lib_dirty) {
      throw new Error("Refusing: mapping or engine changed (or is uncommitted) since the freeze. No changes are allowed before held-out.");
    }
  }
  let dir = findRun(stage);
  if (dir && fs.existsSync(path.join(dir, "DONE")) && stage !== "dev") throw new Error(`Refusing: ${stage} already has a finished run (${path.basename(dir)}). It runs ONCE.`);
  if (!dir || fs.existsSync(path.join(dir, "DONE"))) {
    dir = path.join(RUNS, `${stamp()}-${stage}`);
    fs.mkdirSync(dir, { recursive: true });
  }
  const log = (m) => process.stdout.write(m + "\n");
  log(`run ${path.basename(dir)}`);
  const engine = await loadEngine();
  const prompts = renderPrompts();
  const client = B.makeClient();
  const cache = B.loadCache(CACHE);
  const before = B.totalSpent(cache);
  const meta = {
    stage, started: new Date().toISOString(), fingerprints, model: B.MODEL, max_tokens: B.MAX_TOKENS,
    temperature: "omitted (rejected by claude-opus-5-5; see docs/proof/temperature-probe.json)", ...st,
    declared_coverage: "docs/proof/COVERAGE.md", spent_before: before,
  };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1) + "\n");

  if (stage === "synthetic") await synthetic(engine, prompts, client, cache, dir, log);
  else await realStage(stage, engine, prompts, client, cache, dir, log);

  const after = B.totalSpent(cache);
  const fin = { ...meta, finished: new Date().toISOString(), spent_after: after, spent_this_stage: after - before };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(fin, null, 1) + "\n");
  fs.writeFileSync(path.join(dir, "DONE"), "ok\n");
  log(`stage ${stage} done · stage spend $${(after - before).toFixed(3)} · total $${after.toFixed(3)}`);
}

async function realStage(stage, engine, prompts, client, cache, dir, log) {
  const cases = readJson(path.join(PROOF, "cases.json")).filter((c) => c.split === stage);
  const byKey = new Map(prompts.facts.map((f) => [`${f.set}|${f.case_id}|${f.fact_idx}`, f.prompt]));
  const rows = [];
  for (const c of cases) {
    c.facts.forEach((fact, i) => {
      rows.push({
        set: stage, case_id: c.case_id, state: c.state, fact_idx: i, age: fact.age, what: fact.what,
        labels: fact.labels, age_stated: fact.age_stated !== false,
        app: runFact(engine, fact, c.state),
        prompt: byKey.get(`${stage}|${c.case_id}|${i}`),
      });
    });
  }
  fs.writeFileSync(path.join(dir, "app-outputs.json"), JSON.stringify(rows.map(({ prompt, ...r }) => r), null, 1) + "\n");
  log(`  app done: ${rows.length} facts in ${cases.length} cases`);
  const jobs = rows.map((r) => ({ prompt: r.prompt, tag: `${stage}:${r.case_id}:${r.fact_idx}` }));
  await callBaseline(client, cache, jobs, log);
  rows.forEach((r, i) => {
    r.base = baseRow(jobs[i].entry);
    delete r.prompt;
  });
  fs.writeFileSync(path.join(dir, "rows.json"), JSON.stringify(rows, null, 1) + "\n");
  fs.writeFileSync(path.join(dir, "baseline-answers.json"), JSON.stringify(rows.map((r) => ({ case_id: r.case_id, fact_idx: r.fact_idx, ...r.base })), null, 1) + "\n");
}

async function synthetic(engine, prompts, client, cache, dir, log) {
  const weeks = readJson(path.join(PROOF, "synthetic", "weeks.json")).items;
  const stubs = readJson(path.join(PROOF, "synthetic", "paystubs.json")).items;
  const weekRows = weeks.map((w) => ({
    id: w.id, age: w.teen.age, state: w.state ?? "federal", at_limit: w.at_limit, in_session: w.school.in_session_that_week,
    limits_touched_exactly: w.limits_touched_exactly, app: runWeek(engine, w),
  }));
  const stubRows = stubs.map((s) => ({
    id: s.id, age: s.employee.age, at_limit: s.at_limit, expected: s.expected.finding, listed: s.listed_hourly_rate,
    effective: s.effective_hourly_rate, app: runStub(engine, s),
  }));
  log(`  app done: ${weekRows.length} weeks, ${stubRows.length} paystubs`);
  const jobs = [
    ...prompts.weeks.map((p) => ({ prompt: p.prompt, tag: `synthetic:${p.id}` })),
    ...prompts.paystubs.map((p) => ({ prompt: p.prompt, tag: `synthetic:${p.id}` })),
  ];
  await callBaseline(client, cache, jobs, log);
  weekRows.forEach((r, i) => (r.base = baseRow(jobs[i].entry)));
  stubRows.forEach((r, i) => (r.base = baseRow(jobs[weekRows.length + i].entry)));
  fs.writeFileSync(path.join(dir, "weeks.json"), JSON.stringify(weekRows, null, 1) + "\n");
  fs.writeFileSync(path.join(dir, "paystubs.json"), JSON.stringify(stubRows, null, 1) + "\n");
}

async function probe() {
  const prompts = renderPrompts();
  const client = B.makeClient();
  const r = await B.probeTemperature(client, prompts.facts.find((f) => f.set === "dev").prompt);
  const out = { at: new Date().toISOString(), model: B.MODEL, sent: "temperature: 0", ...r };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "temperature-probe.json"), JSON.stringify(out, null, 1) + "\n");
  process.stdout.write(`temperature accepted: ${r.accepted}${r.accepted ? "" : " · " + r.message}\n`);
}

function freeze() {
  const st = engineState();
  if (st.lib_dirty) throw new Error("Commit lib/ and scripts/proof before freezing");
  if (!findRun("dev")) throw new Error("Run dev first");
  fs.writeFileSync(FREEZE, JSON.stringify({ frozen_at: new Date().toISOString(), ...st }, null, 1) + "\n");
  process.stdout.write(`frozen: mapping ${st.mapping_sha} · rules tree ${st.rules_tree_sha.slice(0, 10)}\n`);
}

/** Hybrid mode (job 040): DEV and synthetic weeks only. Held-out splits are used up and refused here. */
async function hybrid(split) {
  if (!HY.HYBRID_SPLITS.includes(split)) throw new Error(`Refusing: hybrid scoring runs on ${HY.HYBRID_SPLITS.join(" / ")} only (held-out is used up)`);
  verifyFreeze();
  const log = (m) => process.stdout.write(m + "\n");
  const H = await HY.loadHybrid();
  HY.setCacheOnly(process.argv.includes("--cache-only"));
  const client = HY.makeClient();
  const cache = HY.loadCache();
  const outDir = path.join(OUT, "hybrid");
  fs.mkdirSync(outDir, { recursive: true });
  const before = HY.spent(cache);
  if (split === "dev") {
    const frozen = readJson(path.join(findRun("dev"), "rows.json"));
    const rows = await HY.runDev(H, client, cache, frozen, log);
    const views = ["strict", "covered"];
    const pick = (r) => ({ facts: r.facts, tp: r.tp, fp: r.fp, fn: r.fn, precision: r.precision, recall: r.recall, f1: r.f1, fully_found: r.fully_found, false_alarms: r.falseAlarms.map((f) => `${f.row.case_id}#${f.row.fact_idx} ${f.code}`), misses: r.misses.map((m) => `${m.row.case_id}#${m.row.fact_idx} ${m.code}`) });
    const scores = {};
    for (const v of views) {
      scores[v] = {
        app_rules_only: pick(scoreSystem(frozen, "app", v)),
        hybrid_verified: pick(scoreSystem(rows.map((r) => r.verified), "app", v)),
        hybrid_plus_code_found: pick(scoreSystem(rows.map((r) => r.combined), "app", v)),
        plain_llm_baseline: pick(scoreSystem(frozen, "base", v)),
      };
    }
    fs.writeFileSync(path.join(outDir, "dev.json"), JSON.stringify({ at: new Date().toISOString(), split, scores, facts: rows.map((r) => r.detail) }, null, 1) + "\n");
  } else {
    const weeks = readJson(path.join(PROOF, "synthetic", "weeks.json")).items;
    const rows = await HY.runWeeks(H, client, cache, weeks, log);
    fs.writeFileSync(path.join(outDir, "synthetic-weeks.json"), JSON.stringify({ at: new Date().toISOString(), split, rows }, null, 1) + "\n");
  }
  log(`hybrid ${split} done · this run $${(HY.spent(cache) - before).toFixed(3)} · hybrid total $${HY.spent(cache).toFixed(3)}`);
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === "--mode") {
    const mode = argv[1];
    const split = argv[argv.indexOf("--split") + 1];
    if (mode !== "hybrid" || !argv.includes("--split")) throw new Error("usage: --mode hybrid --split dev|synthetic");
    return hybrid(split);
  }
  const [cmd, arg] = argv;
  fs.mkdirSync(RUNS, { recursive: true });
  if (cmd === "probe") return probe();
  if (cmd === "run") return runStage(arg);
  if (cmd === "freeze") return freeze();
  if (cmd === "report") {
    const md = buildReport({ RUNS, OUT, readJson, labels: LABELS, findRun });
    fs.writeFileSync(path.join(OUT, "RESULTS.md"), md);
    fs.writeFileSync(path.join(REPO_ROOT, "lib", "proofResults.json"), JSON.stringify(buildSummary({ RUNS, OUT, readJson, labels: LABELS, findRun }), null, 1) + "\n");
    process.stdout.write("wrote docs/proof/RESULTS.md\n");
    return undefined;
  }
  throw new Error("usage: probe | run <dev|heldout|heldout_ca|synthetic> | freeze | report");
}

main().catch((e) => {
  process.stderr.write(`${e.message}\n`);
  process.exit(1);
});
