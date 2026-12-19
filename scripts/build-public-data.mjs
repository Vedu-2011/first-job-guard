// Copies jg3's U.S. DOL enforcement outputs into small JSON files the app can load.
// Source: ~/Hackathons/_data/cosmo/data/out (see its NUMBERS.md). Run: node scripts/build-public-data.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const SRC = process.env.FJG_DATA_SRC ?? join(homedir(), "Hackathons/_data/cosmo/data/out");
const OUT = join(process.cwd(), "public/data");
const TOP_COUNTIES = 15;
const TOP_INDUSTRIES = 8;

if (!existsSync(SRC)) {
  console.error(`No data folder at ${SRC}. Set FJG_DATA_SRC.`);
  process.exit(1);
}
mkdirSync(join(OUT, "counties"), { recursive: true });

const numbers = JSON.parse(readFileSync(join(SRC, "numbers.json"), "utf8"));
writeFileSync(join(OUT, "numbers.json"), JSON.stringify(numbers, null, 1));

const [head, ...rows] = readFileSync(join(SRC, "state_cl.csv"), "utf8").trim().split("\n");
const cols = head.split(",");
const states = rows.map((r) => {
  const v = r.split(",");
  const o = Object.fromEntries(cols.map((c, i) => [c, v[i]]));
  return { state: o.state, cases: Number(o.cases), minors: Number(o.minors), latest_fy: Number(o.latest_fy) };
}).filter((s) => /^[A-Z]{2}$/.test(s.state));
writeFileSync(join(OUT, "states.json"), JSON.stringify(states));

const industries = JSON.parse(readFileSync(join(SRC, "industry_cl.json"), "utf8"))
  .sort((a, b) => b.minors - a.minors)
  .slice(0, TOP_INDUSTRIES)
  .map(({ industry, cases, minors }) => ({ industry, cases, minors }));
writeFileSync(join(OUT, "industries.json"), JSON.stringify(industries));

const counties = JSON.parse(readFileSync(join(SRC, "county_cl.json"), "utf8"));
const byState = new Map();
for (const c of counties) {
  if (!/^[A-Z]{2}$/.test(c.state)) continue;
  if (!byState.has(c.state)) byState.set(c.state, []);
  byState.get(c.state).push({ county: c.county, cases: c.cases, minors: c.minors, latest_fy: c.latest_fy, top: c.top_industries?.[0]?.industry ?? null });
}
for (const [st, list] of byState) {
  list.sort((a, b) => b.cases - a.cases);
  writeFileSync(join(OUT, "counties", `${st}.json`), JSON.stringify(list.slice(0, TOP_COUNTIES)));
}
console.log(`numbers, ${states.length} states, ${industries.length} industries, ${byState.size} county files → public/data`);
