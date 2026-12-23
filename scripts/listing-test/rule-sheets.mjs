/**
 * Writes one rule sheet per (state, age) in the sample for the labellers: the official limits the app holds, with the words quoted from
 * the official page. It never runs the checker, so nothing here shows how the app would answer.
 * Usage: node scripts/listing-test/rule-sheets.mjs <data dir>
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
const root = new URL("../../", import.meta.url).pathname;
const jiti = createJiti(import.meta.url, { alias: { "@": root }, interopDefault: true });
const { allRulesFor } = await jiti.import(path.join(root, "lib/rules/live/engine.ts"));
const { listings } = JSON.parse(readFileSync("test-data/listing-test/sample.json", "utf8"));
const out = path.join(process.argv[2], "work", "rules");
const KEEP = ["outside_school_hours", "max_hours_day", "max_hours_week", "max_days_week", "time_window", "min_age", "exception", "banned_task", "allowed_task", "hazardous_task", "definition", "work_plus_school"];
mkdirSync(out, { recursive: true });
for (const key of new Set(listings.map((l) => `${l.state}_${l.age_band}`))) {
  const [state, band] = key.split("_");
  const age = band === "14-15" ? 14 : 16;
  const rules = allRulesFor(state).filter((r) => ageFits(r, age) && KEEP.includes(r.check.type));
  const lines = rules.map((r) => `- [${r.check.type}] ${r.id}\n  limit: ${JSON.stringify(r.check)}${Object.keys(r.when ?? {}).length ? ` when ${JSON.stringify(r.when)}` : ""}\n  official words: "${r.quote}" (${r.url})${r.note ? `\n  note: ${r.note}` : ""}`);
  writeFileSync(path.join(out, `${key}.md`), `# ${state}, age ${band}, school in session\n${rules.some((r) => r.id.startsWith(state)) ? "" : "No state rules on file for this state: only the federal rules below.\n"}\n${lines.join("\n")}\n`);
  console.log(key, rules.length, lines.join("").length);
}
function ageFits(r, age) {
  return !r.ages?.length || r.ages.includes(age);
}
