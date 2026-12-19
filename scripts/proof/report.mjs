// Builds docs/proof/RESULTS.md from the saved run folders. Pure reading: no API calls, no engine calls.
import fs from "node:fs";
import path from "node:path";
import { LABELS, COVERED, scoreSystem, scoreAgeNotStated, caseFound, predictedCodes } from "./score.mjs";
import { wilson, pct, fmtCI, mcnemarExact } from "./stats.mjs";

const SPLITS = [
  ["dev", "Dev (used to build the mapping)"],
  ["heldout", "Held-out (run once, no changes after)"],
  ["heldout_ca", "Held-out California (run once, reported apart, never pooled)"],
];
const esc = (s) => String(s ?? "").replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const cut = (s, n = 110) => (esc(s).length > n ? esc(s).slice(0, n - 1) + "…" : esc(s));
const ci = (w) => (w.n === 0 ? "n/a" : `${pct(w.p)} (${w.k}/${w.n}; ${pct(w.lo)}–${pct(w.hi)})`);
const table = (head, rows) => [`| ${head.join(" | ")} |`, `|${head.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${r.join(" | ")} |`)].join("\n");

/** Why the app missed a labelled code, decided from the saved app output only. */
export function appMissReason(row, code) {
  const a = row.app;
  if (a.status === "under_14_not_enterable") return "age is under 14; the app only takes ages 14 and up";
  if (a.status === "age_unusable") return `age "${row.age}" could not be turned into one age`;
  if (a.status === "unmapped_cant_tell") return "my mapping did not understand the phrase, so it said can't tell";
  if (a.errors?.length) return `input entry error in my harness (${esc(a.errors[0].message ?? a.errors[0]).slice(0, 80)}); not an engine verdict`;
  if (code === "T_FRYER") return "the app only says can't tell for fryers; it never says may break";
  if (!COVERED.has(code)) return "not covered by the app (declared before scoring)";
  const claims = (a.claims ?? []).join(", ") || "none";
  return `the app ran, but the rule did not fire for this code (claims I extracted: ${claims}; the state rule may use a different limit)`;
}

function missFa(sc, sys, view) {
  const miss = sc.misses.map((m) => [esc(m.row.case_id) + "#" + m.row.fact_idx, m.code, cut(m.row.what, 80), sys === "app" ? appMissReason(m.row, m.code) : "the plain AI model did not name it"]);
  const fa = sc.falseAlarms.map((f) => [esc(f.row.case_id) + "#" + f.row.fact_idx, f.code, cut(f.row.what, 70), f.tag === "a" ? "a (follows from the facts)" : "b (wrong)", cut(f.why ?? "untagged = counted wrong", 150)]);
  return { miss, fa, view };
}

function splitBlock(stage, title, rows, tags) {
  const out = [`## ${title}`, ""];
  const stated = rows.filter((r) => r.age_stated);
  const caseN = new Set(stated.map((r) => r.case_id)).size;
  out.push(`Cases: ${caseN} with a stated age (${new Set(rows.map((r) => r.case_id)).size} in the set) · facts scored: ${stated.length} (${rows.length} in the set) · facts with a label: ${stated.filter((r) => r.labels.length).length}.`, "");
  const sc = {};
  for (const view of ["strict", "covered"]) for (const sys of ["app", "base"]) sc[view + sys] = scoreSystem(rows, sys, view, tags);
  const head = ["View", "System", "TP", "FP", "FN", "Precision (95% Wilson)", "Recall (95% Wilson)", "F1", "Cases fully found"];
  const line = (view, sys, name) => {
    const s = sc[view + sys];
    return [view === "strict" ? "Strict (every code)" : "Inside declared coverage", name, s.tp, s.fp, s.fn, ci(s.precision), ci(s.recall), s.f1 === null ? "n/a" : s.f1.toFixed(3), ci(s.fully_found)];
  };
  out.push(table(head, [line("strict", "app", "App"), line("strict", "base", "Plain AI model"), line("covered", "app", "App"), line("covered", "base", "Plain AI model")]), "");
  out.push("Facts inside one case are not independent, so these intervals are narrower than they should be.", "");
  const aud = (s) => `${s.audited.fp_logical} of ${s.fp} false alarms follow logically from the facts as stated (tag a); precision counting those as right: ${ci(s.audited.precision)}`;
  out.push(`Audit (strict view, my own tags in docs/proof/fp-tags.json, one AI's judgment): App: ${aud(sc.strictapp)}. Plain AI model: ${aud(sc.strictbase)}.`, "");
  // paired case counts
  const fa = caseFound(rows, "app", "covered"), fb = caseFound(rows, "base", "covered");
  let both = 0, onlyApp = 0, onlyBase = 0, neither = 0;
  for (const [id, a] of fa) { const b = fb.get(id); if (a && b) both++; else if (a) onlyApp++; else if (b) onlyBase++; else neither++; }
  const disc = onlyApp + onlyBase;
  out.push(`Case by case, inside coverage (cases fully found): both ${both} · only the app ${onlyApp} · only the plain AI model ${onlyBase} · neither ${neither}. ` +
    (disc >= 10 ? `Exact McNemar p = ${mcnemarExact(onlyApp, onlyBase).toFixed(3)}.` : `Fewer than 10 cases differ (${disc}), so no significance test is run.`), "");
  // per code
  const codes = LABELS.filter((c) => sc.strictapp.perCode[c] || sc.strictbase.perCode[c]);
  const pc = (s, c) => s.perCode[c] ?? { tp: 0, fp: 0, fn: 0, labelled_facts: 0 };
  out.push("### Per code (strict view)", "", table(["Code", "Labelled facts", "App TP/FP/FN", "Plain AI TP/FP/FN", "Note"], codes.map((c) => {
    const a = pc(sc.strictapp, c), b = pc(sc.strictbase, c);
    const note = [a.labelled_facts < 5 ? "too few to say" : "", COVERED.has(c) ? "" : "not covered by the app"].filter(Boolean).join("; ");
    return [c, a.labelled_facts, `${a.tp}/${a.fp}/${a.fn}`, `${b.tp}/${b.fp}/${b.fn}`, note];
  })), "");
  // lists
  const A = missFa(sc.strictapp, "app", "strict"), B = missFa(sc.strictbase, "base", "strict");
  out.push("### Every miss (strict view)", "", "App:", "", A.miss.length ? table(["Fact", "Code", "What the release said", "Why"], A.miss) : "None.", "", "Plain AI model:", "", B.miss.length ? table(["Fact", "Code", "What the release said", "Why"], B.miss) : "None.", "");
  out.push("### Every false alarm (strict view)", "", "App:", "", A.fa.length ? table(["Fact", "Code", "What the release said", "Audit tag", "Why"], A.fa) : "None.", "", "Plain AI model:", "", B.fa.length ? table(["Fact", "Code", "What the release said", "Audit tag", "Why"], B.fa) : "None.", "");
  const ans = scoreAgeNotStated(rows);
  out.push("### Age not stated (scored apart)", "", `${ans.n} facts. The app asks for an age and says "can't tell" on all ${ans.n}. Plain AI model: guessed a violation on ${ans.baseline.guessed_violation}, said can't tell / asked on ${ans.baseline.cant_tell_or_asked}, named nothing on ${ans.baseline.none}, no usable answer on ${ans.baseline.no_answer}.`, "");
  const unm = stated.filter((r) => r.app.status === "unmapped_cant_tell").length, err = stated.filter((r) => r.app.errors?.length).length, u14 = stated.filter((r) => r.app.status === "under_14_not_enterable").length, unusable = stated.filter((r) => r.app.status === "age_unusable").length;
  out.push(`App status counts on stated-age facts: could not be entered (under 14) ${u14} · age unusable ${unusable} · phrase not mapped ${unm} · input entry error ${err}.`, "");
  return { md: out.join("\n"), sc, stage, caseN, errFacts: err, ans };
}

function synthetic(dir, readJson) {
  const weeks = readJson(path.join(dir, "weeks.json")), stubs = readJson(path.join(dir, "paystubs.json"));
  const out = ["## Synthetic false-alarm set (made up from official text; every item should be OK)", ""];
  const flagged = (w, sys) => (sys === "app" ? w.app.may_break.length > 0 : w.base.codes.length > 0);
  const rowsOf = (pred) => weeks.filter(pred);
  const groups = [["All 40 weeks", () => true], ["At a limit exactly (20)", (w) => w.at_limit], ["Inside the limits (20)", (w) => !w.at_limit],
    ["Federal 14–15", (w) => w.state === "federal"], ["California 14–15", (w) => w.state === "CA" && w.age <= 15], ["California 16–17", (w) => w.state === "CA" && w.age >= 16]];
  out.push(table(["Group", "Weeks", "App said may break", "App said can't tell", "Plain AI model named a violation", "Upper bound if 0 (95% Wilson)"], groups.map(([name, f]) => {
    const g = rowsOf(f), a = g.filter((w) => flagged(w, "app")).length, b = g.filter((w) => flagged(w, "base")).length;
    const ct = g.filter((w) => w.app.cant_tell.length).length;
    return [name, g.length, `${a} of ${g.length}`, `${ct} of ${g.length}`, `${b} of ${g.length}`, a === 0 && b === 0 ? "< " + pct(wilson(0, g.length).hi) : "not zero"];
  })), "");
  const fired = [...new Set(weeks.flatMap((w) => [...w.app.may_break.map((m) => m.rule_id ?? m), ...w.base.codes]))];
  out.push(`Codes fired anywhere on the 40 weeks: ${fired.length ? fired.join(", ") : "none"}.`, "");
  out.push(`A true false-alarm rate of zero is NOT shown by 0 of 40: the 95% upper bound is ${pct(wilson(0, 40).hi)}. Weeks are made up by an AI from the official text, so this tests whether the checker stays quiet on easy and exactly-at-the-limit weeks, not on messy real life.`, "");
  const ok = stubs.filter((s) => s.expected === "none"), bad = stubs.filter((s) => s.expected !== "none");
  const appFlag = (s) => s.app.may_break.length > 0, baseFlag = (s) => s.base.codes.length > 0;
  const strictMw = bad.filter((s) => s.app.min_wage_flag).length, anyF = bad.filter(appFlag).length, baseMw = bad.filter((s) => s.base.codes.includes("MIN_WAGE")).length;
  out.push("### Paystubs (California, 2027 minimum $17.40, made up)", "",
    table(["Group", "App", "Plain AI model"], [
      [`Correct stubs (${ok.length}): false alarms`, `${ok.filter(appFlag).length} of ${ok.length} (upper bound < ${pct(wilson(ok.filter(appFlag).length, ok.length).hi)})`, `${ok.filter(baseFlag).length} of ${ok.length}`],
      [`Underpaying stubs (${bad.length}): flagged at all`, `${anyF} of ${bad.length}`, `${bad.filter(baseFlag).length} of ${bad.length}`],
      [`Underpaying stubs: named the minimum-wage problem (strict)`, `${strictMw} of ${bad.length}`, `${baseMw} of ${bad.length}`],
    ]), "");
  out.push(`The 4 underpaying stubs where the listed rate was exactly $17.40 but the total paid was lower were caught by the "gross pay does not match rate × hours" check, not by the minimum-wage check. So min-wage detection by the app is ${strictMw} of ${bad.length}, and any-finding detection is ${anyF} of ${bad.length}.`, "");
  const ot = ok.filter((s) => s.app.cant_tell.length).length;
  out.push(`On ${ot} of ${ok.length} correct stubs the app also printed a "can't tell" line about overtime (it cannot see a pay-period's daily hours). That is not counted as a false alarm, and it is listed here so nobody reads it as a clean "OK".`, "");
  return { md: out.join("\n"), weeks, stubs, weekFalse: weeks.filter((w) => flagged(w, "app")).length, weekBase: weeks.filter((w) => flagged(w, "base")).length, okFalse: ok.filter(appFlag).length, strictMw, anyF, nBad: bad.length };
}

function compute({ RUNS, OUT, readJson, findRun }) {
  const tags = fs.existsSync(path.join(OUT, "fp-tags.json")) ? readJson(path.join(OUT, "fp-tags.json")) : {};
  const metaOf = {}, blocks = {};
  for (const [stage, title] of SPLITS) {
    const dir = findRun(stage);
    if (!dir) { blocks[stage] = { md: `## ${title}\n\nNot run. Reason: no saved run folder for this split.\n`, sc: null }; continue; }
    metaOf[stage] = readJson(path.join(dir, "meta.json"));
    blocks[stage] = splitBlock(stage, title, readJson(path.join(dir, "rows.json")), tags);
  }
  const synDir = findRun("synthetic");
  const syn = synDir ? synthetic(synDir, readJson) : null;
  if (synDir) metaOf.synthetic = readJson(path.join(synDir, "meta.json"));
  const ho = blocks.heldout.sc, hca = blocks.heldout_ca.sc;

  // pre-decided claim rule (PROOF.md section 7), on held-out strict
  let claim = "No result for the held-out split.", headline = "";
  if (ho) {
    const a = ho.strictapp, b = ho.strictbase;
    const geP = a.precision.p >= b.precision.p, geR = a.recall.p >= b.recall.p;
    const apart = (x, y) => x.lo > y.hi || y.lo > x.hi;
    const beats = geP && geR && (apart(a.precision, b.precision) || apart(a.recall, b.recall));
    const baseBeats = b.precision.p >= a.precision.p && b.recall.p >= a.recall.p && (apart(b.precision, a.precision) || apart(b.recall, a.recall));
    claim = beats ? "The app beats the plain AI model on held-out (precision and recall both at least as high, and an interval gap)."
      : baseBeats ? "The plain AI model beats the app on held-out (precision and recall both at least as high, and an interval gap)."
      : `No clear winner on precision, and the plain AI model has the higher recall (${pct(b.recall.p)} vs ${pct(a.recall.p)}${apart(b.recall, a.recall) ? ", intervals do not overlap" : ""}). The pre-decided rule says "no clear difference at this sample size" for "the app beats the plain AI model": that claim is NOT made.`;
    const weeksTxt = syn ? ` On 40 made-up legal weeks the app raised ${syn.weekFalse} false alarms (95% upper bound ${pct(wilson(syn.weekFalse, 40).hi)}).` : "";
    headline = `On ${blocks.heldout.caseN} real Department of Labor held-out cases (${a.facts} facts with an age stated), ${blocks.heldout.errFacts ? `(${blocks.heldout.errFacts} of those facts could not be entered into the app because of my own input error, see Disclosures) ` : ""}the app found ${a.tp} of ${a.tp + a.fn} labelled violations (${pct(a.recall.p)}) and the plain AI model found ${b.tp} of ${b.tp + b.fn} (${pct(b.recall.p)}); of what each one flagged, ${pct(a.precision.p)} (app) and ${pct(b.precision.p)} (plain AI model) matched the label.${weeksTxt} Every real case is a violation, so the real cases say nothing about false alarms.`;
  }
  const L = [];
  L.push("# Proof results — First Job Guard vs a plain AI model", "");
  L.push("**Headline sentence (true as written):**", "", `> ${headline}`, "");
  L.push(`**Claim rule result:** ${claim}`, "");
  L.push("**What the app is for:** it ties each finding to the official rule text and says \"can't tell\" instead of guessing; the plain AI model does neither. That is a design claim, not a number in this file. This file does not show the app is more accurate.", "");
  L.push("Information, not legal advice. All test teens are made up or are public Department of Labor case releases. \"Found violations\" means the DOL said so in its release; nothing here says anyone broke the law.", "");
  L.push("## How this was run", "");
  const m = metaOf.heldout ?? metaOf.dev ?? {};
  L.push(`- Proof set: PROOF.md v2, frozen by git commit \`dddcb76\` in the data repo. Fingerprints checked at every run: ${Object.entries(m.fingerprints ?? {}).map(([k, v]) => `${k} \`${v}\``).join(", ")}.`);
  L.push("- Run order, once each: dev → (no engine fixes were needed) → held-out → held-out California → synthetic. No code, mapping or label changed after the held-out run. Saved run folders: " + Object.keys(metaOf).map((s) => `\`docs/proof/runs/…-${s}\``).join(", ") + ".");
  L.push(`- Plain AI model (baseline): \`${m.model}\`, max_tokens ${m.max_tokens}, one user message, no system prompt, no tools, no examples, prompt text from the frozen script. **Deviation:** the API rejected \`temperature: 0\` for this model (probe saved in docs/proof/temperature-probe.json), so temperature was omitted as the frozen fallback allows. Answers are run 1 at the default setting; adaptive thinking is on by default. All answers ended normally (no truncation) and every answer parsed. I did not run repeats, so how much the baseline changes from run to run is NOT measured.`);
  L.push(`- App: the app's own checkShifts / checkPaystub, no AI, code at git \`${(m.app_git_sha ?? "").slice(0, 7)}\` (rules tree \`${(m.rules_tree_sha ?? "").slice(0, 7)}\`, mapping \`${m.mapping_sha}\`). Facts were turned into shifts by a regex mapping written from the dev facts only (docs/proof/MAPPING.md). The mapping and engine were frozen before held-out (docs/proof/mapping.freeze.json).`);
  L.push("- Declared coverage (written before scoring): docs/proof/COVERAGE.md. \"Strict\" counts every labelled code; \"inside declared coverage\" drops codes the app says it does not check and facts about ages under 14.");
  const spent = Object.values(metaOf).reduce((s, x) => s + (x.spent_this_stage ?? 0), 0);
  L.push(`- Cost of the 165 baseline calls: $${spent.toFixed(3)} (cap $3).`, "");
  if (ho && hca) {
    const h = ho.strictapp, hb = ho.strictbase;
    L.push("## Summary", "", table(["Split", "Cases (stated age)", "System", "Precision", "Recall", "Cases fully found"], [
      ...[["heldout", "Held-out", ho], ["heldout_ca", "Held-out California (9 real cases only)", hca]].flatMap(([k, name, s]) => [
        [name, blocks[k].caseN, "App", ci(s.strictapp.precision), ci(s.strictapp.recall), ci(s.strictapp.fully_found)],
        ["", "", "Plain AI model", ci(s.strictbase.precision), ci(s.strictbase.recall), ci(s.strictbase.fully_found)]]),
      ...(syn ? [["Synthetic weeks (40, made up)", 40, "App false alarms", `${syn.weekFalse} of 40 (< ${pct(wilson(syn.weekFalse, 40).hi)})`, "", ""], ["", "", "Plain AI model false alarms", `${syn.weekBase} of 40`, "", ""]] : []),
    ]), "", `(strict view; the held-out row uses ${h.facts} facts for the app and ${hb.facts} for the plain AI model, the same facts. Dev is below, not in this table, because I built the mapping on it.)`, "");
  }
  for (const [stage] of SPLITS) L.push(blocks[stage].md);
  if (syn) L.push(syn.md);
  L.push("## What this does not show (read before quoting any number)", "",
    "- Every real case is a violation, so the real sets cannot measure false alarms. Only the synthetic set can, and it is made up by an AI from official text.",
    "- Only 9 real California cases. California claims come only from the California split and the synthetic California items.",
    "- The photo reader is NOT tested here. Every fact went in as typed text. Real photos add reading mistakes this file does not measure.",
    "- The plain AI model may have seen these public DOL releases in training; the app cannot have, because it uses rule text, not releases.",
    "- Labels are one AI's judgment of each DOL release, not a lawyer's. A human has not yet spot-checked them (5 held-out cases are queued for that).",
    "- The held-out set is only a few dozen real cases; facts in the same case are not independent, so the intervals are too narrow.",
    "- Paystubs assume no local minimum wage above the state's. The synthetic set uses California 2027 ($17.40) only.",
    "- Plain AI model answers come from a single run at the default temperature; run-to-run spread is unmeasured.",
    "- Not one number called \"accuracy\" is claimed anywhere.", "");
  L.push("## Disclosures", "",
    "- **Held-out sightings.** Before scoring I accidentally saw 3 held-out facts, with no results involved: held-out case whd20221004 (a Kansas fast-food case, printed from cases.json) and two California held-out facts (\"worked until 2 a.m.\", ages 14 and 17) in a build script. My California late-night phrase mapping was written after that, so it is not purely dev-derived. Logged in _coord/NEEDS-VEDHANTH.md.",
    "- **Input entry error on held-out.** Case whd20230316 has the state \"MD/WV\" (two states), which the app's state box rejects. Three facts from it never reached the rules, causing app misses of T_BAKING_COOKING, H_GT3_SCHOOL_DAY, H_GT18_SCHOOL_WEEK, H_GT8_NONSCHOOL_DAY and H_AFTER_7PM. That is my harness's input problem, not an engine verdict. Per the rule \"no changes after held-out\", the number stays as run; a corrected, clearly labelled non-frozen rerun is queued as a question.",
    "- **Mapping gaps found only after held-out (not fixed, per the rules).** \"Saturday or Sunday during the school year\", \"beyond 9 p.m.\", \"overnight\", \"golf carts\", \"when school was in session\" (read as during school hours), and facts without a season (checked in both seasons).",
    "- **Two engine behaviours seen on held-out (not fixed):** the Illinois 14–15 daily-hours rule adds school hours to work hours against 8; the Michigan under-16 school-week rule fires its 3-hour limit even on a Saturday. Both are listed for a later version.",
    "- Engine changes after dev: none (docs/proof/CHANGES.md).", "");
  const side = (s) => ({ facts: s.facts, tp: s.tp, fp: s.fp, fn: s.fn, precision: { k: s.precision.k, n: s.precision.n, lo: s.precision.lo, hi: s.precision.hi }, recall: { k: s.recall.k, n: s.recall.n, lo: s.recall.lo, hi: s.recall.hi } });
  const split = (b) => (b.sc ? { cases: b.caseN, app: side(b.sc.strictapp), base: side(b.sc.strictbase), appCovered: side(b.sc.coveredapp), baseCovered: side(b.sc.coveredbase) } : null);
  const summary = {
    note: "Written by scripts/score-proof.mjs report from docs/proof/runs/*. Do not edit by hand.",
    heldout: split(blocks.heldout), heldout_ca: split(blocks.heldout_ca), dev: split(blocks.dev),
    heldoutAgeNotStated: blocks.heldout.ans ? { n: blocks.heldout.ans.n, baselineGuessed: blocks.heldout.ans.baseline.guessed_violation } : null,
    heldoutInputErrorFacts: blocks.heldout.errFacts ?? 0,
    synthetic: syn ? { weeks: 40, appFalseAlarms: syn.weekFalse, baseFalseAlarms: syn.weekBase, upperBound: wilson(syn.weekFalse, 40).hi, stubsCorrect: 10, stubsCorrectFalseAlarms: syn.okFalse, underpaying: syn.nBad, minWageStrict: syn.strictMw, anyFinding: syn.anyF } : null,
    model: m.model, spent: spent,
  };
  return { md: L.join("\n") + "\n", summary };
}

export const buildReport = (args) => compute(args).md;
export const buildSummary = (args) => compute(args).summary;
