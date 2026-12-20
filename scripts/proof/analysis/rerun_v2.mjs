// Job 060 step 4 — v2 ANALYSIS rerun (NOT held-out: I read every v2 miss before changing the code and the mapping).
// $0: the plain-AI baseline is read from the saved run; the rule table is re-run locally with mapping v2; hybrid re-verifies
// SAVED story reads with today's code (cache-only — a story whose prompt changed is reported "not re-read", never sent).
//   node scripts/proof/analysis/rerun_v2.mjs > docs/proof/v2/analysis-060.json
import fs from "node:fs";
import path from "node:path";
import { REPO_ROOT, loadEngine } from "../engine.mjs";
import { runFact2 } from "../appRun2.mjs";
import { scoreSystem } from "../score.mjs";
import { LABELS } from "../score.mjs";
import { loadHybrid } from "../hybrid.mjs";
import { findingCode2 } from "../mapping2.mjs";
import { createJiti } from "../../../node_modules/jiti/lib/jiti.mjs";
const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });
const { tierCounts } = await jiti.import(REPO_ROOT + "/lib/hybrid/verify.ts");

const RUN = path.join(REPO_ROOT, "docs/proof/v2/runs/20261220T053354Z-v2");
const rows = JSON.parse(fs.readFileSync(path.join(RUN, "rows.json"), "utf8"));
const engine = await loadEngine();

const sum = (s) => ({ facts: s.facts, tp: s.tp, fp: s.fp, fn: s.fn, precision: s.precision, recall: s.recall, perCode: s.perCode });
const misses = (s) => s.misses.map((m) => ({ case_id: m.row.case_id, fact_idx: m.row.fact_idx, age: m.row.age, code: m.code }));
const fas = (s) => s.falseAlarms.map((f) => ({ case_id: f.row.case_id, fact_idx: f.row.fact_idx, age: f.row.age, code: f.code, what: f.row.what.slice(0, 160) }));

// 1. rule table: before (saved, mapping v1) vs after (today's code + mapping v2)
const after = rows.map((r) => ({ ...r, app: runFact2(engine, { age: r.age, what: r.what }, r.state) }));
const before = scoreSystem(rows, "app", "strict");
const now = scoreSystem(after, "app", "strict");
const base = scoreSystem(rows, "base", "strict");

// 2. hybrid: the SAVED story reads (the AI part, unchanged) re-verified by TODAY's code ($0, no API call).
// The story prompt now lists more rules, so a fresh read would be a new paid call; this keeps the AI read fixed and
// measures only what the code changes did. Codes: mapping v2's scoring map, labelled family first (as hybrid.mjs did).
const H = await loadHybrid();
const cache = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "docs/proof/v2/hybrid-cache.json"), "utf8"));
const byTag = new Map(Object.values(cache).filter((e) => e.tag?.startsWith("dev:")).map((e) => [e.tag, e]));
const TASK_CODES = LABELS.filter((c) => c.startsWith("T_"));
const codeOf = (f, labels) => {
  if (f.evidence?.kind !== "task") return findingCode2(f, null);
  const hits = TASK_CODES.filter((c) => findingCode2(f, c));
  return hits.find((c) => labels.includes(c)) ?? hits[0] ?? null;
};
let reread = 0, unreadable = 0, asksAfter = 0;
const tierAfter = { may_break: 0, cant_tell: 0, worth_asking: 0, looks_ok: 0 };
const hyAfterRows = rows.map((r) => {
  const verified = new Set();
  for (const band of ["14-15", "16-17"]) {
    const e = byTag.get(`dev:${r.case_id}:${r.fact_idx}:${band}`);
    if (!e) continue;
    reread++;
    const strict = e.parsed && e.stop_reason !== "refusal" && e.stop_reason !== "max_tokens" ? H.StoryRead.safeParse(e.parsed) : null;
    if (!strict?.success || !strict.data.readable) { unreadable++; continue; }
    const picked = H.parseStates(r.state || "");
    const where = picked.length ? { state: picked[0], also_states: picked.length > 1 ? picked.slice(1) : undefined } : { state: "" };
    const out = H.verifyStory({ age_band: band, ...where, school_in_session: true }, strict.data);
    asksAfter += out.ask.length;
    const t = tierCounts(out);
    for (const k of Object.keys(tierAfter)) tierAfter[k] += t[k];
    for (const f of out.verified) { const c = codeOf(f, r.labels); if (c) verified.add(c); }
  }
  return { ...r, app: { ...r.app, predicted: [...verified] } };
});
const hyBefore = scoreSystem(rows.map((r) => ({ ...r, app: { ...r.app, predicted: r.hybrid.verified } })), "app", "strict");
const hyNow = scoreSystem(hyAfterRows, "app", "strict");

const res = {
  label: "ANALYSIS — v2 was read before these changes; not a held-out result",
  run: path.relative(REPO_ROOT, RUN),
  spent_usd: 0,
  baseline_plain_ai: sum(base),
  table_before: sum(before),
  table_after: sum(now),
  table_after_misses: misses(now),
  table_after_false_alarms: fas(now),
  table_new_false_alarms: fas(now).filter((f) => !fas(before).some((g) => g.case_id === f.case_id && g.fact_idx === f.fact_idx && g.code === f.code)),
  hybrid_verified_before: sum(hyBefore),
  hybrid_verified_after: sum(hyNow),
  hybrid_reads_reverified: reread,
  hybrid_reads_unreadable: unreadable,
  tiers_after: tierAfter,
  worth_asking_before: rows.reduce((n, r) => n + (r.hybrid.detail?.asks?.length ?? 0), 0),
  worth_asking_after: asksAfter,
  hybrid_after_misses: misses(hyNow),
  hybrid_after_false_alarms: fas(hyNow),
  status_counts_after: after.reduce((m, r) => ((m[r.app.status] = (m[r.app.status] || 0) + 1), m), {}),
};
process.stdout.write(JSON.stringify(res, null, 1) + "\n");
