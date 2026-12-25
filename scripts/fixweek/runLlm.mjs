// The paid half of the test: one frozen prompt, one try per week, batch price. Every answer is saved, so a stopped run picks up where it was.
//   node scripts/fixweek/runLlm.mjs pilot               6 practice weeks at medium effort, only to learn the price
//   node scripts/fixweek/runLlm.mjs test                the test weeks, following the money rule in SCORING.md
//   node scripts/fixweek/runLlm.mjs test --dry          says what it would do, and spends nothing
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import Anthropic from "@anthropic-ai/sdk";
import { DIR, weeksOf, writeJson } from "./load.mjs";
import { MAX_TOKENS, MODEL, PRICE, costOf, promptFor, requestFor } from "./llm.mjs";

const CAP = 4;
const TARGET = 3.8;
const TEST_WEEKS = 300;
const MIN_WEEKS = 75;
const FILE = "llm-answers.json";
const BROKE = ["errored", "expired", "canceled"];
const split = process.argv[2];
const dry = process.argv.includes("--dry");
if (split !== "pilot" && split !== "test") throw new Error("say pilot or test");

const file = path.join(DIR, FILE);
const state = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { model: MODEL, plan: null, sending: null, waiting: [], answers: [] };
const save = () => writeJson(FILE, state);
const spent = () => state.answers.reduce((a, x) => a + x.dollars, 0);
/** The most one request can cost: the longest answer allowed, and a prompt counted at 2 characters a token (real prompts use fewer tokens). */
const worst = (w) => ((promptFor(w).length / 2 + 1000) * PRICE.in + MAX_TOKENS * PRICE.out) * PRICE.batch;

if (state.sending) throw new Error("A batch may have been sent without its id being saved. Look at the batch list before running again, so nothing is paid twice.");

let client;
const api = () => {
  if (!client) {
    const apiKey = fs.readFileSync(path.join(os.homedir(), ".config/anthropic/api-key"), "utf8").trim();
    client = new Anthropic({ apiKey });
  }
  return client;
};

async function collect(b) {
  for (;;) {
    const got = await api().messages.batches.retrieve(b.id);
    if (got.processing_status === "ended") break;
    await new Promise((r) => setTimeout(r, 15_000));
  }
  const back = [];
  for await (const r of await api().messages.batches.results(b.id)) {
    const base = { split: b.split, effort: b.effort, week: r.custom_id, batch: b.id };
    if (r.result.type === "succeeded") {
      const m = r.result.message;
      const text = m.content.filter((c) => c.type === "text").map((c) => c.text).join("");
      back.push({ ...base, stop: m.stop_reason, text, tokens_in: m.usage.input_tokens, tokens_out: m.usage.output_tokens, dollars: costOf(m.usage) });
    } else back.push({ ...base, stop: r.result.type, text: "", tokens_in: 0, tokens_out: 0, dollars: 0 });
  }
  // Saved together, so a run that stops half way through reading a batch does not count answers twice.
  state.answers.push(...back);
  state.waiting = state.waiting.filter((x) => x.id !== b.id);
  save();
  console.log(`${b.split}: ${back.length} answers back, $${spent().toFixed(3)} spent so far`);
}

async function send(weeks, effort) {
  const bill = weeks.reduce((a, w) => a + worst(w), 0);
  if (state.waiting.length || spent() + bill >= CAP) throw new Error("over the cap, or a batch is still out: not sent");
  state.sending = { split, effort, weeks: weeks.length };
  save();
  const made = await api().messages.batches.create({ requests: weeks.map((w) => ({ custom_id: w.id, params: requestFor(w, effort) })) });
  state.sending = null;
  state.waiting.push({ id: made.id, split, effort, weeks: weeks.length });
  save();
}

/** The next weeks that surely fit under the cap, even if every answer is as long as allowed. */
function nextFit(weeks, effort) {
  const mine = state.answers.filter((x) => x.split === split && x.effort === effort);
  // A call that broke gets one more try. A bad answer never does.
  const finished = (id) => mine.some((x) => x.week === id && !BROKE.includes(x.stop)) || mine.filter((x) => x.week === id).length >= 2;
  const out = [];
  let room = CAP - spent();
  for (const w of weeks) {
    if (finished(w.id)) continue;
    room -= worst(w);
    if (room <= 0) break;
    out.push(w);
  }
  return out;
}

if (!dry) for (const b of [...state.waiting]) await collect(b);

let weeks;
let effort = "medium";
if (split === "pilot") weeks = weeksOf("practice").slice(0, 6);
else {
  const pilot = state.answers.filter((x) => x.split === "pilot" && !BROKE.includes(x.stop));
  if (pilot.length < 6) throw new Error("run the pilot first");
  if (!state.plan) {
    const each = pilot.reduce((a, x) => a + x.dollars, 0) / pilot.length;
    const fits = Math.min(TEST_WEEKS, Math.floor((TARGET - spent()) / each));
    const medium = fits >= MIN_WEEKS;
    const why = fits >= TEST_WEEKS ? "all 300 fit at medium effort" : medium ? "medium effort on the first weeks in file order that fit" : "fewer than 75 fit at medium effort, so low effort";
    state.plan = { pilot_dollars_per_week: Number(each.toFixed(4)), effort: medium ? "medium" : "low", weeks: medium ? fits : TEST_WEEKS, why };
    if (!dry) save();
  }
  effort = state.plan.effort;
  console.log(state.plan);
  weeks = weeksOf("test").slice(0, state.plan.weeks);
}
for (;;) {
  const next = nextFit(weeks, effort);
  if (!next.length || (split === "test" && spent() >= TARGET)) break;
  if (dry) { console.log(`would send ${next.length} weeks, at most $${next.reduce((a, w) => a + worst(w), 0).toFixed(2)}`); break; }
  await send(next, effort);
  await collect(state.waiting[0]);
}
const mine = state.answers.filter((x) => x.split === split);
const stops = {};
for (const x of mine) stops[x.stop] = (stops[x.stop] ?? 0) + 1;
console.log({ split, answers: mine.length, dollars: Number(spent().toFixed(3)), stops, tokens_out_max: Math.max(0, ...mine.map((x) => x.tokens_out)) });
