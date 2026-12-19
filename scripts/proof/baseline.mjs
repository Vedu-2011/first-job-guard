// Plain-LLM baseline: frozen prompt text in, answer out. Cached by sha256(model + prompt) so reruns cost $0.
// The model id and max_tokens are the frozen ones; temperature is handled per the frozen fallback (see probeTemperature).
import Anthropic from "@anthropic-ai/sdk";
import { createHash } from "node:crypto";
import fs from "node:fs";

export const MODEL = "claude-opus-5-5";
export const MAX_TOKENS = 1000;
const PRICE_IN = 4 / 1e6; // $ per input token (Opus 5.5)
const PRICE_OUT = 20 / 1e6; // $ per output token
export const COST_CAP = 2.8; // hard stop, under the job's $3 cap
const WORST_NEXT_CALL = 3000 * PRICE_IN + MAX_TOKENS * PRICE_OUT;

export const cacheKey = (prompt) => createHash("sha256").update(MODEL + "\n" + prompt).digest("hex");
export const costOf = (usage) => (usage?.input_tokens ?? 0) * PRICE_IN + (usage?.output_tokens ?? 0) * PRICE_OUT;

export function loadCache(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
}

export function saveCache(file, cache) {
  fs.writeFileSync(file, JSON.stringify(cache, null, 1) + "\n");
}

export const totalSpent = (cache) => Object.values(cache).reduce((s, e) => s + (e.cost ?? 0), 0);

/** Pull the model's text out of the content blocks (thinking blocks are ignored). */
export function textOf(message) {
  return (message.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
}

/** Parse {"codes":[...]} out of an answer. Tolerant of code fences and prose around the JSON. */
export function parseCodes(text) {
  if (!text) return { ok: false, codes: [] };
  const match = text.match(/\{[\s\S]*?"codes"[\s\S]*?\}/);
  if (!match) return { ok: false, codes: [] };
  try {
    const obj = JSON.parse(match[0]);
    if (!Array.isArray(obj.codes)) return { ok: false, codes: [] };
    return { ok: true, codes: obj.codes.map((c) => String(c).trim()) };
  } catch {
    return { ok: false, codes: [] };
  }
}

export function makeClient() {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set (run with node --env-file=.env.local)");
  return new Anthropic();
}

/** Ask once with temperature 0. Opus 5.5 is expected to reject it; the message is the saved evidence. */
export async function probeTemperature(client, prompt) {
  try {
    const m = await client.messages.create({ model: MODEL, max_tokens: MAX_TOKENS, temperature: 0, messages: [{ role: "user", content: prompt }] });
    return { accepted: true, usage: m.usage, text: textOf(m), stop_reason: m.stop_reason };
  } catch (e) {
    return { accepted: false, status: e?.status ?? null, message: String(e?.message ?? e).slice(0, 600) };
  }
}

let inflight = 0;

/** One cached call. Returns { entry, cached }. Stops before a call that could push spend over the cap. */
export async function ask(client, cache, prompt, tag) {
  const key = cacheKey(prompt);
  if (cache[key]) return { entry: cache[key], cached: true };
  if (totalSpent(cache) + (inflight + 1) * WORST_NEXT_CALL > COST_CAP) {
    throw new Error(`COST GUARD: spent $${totalSpent(cache).toFixed(3)}; the next call could pass $${COST_CAP}. Stopping.`);
  }
  inflight++;
  let m;
  try {
    m = await client.messages.create({ model: MODEL, max_tokens: MAX_TOKENS, messages: [{ role: "user", content: prompt }] });
  } finally {
    inflight--;
  }
  const entry = {
    tag,
    text: textOf(m),
    stop_reason: m.stop_reason,
    usage: m.usage,
    cost: costOf(m.usage),
    content_types: (m.content || []).map((b) => b.type),
    at: new Date().toISOString(),
  };
  cache[key] = entry;
  return { entry, cached: false };
}
