// v3 counting rules (docs/proof/v3/PRE-RUN.md), as pure functions. No files, no network.
import { parseAge2, findingCode2 } from "./mapping2.mjs";
import { LABELS, scoreSystem, caseFound } from "./score.mjs";
import { wilson, mcnemarExact } from "./stats.mjs";

const TASK_CODES = LABELS.filter((c) => c.startsWith("T_"));

/** The app's age bands for a fact's age text. "12 and 15" names two ages; "children"/"minors" name none. */
export function bandsFor(ageText) {
  const two = String(ageText).trim().match(/^(\d{1,2})\s+and\s+(\d{1,2})$/i);
  if (!two) return parseAge2(ageText).bands;
  return [...new Set([two[1], two[2]].flatMap((a) => parseAge2(a).bands))];
}

/** Engine finding -> label code. A task finding takes the labelled family if it matches, else the first match. */
export function codeFor(f, labels) {
  if (f.evidence?.kind !== "task") return findingCode2(f, null);
  const hits = TASK_CODES.filter((c) => findingCode2(f, c));
  return hits.find((c) => labels.includes(c)) ?? hits[0] ?? null;
}

/**
 * One fact or week in story mode. `reads` = one per age band: { nothing, unreadable, result } where result is
 * verifyStory's output. "May break" = exactly what the screen shows: verified + found by code.
 */
export function appOutcome(reads, labels = []) {
  const predicted = new Set();
  const outside = new Set();
  const rules = new Set();
  let cantTellFinding = false;
  let asks = 0;
  for (const r of reads) {
    if (!r.result) continue;
    asks += r.result.ask.length;
    for (const f of [...r.result.verified, ...r.result.codeFound]) {
      if (f.verdict === "cant_tell") cantTellFinding = true;
      if (f.verdict !== "may_break") continue;
      rules.add(f.rule_id);
      const code = codeFor(f, labels);
      if (code) predicted.add(code);
      else outside.add(f.rule_id);
    }
  }
  const flagged = rules.size > 0;
  const noAnswer = reads.length > 0 && reads.every((r) => r.unreadable || r.nothing);
  return {
    predicted: [...predicted],
    outside: [...outside],
    rules: [...rules],
    flagged,
    cant_tell: !flagged && (cantTellFinding || asks > 0 || noAnswer),
    asked: !flagged && (cantTellFinding || asks > 0),
    no_answer: noAnswer,
    asks,
  };
}

/** One plain-AI answer ({ ok, codes } from parseCodes). Any code other than CANT_TELL / NONE is "may break". */
export function baseOutcome(parsed) {
  const named = parsed.codes.filter((c) => c !== "CANT_TELL" && c !== "NONE");
  return {
    codes: named,
    flagged: named.length > 0,
    cant_tell: named.length === 0 && (!parsed.ok || parsed.codes.includes("CANT_TELL")),
    no_answer: !parsed.ok,
  };
}

/** A legal week on the Shifts screen: one typed entry per day, the unpaid gap typed as the break. */
export function shiftEntries(week) {
  const min = (iso) => Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
  return week.days.filter((d) => d.shifts.length).map((d) => {
    const gap = d.shifts.slice(1).reduce((n, s, i) => n + (min(s.start) - min(d.shifts[i].end)), 0);
    return {
      date: d.date, start: d.shifts[0].start.slice(11, 16), end: d.shifts.at(-1).end.slice(11, 16),
      tasks: week.tasks, school_day: d.school_day, ...(gap > 0 ? { break_min: gap } : {}),
    };
  });
}

export const bandOfAge = (age) => (age <= 15 ? "14-15" : "16-17");

/** The verdict the Shifts screen shows for the week. */
export function shiftsOutcome(result) {
  const all = [...result.findings, ...(result.notes ?? [])];
  const rules = [...new Set(all.filter((f) => f.verdict === "may_break").map((f) => f.rule_id))];
  const flagged = result.verdict === "may_break" || rules.length > 0; // anything the screen marks red
  return { rules, flagged, cant_tell: !flagged && result.verdict === "cant_tell", no_answer: false };
}

const rate = (list, key) => wilson(list.filter((x) => x[key]).length, list.length);
export const weekRates = (outcomes) => ({
  false_alarms: rate(outcomes, "flagged"),
  cant_tell: rate(outcomes, "cant_tell"),
  no_answer: rate(outcomes, "no_answer"),
});

/** Exact McNemar on two paired yes/no lists (same weeks, same order). */
export function paired(a, b) {
  const onlyA = a.filter((x, i) => x && !b[i]).length;
  const onlyB = b.filter((x, i) => x && !a[i]).length;
  return { only_first: onlyA, only_second: onlyB, p: mcnemarExact(onlyA, onlyB) };
}

const apart = (x, y) => x.lo > y.hi || y.lo > x.hi;
/** "a beats o": precision and recall both at least as high, and at least one interval does not overlap. */
export const beats = (a, o) =>
  a.precision.p >= o.precision.p && a.recall.p >= o.recall.p && (apart(a.precision, o.precision) || apart(a.recall, o.recall));

/**
 * Everything the report states. facts: [{ case_id, fact_idx, labels, age_stated, app, base }] (app/base = outcomes).
 * weeks: [{ id, story, typed, base }].
 */
export function summarize(facts, weeks) {
  const rows = facts.map((f) => ({
    ...f, set: "v3",
    app: { ...f.app, status: "ran", predicted: f.app?.predicted ?? [] },
    base: { ...f.base, codes: f.base.codes },
  }));
  const stated = rows.filter((r) => r.age_stated);
  const notStated = rows.filter((r) => !r.age_stated);
  const system = (sys) => {
    const s = scoreSystem(rows, sys, "strict");
    const own = stated.map((r) => r[sys]);
    return {
      found: s.recall, precision: s.precision, tp: s.tp, fp: s.fp, fn: s.fn, fully_found_cases: s.fully_found,
      cant_tell: rate(own, "cant_tell"), no_answer: rate(own, "no_answer"), per_code: s.perCode,
    };
  };
  const app = system("app");
  const base = system("base");
  const hitA = caseFound(rows, "app", "strict");
  const hitB = caseFound(rows, "base", "strict");
  const ids = [...hitA.keys()];
  const appScore = { precision: app.precision, recall: app.found };
  const baseScore = { precision: base.precision, recall: base.found };
  const col = (key) => weeks.map((w) => w[key]);
  return {
    facts: {
      total: rows.length, age_stated: stated.length, labelled: stated.filter((r) => r.labels.length).length,
      app, base,
      app_beats_base: beats(appScore, baseScore), base_beats_app: beats(baseScore, appScore),
      cases_fully_found_paired: paired(ids.map((i) => hitA.get(i)), ids.map((i) => hitB.get(i))),
      age_not_stated: {
        n: notStated.length,
        base_named_a_rule: notStated.filter((r) => r.base.flagged).length,
        base_cant_tell: notStated.filter((r) => r.base.cant_tell).length,
      },
    },
    weeks: {
      n: weeks.length,
      story: weekRates(col("story")),
      typed: weekRates(col("typed")),
      base: weekRates(col("base")),
      story_vs_base: paired(col("story").map((x) => x.flagged), col("base").map((x) => x.flagged)),
      typed_vs_base: paired(col("typed").map((x) => x.flagged), col("base").map((x) => x.flagged)),
    },
  };
}
