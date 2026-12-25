// Step 6: is the solver's answer really the smallest? 60 practice weeks cut to 1 or 2 shifts, and a brute force that tries every allowed change.
// It shares the engine and the cost rule (change.ts) with the solver, and nothing else: no limits, no floors, none of the three facts in PLAN.md.
//   node scripts/fixweek/brute.mjs              all 60, split over 4 processes
//   node scripts/fixweek/brute.mjs --part 0/4   one part (used by the line above)
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { judgeInput, load, weeksOf, writeJson } from "./load.mjs";

const { solveWeek } = await load("lib/fixweek/solve.ts");
const { makeJudge, oldWarnings, newDoubts } = await load("lib/fixweek/judge.ts");
const { minutesChanged, notAllowed, sameTimes, timesOf, MIN_SHIFT, STEP } = await load("lib/fixweek/change.ts");

const cut = (w, ids) => ({ ...w, id: `${w.id}:${ids.map((i) => w.shifts[i].id).join("+")}`, shifts: ids.map((i) => w.shifts[i]) });
const breaks = (w) => { const j = makeJudge(judgeInput(w)); return j.check(w.shifts.map(timesOf)).breaks; };

/** 30 weeks of one shift and 30 of two, in file order. Pairs on one date first, then pairs where both shifts have a problem of their own. */
function cases() {
  const singles = [];
  const pairs = [];
  for (const w of weeksOf("practice")) {
    const n = w.shifts.length;
    const bad = w.shifts.map((_, i) => breaks(cut(w, [i])).length > 0);
    const all = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push({ ids: [i, j], score: (w.shifts[i].date === w.shifts[j].date ? 2 : 0) + (bad[i] && bad[j] ? 1 : 0) });
    all.sort((a, b) => b.score - a.score);
    const pair = all.map((p) => ({ ...p, w: cut(w, p.ids) })).find((p) => breaks(p.w).length);
    if (pair) pairs.push(pair);
    const i = bad.indexOf(true);
    if (i >= 0) singles.push(cut(w, [i]));
  }
  pairs.sort((a, b) => b.score - a.score); // a stable sort, so ties stay in file order
  return [...singles.slice(0, 30), ...pairs.slice(0, 30).map((p) => p.w)];
}

/** Every allowed change of one shift: every start and end on the quarter hour (or the old time), and the drop. */
function everyOption(shift) {
  const o = timesOf(shift);
  const min = Math.min(o.end - o.start, Math.max(MIN_SHIFT, (shift.break_min ?? 0) + STEP));
  const starts = new Set([o.start]);
  for (let t = 0; t < 1440; t += STEP) starts.add(t);
  const ends = new Set([o.end]);
  for (let t = 0; t <= 2880; t += STEP) ends.add(t);
  const out = [{ t: null, cost: minutesChanged(o, null) }];
  for (const start of starts) for (const end of ends) {
    const t = { start, end };
    if (end - start >= min && !notAllowed(o, t)) out.push({ t, cost: minutesChanged(o, t) });
  }
  return out;
}

/** Tries every mix with fewer minutes than `known`, then every mix with exactly that many. Returns the lowest cost that passes. */
function bruteForce(w, known) {
  const judge = makeJudge(judgeInput(w));
  const originals = w.shifts.map(timesOf);
  const old = oldWarnings(judge.check(originals));
  const byCost = w.shifts.map((s) => {
    const m = new Map();
    for (const o of everyOption(s)) { if (!m.has(o.cost)) m.set(o.cost, []); m.get(o.cost).push(o.t); }
    return m;
  });
  const costs = new Set();
  const lists = byCost.map((m) => [...m.keys()]);
  if (lists.length === 1) lists[0].forEach((a) => costs.add(a)); else for (const a of lists[0]) for (const b of lists[1]) costs.add(a + b);
  let tried = 0;
  const passes = (times) => { tried++; const v = judge.check(times); return !v.breaks.length && !newDoubts(v, old).length; };
  for (const cost of [...costs].sort((a, b) => a - b)) {
    for (const a of lists[0]) {
      const seconds = lists.length === 1 ? (a === cost ? [undefined] : []) : byCost[1].get(cost - a) ?? [];
      for (const t of byCost[0].get(a)) for (const u of seconds) if (passes(u === undefined ? [t] : [t, u])) return { cost, tried };
    }
    if (cost > known + 600) break;
  }
  return { cost: null, tried };
}

const part = process.argv.indexOf("--part");
if (part >= 0) {
  const [k, of] = process.argv[part + 1].split("/").map(Number);
  const rows = cases().map((w, i) => [w, i]).filter(([, i]) => i % of === k).map(([w, i]) => {
    const fix = solveWeek(judgeInput(w), { timeLimitMs: 60_000 });
    const brute = bruteForce(w, fix.minutes);
    return { i, week: w.id, state: w.state, age: w.age, shifts: w.shifts.length, status: fix.status, solver_minutes: fix.minutes, brute_minutes: brute.cost, options_tried: brute.tried,
      same: fix.status === "smallest" && fix.minutes === brute.cost, changed: w.shifts.filter((s, n) => !sameTimes(timesOf(s), fix.times[n])).length };
  });
  process.stdout.write(JSON.stringify(rows));
} else {
  const PARTS = 4;
  const t0 = Date.now();
  const run = (k) => new Promise((ok, no) => {
    const p = spawn(process.execPath, [fileURLToPath(import.meta.url), "--part", `${k}/${PARTS}`], { stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    p.stdout.on("data", (d) => { out += d; });
    p.on("close", (code) => (code ? no(new Error(`part ${k} stopped with ${code}`)) : ok(JSON.parse(out))));
  });
  const rows = (await Promise.all(Array.from({ length: PARTS }, (_, k) => run(k)))).flat().sort((a, b) => a.i - b.i);
  rows.forEach((r) => { delete r.i; });
  const summary = { weeks: rows.length, one_shift: rows.filter((r) => r.shifts === 1).length, two_shifts: rows.filter((r) => r.shifts === 2).length, same_cost: rows.filter((r) => r.same).length, options_tried: rows.reduce((a, r) => a + r.options_tried, 0) };
  writeJson("SMALLEST.json", { note: "Made-up practice weeks cut to 1 or 2 shifts. Brute force tries every allowed change in order of minutes changed until one passes the same rule engine.", summary, rows });
  console.log(summary, `${((Date.now() - t0) / 1000).toFixed(0)} s`, rows.filter((r) => !r.same));
}
