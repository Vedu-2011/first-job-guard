// Copies jg2's rule tables (read-only source) into the app. Re-run any time: npm run sync:rules
// Source: ~/Hackathons/_data/cosmo/rules  (ts/* -> lib/rules/data/, fixtures/* -> tests/fixtures/rules/)
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SRC = process.env.FJG_RULES_SRC ?? join(homedir(), "Hackathons/_data/cosmo/rules");
const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const copies = [
  [join(SRC, "ts"), join(ROOT, "lib/rules/data"), (f) => f !== "tsconfig.example.json"],
  [join(SRC, "fixtures"), join(ROOT, "tests/fixtures/rules"), (f) => f.endsWith(".json")],
];
let n = 0;
for (const [from, to, keep] of copies) {
  mkdirSync(to, { recursive: true });
  for (const f of readdirSync(from).filter(keep)) {
    copyFileSync(join(from, f), join(to, f));
    n += 1;
  }
}
// Plain-text limits + the exact disclaimer, so the app and the tests read one copy.
copyFileSync(join(SRC, "LIMITS.md"), join(ROOT, "docs/RULES-LIMITS.md"));
writeFileSync(join(ROOT, "lib/rules/data/SYNCED.txt"), `Synced from ${SRC} by scripts/sync-rules.mjs. Do not edit these files by hand.\n`);
console.log(`synced ${n} files + docs/RULES-LIMITS.md`);
