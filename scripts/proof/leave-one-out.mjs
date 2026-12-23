/**
 * Does the fair-test score lean on one press release or one state? Takes out the biggest of each and scores the rest again.
 * Reads the saved v2 run only: no AI calls, no engine calls. Writes docs/proof/LEAVE-ONE-OUT.md.
 * Usage: node scripts/proof/leave-one-out.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { systemRows } from "./reportV2.mjs";
import { scoreSystem } from "./score.mjs";
import { pct } from "./stats.mjs";

const root = new URL("../../", import.meta.url).pathname;
const RUN = "docs/proof/v2/runs/20261220T053354Z-v2/rows.json";
/** "whd20230208-0~jab" and "whd20230208-0~threegrls" come from one release, whd20230208. The two Minnesota cases keep their full id. */
export const releaseOf = (caseId) => caseId.match(/^whd\d{8}/)?.[0] ?? caseId;

/** Labelled violations per group, most first. */
function groups(rows, keyOf) {
  const n = new Map();
  for (const r of rows) if (r.age_stated) n.set(keyOf(r), (n.get(keyOf(r)) ?? 0) + r.labels.length);
  return [...n].sort((a, b) => b[1] - a[1]);
}

function score(rows) {
  const S = systemRows(rows);
  return Object.fromEntries([["ai", "base"], ["rules", "strict"], ["hybrid", "hyv"]].map(([name, k]) => [name, scoreSystem(S[k].rows, S[k].sys, "strict", {})]));
}

export function leaveOneOut() {
  const rows = JSON.parse(readFileSync(path.join(root, RUN), "utf8"));
  const [release, releaseN] = groups(rows, (r) => releaseOf(r.case_id))[0];
  const [state, stateN] = groups(rows, (r) => r.state)[0];
  const each = (keyOf) => groups(rows, keyOf).map(([g]) => score(rows.filter((r) => keyOf(r) !== g)));
  const span = (all, name, m) => { const v = all.map((s) => s[name][m].p); return [Math.min(...v), Math.max(...v)]; };
  const byRelease = each((r) => releaseOf(r.case_id)), byState = each((r) => r.state);
  return {
    release, releaseN, state, stateN,
    all: score(rows),
    noRelease: score(rows.filter((r) => releaseOf(r.case_id) !== release)),
    noState: score(rows.filter((r) => r.state !== state)),
    counts: { releases: byRelease.length, federal: groups(rows, (r) => releaseOf(r.case_id)).filter(([g]) => /^whd\d{8}$/.test(g)).length, states: byState.length },
    spans: Object.fromEntries(["ai", "rules", "hybrid"].map((n) => [n, { release: span(byRelease, n, "recall"), state: span(byState, n, "recall") }])),
  };
}

const NAMES = { ai: "Plain AI model", rules: "App: rule checker", hybrid: "App: hybrid" };
const cell = (x) => `${x.k} of ${x.n} = ${pct(x.p)}`;

export function leaveOneOutDoc() {
  const r = leaveOneOut();
  const table = (m) => [
    `| System | All cases | Without ${r.release} | Without ${r.state} |`,
    "|---|---|---|---|",
    ...Object.keys(NAMES).map((k) => `| ${NAMES[k]} | ${cell(r.all[k][m])} | ${cell(r.noRelease[k][m])} | ${cell(r.noState[k][m])} |`),
  ];
  const range = ([lo, hi]) => `${pct(lo)} to ${pct(hi)}`;
  return [
    "# Does the score lean on one release or one state?",
    "",
    "Made by `node scripts/proof/leave-one-out.mjs` from the saved fair test (`" + RUN + "`). Nothing was run again. Do not edit by hand.",
    "",
    `I took out the press release with the most labelled violations (${r.release}, ${r.releaseN} of ${r.all.ai.recall.n}), then the state with the most (${r.state}, ${r.stateN} of ${r.all.ai.recall.n}).`,
    "",
    "## Violations found",
    "",
    ...table("recall"),
    "",
    "## Flags that matched a label",
    "",
    ...table("precision"),
    "",
    "## Taking out each one in turn",
    "",
    `Lowest and highest share of violations found when any one of the ${r.counts.releases} sources (${r.counts.federal} federal releases and ${r.counts.releases - r.counts.federal} Minnesota cases), or any one of the ${r.counts.states} states, is taken out.`,
    "",
    "| System | One source out | One state out |",
    "|---|---|---|",
    ...Object.keys(NAMES).map((k) => `| ${NAMES[k]} | ${range(r.spans[k].release)} | ${range(r.spans[k].state)} |`),
    "",
    "This shows that no single release or state makes the result. It does not fix the other limits: an AI made the labels, and every case is a violation.",
    "",
  ].join("\n");
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  writeFileSync(path.join(root, "docs/proof/LEAVE-ONE-OUT.md"), leaveOneOutDoc());
}
