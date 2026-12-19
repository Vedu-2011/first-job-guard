// Copies jg3's U.S. DOL enforcement outputs into small JSON files the app can load.
// Source: ~/Hackathons/_data/cosmo/data/out (see its NUMBERS.md). Run: node scripts/build-public-data.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SRC = process.env.FJG_DATA_SRC ?? join(homedir(), "Hackathons/_data/cosmo/data/out");
const OUT = join(process.cwd(), "public/data");
const TOP_INDUSTRIES = 8;

if (!existsSync(SRC)) {
  console.error(`No data folder at ${SRC}. Set FJG_DATA_SRC.`);
  process.exit(1);
}
mkdirSync(OUT, { recursive: true });

const numbers = JSON.parse(readFileSync(join(SRC, "numbers.json"), "utf8"));
writeFileSync(join(OUT, "numbers.json"), JSON.stringify(numbers, null, 1));

const industries = JSON.parse(readFileSync(join(SRC, "industry_cl.json"), "utf8"))
  .sort((a, b) => b.minors - a.minors)
  .slice(0, TOP_INDUSTRIES)
  .map(({ industry, cases, minors }) => ({ industry, cases, minors }));
writeFileSync(join(OUT, "industries.json"), JSON.stringify(industries));


// ---- near-me (jg3): per-state county tables + California ZIP -> county ----
const NEAR_SRC = process.env.FJG_NEAR_SRC ?? join(homedir(), "Hackathons/_data/cosmo/data/near-me");
if (!existsSync(NEAR_SRC)) {
  console.error(`No near-me folder at ${NEAR_SRC}. Set FJG_NEAR_SRC.`);
  process.exit(1);
}
const NEAR_OUT = join(OUT, "near-me");
mkdirSync(join(NEAR_OUT, "by-state"), { recursive: true });
const index = JSON.parse(readFileSync(join(NEAR_SRC, "index.json"), "utf8"));
const states = [];
for (const f of readdirSync(join(NEAR_SRC, "by-state")).filter((x) => x.endsWith(".json")).sort()) {
  const code = f.replace(".json", "");
  const rows = JSON.parse(readFileSync(join(NEAR_SRC, "by-state", f), "utf8"));
  writeFileSync(join(NEAR_OUT, "by-state", f), JSON.stringify(rows));
  states.push({
    state: code,
    cases: rows.reduce((n, c) => n + c.cases, 0),
    minors: rows.reduce((n, c) => n + c.minors, 0),
    latest_fy: Math.max(...rows.map((c) => c.latest_fy)),
  });
}
writeFileSync(join(NEAR_OUT, "index.json"), JSON.stringify({ source: index.source, data_file_date: index.data_file_date, states }));
// 12 small CA counties have no case rows in the DOL file; keep their names (Census FIPS) so a ZIP there still says which county it is.
const CA_QUIET = { "06003": "Alpine", "06009": "Calaveras", "06015": "Del Norte", "06035": "Lassen", "06043": "Mariposa", "06049": "Modoc",
  "06051": "Mono", "06063": "Plumas", "06091": "Sierra", "06105": "Trinity", "06109": "Tuolumne", "06115": "Yuba" };
const zipFile = JSON.parse(readFileSync(join(NEAR_SRC, "zip-county-CA.json"), "utf8"));
writeFileSync(join(NEAR_OUT, "zip-county-CA.json"), JSON.stringify({ ...zipFile, names: Object.fromEntries(Object.entries(CA_QUIET).map(([k, v]) => [k, `${v} County`])) }));
console.log(`numbers, ${industries.length} industries, ${states.length} near-me state files → public/data`);
