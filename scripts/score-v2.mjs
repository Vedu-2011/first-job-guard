#!/usr/bin/env node
// First Job Guard — score the FRESH v2 held-out set (PROOF-V2.md) ONCE. Rules written first in docs/proof/v2/PRE-RUN.md.
//
//   node --env-file=.env.local scripts/score-v2.mjs run       baseline → app strict → app hybrid (as shipped) → rows.json
//   node scripts/score-v2.mjs report                           rebuild docs/proof/RESULTS-V2.md from the saved run (no API calls)
//
// A finished run (DONE file) is never run again. A crashed run resumes from the saved answer caches.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { REPO_ROOT, loadEngine } from "./proof/engine.mjs";
import { runFact } from "./proof/appRun.mjs";
import * as B from "./proof/baseline.mjs";
import * as HY from "./proof/hybrid.mjs";
import { LABELS } from "./proof/score.mjs";

const DATA = path.join(os.homedir(), "Hackathons", "_data", "cosmo", "data");
const V2 = path.join(DATA, "proof", "v2");
const OUT = path.join(REPO_ROOT, "docs", "proof", "v2");
const BASE_CACHE = path.join(OUT, "baseline-cache.json");
const HYB_CACHE = path.join(OUT, "hybrid-cache.json");
const JOB_CAP = 3.85; // job cap is $4; this leaves a margin for rounding
const FINGERPRINTS = [
  [path.join(V2, "cases.json"), "e10ba58ec67f3094"],
  [path.join(V2, "split.json"), "1fa8144dcb7ccdb8"],
  [path.join(DATA, "proof", "baseline_prompt.json"), "94025c2b459c8a29"],
];

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const log = (m) => process.stdout.write(m + "\n");

function verifyFreeze() {
  if (!/FREEZE v2/.test(git(DATA, "log", "--oneline"))) throw new Error("BLOCKED: no `FREEZE v2` commit in the data repo");
  const out = {};
  for (const [file, want] of FINGERPRINTS) {
    const got = sha(fs.readFileSync(file)).slice(0, 16);
    if (got !== want) throw new Error(`BLOCKED: ${path.basename(file)} fingerprint ${got} != frozen ${want}`);
    out[path.basename(file)] = got;
  }
  return out;
}

function engineState() {
  return {
    app_git_sha: git(REPO_ROOT, "rev-parse", "HEAD"),
    rules_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib/rules"),
    hybrid_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib/hybrid"),
    story_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "lib/ai/story.ts"))).slice(0, 16),
    lib_dirty: git(REPO_ROOT, "status", "--porcelain", "--", "lib", "scripts/proof").length > 0,
    mapping_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "scripts/proof/mapping.mjs"))).slice(0, 16),
    apprun_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "scripts/proof/appRun.mjs"))).slice(0, 16),
    pre_run_sha: sha(fs.readFileSync(path.join(OUT, "PRE-RUN.md"))).slice(0, 16),
  };
}

async function pool(items, limit, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      await fn(items[i], i);
    }
  }));
}

function baseRow(entry) {
  const p = B.parseCodes(entry.text);
  return {
    ok: p.ok, codes: p.codes.filter((c) => c !== "CANT_TELL" && c !== "NONE"), raw_codes: p.codes,
    cant_tell: p.codes.includes("CANT_TELL"), none: p.codes.includes("NONE"),
    stop_reason: entry.stop_reason, output_tokens: entry.usage?.output_tokens ?? null, text: entry.text,
  };
}

async function run() {
  const fingerprints = verifyFreeze();
  const st = engineState();
  if (st.lib_dirty) throw new Error("Refusing: lib/ or scripts/proof has uncommitted changes. Commit first (nothing may change between runs).");
  const runsDir = path.join(OUT, "runs");
  fs.mkdirSync(runsDir, { recursive: true });
  const existing = fs.readdirSync(runsDir).filter((d) => d.endsWith("-v2")).sort();
  let dir = existing.length ? path.join(runsDir, existing[existing.length - 1]) : null;
  if (dir && fs.existsSync(path.join(dir, "DONE"))) throw new Error(`Refusing: v2 already has a finished run (${path.basename(dir)}). It runs ONCE.`);
  if (!dir) {
    dir = path.join(runsDir, new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "Z") + "-v2");
    fs.mkdirSync(dir, { recursive: true });
  }
  log(`run ${path.basename(dir)}`);
  const tmp = path.join(os.tmpdir(), `jg1-v2-prompts-${process.pid}.json`);
  execFileSync("python3", ["-I", path.join(REPO_ROOT, "scripts/proof/render_prompts_v2.py"), tmp], { encoding: "utf8" });
  const prompts = readJson(tmp).facts;
  fs.unlinkSync(tmp);
  const cases = Object.fromEntries(readJson(path.join(V2, "cases.json")).map((c) => [c.case_id, c]));
  const order = readJson(path.join(V2, "split.json")).scoring_order;
  const byKey = new Map(prompts.map((p) => [`${p.case_id}|${p.fact_idx}`, p.prompt]));

  const engine = await loadEngine();
  const client = B.makeClient();
  const baseCache = B.loadCache(BASE_CACHE);
  const meta = { started: new Date().toISOString(), fingerprints, model: B.MODEL, max_tokens: B.MAX_TOKENS, temperature: "omitted (rejected by claude-opus-5-5)", ...st, order: "scoring_order from split.json" };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta, null, 1) + "\n");

  // ---- 1. plain-LLM baseline (cached) --------------------------------------------------------
  const rows = [];
  for (const cid of order) {
    const c = cases[cid];
    c.facts.forEach((fact, i) => rows.push({
      set: "v2", case_id: cid, state: c.state, fact_idx: i, age: fact.age, what: fact.what, labels: fact.labels,
      age_stated: fact.age_stated !== false, prompt: byKey.get(`${cid}|${i}`),
    }));
  }
  const baseBefore = B.totalSpent(baseCache);
  let done = 0;
  await pool(rows, 4, async (r) => {
    const { entry, cached } = await B.ask(client, baseCache, r.prompt, `v2:${r.case_id}:${r.fact_idx}`);
    r.base = baseRow(entry);
    if (!cached) B.saveCache(BASE_CACHE, baseCache);
    done++;
    if (done % 10 === 0 || done === rows.length) log(`  baseline ${done}/${rows.length}  spent $${B.totalSpent(baseCache).toFixed(3)}`);
  });
  const baseSpent = B.totalSpent(baseCache);
  fs.writeFileSync(path.join(dir, "baseline-answers.json"), JSON.stringify(rows.map((r) => ({ case_id: r.case_id, fact_idx: r.fact_idx, ...r.base })), null, 1) + "\n");
  log(`1. baseline done · $${baseSpent.toFixed(3)}`);

  // ---- 2. app strict (no AI) -----------------------------------------------------------------
  for (const r of rows) r.app = runFact(engine, { age: r.age, what: r.what, labels: r.labels, age_stated: r.age_stated }, r.state);
  fs.writeFileSync(path.join(dir, "app-outputs.json"), JSON.stringify(rows.map(({ prompt, base, ...r }) => r), null, 1) + "\n");
  log(`2. app strict done · ${rows.length} facts`);

  // ---- 3. app hybrid as shipped (live story reads, cached) -----------------------------------
  HY.configure({ cacheFile: HYB_CACHE, spendCap: JOB_CAP - baseSpent, concurrency: 1 });
  const hyCache = HY.loadCache();
  const H = await HY.loadHybrid();
  const frozen = rows.map(({ prompt, ...r }) => r);
  const out = await HY.runDev(H, client, hyCache, frozen, log);
  fs.writeFileSync(path.join(dir, "hybrid-detail.json"), JSON.stringify(out.map((o) => o.detail), null, 1) + "\n");
  const hySpent = HY.spent(hyCache);
  log(`3. hybrid done · $${hySpent.toFixed(3)}`);

  const finalRows = frozen.map((r, i) => ({ ...r, hybrid: { verified: out[i].detail.verified, with_code_found: out[i].detail.with_code_found, detail: out[i].detail } }));
  fs.writeFileSync(path.join(dir, "rows.json"), JSON.stringify(finalRows, null, 1) + "\n");
  const fin = { ...meta, finished: new Date().toISOString(), spent_baseline: baseSpent - baseBefore, spent_baseline_total: baseSpent, spent_hybrid: hySpent, spent_total: baseSpent + hySpent };
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(fin, null, 1) + "\n");
  const notRun = out.filter((o) => o.detail.errors.some((e) => /not run/.test(e))).length;
  if (notRun === 0) fs.writeFileSync(path.join(dir, "DONE"), "ok\n");
  else log(`WARNING: ${notRun} facts hit the cost guard (not run). No DONE file; rerun resumes from saved answers.`);
  log(`done · baseline $${baseSpent.toFixed(3)} + hybrid $${hySpent.toFixed(3)} = $${(baseSpent + hySpent).toFixed(3)}`);
}

async function report() {
  const { buildReportV2, buildSummaryV2 } = await import("./proof/reportV2.mjs");
  const runsDir = path.join(OUT, "runs");
  const dirs = fs.readdirSync(runsDir).filter((d) => d.endsWith("-v2")).sort();
  if (!dirs.length) throw new Error("no v2 run folder");
  const dir = path.join(runsDir, dirs[dirs.length - 1]);
  const md = buildReportV2({ dir, readJson, tagsFile: path.join(OUT, "fp-tags.json"), labels: LABELS });
  fs.writeFileSync(path.join(REPO_ROOT, "docs", "proof", "RESULTS-V2.md"), md);
  fs.writeFileSync(path.join(REPO_ROOT, "lib", "proofResultsV2.json"), JSON.stringify(buildSummaryV2({ dir, readJson }), null, 1) + "\n");
  log("wrote docs/proof/RESULTS-V2.md and lib/proofResultsV2.json");
}

const cmd = process.argv[2];
(cmd === "run" ? run() : cmd === "report" ? report() : Promise.reject(new Error("usage: run | report"))).catch((e) => {
  process.stderr.write(`${e.message}\n`);
  process.exit(1);
});
