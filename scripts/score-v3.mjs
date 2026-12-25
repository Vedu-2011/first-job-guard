#!/usr/bin/env node
// First Job Guard — score the FRESH v3 set ONCE, for the app people use today. Rules: docs/proof/v3/PRE-RUN.md.
//
//   node scripts/score-v3.mjs dry                              check every input; no API call, no app answers
//   ANTHROPIC_API_KEY=... node scripts/score-v3.mjs run        plain AI → app story mode → typed shifts → rows
//   node scripts/score-v3.mjs summary                          recount the saved run (no API calls)
//
// A finished run (DONE file) is never run again. A stopped run resumes from the saved answers.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createJiti } from "../node_modules/jiti/lib/jiti.mjs";
import { REPO_ROOT, loadEngine } from "./proof/engine.mjs";
import * as B from "./proof/baseline.mjs";
import * as HY from "./proof/hybrid.mjs";
import * as V from "./proof/v3.mjs";

const DATA = path.join(os.homedir(), "Hackathons", "_data", "cosmo", "data");
const V3 = path.join(DATA, "proof", "v3");
const OUT = path.join(REPO_ROOT, "docs", "proof", "v3");
const BASE_CACHE = path.join(OUT, "baseline-cache.json");
const STORY_CACHE = path.join(OUT, "story-cache.json");
const CAP = 4.95; // job cap is $5; every call first reserves its worst case, so spend stays under this
const WORST_BASE = 3000 * (4 / 1e6) + B.MAX_TOKENS * (20 / 1e6);
const WORST_STORY = 5000 * (4 / 1e6) + 6000 * (20 / 1e6); // largest story request is about 10,200 characters
const FINGERPRINTS = [
  [path.join(V3, "cases.json"), "923b9ce62e2cdc9e"],
  [path.join(V3, "split.json"), "a5f2ba2a16d1daf1"],
  [path.join(V3, "legal_weeks.json"), "445401eec80daea5"],
  [path.join(DATA, "proof", "baseline_prompt.json"), "94025c2b459c8a29"],
];
const COUNTED_CODE = ["lib", "scripts/proof", "scripts/score-v3.mjs", "docs/proof/v3/PRE-RUN.md"];

const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const writeJson = (p, v) => {
  fs.writeFileSync(p + ".tmp", JSON.stringify(v, null, 1) + "\n");
  fs.renameSync(p + ".tmp", p); // a kill mid-write must not leave a broken saved answer
};
const HARNESS = ["scripts/score-v3.mjs", "scripts/proof/v3.mjs", "scripts/proof/render_prompts_v3.py", "scripts/proof/score.mjs", "scripts/proof/mapping2.mjs", "scripts/proof/stats.mjs", "scripts/proof/baseline.mjs", "scripts/proof/hybrid.mjs"];
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const log = (m) => process.stdout.write(m + "\n");

function verifyFreeze() {
  const history = git(DATA, "log", "--oneline");
  if (!/FREEZE v3 legal weeks/.test(history)) throw new Error("BLOCKED: no `FREEZE v3 legal weeks` commit in the data repo");
  return Object.fromEntries(FINGERPRINTS.map(([file, want]) => {
    const got = sha(fs.readFileSync(file)).slice(0, 16);
    if (got !== want) throw new Error(`BLOCKED: ${path.basename(file)} fingerprint ${got} != frozen ${want}`);
    return [path.basename(file), got];
  }));
}

const engineState = () => ({
  app_git_sha: git(REPO_ROOT, "rev-parse", "HEAD"),
  lib_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib"),
  rules_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib/rules"),
  hybrid_tree_sha: git(REPO_ROOT, "rev-parse", "HEAD:lib/hybrid"),
  story_sha: sha(fs.readFileSync(path.join(REPO_ROOT, "lib/ai/story.ts"))).slice(0, 16),
  harness_sha: sha(HARNESS.map((f) => sha(fs.readFileSync(path.join(REPO_ROOT, f)))).join("")).slice(0, 16),
  pre_run_sha: sha(fs.readFileSync(path.join(OUT, "PRE-RUN.md"))).slice(0, 16),
});

function render() {
  const tmp = path.join(os.tmpdir(), `jg3-v3-prompts-${process.pid}.json`);
  execFileSync("python3", ["-I", "-B", path.join(REPO_ROOT, "scripts/proof/render_prompts_v3.py"), tmp], { encoding: "utf8" });
  const text = fs.readFileSync(tmp, "utf8");
  fs.unlinkSync(tmp);
  return { ...JSON.parse(text), sha: sha(text).slice(0, 16) };
}

/** Facts in scoring_order and legal weeks, each with the inputs every system gets. */
async function inputs(H) {
  const prompts = render();
  const cases = Object.fromEntries(readJson(path.join(V3, "cases.json")).map((c) => [c.case_id, c]));
  const promptOf = new Map(prompts.facts.map((p) => [`${p.case_id}|${p.fact_idx}`, p.prompt]));
  const facts = readJson(path.join(V3, "split.json")).scoring_order.flatMap((cid) => cases[cid].facts.map((f, i) => {
    const age_stated = f.age_stated !== false;
    const bands = age_stated ? V.bandsFor(f.age) : [];
    if (age_stated && !bands.length) throw new Error(`no app age band for "${f.age}" (${cid} fact ${i})`);
    const picked = H.parseStates(cases[cid].state || "");
    const where = { state: picked[0] ?? "", ...(picked.length > 1 ? { also_states: picked.slice(1) } : {}) };
    const jobs = bands.map((band) => {
      const profile = { age_band: band, ...where, school_in_session: true };
      return { tag: `fact:${cid}:${i}:${band}`, profile, req: H.StoryRequest.parse({ text: f.what, ...profile }) };
    });
    return { case_id: cid, fact_idx: i, age: f.age, labels: f.labels, age_stated, prompt: promptOf.get(`${cid}|${i}`), jobs };
  }));
  const byId = new Map(prompts.weeks.map((w) => [w.id, w]));
  const weeks = readJson(path.join(V3, "legal_weeks.json")).items.map((w) => {
    const { prompt, story } = byId.get(w.id);
    const profile = { age_band: V.bandOfAge(w.teen.age), state: w.state, school_in_session: w.school.in_session_that_week };
    if (story.length > 1200) throw new Error(`${w.id}: story is longer than the app accepts`);
    return { id: w.id, prompt, story, week: w, profile, jobs: [{ tag: `week:${w.id}`, profile, req: H.StoryRequest.parse({ text: story, ...profile }) }] };
  });
  return { facts, weeks, prompts_sha: prompts.sha };
}

async function pool(items, limit, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

/** Two identical requests in flight share one call, so one answer is saved and paid for once. */
const inflight = new Map();
function once(key, call) {
  if (!inflight.has(key)) inflight.set(key, call().finally(() => inflight.delete(key)));
  return inflight.get(key);
}

/** Money guard shared by both systems: saved spend + calls in flight + this one must stay under CAP. */
function wallet(caches) {
  let held = 0;
  const spent = () => caches.reduce((s, c) => s + B.totalSpent(c), 0);
  return {
    spent,
    async hold(worst, call) {
      if (spent() + held + worst > CAP) throw new Error(`COST GUARD: spent $${spent().toFixed(3)}; the next call could pass $${CAP}`);
      held += worst;
      try {
        return await call();
      } finally {
        held -= worst;
      }
    },
  };
}

async function askPlain(client, money, cache, prompt, tag) {
  const key = B.cacheKey(prompt);
  if (cache[key]) return cache[key];
  return once("base:" + key, async () => {
    const m = await money.hold(WORST_BASE, () =>
      client.messages.create({ model: B.MODEL, max_tokens: B.MAX_TOKENS, messages: [{ role: "user", content: prompt }] }));
    cache[key] = { tag, text: B.textOf(m), stop_reason: m.stop_reason, usage: m.usage, cost: B.costOf(m.usage), at: new Date().toISOString() };
    writeJson(BASE_CACHE, cache);
    return cache[key];
  });
}

/**
 * The app's own story request (lib/ai/story.ts storyParams). The answer is read the way the SDK's parse() does it,
 * but a paid answer that does not parse is saved as unreadable (a user would see an error) instead of being asked
 * again. A call with no answer (network, rate limit) is not saved.
 */
async function askStory(H, client, money, cache, job) {
  const params = H.storyParams(job.req);
  const key = sha(JSON.stringify({ m: params.model, s: params.system, u: params.messages }));
  if (cache[key]) return cache[key];
  return once("story:" + key, async () => {
    const res = await money.hold(WORST_STORY, () => client.messages.create(params));
    const block = res.content.find((b) => b.type === "text");
    let parsed = null;
    try {
      parsed = block ? params.output_config.format.parse(block.text) : null;
    } catch {
      parsed = null;
    }
    cache[key] = { tag: job.tag, stop_reason: res.stop_reason, usage: res.usage, cost: HY.costOf(res.usage), parsed, at: new Date().toISOString() };
    writeJson(STORY_CACHE, cache);
    return cache[key];
  });
}

/** What the screen would do with one saved answer: unreadable, "nothing to check", or the checked result. */
function screen(H, job, entry, nothingToCheck) {
  if (!entry.parsed || entry.stop_reason === "refusal" || entry.stop_reason === "max_tokens") return { unreadable: true };
  const strict = H.StoryRead.safeParse(entry.parsed);
  if (!strict.success || !strict.data.readable) return { unreadable: true };
  if (nothingToCheck(strict.data)) return { nothing: true };
  return { result: H.verifyStory(job.profile, strict.data, job.req.text) };
}

async function setup() {
  const H = await HY.loadHybrid();
  const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });
  const { nothingToCheck } = await jiti.import(REPO_ROOT + "/lib/hybrid/storyFacts.ts");
  return { H, nothingToCheck };
}

async function dry() {
  const fingerprints = verifyFreeze();
  const { H } = await setup();
  const all = await inputs(H);
  const storyCalls = [...all.facts, ...all.weeks].reduce((n, x) => n + x.jobs.length, 0);
  log(JSON.stringify({ fingerprints, prompts_sha: all.prompts_sha, facts: all.facts.length, age_stated: all.facts.filter((f) => f.age_stated).length, weeks: all.weeks.length, plain_ai_calls: all.facts.length + all.weeks.length, story_calls: storyCalls }, null, 1));
}

async function run() {
  const fingerprints = verifyFreeze();
  const dirty = git(REPO_ROOT, "status", "--porcelain", "--", ...COUNTED_CODE);
  if (dirty) throw new Error("Refusing: uncommitted changes in code or plan. Commit first.\n" + dirty);
  const runsDir = path.join(OUT, "runs");
  fs.mkdirSync(runsDir, { recursive: true });
  const last = fs.readdirSync(runsDir).filter((d) => d.endsWith("-v3")).sort().at(-1);
  if (last && fs.existsSync(path.join(runsDir, last, "DONE"))) throw new Error(`Refusing: v3 already has a finished run (${last}). It runs ONCE.`);
  const dir = path.join(runsDir, last ?? new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "Z") + "-v3");
  fs.mkdirSync(dir, { recursive: true });
  log(`run ${path.basename(dir)}`);

  const { H, nothingToCheck } = await setup();
  const all = await inputs(H);
  const state = engineState();
  const metaFile = path.join(dir, "meta.json");
  const before = fs.existsSync(metaFile) ? readJson(metaFile) : null;
  const changed = before ? ["lib_tree_sha", "harness_sha", "pre_run_sha"].filter((k) => before[k] !== state[k]) : [];
  if (before && before.prompts_sha !== all.prompts_sha) changed.push("prompts_sha");
  if (changed.length) throw new Error(`Refusing: changed since this run started: ${changed.join(", ")}`);
  const meta = { started: before?.started ?? new Date().toISOString(), fingerprints, prompts_sha: all.prompts_sha, model: B.MODEL, baseline_max_tokens: B.MAX_TOKENS, temperature: "omitted (rejected by claude-opus-5-5)", ...state };
  writeJson(metaFile, meta);

  const client = B.makeClient();
  const baseCache = B.loadCache(BASE_CACHE);
  const storyCache = B.loadCache(STORY_CACHE);
  const money = wallet([baseCache, storyCache]);
  const failed = [];
  const guard = async (tag, fn) => {
    try {
      return await fn();
    } catch (e) {
      failed.push({ tag, error: `${e?.status ?? ""} ${String(e?.message ?? e).slice(0, 300)}`.trim() });
      return null;
    }
  };

  // ---- 1. plain AI ---------------------------------------------------------------------------
  const items = [...all.facts, ...all.weeks];
  let done = 0;
  await pool(items, 4, async (x) => {
    const tag = x.id ? `week:${x.id}` : `fact:${x.case_id}:${x.fact_idx}`;
    x.answer = await guard(tag, () => askPlain(client, money, baseCache, x.prompt, tag));
    if (++done % 20 === 0 || done === items.length) log(`  plain AI ${done}/${items.length} · spent $${money.spent().toFixed(3)}`);
  });

  // ---- 2. app, story mode as shipped ---------------------------------------------------------
  const jobs = items.flatMap((x) => x.jobs);
  done = 0;
  await pool(jobs, 2, async (job) => {
    job.entry = await guard(job.tag, () => askStory(H, client, money, storyCache, job));
    if (++done % 20 === 0 || done === jobs.length) log(`  app story ${done}/${jobs.length} · spent $${money.spent().toFixed(3)}`);
  });
  if (failed.length) {
    writeJson(path.join(dir, "not-run.json"), failed);
    log(`STOPPED: ${failed.length} calls not answered (see not-run.json). No result written. Run again to resume.`);
    process.exitCode = 2;
    return;
  }

  // ---- 3. count ------------------------------------------------------------------------------
  const engine = await loadEngine();
  const reads = (x) => x.jobs.map((j) => screen(H, j, j.entry, nothingToCheck));
  const facts = all.facts.map((f) => ({
    case_id: f.case_id, fact_idx: f.fact_idx, age: f.age, labels: f.labels, age_stated: f.age_stated,
    app: V.appOutcome(reads(f), f.labels), base: V.baseOutcome(B.parseCodes(f.answer.text)),
  }));
  const weeks = all.weeks.map((w) => ({
    id: w.id, age: w.week.teen.age, state: w.week.state, limits_touched: w.week.limits_touched,
    story: V.appOutcome(reads(w)),
    typed: V.shiftsOutcome(engine.checkShifts(w.profile, V.shiftEntries(w.week))),
    base: V.baseOutcome(B.parseCodes(w.answer.text)),
  }));
  writeJson(path.join(dir, "rows.json"), { facts, weeks });
  writeJson(path.join(dir, "summary.json"), V.summarize(facts, weeks));
  writeJson(metaFile, { ...meta, finished: new Date().toISOString(), spent_baseline: B.totalSpent(baseCache), spent_story: B.totalSpent(storyCache), spent_total: money.spent() });
  fs.writeFileSync(path.join(dir, "DONE"), "ok\n");
  log(`done · spent $${money.spent().toFixed(3)}`);
}

function summary() {
  const runsDir = path.join(OUT, "runs");
  const last = fs.readdirSync(runsDir).filter((d) => d.endsWith("-v3")).sort().at(-1);
  if (!last) throw new Error("no v3 run folder");
  const { facts, weeks } = readJson(path.join(runsDir, last, "rows.json"));
  log(JSON.stringify(V.summarize(facts, weeks), null, 1));
}

const commands = { dry, run, summary: async () => summary() };
(commands[process.argv[2]] ?? (() => Promise.reject(new Error("usage: dry | run | summary"))))().catch((e) => {
  process.stderr.write(`${e.message}\n`);
  process.exit(1);
});
