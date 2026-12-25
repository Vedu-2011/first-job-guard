// Makes the practice and test weeks for "Fix my week". All made up: no real person, job or schedule.
// Usage: node scripts/fixweek/makeWeeks.mjs [--check]   (--check only compares with the saved hashes)
// The shapes are the sets of hour and night labels seen in the DOL case list (names and places are not used).
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { REPO_ROOT } from "../proof/engine.mjs";
import { createJiti } from "../../node_modules/jiti/lib/jiti.mjs";

const SEED = 20261225;
const OUT = path.join(REPO_ROOT, "docs/proof/fixweek/weeks");
const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });
const { STATE_CODES } = await jiti.import(REPO_ROOT + "/lib/rules/data/rules.ts");
const { evaluateShifts } = await jiti.import(REPO_ROOT + "/lib/rules/live/engine.ts");
const { engineInput, groupByWeek } = await jiti.import(REPO_ROOT + "/lib/rules/live/adapt.ts");

// L7 = after 7 PM, L9 = after 9 PM, D3 = over 3 h on a school day, W18 = over 18 h in a school week, D8 = over 8 h on a day off,
// E7 = before 7 AM, SCH = during school, W40 = over 40 h in a week with no school. The number is how many cases had that set.
const SHAPES = [
  [["L7", "L9", "W18", "D3", "D8"], 6], [["L7", "L9", "D3"], 3], [["L7", "W18", "D3"], 2], [["L7"], 2], [["L9"], 3],
  [["E7", "W40", "D8"], 1], [["SCH"], 1], [["L7", "SCH", "D3"], 1], [["L9", "W18", "D3", "D8"], 1], [["L7", "L9", "E7", "W18", "D3", "D8"], 1],
  [["L7", "L9", "E7", "SCH", "W18", "D3", "D8"], 1], [["L7", "D3"], 1], [["L7", "L9", "W18", "D8"], 1], [["L7", "W18"], 1], [["W18", "D3"], 1],
  [["D8"], 1], [["L7", "D3", "D8"], 1], [["L7", "W18", "D8"], 1], [["E7"], 1], [["L7", "L9"], 1],
];
const POOL = SHAPES.flatMap(([s, n]) => Array(n).fill(s));
const SCHOOL_WEEKS = ["2027-01-11", "2027-02-08", "2027-03-01", "2027-04-12", "2027-05-03", "2027-09-20", "2027-10-04", "2027-11-08"];
const SUMMER_WEEKS = ["2027-06-21", "2027-07-12", "2027-08-02"];
const HOUR_KINDS = new Set(["daily_hours", "weekly_hours", "days_week", "time_window", "school_hours"]);
const TASKS = ["cashier", "stocking", "cleaning", "food_prep_cold"];

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clock = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);

function draw(r, shape, age, week, school) {
  const int = (lo, hi, step = 15) => lo + Math.floor(r() * ((hi - lo) / step + 1)) * step; // minutes, both ends included
  const pick = (xs) => xs[Math.floor(r() * xs.length)];
  const older = age >= 16;
  const has = (x) => shape.includes(x);
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => [r(), d]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const weekdays = days.filter((d) => d < 5);
  const weekend = days.filter((d) => d >= 5);
  const plan = new Map(); // day -> [start, end]
  const put = (d, a, len) => { if (d !== undefined && !plan.has(d)) plan.set(d, [a, a + len]); };
  if (has("L9")) put(weekdays[0], int(960, 1080), int(older ? 360 : 270, older ? 540 : 420));
  if (has("L7") && !has("L9")) put(weekdays[0], int(930, 1020), int(older ? 390 : 195, older ? 510 : 300));
  if (has("D3")) put(weekdays[1], int(900, 990), int(older ? 300 : 210, older ? 480 : 330));
  if (has("SCH")) put(weekdays[2], int(600, 840), int(120, 300));
  if (has("D8")) put(weekend[0], int(480, 660), int(older ? 540 : 510, older ? 720 : 660));
  if (has("E7")) put(weekend[1] ?? weekdays[3], int(285, 405), int(180, 360));
  const want = has("W40") ? int(5, 7, 1) : has("W18") ? int(4, older ? 7 : 6, 1) : int(2, 4, 1);
  for (const d of days) {
    if (plan.size >= want) break;
    if (has("W40")) put(d, int(420, 600), int(older ? 480 : 420, 600));
    else if (d < 5 && school) put(d, int(915, 990), int(120, older ? 300 : 210));
    else put(d, int(540, 780), int(180, older ? 480 : 420));
  }
  const odd = r() < 0.15; // some real schedules are not on a quarter hour
  return [...plan].sort((x, y) => x[0] - y[0]).map(([d, [a, b]], i) => {
    const s = { id: `s${i + 1}`, date: addDays(week, d), start: clock(a), end: clock(odd ? b - 5 : b), tasks: [pick(TASKS)] };
    return b - a >= 300 ? { ...s, break_min: 30 } : s; // a typed 30-minute break on longer shifts
  });
}

function breaksHours(state, age, school, shifts) {
  const profile = { age_band: age < 16 ? "14-15" : "16-17", state, school_in_session: school };
  const wk = groupByWeek(shifts)[0];
  return evaluateShifts(engineInput(wk, profile, age, "1900-01-01")).hits.some((h) => h.severity === "may_break_rule" && HOUR_KINDS.has(h.kind));
}

function make(split, n, seed) {
  const r = rng(seed);
  const states = STATE_CODES.map((s) => [r(), s]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const out = [];
  for (let i = 0; i < n; i++) {
    const state = states[i % states.length];
    // Ages go round 14, 15, 16, 17, and shift by one after every pass over the states, so each state meets each age.
    let age = 14 + ((i + Math.floor(i / states.length)) % 4);
    const school = r() < 0.75;
    const week = school ? SCHOOL_WEEKS[Math.floor(r() * SCHOOL_WEEKS.length)] : SUMMER_WEEKS[Math.floor(r() * SUMMER_WEEKS.length)];
    let shifts = null;
    let shape = null;
    for (let tries = 0; !shifts; tries++) {
      if (tries === 150) age = age % 2 ? 15 : 14; // no hour rule to break at 16-17 in this state: use the younger age
      if (tries > 400) throw new Error(`no week for ${state} ${age}`);
      shape = POOL[Math.floor(r() * POOL.length)];
      if (school === shape.includes("W40")) continue;
      const s = draw(r, shape, age, week, school);
      if (breaksHours(state, age, school, s)) shifts = s;
    }
    out.push({ id: `${split}-${String(i + 1).padStart(3, "0")}`, made_up: true, state, age, week_start: week, school_in_session: school, shape, shifts });
  }
  return out;
}

const sha = (s) => createHash("sha256").update(s).digest("hex");
const text = (weeks) => "[\n" + weeks.map((w) => JSON.stringify(w)).join(",\n") + "\n]\n";
const files = { "practice.json": text(make("practice", 100, SEED)), "test.json": text(make("test", 300, SEED + 1)) };
const maker = sha(fs.readFileSync(new URL(import.meta.url), "utf8"));
const hashes = { note: "Made-up weeks. The test file is not opened by a person or an AI until the one scored run.", seed: SEED, maker, ...Object.fromEntries(Object.entries(files).map(([k, v]) => [k, sha(v)])) };
if (process.argv.includes("--check")) {
  const saved = JSON.parse(fs.readFileSync(path.join(OUT, "HASHES.json"), "utf8"));
  const bad = Object.keys(files).filter((k) => saved[k] !== hashes[k] || sha(fs.readFileSync(path.join(OUT, k), "utf8")) !== saved[k]);
  console.log(bad.length ? `CHANGED: ${bad.join(", ")}` : "weeks match the saved hashes");
  process.exit(bad.length ? 1 : 0);
}
if (fs.existsSync(path.join(OUT, "HASHES.json"))) throw new Error("weeks already made; use --check");
fs.mkdirSync(OUT, { recursive: true });
for (const [k, v] of Object.entries(files)) fs.writeFileSync(path.join(OUT, k), v);
fs.writeFileSync(path.join(OUT, "HASHES.json"), JSON.stringify(hashes, null, 1) + "\n");
console.log(hashes);
