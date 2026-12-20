// Hybrid-mode scoring (job 040). DEV split + synthetic weeks ONLY — this file refuses any other split.
// Each story goes through the app's own request (lib/ai/story.ts storyParams) and the app's own verifier
// (lib/hybrid/verify.ts). AI answers are cached in docs/proof/hybrid-cache.json so a rerun costs $0.
import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
import { REPO_ROOT } from "./engine.mjs";
import { findingCode, parseAge } from "./mapping.mjs";
import { LABELS } from "./score.mjs";

const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });

export const HYBRID_SPLITS = ["dev", "synthetic"];
export const CACHE_FILE = path.join(REPO_ROOT, "docs", "proof", "hybrid-cache.json");
const PRICE_IN = 4 / 1e6; // Opus 5.5, $ per input token
const PRICE_OUT = 20 / 1e6;
const PRICE_CACHE_WRITE = PRICE_IN * 1.25;
const PRICE_CACHE_READ = PRICE_IN * 0.1;
// Hybrid scoring stops before the spend cap (worst case per call reserved). Defaults = job 040 (dev/synthetic, $1.8 of $2).
const cfg = { cacheFile: CACHE_FILE, spendCap: 1.8, concurrency: 3 };
/** Job 050 (v2 scoring) points the same code at its own cache file, spend cap and concurrency. */
export const configure = (o) => Object.assign(cfg, o);
const WORST_CALL = 9000 * PRICE_IN + 6000 * PRICE_OUT;
const TASK_CODES = LABELS.filter((c) => c.startsWith("T_"));

export async function loadHybrid() {
  const story = await jiti.import(REPO_ROOT + "/lib/ai/story.ts");
  const schema = await jiti.import(REPO_ROOT + "/lib/hybrid/schema.ts");
  const verify = await jiti.import(REPO_ROOT + "/lib/hybrid/verify.ts");
  const states = await jiti.import(REPO_ROOT + "/lib/states.ts");
  return { storyParams: story.storyParams, StoryRequest: story.StoryRequest, StoryRead: schema.StoryRead, verifyStory: verify.verifyStory, parseStates: states.parseStates };
}

export const costOf = (u) =>
  (u?.input_tokens ?? 0) * PRICE_IN + (u?.output_tokens ?? 0) * PRICE_OUT +
  (u?.cache_creation_input_tokens ?? 0) * PRICE_CACHE_WRITE + (u?.cache_read_input_tokens ?? 0) * PRICE_CACHE_READ;
export const loadCache = () => (fs.existsSync(cfg.cacheFile) ? JSON.parse(fs.readFileSync(cfg.cacheFile, "utf8")) : {});
export const saveCache = (c) => fs.writeFileSync(cfg.cacheFile, JSON.stringify(c, null, 1) + "\n");
export const spent = (c) => Object.values(c).reduce((s, e) => s + (e.cost ?? 0), 0);
const keyOf = (params) => createHash("sha256").update(JSON.stringify({ m: params.model, s: params.system, u: params.messages })).digest("hex");

let inflight = 0;
let cacheOnly = false;
/** Re-score from saved answers only: a story with no saved answer is reported "not run", never sent. */
export const setCacheOnly = (v) => (cacheOnly = Boolean(v));
/** One cached story read. Returns { read, entry } where read is the strict StoryRead or null (unreadable). */
async function readOnce(H, client, cache, req, tag) {
  const params = H.storyParams(req);
  const key = keyOf(params);
  if (!cache[key]) {
    if (cacheOnly) throw new Error("COST GUARD: cache-only re-score, no saved answer");
    if (spent(cache) + (inflight + 1) * WORST_CALL > cfg.spendCap) throw new Error(`COST GUARD: spent $${spent(cache).toFixed(3)}; next call could pass $${cfg.spendCap}`);
    inflight++;
    try {
      const res = await client.messages.parse(params);
      cache[key] = { tag, stop_reason: res.stop_reason, usage: res.usage, cost: costOf(res.usage), parsed: res.parsed_output ?? null };
    } catch (e) {
      cache[key] = { tag, error: String(e?.status ?? "") + " " + String(e?.message ?? e).slice(0, 300), cost: 0 };
    } finally {
      inflight--;
    }
    saveCache(cache);
  }
  const entry = cache[key];
  if (!entry.parsed || entry.stop_reason === "refusal" || entry.stop_reason === "max_tokens") return { read: null, entry };
  const strict = H.StoryRead.safeParse(entry.parsed);
  return { read: strict.success && strict.data.readable ? strict.data : null, entry };
}

/** Engine finding -> label code. Task findings: the labelled family if it matches the rule, else the first match. */
function codeFor(f, labels) {
  if (f.evidence?.kind !== "task") return findingCode(f, null);
  const hits = TASK_CODES.filter((c) => findingCode(f, c));
  return hits.find((c) => labels.includes(c)) ?? hits[0] ?? null;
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

function whereOf(H, stateText) {
  const picked = H.parseStates(stateText || "");
  return picked.length ? { state: picked[0], also_states: picked.length > 1 ? picked.slice(1) : undefined } : { state: "" };
}

/** DEV facts: one story per (fact, age band). Rows match the frozen dev rows so scoreSystem can score them. */
export async function runDev(H, client, cache, frozenRows, log) {
  const jobs = [];
  for (const row of frozenRows) {
    const age = parseAge(row.age);
    if (age.kind !== "ok") continue; // the app can't run without a usable age either
    for (const band of age.bands) jobs.push({ row, band });
  }
  let done = 0;
  await pool(jobs, cfg.concurrency, async (job) => {
    const where = whereOf(H, job.row.state);
    const req = H.StoryRequest.parse({ text: job.row.what, age_band: job.band, ...where, school_in_session: true });
    try {
      const { read, entry } = await readOnce(H, client, cache, req, `dev:${job.row.case_id}:${job.row.fact_idx}:${job.band}`);
      job.read = read;
      job.error = entry.error ?? null;
    } catch (e) {
      if (!/COST GUARD/.test(e.message)) throw e;
      job.error = "not run: " + e.message;
    }
    const read = job.read;
    if (read) job.result = H.verifyStory({ age_band: job.band, ...where, school_in_session: true }, read);
    done++;
    if (done % 5 === 0 || done === jobs.length) log(`  hybrid dev ${done}/${jobs.length} · spent $${spent(cache).toFixed(3)}`);
  });
  return frozenRows.map((row) => {
    const mine = jobs.filter((j) => j.row === row);
    const verified = new Set();
    const withCode = new Set();
    const asks = [];
    const cleared = [];
    const dropped = [];
    const proposals = [];
    for (const j of mine) {
      if (!j.result) continue;
      for (const f of j.result.verified) {
        const c = codeFor(f, row.labels);
        if (c) verified.add(c);
      }
      for (const f of [...j.result.verified, ...j.result.codeFound]) {
        const c = codeFor(f, row.labels);
        if (c) withCode.add(c);
      }
      asks.push(...j.result.ask.map((a) => a.rule_id));
      cleared.push(...j.result.cleared.map((c) => c.rule_id));
      dropped.push(...j.result.dropped.map((d) => d.rule_id));
      proposals.push(...(j.read?.proposals ?? []).map((p) => p.rule_id));
    }
    const status = row.app.status;
    const unreadable = mine.length > 0 && mine.every((j) => !j.read);
    const common = { ...row, base: row.base };
    return {
      verified: { ...common, app: { ...row.app, status, predicted: [...verified] } },
      combined: { ...common, app: { ...row.app, status, predicted: [...withCode] } },
      detail: { case_id: row.case_id, fact_idx: row.fact_idx, age: row.age, labels: row.labels, app: row.app.predicted, verified: [...verified], with_code_found: [...withCode], proposals, asks, cleared, dropped, ran: mine.length, unreadable, errors: mine.map((j) => j.error).filter(Boolean) },
    };
  });
}

const WD = { 0: "Sunday", 1: "Monday", 2: "Tuesday", 3: "Wednesday", 4: "Thursday", 5: "Friday", 6: "Saturday" };
/** A synthetic week rendered the way a teen might type it: one line per shift, with date, times and school day. */
export function weekStory(w) {
  const lines = [`I'm ${w.teen.age}. Here is my work week${w.school.in_session_that_week ? " (school is in session)" : " (no school this week)"}:`];
  for (const d of w.days) {
    for (const s of d.shifts) {
      const day = WD[new Date(d.date + "T12:00:00Z").getUTCDay()];
      lines.push(`${day} ${d.date}${d.school_day ? " (school day)" : " (no school)"}: ${s.start.slice(11, 16)} to ${s.end.slice(11, 16)}`);
    }
  }
  return lines.join("\n");
}

const bandOf = (age) => (age <= 15 ? "14-15" : "16-17");

export async function runWeeks(H, client, cache, weeks, log) {
  const out = [];
  let done = 0;
  await pool(weeks, 3, async (w) => {
    const profile = { age_band: bandOf(w.teen.age), state: w.state ?? "", school_in_session: w.school.in_session_that_week };
    const text = weekStory(w).slice(0, 1200);
    const req = H.StoryRequest.parse({ text, ...profile });
    let row = { id: w.id, age: w.teen.age, state: w.state ?? "federal", at_limit: w.at_limit, ran: false };
    try {
      const { read, entry } = await readOnce(H, client, cache, req, `synthetic:${w.id}`);
      if (read) {
        const r = H.verifyStory(profile, read);
        row = { ...row, ran: true, proposals: read.proposals.map((p) => p.rule_id), verified: r.verified.map((f) => f.rule_id), code_found: r.codeFound.map((f) => f.rule_id), asks: r.ask.map((a) => a.rule_id), cleared: r.cleared.map((c) => c.rule_id), dropped: r.dropped.map((d) => d.rule_id) };
      } else row = { ...row, unreadable: true, error: entry.error ?? null };
    } catch (e) {
      if (!/COST GUARD/.test(e.message)) throw e;
      row = { ...row, not_run: e.message };
    }
    out.push(row);
    done++;
    if (done % 5 === 0 || done === weeks.length) log(`  hybrid weeks ${done}/${weeks.length} · spent $${spent(cache).toFixed(3)}`);
  });
  return out.sort((a, b) => String(a.id).localeCompare(String(b.id)));
}

export const makeClient = () => {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set (run with node --env-file=.env.local)");
  return new Anthropic();
};
