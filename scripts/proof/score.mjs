// Scoring per PROOF.md section 6: per-code TP/FP/FN, micro P/R/F1 with Wilson intervals, strict vs audited,
// case-level "fully found", and the apart-scored "age not stated" facts. Pure functions over result rows.
import { wilson, prf } from "./stats.mjs";

export const LABELS = [
  "AGE_UNDER_14", "H_BEFORE_7AM", "H_AFTER_7PM", "H_AFTER_9PM", "H_DURING_SCHOOL", "H_GT3_SCHOOL_DAY", "H_GT18_SCHOOL_WEEK",
  "H_GT8_NONSCHOOL_DAY", "H_GT40_NONSCHOOL_WEEK", "T_FRYER", "T_BAKING_COOKING", "T_DOUGH_MIXER", "T_MEAT_SLICER",
  "T_TRASH_COMPACTOR", "T_DRIVING", "T_FORKLIFT", "T_ROOFING", "T_SAWMILL_WOOD", "T_POWER_MACHINERY", "T_MEAT_POULTRY",
  "T_FREEZER_COOLER", "T_BALER", "CA_H_NIGHT", "CA_NO_PERMIT", "CA_HAZ_JOB",
];

/** Codes the app declares it checks (docs/proof/COVERAGE.md). T_FRYER is can't-tell only, so it is NOT covered. */
export const COVERED = new Set([
  "H_BEFORE_7AM", "H_AFTER_7PM", "H_AFTER_9PM", "H_DURING_SCHOOL", "H_GT3_SCHOOL_DAY", "H_GT18_SCHOOL_WEEK",
  "H_GT8_NONSCHOOL_DAY", "H_GT40_NONSCHOOL_WEEK", "T_BAKING_COOKING", "T_MEAT_SLICER", "T_DOUGH_MIXER",
  "T_TRASH_COMPACTOR", "T_BALER", "T_DRIVING", "T_FORKLIFT", "T_POWER_MACHINERY", "T_FREEZER_COOLER", "CA_H_NIGHT",
]);

export const tagKey = (row, sys, code) => `${row.set}|${row.case_id}|${row.fact_idx}|${sys}|${code}`;

/** Codes a system named for one row, restricted to real label codes. */
export function predictedCodes(row, sys) {
  const raw = sys === "app" ? row.app.predicted : row.base.codes;
  return [...new Set(raw.filter((c) => LABELS.includes(c)))];
}

/** Rows that count in a view. `strict` = everything with a stated age; `covered` also drops under-14 facts. */
function rowsFor(rows, view) {
  const stated = rows.filter((r) => r.age_stated);
  return view === "covered" ? stated.filter((r) => r.app.status !== "under_14_not_enterable") : stated;
}

export function scoreSystem(rows, sys, view, tags = {}) {
  const used = rowsFor(rows, view);
  const keep = (c) => view !== "covered" || COVERED.has(c);
  let tp = 0, fp = 0, fn = 0;
  const perCode = {};
  const bump = (code, key) => {
    perCode[code] ??= { tp: 0, fp: 0, fn: 0, labelled_facts: 0 };
    perCode[code][key] += 1;
  };
  const misses = [];
  const falseAlarms = [];
  const caseHits = new Map();
  for (const row of used) {
    const labels = row.labels.filter(keep);
    const pred = predictedCodes(row, sys).filter(keep);
    for (const c of labels) {
      bump(c, "labelled_facts");
      if (pred.includes(c)) {
        tp++;
        bump(c, "tp");
      } else {
        fn++;
        bump(c, "fn");
        misses.push({ row, code: c });
      }
      const h = caseHits.get(row.case_id) ?? { found: 0, total: 0 };
      h.total += 1;
      h.found += pred.includes(c) ? 1 : 0;
      caseHits.set(row.case_id, h);
    }
    for (const c of pred) {
      if (labels.includes(c)) continue;
      fp++;
      bump(c, "fp");
      const t = tags[tagKey(row, sys, c)] ?? null;
      falseAlarms.push({ row, code: c, tag: t?.tag ?? null, why: t?.why ?? null });
    }
  }
  const fpA = falseAlarms.filter((f) => f.tag === "a").length; // "follows logically from the stated facts"
  const cases = [...caseHits.values()];
  return {
    sys, view, facts: used.length, ...prf(tp, fp, fn),
    audited: { fp_wrong: fp - fpA, fp_logical: fpA, precision: wilson(tp, tp + fp - fpA) },
    perCode, misses, falseAlarms,
    fully_found: wilson(cases.filter((c) => c.found === c.total).length, cases.length),
    cases_n: cases.length,
  };
}

/** Rows with the age not stated. The app cannot run without an age; the baseline either asks/says can't tell or guesses. */
export function scoreAgeNotStated(rows) {
  const rs = rows.filter((r) => !r.age_stated);
  const base = rs.map((r) => {
    const guessed = r.base.codes.some((c) => LABELS.includes(c));
    return guessed ? "guessed_violation" : r.base.cant_tell ? "cant_tell_or_asked" : r.base.ok ? "none" : "no_answer";
  });
  const count = (k) => base.filter((x) => x === k).length;
  return {
    n: rs.length,
    app_cant_tell: rs.length,
    baseline: { guessed_violation: count("guessed_violation"), cant_tell_or_asked: count("cant_tell_or_asked"), none: count("none"), no_answer: count("no_answer") },
    rows: rs,
  };
}

/** Per-case hits, so app and baseline can be compared case by case (paired counts for McNemar). */
export function caseFound(rows, sys, view) {
  const out = new Map();
  const keep = (c) => view !== "covered" || COVERED.has(c);
  for (const row of rowsFor(rows, view)) {
    const pred = predictedCodes(row, sys);
    for (const c of row.labels.filter(keep)) {
      const h = out.get(row.case_id) ?? true;
      out.set(row.case_id, h && pred.includes(c));
    }
  }
  return out;
}
