// Builds docs/proof/RESULTS-V2.md from the saved v2 run folder. Pure reading: no API calls, no engine calls.
// Systems (docs/proof/v2/PRE-RUN.md): plain AI model · app strict · app hybrid as shipped (verified; verified + also found) ·
// "table + plain AI on unmapped" (PROOF-V2 section 3's own hybrid definition, separate row).
import fs from "node:fs";
import path from "node:path";
import { LABELS, COVERED, scoreSystem, scoreAgeNotStated, caseFound, predictedCodes } from "./score.mjs";
import { pct, mcnemarExact } from "./stats.mjs";
import { appMissReason } from "./report.mjs";

const esc = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const cut = (s, n = 100) => (esc(s).length > n ? esc(s).slice(0, n - 1) + "…" : esc(s));
const ci = (w) => (w.n === 0 ? "n/a" : `${pct(w.p)} (${w.k}/${w.n}; ${pct(w.lo)}–${pct(w.hi)})`);
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");
const apart = (x, y) => x.lo > y.hi || y.lo > x.hi;
const half = (w) => (w.hi - w.lo) / 2;

/** PRE-RUN.md trigger rule: a stated-age fact the table could not fully handle, or with a claim the table has no rule for. */
export const triggers = (row) => row.age_stated && (row.app.status !== "ran" || (row.app.not_covered ?? []).length > 0);

export function systemRows(rows) {
  const withPred = (fn) => rows.map((r) => ({ ...r, app: { ...r.app, predicted: fn(r) } }));
  const llmAdded = new Map(); // "case|idx" -> codes the plain AI added (LLM-sourced)
  const pv2 = withPred((r) => {
    const table = r.app.predicted ?? [];
    if (!triggers(r)) return table;
    const add = (r.base.codes ?? []).filter((c) => LABELS.includes(c) && !table.includes(c));
    if (add.length) llmAdded.set(`${r.case_id}|${r.fact_idx}`, add);
    return [...table, ...add];
  });
  return {
    base: { name: "Plain AI model", sys: "base", rows },
    strict: { name: "App strict (rule table only)", sys: "app", rows },
    hyv: { name: "App hybrid as shipped — verified", sys: "app", rows: withPred((r) => r.hybrid.verified) },
    hyf: { name: "App hybrid as shipped — verified + also found by code", sys: "app", rows: withPred((r) => r.hybrid.with_code_found) },
    pv2: { name: "Table + plain AI on unmapped (PROOF-V2 definition)", sys: "app", rows: pv2, llmAdded },
  };
}

function hybridReason(row, code) {
  const d = row.hybrid.detail;
  if (!["ran"].includes(row.app.status) && row.app.status !== "unmapped_cant_tell") return "the age cannot be entered in the app (" + row.app.status.replace(/_/g, " ") + "), so no story was read";
  if (d.ran === 0) return "no story was read (the age is not one number the app takes)";
  if (d.unreadable) return "the AI could not read the story into the schema" + (d.errors.length ? ` (${cut(d.errors[0], 60)})` : "");
  const bits = [];
  if (d.proposals.length) bits.push(`AI proposed ${[...new Set(d.proposals)].slice(0, 4).join(", ")}`); else bits.push("AI proposed nothing");
  if (d.asks.length) bits.push(`ask cards: ${[...new Set(d.asks)].slice(0, 3).join(", ")}`);
  if (d.cleared.length) bits.push(`cleared: ${[...new Set(d.cleared)].slice(0, 3).join(", ")}`);
  if (d.dropped.length) bits.push(`dropped: ${[...new Set(d.dropped)].slice(0, 3).join(", ")}`);
  return bits.join("; ") + " — code did not verify " + code;
}

function missReason(sysKey, row, code) {
  if (sysKey === "base") return "the plain AI model did not name it";
  if (sysKey === "strict") return appMissReason(row, code);
  if (sysKey === "pv2") return triggers(row) ? "the table could not handle this fact and the plain AI model did not name it either" : appMissReason(row, code);
  return hybridReason(row, code);
}

const loadTags = (file) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {});

export function buildReportV2({ dir, readJson, tagsFile }) {
  const meta = readJson(path.join(dir, "meta.json"));
  const rows = readJson(path.join(dir, "rows.json"));
  const S = systemRows(rows);
  const tags = loadTags(tagsFile);
  const tagMap = () => Object.fromEntries(Object.entries(tags.all ?? {}).flatMap(([key, v]) => { const [c, i, code] = key.split("|"); return ["app", "base"].map((sys) => [`v2|${c}|${i}|${sys}|${code}`, v]); }));
  const sc = {};
  for (const [k, s] of Object.entries(S)) for (const view of ["strict", "covered"]) sc[k + view] = scoreSystem(s.rows, s.sys, view, tagMap());
  const stated = rows.filter((r) => r.age_stated);
  const labelled = stated.filter((r) => r.labels.length);
  const caseN = new Set(stated.map((r) => r.case_id)).size;
  const keys = Object.keys(S);

  // ---- claim rules (PRE-RUN.md) ----
  const b = sc.basestrict;
  const beats = (a, o) => a.precision.p >= o.precision.p && a.recall.p >= o.recall.p && (apart(a.precision, o.precision) || apart(a.recall, o.recall));
  const claimLines = ["strict", "hyv", "hyf", "pv2"].map((k) => {
    const a = sc[k + "strict"];
    const win = beats(a, b) ? `${S[k].name} BEATS the plain AI model (precision and recall both at least as high, plus an interval gap)`
      : beats(b, a) ? `the plain AI model BEATS ${S[k].name} (precision and recall both at least as high, plus an interval gap)`
      : `no clear winner between ${S[k].name} and the plain AI model; the claim "${S[k].name} beats the plain AI model" is NOT made`;
    return `- ${win}. (recall ${pct(a.recall.p)} vs ${pct(b.recall.p)}${apart(a.recall, b.recall) ? ", intervals do not overlap" : ", intervals overlap"}; precision ${pct(a.precision.p)} vs ${pct(b.precision.p)}${apart(a.precision, b.precision) ? ", intervals do not overlap" : ", intervals overlap"})`;
  });
  const st = sc.strictstrict;
  const hybridBeatsStrict = (k) => { const h = sc[k + "strict"]; return h.recall.p >= st.recall.p && h.precision.p >= st.precision.p - half(st.precision); };
  const hsLines = ["hyv", "hyf", "pv2"].map((k) => `- "${S[k].name}" beats "App strict": ${hybridBeatsStrict(k) ? "YES under the pre-decided rule" : "NO (the pre-decided rule is not met)"} — recall ${pct(sc[k + "strict"].recall.p)} vs ${pct(st.recall.p)}, precision ${pct(sc[k + "strict"].precision.p)} vs ${pct(st.precision.p)}.`);

  const hv = sc.hyvstrict, ps = sc.pv2strict;
  const headline = `On 62 real held-out cases that I froze before scoring anything (${stated.length} facts with an age stated, ${labelled.length} with a label), the plain AI model found ${b.tp} of ${b.tp + b.fn} labelled violations (${pct(b.recall.p)}), the app's rule table alone found ${st.tp} of ${st.tp + st.fn} (${pct(st.recall.p)}), and the app in hybrid mode (the AI reads the story, code verifies every finding) found ${hv.tp} of ${hv.tp + hv.fn} (${pct(hv.recall.p)}); of what each flagged, ${pct(b.precision.p)} (plain AI), ${pct(st.precision.p)} (table) and ${pct(hv.precision.p)} (hybrid) matched the label; ${hybridBeatsStrict("hyv") ? "hybrid is at least as good as the table on both numbers" : "hybrid does not clear the pre-decided bar over the table"}${beats(b, hv) ? ", and the plain AI model is ahead of hybrid on both" : beats(hv, b) ? ", and hybrid is ahead of the plain AI model on both" : ", and the plain AI model and hybrid are not clearly different on both numbers at this sample size"}. Every real case is a violation, so this says nothing about false alarms.`;

  const L = [];
  L.push("# Results — the FRESH v2 held-out set (scored once)", "");
  L.push("**Headline sentence (true as written):**", "", `> ${headline}`, "");
  L.push("**Claim rules (decided before the run, docs/proof/v2/PRE-RUN.md):**", "", ...claimLines, "", ...hsLines, "");
  L.push("**Nothing here says any system is \"more accurate\".** Information, not legal advice. Every real case is a violation the Department of Labor or Minnesota DLI published; \"found\" is the agency's word.", "");

  L.push("## How this was run", "");
  L.push(`- Set: PROOF-V2.md, data repo commit \`c42ea93\` ("FREEZE v2"). Fingerprints checked by the script: ${Object.entries(meta.fingerprints).map(([k, v]) => `${k} \`${v}\``).join(", ")}. All 62 cases (107 facts) run once, in the frozen \`scoring_order\`. Run folder: \`docs/proof/v2/runs/${path.basename(dir)}\`. The rules for scoring were committed first (docs/proof/v2/PRE-RUN.md, commit before any call). v2 has no dev split; nothing was tuned on it.`);
  L.push(`- **Plain AI model:** frozen prompt text, \`${meta.model}\`, max_tokens ${meta.max_tokens}, one call per fact, no system prompt, no tools, ${meta.temperature}. One run only; run-to-run spread is NOT measured. The model may have seen older DOL releases in training (the 2015–2021 ones are likelier memorised).`);
  L.push(`- **App strict:** the app's own \`checkShifts\`, no AI, through the dev-built regex mapping (mapping \`${meta.mapping_sha}\`, appRun \`${meta.apprun_sha}\`). **This is NOT the code of the v1 held-out run:** app code is git \`${meta.app_git_sha.slice(0, 7)}\` (rules tree \`${meta.rules_tree_sha.slice(0, 7)}\`; the v1 held-out run used rules tree \`5ede5a7\`), because rules and multi-state handling changed in job 040. No code, mapping or label changed between the three systems on v2.`);
  L.push(`- **App hybrid as shipped:** the real /story path (\`lib/ai/story.ts\` request, \`lib/hybrid/verify.ts\` verifier, hybrid tree \`${meta.hybrid_tree_sha.slice(0, 7)}\`). Input = the fact's own text + age band(s) from the fact's age + the case's state, school in session; one story per (fact, age band). Cases are NOT given as the whole press release; that matches what the plain AI model and the table saw. "verified" = findings the AI proposed and code confirmed (the headline row, as in job 040); "+ also found" adds findings the engine raised itself on the AI's confirmed facts.`);
  L.push("- **Table + plain AI on unmapped** is PROOF-V2 section 3's own definition of hybrid, run as a separate row (the rule written in PRE-RUN.md: a stated-age fact the table could not fully handle, or with a claim the table has no rule for, takes the plain AI model's codes, tagged LLM-sourced).");
  L.push(`- Cost: baseline $${meta.spent_baseline.toFixed(3)} (107 calls), hybrid $${meta.spent_hybrid.toFixed(3)}; total $${meta.spent_total.toFixed(3)} of the $4 cap.`, "");

  // ---- summary ----
  const line = (k, view) => { const s = sc[k + view]; return [S[k].name, s.tp, s.fp, s.fn, ci(s.precision), ci(s.recall), s.f1 === null ? "n/a" : s.f1.toFixed(3), ci(s.fully_found)]; };
  const head = ["System", "TP", "FP", "FN", "Precision (95% Wilson)", "Recall (95% Wilson)", "F1", "Cases fully found"];
  L.push("## Summary", "", `${caseN} cases and ${stated.length} facts with an age stated; ${labelled.length} of those have a label. Facts inside a case and cases from the same release are not independent, so every interval is narrower than the truth.`, "");
  L.push("### Strict (every labelled code)", "", table(head, keys.map((k) => line(k, "strict"))), "");
  L.push("### Inside declared coverage (drops codes the app says it does not check, and facts about ages under 14)", "", table(head, keys.map((k) => line(k, "covered"))), "");

  // ---- PROOF-V2 hybrid provenance ----
  const llm = S.pv2.llmAdded;
  let tpL = 0, fpL = 0;
  const trig = stated.filter(triggers);
  for (const r of stated) { const add = llm.get(`${r.case_id}|${r.fact_idx}`) ?? []; for (const c of add) { if (r.labels.includes(c)) tpL++; else fpL++; } }
  L.push("### Table + plain AI on unmapped: where its answers came from", "", `${trig.length} of ${stated.length} stated-age facts triggered the plain AI side. LLM-sourced: ${tpL} of its ${ps.tp} true positives and ${fpL} of its ${ps.fp} false alarms. Table-sourced: ${ps.tp - tpL} true positives and ${ps.fp - fpL} false alarms.`, "");

  // ---- paired cases ----
  const pair = (ka, kb, name) => {
    const fa = caseFound(S[ka].rows, S[ka].sys, "strict"), fb = caseFound(S[kb].rows, S[kb].sys, "strict");
    let both = 0, onlyA = 0, onlyB = 0, neither = 0;
    for (const [id, a] of fa) { const x = fb.get(id); if (a && x) both++; else if (a) onlyA++; else if (x) onlyB++; else neither++; }
    const disc = onlyA + onlyB;
    return `- ${name}: both ${both} · only ${S[ka].name.split(" (")[0]} ${onlyA} · only ${S[kb].name.split(" (")[0]} ${onlyB} · neither ${neither}. ` + (disc >= 10 ? `Exact McNemar p = ${mcnemarExact(onlyA, onlyB).toFixed(3)}.` : `Fewer than 10 cases differ (${disc}), so no significance test is run.`);
  };
  L.push("### Case by case (cases fully found, strict view)", "", pair("hyv", "base", "hybrid (verified) vs plain AI model"), pair("strict", "base", "table vs plain AI model"), pair("hyv", "strict", "hybrid (verified) vs table"), "");

  // ---- per code ----
  const pc = (k, c) => sc[k + "strict"].perCode[c] ?? { tp: 0, fp: 0, fn: 0, labelled_facts: 0 };
  const codes = LABELS.filter((c) => keys.some((k) => sc[k + "strict"].perCode[c]));
  L.push("## Per code (strict view; TP/FP/FN)", "", table(["Code", "Labelled facts", "Plain AI", "Table", "Hybrid (verified)", "Hybrid (+ also found)", "Table + plain AI", "Note"], codes.map((c) => {
    const f = (k) => { const x = pc(k, c); return `${x.tp}/${x.fp}/${x.fn}`; };
    const n = Math.max(...keys.map((k) => pc(k, c).labelled_facts));
    return [c, n, f("base"), f("strict"), f("hyv"), f("hyf"), f("pv2"), [n < 5 ? "fewer than 5 facts: no claim" : "", COVERED.has(c) ? "" : "not covered by the table"].filter(Boolean).join("; ")];
  })), "");

  // ---- misses / false alarms ----
  const lists = (k) => {
    const s = sc[k + "strict"];
    const miss = s.misses.map((m) => [esc(m.row.case_id) + "#" + m.row.fact_idx, m.code, cut(m.row.what, 80), cut(missReason(k, m.row, m.code), 170)]);
    const fa = s.falseAlarms.map((f) => [esc(f.row.case_id) + "#" + f.row.fact_idx, f.code, cut(f.row.what, 70), f.tag === "a" ? "a (follows from the facts)" : f.tag === "b" ? "b (wrong)" : "untagged = counted wrong", cut(f.why ?? "", 140)]);
    return { miss, fa };
  };
  L.push("## Every miss and every false alarm (strict view)", "", "Reasons for table misses come from the saved app output only; hybrid reasons from the saved AI proposals and code verdicts. Audit tags are one AI's judgment (docs/proof/v2/fp-tags.json), not the agencies'.", "");
  for (const k of keys) {
    const x = lists(k);
    L.push(`### ${S[k].name}`, "", `Misses (${x.miss.length}):`, "", x.miss.length ? table(["Fact", "Code", "What the release said", "Why"], x.miss) : "None.", "", `False alarms (${x.fa.length}):`, "", x.fa.length ? table(["Fact", "Code", "What the release said", "Audit tag", "Why"], x.fa) : "None.", "");
    const s = sc[k + "strict"];
    L.push(`Audit: ${s.audited.fp_logical} of ${s.fp} false alarms follow logically from the facts as stated (tag a); precision counting those as right: ${ci(s.audited.precision)}.`, "");
  }

  // ---- age not stated + unlabelled ----
  const ans = scoreAgeNotStated(rows);
  L.push("## Age not stated (scored apart)", "", `${ans.n} facts say "minors" or "children" with no number. The app (table and hybrid) asks for an age and says "can't tell" on all ${ans.n}: neither can enter a fact without an age. Plain AI model: guessed a violation on ${ans.baseline.guessed_violation}, said can't tell / asked on ${ans.baseline.cant_tell_or_asked}, named nothing on ${ans.baseline.none}, no usable answer on ${ans.baseline.no_answer}. "Guessed a violation" is not necessarily wrong here (every real case is a violation) — it is a guess without a stated age, which is what the app refuses to do.`, "");
  const unl = stated.filter((r) => !r.labels.length);
  L.push("## Stated-age facts with no label (the release was too vague)", "", `${unl.length} facts. A system is right only to say can't tell / nothing. Codes named: ` + keys.map((k) => `${S[k].name}: ${unl.filter((r) => predictedCodes({ ...r, app: S[k].rows.find((x) => x.case_id === r.case_id && x.fact_idx === r.fact_idx).app, base: r.base }, S[k].sys).length).length} of ${unl.length}`).join(" · ") + ". (These count as false alarms in the tables above.)", "");
  const stat = (f) => stated.filter(f).length;
  L.push("## Why the table misses (status counts, stated-age facts)", "", `Under 14, cannot be entered ${stat((r) => r.app.status === "under_14_not_enterable")} · age unusable ${stat((r) => r.app.status === "age_unusable")} · phrase not mapped ${stat((r) => r.app.status === "unmapped_cant_tell")} · ran ${stat((r) => r.app.status === "ran")} · input entry error ${stat((r) => r.app.errors?.length)}. The mapping was written from v1 dev facts only; v2 phrases it never saw come out as "can't tell". The mapping is the test harness's regex, so this is partly a limit of the harness; but it is also what a table-only app does with free-text phrases it has no pattern for.`, "");

  L.push("## What this does not show (read before quoting any number)", "",
    "- Every real case is a violation, so v2 cannot measure false alarms. Only the synthetic set does (hybrid: 0 of 26 weeks, job 040).",
    "- Labels are one AI's reading of each release, checked by a second AI on 10 cases (PROOF-V2 section 6); a person has not yet spot-checked them.",
    "- 62 cases come from 50 releases and 6 releases give 18 sub-cases, so results inside a release are not independent.",
    "- The set is skewed to 2022–2023 and food service, and I chose cases with concrete ages and hours. It tests applying rules to clear facts, not finding violations in raw timesheets or photos. The photo reader is NOT tested.",
    "- Hybrid reads the fact text I wrote from the release, not the raw press release.",
    "- The plain AI model may have memorised some releases; the app uses rule text, not releases.",
    "- One run per system; the AI's run-to-run spread is not measured.",
    "- v2 is reported alone and never pooled with v1.", "");
  return L.join("\n") + "\n";
}

/** Small JSON for the /research page (lib/proofResultsV2.json). Numbers only; all wording lives in the page. */
export function buildSummaryV2({ dir, readJson }) {
  const meta = readJson(path.join(dir, "meta.json"));
  const rows = readJson(path.join(dir, "rows.json"));
  const S = systemRows(rows);
  const side = (k) => {
    const s = scoreSystem(S[k].rows, S[k].sys, "strict", {});
    const w = (x) => ({ k: x.k, n: x.n, lo: x.lo, hi: x.hi });
    return { tp: s.tp, fp: s.fp, fn: s.fn, precision: w(s.precision), recall: w(s.recall), casesFullyFound: w(s.fully_found) };
  };
  const stated = rows.filter((r) => r.age_stated);
  const ans = scoreAgeNotStated(rows);
  return {
    note: "Generated by `node scripts/score-v2.mjs report`. Do not edit by hand.",
    frozenCommit: "c42ea93",
    frozenOn: "2026-12-19",
    cases: new Set(rows.map((r) => r.case_id)).size,
    factsWithAge: stated.length,
    base: side("base"),
    strict: side("strict"),
    hybrid: side("hyv"),
    tablePlusAi: side("pv2"),
    ageNotStated: { n: ans.n, baselineGuessed: ans.baseline.guessed_violation },
    spent: meta.spent_total,
  };
}
