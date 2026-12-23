/**
 * Runs the app's real photo reader (lib/ai/read.ts) once on the 20 digital pictures and saves every answer, so a stopped run picks up where it was.
 * Never starts a call that could take the total past the cap, even if that call used every token it is allowed.
 * Usage: ANTHROPIC_API_KEY=... node scripts/photo-test/run.mjs      (paid)
 *        node scripts/photo-test/run.mjs --score                    (free: scores the saved answers)
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
import { fmtCI, wilson } from "../proof/stats.mjs";
import { scoreDoc } from "./score.mjs";

const root = new URL("../../", import.meta.url).pathname;
const DIR = path.join(root, "test-data/photo");
const SAVED = path.join(DIR, "answers-digital.json");
const CAP = 0.95; // dollars; the job allows 1.00
const IN = 4 / 1e6, OUT = 20 / 1e6; // claude-opus-5-5, dollars per token
const WORST = 0.03 + 16000 * OUT; // one picture in, every allowed token out
const key = JSON.parse(readFileSync(path.join(DIR, "answer-key.json"), "utf8"));
const ids = Object.keys(key).filter((id) => key[id].set === "digital");
const saved = existsSync(SAVED) ? JSON.parse(readFileSync(SAVED, "utf8")) : { model: null, spent: 0, answers: {} };

if (!process.argv.includes("--score")) {
  const jiti = createJiti(import.meta.url, { alias: { "@": root }, interopDefault: true });
  const { readWithClaude, MODEL } = await jiti.import(path.join(root, "lib/ai/read.ts"));
  saved.model = MODEL;
  const real = new Anthropic({ maxRetries: 0 });
  // Schedules and paystubs in turn, so an early stop leaves both kinds covered.
  const todo = ids.filter((id) => !saved.answers[id]).sort((a, b) => a.slice(1).localeCompare(b.slice(1)));
  let inFlight = 0;
  async function worker() {
    for (let id = todo.shift(); id; id = todo.shift()) {
      while (inFlight > 0 && saved.spent + (inFlight + 1) * WORST > CAP) await new Promise((r) => setTimeout(r, 200));
      if (saved.spent + (inFlight + 1) * WORST > CAP) { console.log("stopped before", id, "to stay under the cap"); return; }
      inFlight++;
      let usage = null;
      const client = { messages: { parse: async (a) => { const r = await real.messages.parse(a); usage = r.usage; return r; } } };
      const t = Date.now();
      const res = await readWithClaude(key[id].kind, { ok: true, bytes: readFileSync(path.join(DIR, "digital", `${id}.jpg`)), mediaType: "image/jpeg" }, client);
      const cost = usage ? (usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) * 1.25 + (usage.cache_read_input_tokens ?? 0) * 0.1) * IN + usage.output_tokens * OUT : 0;
      inFlight--;
      saved.spent += cost;
      if (!res.ok && res.error !== "unreadable") { console.log(id, "call failed:", res.error, "(not saved)"); continue; }
      saved.answers[id] = { ...res, tokens: usage ? { in: usage.input_tokens, out: usage.output_tokens } : null, ms: Date.now() - t };
      writeFileSync(SAVED, `${JSON.stringify(saved, null, 1)}\n`);
      console.log(id, res.ok ? "read" : res.error, `$${cost.toFixed(4)}`, `total $${saved.spent.toFixed(3)}`);
    }
  }
  await Promise.all([worker(), worker()]);
}

const rows = ids.filter((id) => saved.answers[id]).flatMap((id) => scoreDoc(id, key[id], saved.answers[id]));
const line = (name, rs) => { const n = (r) => rs.filter((x) => x.result === r).length; return { name, n: rs.length, right: n("right"), wrong: n("wrong"), cant_tell: n("cant_tell"), flagged_guess: n("flagged_guess"), range: { right: fmtCI(wilson(n("right"), rs.length)), wrong: fmtCI(wilson(n("wrong"), rs.length)), cant_tell: fmtCI(wilson(n("cant_tell"), rs.length)) } }; };
const of = (g, kind) => rows.filter((r) => r.group === g && (!kind || key[r.id].kind === kind));
const done = ids.filter((id) => saved.answers[id]);
const clean = done.filter((id) => rows.filter((r) => r.id === id).every((r) => r.result === "right"));
const out = {
  pictures: done.length, spent: Number(saved.spent.toFixed(4)), model: saved.model,
  table: [line("printed values, all", of("printed")), line("printed values, schedules", of("printed", "schedule")), line("printed values, paystubs", of("printed", "paystub")), line("duties", of("duty")), line("covered values", of("hidden")), line("things not on the page", of("extra"))],
  pictures_all_right: fmtCI(wilson(clean.length, done.length)),
  misses: rows.filter((r) => r.result !== "right"),
};
writeFileSync(path.join(DIR, "results-digital.json"), `${JSON.stringify(out, null, 1)}\n`);
console.log(JSON.stringify(out, null, 1));
