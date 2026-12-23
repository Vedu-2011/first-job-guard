/**
 * Runs the extension's listing checker (lib/listing, no AI) once on the 50 saved listings and scores it by the rules in
 * test-data/listing-test/README.md, which were written before the labels and before this run.
 * Usage: node scripts/listing-test/run.mjs <folder with L01.txt ... L50.txt>   (runs the checker, saves results.json, never overwrites it)
 *        node scripts/listing-test/run.mjs --score                              (scores the saved results again)
 *        node scripts/listing-test/run.mjs --what-if <folder>   (AFTER the run, not the score: same checker, with the apply form's
 *                                                                "Google Drive" button words taken out; saved in what-if.json)
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
import { fmtCI, wilson } from "../proof/stats.mjs";

const root = new URL("../../", import.meta.url).pathname;
const DIR = path.join(root, "test-data/listing-test");
const OUT = path.join(DIR, "results.json");
const read = (f) => JSON.parse(readFileSync(path.join(DIR, f), "utf8"));

/** Why the checker flagged a listing: the duties it named, and "hours" for shift times or weekly hours. */
export function checkerReasons(items) {
  const out = new Set();
  for (const i of items) {
    if (i.verdict !== "may_break") continue;
    if (i.topic === "time" || i.topic === "week") out.add("hours");
    for (const t of i.tasks ?? []) out.add(t);
  }
  return [...out].sort();
}
export const keyReasons = (l) => [...l.limited_duties.map((d) => d.code), ...(l.hours_problem ? ["hours"] : [])];

/** right | wrong | cant_tell | agrees (nobody can tell) */
export function scoreOne(label, verdict, reasons) {
  if (label.verdict === "cant_tell") return verdict === "cant_tell" ? "agrees" : "wrong";
  if (verdict === "cant_tell") return "cant_tell";
  if (verdict !== label.verdict) return "wrong";
  if (verdict === "may_break" && !keyReasons(label).some((r) => reasons.includes(r))) return "wrong";
  return "right";
}

async function runChecker(dir, edit = (s) => s) {
  const jiti = createJiti(import.meta.url, { alias: { "@": root }, interopDefault: true });
  const { readListing } = await jiti.import(path.join(root, "lib/listing/read.ts"));
  const { checkListing } = await jiti.import(path.join(root, "lib/listing/check.ts"));
  return read("sample.json").listings.map((l) => {
    const text = readFileSync(path.join(dir, `${l.id}.txt`), "utf8");
    if (createHash("sha256").update(text).digest("hex") !== l.sha256) throw new Error(`${l.id}: the saved text is not the one in sample.json`);
    const facts = readListing(edit(text));
    const res = checkListing(facts, { age_band: l.age_band, state: l.state, school_in_session: l.school_in_session });
    return {
      id: l.id, verdict: res.verdict, reasons: checkerReasons(res.items),
      items: res.items.map(({ rule_id, verdict, topic, tasks, range, fact }) => ({ rule_id, verdict, topic, tasks, range, fact })),
      facts,
    };
  });
}

function report(results) {
  const labels = Object.fromEntries(read("labels.json").labels.map((l) => [l.id, l]));
  const kinds = Object.fromEntries(read("sample.json").listings.map((l) => [l.id, l]));
  const rows = results.map((r) => ({ ...r, key: labels[r.id], meta: kinds[r.id], score: scoreOne(labels[r.id], r.verdict, r.reasons) }));
  const count = (rs, s) => rs.filter((r) => r.score === s).length;
  const line = (name, rs, scores) => console.log(`${name} (${rs.length}): ` + scores.map((s) => `${s} ${fmtCI(wilson(count(rs, s), rs.length))}`).join(" · "));
  const by = (v) => rows.filter((r) => r.key.verdict === v);
  const known = rows.filter((r) => r.key.verdict !== "cant_tell");
  line("listings with a clear answer", known, ["right", "wrong", "cant_tell"]);
  line("  key may_break", by("may_break"), ["right", "wrong", "cant_tell"]);
  line("  key ok", by("ok"), ["right", "wrong", "cant_tell"]);
  line("key cant_tell", by("cant_tell"), ["agrees", "wrong"]);
  for (const a of ["14-15", "16-17"]) line(`  clear answer, age ${a}`, known.filter((r) => r.meta.age_band === a), ["right", "wrong", "cant_tell"]);
  const caught = by("may_break").filter((r) => r.score === "right").length;
  const flags = rows.filter((r) => r.verdict === "may_break");
  console.log("catches:", fmtCI(wilson(caught, by("may_break").length)), "· real flags:", fmtCI(wilson(caught, flags.length)));
  for (const r of rows) if (r.score !== "right" && r.score !== "agrees") {
    console.log(`${r.id} ${r.meta.state} ${r.meta.age_band} key ${r.key.verdict} [${keyReasons(r.key)}] checker ${r.verdict} [${r.reasons}] → ${r.score} | ${r.items.map((i) => `${i.verdict}:${i.topic}${i.tasks ? "(" + i.tasks + ")" : ""}${i.range ? " " + i.range : ""}`).join("; ")}`);
  }
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const arg = process.argv[2];
  if (arg === "--what-if") {
    const results = await runChecker(process.argv[3], (s) => s.replace(/Google Drive/g, " "));
    writeFileSync(path.join(DIR, "what-if.json"), JSON.stringify({ note: "Made after the real run. Not the score.", results }, null, 1) + "\n");
    report(results);
    process.exit(0);
  }
  if (arg && arg !== "--score") {
    if (existsSync(OUT)) throw new Error("results.json is already there. One run, no reruns: use --score.");
    writeFileSync(OUT, JSON.stringify({ run: "2026-12-23", checker_commit: process.env.CHECKER_COMMIT ?? null, results: await runChecker(arg) }, null, 1) + "\n");
  }
  report(read("results.json").results);
}
