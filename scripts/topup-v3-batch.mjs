#!/usr/bin/env node
// Fetch the story-mode answers the v3 run could not pay for at list price, through the Batch API (half price).
// Same request as the app sends; only the transport differs. See docs/proof/v3/DEVIATIONS.md.
//
//   ANTHROPIC_API_KEY=... node scripts/topup-v3-batch.mjs
//
// It never prints an answer. Score with `node scripts/score-v3.mjs run` afterwards (it then makes no calls).
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { REPO_ROOT } from "./proof/engine.mjs";
import * as B from "./proof/baseline.mjs";
import * as HY from "./proof/hybrid.mjs";
import * as V from "./proof/v3.mjs";

const V3 = path.join(os.homedir(), "Hackathons", "_data", "cosmo", "data", "proof", "v3");
const OUT = path.join(REPO_ROOT, "docs", "proof", "v3");
const STORY_CACHE = path.join(OUT, "story-cache.json");
const BASE_CACHE = path.join(OUT, "baseline-cache.json");
const STATE = path.join(OUT, "topup-batches.json");
const JOB_CAP = 5.0;
const WORST_BATCH_CALL = (5000 * (4 / 1e6) + 6000 * (20 / 1e6)) / 2; // every request at its token limit, half price
const POLL_MS = 30_000;

const sha = (s) => createHash("sha256").update(s).digest("hex");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const writeJson = (p, v) => {
  fs.writeFileSync(p + ".tmp", JSON.stringify(v, null, 1) + "\n");
  fs.renameSync(p + ".tmp", p);
};
const log = (m) => process.stdout.write(m + "\n");

/** The same week requests score-v3.mjs builds, keyed the same way. */
async function weekRequests(H) {
  const tmp = path.join(os.tmpdir(), `jg3-v3-topup-${process.pid}.json`);
  execFileSync("python3", ["-I", "-B", path.join(REPO_ROOT, "scripts/proof/render_prompts_v3.py"), tmp]);
  const byId = new Map(readJson(tmp).weeks.map((w) => [w.id, w]));
  fs.unlinkSync(tmp);
  return readJson(path.join(V3, "legal_weeks.json")).items.map((w) => {
    const { story } = byId.get(w.id);
    const profile = { age_band: V.bandOfAge(w.teen.age), state: w.state, school_in_session: w.school.in_session_that_week };
    const params = H.storyParams(H.StoryRequest.parse({ text: story, ...profile }));
    const key = sha(JSON.stringify({ m: params.model, s: params.system, u: params.messages }));
    return { id: w.id, key, params };
  });
}

async function collect(client, batch, byId, cache) {
  for (;;) {
    const b = await client.messages.batches.retrieve(batch.id);
    if (b.processing_status === "ended") break;
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
  let saved = 0;
  for await (const r of await client.messages.batches.results(batch.id)) {
    if (r.result.type !== "succeeded") {
      log(`  ${r.custom_id}: ${r.result.type}, not billed, not saved`);
      continue;
    }
    const res = r.result.message;
    const { key, params } = byId.get(r.custom_id);
    const block = res.content.find((c) => c.type === "text");
    let parsed = null;
    try {
      parsed = block ? params.output_config.format.parse(block.text) : null;
    } catch {
      parsed = null;
    }
    cache[key] = { tag: `week:${r.custom_id}`, stop_reason: res.stop_reason, usage: res.usage, cost: HY.costOf(res.usage) / 2, batch_id: batch.id, parsed, at: new Date().toISOString() };
    writeJson(STORY_CACHE, cache);
    saved += 1;
  }
  return saved;
}

async function main() {
  const H = await HY.loadHybrid();
  const all = await weekRequests(H);
  const byId = new Map(all.map((x) => [x.id, x]));
  const cache = B.loadCache(STORY_CACHE);
  const baseCache = B.loadCache(BASE_CACHE);
  const spent = () => B.totalSpent(cache) + B.totalSpent(baseCache);
  const missing = () => all.filter((x) => !cache[x.key]);

  // Proof that these requests are the run's own: every week already answered must be found under its key.
  const savedWeeks = Object.values(cache).filter((e) => e.tag.startsWith("week:")).length;
  if (savedWeeks !== all.length - missing().length) throw new Error("Refusing: saved week answers do not match these requests");
  log(`weeks ${all.length} · saved ${savedWeeks} · missing ${missing().map((x) => x.id).join(", ") || "none"} · spent $${spent().toFixed(3)}`);

  const client = B.makeClient();
  const state = fs.existsSync(STATE) ? readJson(STATE) : { batches: [] };
  while (missing().length) {
    let batch = state.batches.find((b) => !b.done);
    if (!batch) {
      const room = Math.floor((JOB_CAP - spent()) / WORST_BATCH_CALL);
      if (room < 1) throw new Error(`COST GUARD: spent $${spent().toFixed(3)}; one more call could pass $${JOB_CAP}`);
      const send = missing().slice(0, room);
      const made = await client.messages.batches.create({ requests: send.map((x) => ({ custom_id: x.id, params: x.params })) });
      batch = { id: made.id, ids: send.map((x) => x.id), sent: new Date().toISOString(), done: false };
      state.batches.push(batch);
      writeJson(STATE, state);
      log(`batch of ${send.length} sent (worst case $${(send.length * WORST_BATCH_CALL).toFixed(3)})`);
    }
    const saved = await collect(client, batch, byId, cache);
    batch.done = true;
    writeJson(STATE, state);
    log(`  saved ${saved}/${batch.ids.length} · spent $${spent().toFixed(3)}`);
    if (!saved) throw new Error("Stopping: a whole batch came back with no answers");
  }
  log(`all weeks answered · spent $${spent().toFixed(3)}`);
}

main().catch((e) => {
  process.stderr.write(`${e.status ?? ""} ${String(e.message).slice(0, 300)}\n`.trimStart());
  process.exit(1);
});
