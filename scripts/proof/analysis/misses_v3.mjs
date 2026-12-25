#!/usr/bin/env node
// Why the app missed 47 of 84 labeled violations on v3 (job 570). Reads the saved run and the saved AI reads, and puts them
// back through the app's own code. No API calls. It changes no score: v3 is used, so nothing here is a result.
// Usage: node scripts/proof/analysis/misses_v3.mjs   (prints the tables used in docs/proof/MISSES-V3.md)
// It only matches while lib/ is the code that was scored (last checked at commit ad978a2). Once a fix lands, step 1 stops it.
// Needs the case file from the data repo (~/Hackathons/_data/cosmo/data/proof/v3/cases.json).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { createJiti } from "../../../node_modules/jiti/lib/jiti.mjs";
import { REPO_ROOT } from "../engine.mjs";
import * as HY from "../hybrid.mjs";
import * as V from "../v3.mjs";

const J = (p) => JSON.parse(fs.readFileSync(p, "utf8"));
const OUT = path.join(REPO_ROOT, "docs", "proof", "v3");
const H = await HY.loadHybrid();
const jiti = createJiti(import.meta.url, { alias: { "@": REPO_ROOT }, interopDefault: true });
const { nothingToCheck } = await jiti.import(REPO_ROOT + "/lib/hybrid/storyFacts.ts");
const { checkShifts } = await jiti.import(REPO_ROOT + "/lib/rules/checkShifts.ts");
const cases = Object.fromEntries(J(path.join(os.homedir(), "Hackathons/_data/cosmo/data/proof/v3/cases.json")).map((c) => [c.case_id, c]));
const cache = J(path.join(OUT, "story-cache.json"));
const rows = J(path.join(OUT, "runs/20261225T145422Z-v3/rows.json")).facts.filter((r) => r.age_stated);
const keyOf = (q) => createHash("sha256").update(JSON.stringify({ m: q.model, s: q.system, u: q.messages })).digest("hex");

/** Same steps as scripts/score-v3.mjs `screen`. */
function screen(profile, read, text) {
  const s = H.StoryRead.safeParse(read);
  if (!s.success || !s.data.readable) return { unreadable: true };
  if (nothingToCheck(s.data)) return { nothing: true };
  return { result: H.verifyStory(profile, s.data, text) };
}
const facts = new Map(rows.map((r) => {
  const c = cases[r.case_id];
  const f = c.facts[r.fact_idx];
  const st = H.parseStates(c.state || "");
  const jobs = V.bandsFor(f.age).map((band) => {
    const profile = { age_band: band, state: st[0] ?? "", ...(st.length > 1 ? { also_states: st.slice(1) } : {}), school_in_session: true };
    const entry = cache[keyOf(H.storyParams(H.StoryRequest.parse({ text: f.what, ...profile })))];
    return { profile, read: entry.parsed };
  });
  return [`${r.case_id}/${r.fact_idx}`, { ...r, state: c.state, text: f.what, jobs }];
}));
const outcome = (f, change = (r) => r) => V.appOutcome(f.jobs.map((j) => screen(j.profile, change(structuredClone(j.read)), f.text)), f.labels);

// 1. The replay has to give the saved run back, or nothing below means anything.
const differs = [...facts].filter(([, f]) => JSON.stringify(outcome(f)) !== JSON.stringify(f.app)).map(([k]) => k);
if (differs.length) throw new Error("replay differs from the saved run: " + differs.join(", "));
console.log(`Replay: ${facts.size} of ${facts.size} facts give the same answer as the saved run.\n`);

// 2. One cause per miss. b1..b5 are all "the rule is there, the facts did not reach it".
const CAUSES = {
  a: "rule missing from the data",
  b1: "reader refused the text (readable = false)",
  b2: "reader left the fact out",
  b3: "the form has no place for the fact",
  b4: "code had the fact and lost it",
  b5: "code does not know the task words",
  c: "a needed fact really is missing from the text",
  d1: "answer key doubtful",
  d2: "my short version of the case dropped \"more than\"",
};
const why = {};
const put = (cause, fact, codes, note) => { for (const c of codes) why[`${fact}|${c}`] = { cause, note }; };
for (const [k, f] of facts) if (k !== "whd20221109/1" && f.jobs.every((j) => !j.read.readable)) put("b1", k, f.labels, "refused");
put("b2", "whd20230821/0", ["H_AFTER_7PM", "H_AFTER_9PM", "H_GT3_SCHOOL_DAY", "H_GT8_NONSCHOOL_DAY"], "five facts in the text; only the 18-hour week was filled in");
put("d2", "whd20230530/1", ["H_GT18_SCHOOL_WEEK", "H_GT8_NONSCHOOL_DAY"], "the text says 18 and 8, which are legal; the government wrote \"more than\"");
put("d2", "whd20230530/1", ["H_GT40_NONSCHOOL_WEEK"], "same; the form also has only one box for a weekly total");
put("c", "whd20221109/1", ["AGE_UNDER_14"], "\"the 31 children included a 13-year-old\": this text names no job; refused");
for (const k of ["whd20230329/0", "whd20220628-0/0", "whd20230530/0"]) put("b3", k, ["H_AFTER_9PM"], "no box for \"summer\" on one shift, so code put it in January");
for (const k of ["whd20230105-0/0", "whd20221219-1/1"]) put("b4", k, ["H_AFTER_7PM"], "breaks a rule both on a school day and off one, but two different rules, so code kept neither");
put("b4", "il-ag-2026-lockor-mcdonalds/1", ["H_GT8_NONSCHOOL_DAY"], "same: over 3 h on a school day, over 8 h on any day, so code kept neither");
put("b4", "whd20230530/0", ["H_BEFORE_7AM"], "early start and late end in one shift: only the late end is shown");
for (const k of ["whd20230530/3", "whd20210909-0/0", "whd20240530/0"]) put("b4", k, ["AGE_UNDER_14"], "no hours to check, so the page stops before the under-14 note");
put("b5", "whd20221109/0", ["T_MEAT_POULTRY"], "\"cleaning dangerous powered equipment at meat and poultry plants\" matches no task words");
put("c", "whd20221219-1/1", ["H_AFTER_9PM"], "\"as well as past 9 p.m.\": the season is not in the text, so which limit is not known");
put("d1", "wa-lni-2024-rotschy/0", ["T_POWER_MACHINERY"], "the app did flag the trencher, under the digging rule; the scoring list has no code for it");
put("d1", "whd20240530/1", ["H_GT40_NONSCHOOL_WEEK"], "14-15 limit on a 13-year-old; the text says the week type is not stated; the app did flag the age");
put("d1", "il-ag-2026-lockor-mcdonalds/0", ["H_AFTER_9PM"], "\"school nights\": the 7 p.m. limit is the one that applies, and the app flagged it");

const misses = [...facts].flatMap(([k, f]) => f.labels.filter((l) => !f.app.predicted.includes(l)).map((code) => ({ k, code, f })));
const extra = Object.keys(why).filter((x) => !misses.some((m) => `${m.k}|${m.code}` === x));
const lacking = misses.filter((m) => !why[`${m.k}|${m.code}`]);
if (extra.length || lacking.length) throw new Error(`causes do not match the misses: extra ${extra} lacking ${lacking.map((m) => m.k + m.code)}`);

// 3. Is the rule really in the data? A plain typed shift for each missed code, in that state and age, no AI.
const S = (date, start, end, tasks = [], school_day) => ({ date, start, end, tasks, ...(school_day === undefined ? {} : { school_day }) });
const week = (from, start, end) => [0, 1, 2, 3, 4].map((i) => S(`2027-${from.slice(0, 3)}${Number(from.slice(3)) + i}`, start, end));
const TYPED = {
  H_BEFORE_7AM: [true, [S("2027-01-16", "05:30", "07:30")]], H_AFTER_7PM: [true, [S("2027-01-12", "18:00", "19:30")]],
  H_AFTER_9PM: [false, [S("2027-07-13", "19:00", "21:30")]], H_DURING_SCHOOL: [true, [S("2027-01-12", "10:00", "11:00")]],
  H_GT3_SCHOOL_DAY: [true, [S("2027-01-12", "15:00", "18:30")]], H_GT18_SCHOOL_WEEK: [true, week("01-11", "15:00", "18:50")],
  H_GT8_NONSCHOOL_DAY: [true, [S("2027-01-16", "08:00", "17:00")]], H_GT40_NONSCHOOL_WEEK: [false, week("07-12", "08:00", "18:00")],
  AGE_UNDER_14: [true, [S("2027-01-12", "16:00", "17:00")]], T_MEAT_POULTRY: [true, [S("2027-01-12", "16:00", "17:00", ["meat_grinder"])]],
  T_POWER_MACHINERY: [true, [S("2027-01-12", "16:00", "17:00", ["excavation"])]],
};
const ruleFor = (m) => {
  const [sis, shifts] = TYPED[m.code];
  const ids = m.f.jobs.flatMap((j) => { const r = checkShifts({ ...j.profile, school_in_session: sis }, shifts); return [...r.findings, ...r.notes]; })
    .filter((x) => x.verdict === "may_break");
  return ids.filter((x) => V.codeFor(x, [m.code]) === m.code).map((x) => x.rule_id)[0] ?? null;
};

console.log("| # | Case / fact | State, age | Missed | Cause | What happened | Rule that is in the data |\n|---|---|---|---|---|---|---|");
misses.forEach((m, i) => { const w = why[`${m.k}|${m.code}`]; console.log(`| ${i + 1} | ${m.k} | ${m.f.state}, ${m.f.age} | ${m.code} | ${w.cause} | ${w.note} | ${ruleFor(m) ?? "**none**"} |`); });
console.log("\n| Cause | Misses | Facts |\n|---|---|---|");
for (const [c, text] of Object.entries(CAUSES)) { const l = misses.filter((m) => why[`${m.k}|${m.code}`].cause === c); console.log(`| ${c}: ${text} | ${l.length} | ${new Set(l.map((m) => m.k)).size} |`); }
console.log(`| total | ${misses.length} | ${new Set(misses.map((m) => m.k)).size} |`);

// 4. Proof for b3/b4: change one thing in the saved read, same code, and the lost code comes out. "today" = unchanged.
const each = (o) => (r) => ({ ...r, shifts: r.shifts.map((s) => ({ ...s, ...o })) });
const say = (k, name, change) => console.log(`- ${k}, ${name}: ${outcome(facts.get(k), change).predicted.join(", ") || "nothing named"}`);
console.log("\nOne change at a time:");
for (const k of ["whd20230105-0/0", "whd20221219-1/1", "il-ag-2026-lockor-mcdonalds/1"]) {
  say(k, "today"); say(k, "told it was a school day", each({ school_day: true })); say(k, "told it was not a school day", each({ school_day: false }));
}
for (const k of ["whd20230329/0", "whd20220628-0/0", "whd20230530/0"]) { say(k, "today"); say(k, "told it is summer", (r) => ({ ...each({ school_day: null })(r), school_in_session: false })); }
say("whd20230530/0", "early start and late end as two shifts", (r) => ({ ...r, shifts: r.shifts.flatMap((s) => (s.start && s.end ? [{ ...s, end: null }, { ...s, start: null }] : [s])) }));

// 5. The refused texts: if the reader had filled the form in perfectly, what would today's code still miss? Written by hand.
const sh = (o) => ({ weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o });
const late = (end, school_day = null) => sh({ end, end_q: "after", school_day });
const over = (hours, school_day = null) => sh({ hours, hours_q: "more_than", school_day });
const form = (shifts, o = {}) => ({ readable: true, age: null, school_in_session: null, shifts, week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], ...o });
const wk18 = { week_hours: 18, week_hours_q: "more_than", week_is_school_week: true };
const IDEAL = {
  "whd20230421/0": form([sh({ school_day: true }), over(3, true), over(8, false), sh({ start: "07:00", start_q: "before" }), late("19:00")], wk18),
  "whd20210909-0/1": form([]),
  "whd20220802/0": form([late("19:00", true), over(3, true)], { school_in_session: true }),
  "whd20231113/0": form([late("19:00", true), late("21:00", false), over(3, true)], wk18),
  "wa-lni-2023-tpc-snoqualmie/0": form([over(8)]),
  "wa-lni-2023-tpc-snoqualmie/1": form([sh({ school_day: true })]),
  "whd20240206-0/0": form([late("19:00"), late("21:00", false)], wk18),
  "wa-lni-2020-fisher-scones/0": form([sh({ school_day: true })]),
  "whd20230822~atticus/0": form([late("19:00"), late("21:00", false), over(3, true), over(8, false)], wk18),
};
console.log("\nRefused texts with a perfect form, today's code (a what-if, not a score):");
let back = 0;
const refused = misses.filter((m) => why[`${m.k}|${m.code}`].cause === "b1");
for (const k of new Set(refused.map((m) => m.k))) {
  const got = outcome(facts.get(k), () => IDEAL[k]).predicted;
  const mine = refused.filter((m) => m.k === k).map((m) => m.code);
  back += mine.filter((c) => got.includes(c)).length;
  console.log(`- ${k}: named ${mine.filter((c) => got.includes(c)).join(", ") || "nothing"}; still missed ${mine.filter((c) => !got.includes(c)).join(", ") || "nothing"}`);
}
console.log(`Would be named: ${back} of ${refused.length}. Still missed: ${refused.length - back}.`);

console.log("\nSame code with the lost words or facts put back (b2, d2):");
say("whd20230530/1", "today", (r) => r);
say("whd20230530/1", "\"exactly\" changed to \"more than\"", (r) => ({ ...r, week_hours_q: "more_than", shifts: r.shifts.map((s) => (s.hours === null ? s : { ...s, hours_q: "more_than" })) }));
say("whd20230821/0", "today", (r) => r);
say("whd20230821/0", "all five facts filled in", () => form([late("19:00", true), late("21:00", false), over(3, true), over(8, false)], wk18));

// 6. What the refused texts have in common.
const groups = { "starts with a count of people or cases (digits or words)": /^(the |at least )?(\d+|two|three|six|nine|hundreds of) (?!hours)/i, "everything else": /./ };
const seen = new Set();
console.log("\n| How the text starts | Facts | Refused |\n|---|---|---|");
for (const [name, re] of Object.entries(groups)) {
  const l = [...facts].filter(([k, f]) => !seen.has(k) && re.test(f.text) && seen.add(k));
  console.log(`| ${name} | ${l.length} | ${l.filter(([, f]) => f.jobs.every((j) => !j.read.readable)).length} |`);
}
if (process.argv.includes("--texts")) for (const [k, f] of facts) console.log(f.jobs.map((j) => (j.read.readable ? "read   " : "REFUSED")).join("/"), k, "|", f.text);

// 7. Do the same code faults reach a real teen? Made-up 14-15 stories in every state, no v3 text.
const { allRulesFor } = await jiti.import(REPO_ROOT + "/lib/rules/live/engine.ts");
const list = (await jiti.import(REPO_ROOT + "/lib/states.ts")).PICKABLE_STATES;
if (list.length !== 51) throw new Error("expected 50 states and D.C., got " + list.length);
const props = (st, types) => allRulesFor(st).filter((r) => r.ages.includes(14) && types.includes(r.check.type)).map((r) => ({ rule_id: r.id, relied_on: "x" }));
const names = (shift) => list.filter((st) => {
  const p = { age_band: "14-15", state: st, school_in_session: true };
  const r = H.verifyStory(p, H.StoryRead.parse(form([shift], { proposals: props(st, ["time_window", "max_hours_day"]).slice(0, 20) })));
  return [...r.verified, ...r.codeFound].some((f) => f.verdict === "may_break");
});
console.log(`\nMade-up stories, age 14-15, school in session, ${list.length} places. How many get a "may break the rule":`);
console.log("| Story | Told: school day | Told: not a school day | Day not given | Not named when the day is not given |\n|---|---|---|---|---|");
for (const [label, o] of [["I worked until 10 p.m.", { end: "22:00" }], ["I worked 9 hours in one day", { hours: 9 }]]) {
  const none = names(sh(o));
  const lost = list.filter((s) => !none.includes(s));
  console.log(`| ${label} | ${names(sh({ ...o, school_day: true })).length} | ${names(sh({ ...o, school_day: false })).length} | ${none.length} | ${lost.length === list.length ? "all" : lost.join(" ")} |`);
}
const early = (end) => list.filter((st) => checkShifts({ age_band: "14-15", state: st, school_in_session: false }, [S("2027-07-13", "05:30", end)]).findings.some((f) => f.evidence.limit === 420));
const alone = early("13:00");
const withLate = early("21:30");
console.log(`\nShifts screen, one summer shift from 5:30 a.m.: the 7 a.m. rule is named in ${alone.length} places when it ends at 1 p.m., and in ${withLate.length} of those when it ends at 9:30 p.m.`);

// 8. Could "keep it when both answers break a rule" flag legal work? Summer has to be a third answer.
const breaksIn = (band, start, end, tag) => list.filter((st) => {
  const [sis, date] = { school: [true, "2027-01-11"], weekend: [true, "2027-01-16"], summer: [false, "2027-07-13"] }[tag];
  return checkShifts({ age_band: band, state: st, school_in_session: sis }, [S(date, start, end)]).findings.some((f) => f.verdict === "may_break" && ["time_window", "daily_hours"].includes(f.evidence.kind));
});
console.log("\nPlaces where one shift may break an hour rule, by kind of day:");
console.log("| Shift | School day (Mon) | Saturday in the school year | Summer weekday | All three |\n|---|---|---|---|---|");
for (const [label, band, a, b] of [["14-15, until 8:30 p.m.", "14-15", "18:00", "20:30"], ["14-15, until 10 p.m.", "14-15", "20:00", "22:00"], ["14-15, 9 hours", "14-15", "09:00", "18:00"], ["16-17, 9 hours", "16-17", "09:00", "18:00"]]) {
  const [x, y, z] = ["school", "weekend", "summer"].map((t) => breaksIn(band, a, b, t));
  console.log(`| ${label} | ${x.length} | ${y.length} | ${z.length} | ${x.filter((s) => y.includes(s) && z.includes(s)).length} |`);
  const risky = x.filter((s) => y.includes(s) && !z.includes(s));
  if (risky.length && risky.length < 10) console.log(`  (breaks both school-year days but not summer: ${risky.join(" ")})`);
}
const asks = (withProps) => list.filter((st) => H.verifyStory({ age_band: "14-15", state: st, school_in_session: true }, H.StoryRead.parse(form([sh({ hours: 9 })], { proposals: withProps ? props(st, ["max_hours_day"]).slice(0, 20) : [] }))).ask.length).length;
console.log(`\n"I worked 9 hours in one day", day not given: asks a question in ${asks(true)} places if the reader points at the hour rules, ${asks(false)} if it does not.`);
const weekReads = Object.values(cache).filter((e) => /legal/.test(e.tag)).map((e) => e.parsed);
const legalShifts = weekReads.flatMap((r) => r.shifts);
console.log(`Legal weeks: ${weekReads.length} reads, ${weekReads.filter((r) => !r.readable).length} refused, ${legalShifts.filter((x) => !x.weekday && !x.date).length} shifts with no day, ${legalShifts.filter((x) => x.start && x.start < "07:00").length} starting before 7 a.m.`);
