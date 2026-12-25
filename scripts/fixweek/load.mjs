// Loads the app's TypeScript and the made-up weeks from plain Node.
import fs from "node:fs";
import path from "node:path";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";
import { REPO_ROOT } from "../proof/engine.mjs";

const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });
export const load = (file) => jiti.import(path.join(REPO_ROOT, file));
export const DIR = path.join(REPO_ROOT, "docs/proof/fixweek");
export const weeksOf = (split) => JSON.parse(fs.readFileSync(path.join(DIR, "weeks", `${split}.json`), "utf8"));
export const writeJson = (file, x) => fs.writeFileSync(path.join(DIR, file), JSON.stringify(x, null, 1) + "\n");
export const writeRows = (file, rows) => fs.writeFileSync(path.join(DIR, file), "[\n" + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");

/** What the judge needs to know about a made-up week. Tests use the exact age, not the band. */
export const judgeInput = (w) => ({
  profile: { age_band: w.age < 16 ? "14-15" : "16-17", state: w.state, school_in_session: w.school_in_session },
  ages: [w.age], states: [w.state], week_start: w.week_start, known: w.shifts, all: w.shifts,
});
