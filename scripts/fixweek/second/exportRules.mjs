// Writes the hour and night rules as plain words for the second checker's author: no `check` and no `when` field, so the machine form is not given away.
import fs from "node:fs";
import { load } from "../load.mjs";
const { allRulesFor } = await load("lib/rules/live/engine.ts");
const { STATE_CODES } = await load("lib/rules/data/rules.ts");
const KINDS = new Set(["max_hours_day", "max_hours_week", "max_days_week", "time_window", "outside_school_hours"]);
const rows = new Map();
for (const s of ["", ...STATE_CODES]) for (const r of allRulesFor(s)) {
  if (KINDS.has(r.check.type) && r.ages.some((a) => a >= 14 && a <= 17)) rows.set(r.id, { id: r.id, jurisdiction: r.jurisdiction, ages: r.ages, quote: r.quote, note: r.note, url: r.url, source_id: r.source_id });
}
fs.writeFileSync(new URL("./rules-as-words.json", import.meta.url), "[\n" + [...rows.values()].map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");
console.log(rows.size);
