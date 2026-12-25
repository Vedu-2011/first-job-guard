// Run: node check.test.mjs
// Expected answers were worked out by hand from the quotes in rules-as-words.json.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { secondCheck, validateLimit, laborDay, LIMITS } from "./check.mjs";

const RULES = JSON.parse(readFileSync(new URL("./rules-as-words.json", import.meta.url), "utf8"));
const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** "Mon 16:00-19:00/30; Sat 09:00-17:00": day, start-end, optional unpaid break. */
const makeWeek = (state, age, week_start, school_in_session, text) => ({
  state, age, week_start, school_in_session,
  shifts: text.split(";").map((part, i) => {
    const m = /^(\w{3}) (\d\d:\d\d)-(\d\d:\d\d)(?:\/(\d+))?$/.exec(part.trim());
    assert.ok(m, `bad test shift: ${part}`);
    return { id: `s${i + 1}`, date: addDays(week_start, NAMES.indexOf(m[1])), start: m[2], end: m[3], ...(m[4] ? { break_min: +m[4] } : {}) };
  }),
});
const ids = (list) => [...new Set(list.map((x) => x.id))].sort();

const OCT = ["2026-10-05", true];
const JUL = ["2026-07-06", false];
const JUN = ["2026-06-08", false];
const SEP = ["2026-09-14", false]; // no school, after Labor Day (Sep 7, 2026)
const JUN_SCHOOL = ["2026-06-08", true];
const all7 = (t) => NAMES.map((d) => `${d} ${t}`).join("; ");

// [state, age, [monday, school], shifts, expected breaks, expected unsure, times?]
const CASES = [
  // federal (seen through Texas, whose own rules are looser)
  ["TX", 15, OCT, "Mon 16:00-19:00", []],
  ["TX", 15, OCT, "Mon 16:00-19:01", ["US.14-15.hours.day.school_day", "US.14-15.time.default"]],
  ["TX", 15, OCT, "Mon 15:30-19:00/30", []],
  ["TX", 15, OCT, "Mon 15:00-18:00", []],
  ["TX", 15, OCT, "Mon 14:30-16:00", ["US.14-15.hours.outside_school"]],
  ["TX", 14, OCT, "Sat 09:00-17:00", []],
  ["TX", 14, OCT, "Sat 07:00-15:01", ["US.14-15.hours.day.non_school_day", "TX.14-15.hours.day"]],
  ["TX", 14, OCT, "Sat 06:59-10:00", ["US.14-15.time.default"]],
  ["TX", 14, OCT, "Fri 15:00-18:30", ["US.14-15.hours.day.school_day"]],
  ["TX", 15, OCT, "Mon 16:00-19:00; Tue 16:00-19:00; Wed 16:00-19:00; Thu 16:00-19:00; Sat 09:00-15:00", []],
  ["TX", 15, OCT, "Mon 16:00-19:00; Tue 16:00-19:00; Wed 16:00-19:00; Thu 16:00-19:00; Sat 09:00-15:00; Sun 09:00-09:30", ["US.14-15.hours.week.school_week"]],
  ["TX", 15, JUL, "Mon 12:00-21:00/60", []],
  ["TX", 15, JUL, "Mon 14:00-21:01", ["US.14-15.time.summer"]],
  ["TX", 15, JUL, "Mon 09:00-17:00; Tue 09:00-17:00; Wed 09:00-17:00; Thu 09:00-17:00; Fri 09:00-17:00", []],
  ["TX", 15, JUL, "Mon 09:00-17:00; Tue 09:00-17:00; Wed 09:00-17:00; Thu 09:00-17:00; Fri 09:00-17:00; Sat 09:00-10:00", ["US.14-15.hours.week.non_school_week"]],
  ["TX", 15, OCT, "Fri 22:00-01:00", ["US.14-15.time.default", "TX.14-15.time.latest.before_non_school_day"]],
  ["TX", 15, OCT, "Tue 00:30-02:00", ["US.14-15.time.default", "TX.14-15.time.earliest"]],
  ["TX", 17, OCT, "Mon 09:00-02:00", []],
  ["TX", 15, ["2026-09-07", false], "Mon 18:00-21:00", []], // Labor Day itself is still summer
  ["TX", 15, ["2026-09-07", false], "Tue 18:00-21:00", ["US.14-15.time.default"]],
  ["TX", 15, ["2026-05-25", false], "Sun 18:00-21:00", ["US.14-15.time.default"]], // May 31
  ["TX", 15, ["2026-06-01", false], "Mon 18:00-21:00", []],
  // California
  ["CA", 16, OCT, "Mon 16:00-20:00", []],
  ["CA", 16, OCT, "Mon 16:00-20:30", ["CA.16-17.hours.day.school_day"]],
  ["CA", 16, OCT, "Fri 16:00-00:00", []],
  ["CA", 16, OCT, "Fri 17:00-00:30", []],
  ["CA", 16, OCT, "Fri 17:00-00:31", ["CA.16-17.time.before_non_school_day"]],
  ["CA", 17, OCT, "Sun 14:00-22:00", []],
  ["CA", 17, OCT, "Sun 16:00-22:01", ["CA.16-17.time.default"]],
  ["CA", 17, OCT, "Sun 23:00-01:00", ["CA.16-17.time.default"]],
  ["CA", 17, OCT, "Sat 04:59-10:00", ["CA.16-17.time.before_non_school_day"]],
  ["CA", 16, JUL, "Mon 09:00-17:00; Tue 09:00-17:00; Wed 09:00-17:00; Thu 09:00-17:00; Fri 09:00-17:00; Sat 09:00-17:00", []],
  ["CA", 16, JUL, "Mon 09:00-17:00; Tue 09:00-17:00; Wed 09:00-17:00; Thu 09:00-17:00; Fri 09:00-17:00; Sat 09:00-17:00; Sun 09:00-10:00", ["CA.16-17.hours.week"]],
  // Florida
  ["FL", 15, OCT, "Mon 16:00-19:00; Tue 16:00-19:00; Wed 16:00-19:00; Thu 16:00-19:00; Sat 09:00-12:00", []],
  ["FL", 15, OCT, "Mon 16:00-19:00; Tue 16:00-19:00; Wed 16:00-19:00; Thu 16:00-19:00; Sat 09:00-13:00", ["FL.14-15.hours.school_week"]],
  ["FL", 15, OCT, "Fri 16:00-20:00", ["US.14-15.hours.day.school_day", "US.14-15.time.default"]],
  ["FL", 15, JUL, all7("09:00-10:00"), ["FL.14-15.days.max_6_consecutive"]],
  ["FL", 16, OCT, "Mon 15:00-23:00", []],
  ["FL", 16, OCT, "Mon 14:30-23:00", ["FL.16-17.hours.day.school_next_day"]],
  ["FL", 16, OCT, "Sun 10:00-20:00", []],
  ["FL", 17, OCT, "Fri 15:00-23:45", []],
  ["FL", 17, OCT, "Sat 22:00-02:00", ["FL.16-17.time.school_next_day"]], // Sunday 0-2 a.m. is before 6:30 with school Monday
  ["FL", 17, OCT, "Fri 01:00-03:00", [], ["FL.16-17.time.school_next_day"]],
  // New York
  ["NY", 16, OCT, "Mon 16:00-20:30", ["NY.16-17.hours.day.mon_thu"]],
  ["NY", 17, OCT, "Fri 15:00-22:00", []],
  ["NY", 15, JUN, "Mon 13:00-21:00", ["NY.14-15.not_in_session"]], // 9 p.m. only from June 21
  ["NY", 15, ["2026-06-22", false], "Mon 13:00-21:00", []],
  ["NY", 17, JUL, "Mon 18:00-00:00", []],
  ["NY", 17, JUL, "Mon 18:00-00:01", ["NY.16-17.not_in_session"]],
  // Pennsylvania
  ["PA", 17, OCT, "Sat 18:00-00:30", [], ["PA.16-17.school_in_session"]],
  ["PA", 17, OCT, "Fri 18:00-01:01", ["PA.16-17.school_in_session"]],
  ["PA", 17, OCT, "Thu 18:00-00:30", ["PA.16-17.school_in_session"]],
  ["PA", 16, OCT, "Sat 08:00-17:00", [], ["PA.16-17.school_in_session"]],
  ["PA", 16, JUL, all7("09:00-11:00"), ["PA.under18.days.max_6_consecutive"]],
  // Illinois: 7 school hours + work may not pass 8
  ["IL", 15, OCT, "Mon 16:00-17:00", []],
  ["IL", 15, OCT, "Mon 16:00-18:00", ["IL.14-15.hours.day.school_day"]],
  ["IL", 15, OCT, "Sat 11:00-19:00; Sun 07:00-11:00", [], ["IL.14-15.hours.day.any"]],
  // Ohio
  ["OH", 16, OCT, "Mon 17:00-20:00; Tue 06:30-07:30", []],
  ["OH", 16, OCT, "Mon 17:00-20:01; Tue 06:30-07:30", ["OH.16-17.time.morning"]],
  ["OH", 16, OCT, "Tue 05:59-07:30", ["OH.16-17.time.morning"]],
  ["OH", 16, OCT, "Mon 06:00-07:30", [], ["OH.16-17.time.morning"]],
  ["OH", 17, OCT, "Fri 18:00-02:00", []],
  ["OH", 17, OCT, "Thu 18:00-23:01", ["OH.16-17.time.night"]],
  ["OH", 15, SEP, "Mon 14:00-20:00", ["US.14-15.time.default"]],
  // Georgia, North Carolina, Michigan
  ["GA", 15, OCT, "Mon 15:00-19:00", ["US.14-15.hours.day.school_day"]],
  ["GA", 15, OCT, "Sat 05:00-08:00", ["US.14-15.time.default", "GA.14-15.time"]],
  ["NC", 17, OCT, "Tue 04:00-06:00", ["NC.16-17.night"]],
  ["NC", 17, OCT, "Sat 04:00-06:00; Thu 20:00-23:00", []],
  ["MI", 15, OCT, "Sat 09:00-13:00", ["MI.under16.hours.day.school_week"]],
  ["MI", 16, OCT, "Fri 18:00-23:30", []],
  ["MI", 16, OCT, "Thu 18:00-22:31", ["MI.16-17.time.night"]],
  ["MI", 17, JUL, "Mon 09:00-18:00; Tue 09:00-18:00", [], ["MI.16-17.limits"]],
  ["MI", 17, OCT, "Sat 09:00-19:00; Sun 09:00-19:00; Mon 16:00-20:00", []],
  ["MI", 17, OCT, "Sat 09:00-19:00; Sun 09:00-19:00; Mon 16:00-20:00; Tue 16:00-16:30", ["MI.16-17.hours.week.student"]],
  // New Jersey
  ["NJ", 16, JUL, "Mon 20:00-02:00", [], ["NJ.16-17.non_school_week"]],
  ["NJ", 16, JUL, "Mon 20:00-03:01", ["NJ.16-17.non_school_week"]],
  ["NJ", 17, SEP, "Mon 10:00-19:00", ["NJ.16-17.hours.day.break_in_school_year"]],
  ["NJ", 17, JUL, "Mon 10:00-20:00", []],
  ["NJ", 17, OCT, all7("16:00-17:00"), ["NJ.under18.days.max_6_consecutive"]],
  // Washington, Arizona, Tennessee
  ["WA", 16, OCT, "Mon 16:00-20:00; Fri 16:00-00:00", []],
  ["WA", 16, OCT, "Sat 06:59-09:00", ["WA.16-17.school_week"]],
  ["WA", 15, OCT, "Sun 17:00-19:30", ["US.14-15.time.default", "WA.14-15.time.before_school_day"]],
  ["WA", 15, OCT, "Sat 09:00-17:00; Sun 09:00-17:00", []],
  ["WA", 15, OCT, "Sat 09:00-17:00; Sun 09:00-17:00; Mon 16:00-17:00", ["WA.14-15.hours.week.school_week"]],
  ["AZ", 15, JUL, "Mon 18:00-23:01", ["US.14-15.time.summer", "AZ.under16.time.before_non_school_day"]],
  ["TN", 16, OCT, "Tue 05:00-07:00", ["TN.16-17.time.morning"]],
  ["TN", 16, OCT, "Mon 20:00-22:30", ["TN.16-17.time.night"]],
  ["TN", 15, OCT, "Sat 09:00-13:00", [], ["TN.14-15.hours.day.school_day"]],
  // Massachusetts, Maryland, Rhode Island
  ["MA", 16, OCT, "Mon 18:00-22:10", [], ["MA.16-17.time.before_school_day"]],
  ["MA", 16, OCT, "Mon 18:00-22:16", ["MA.16-17.time.before_school_day"]],
  ["MA", 16, OCT, "Fri 18:00-00:00", [], ["MA.16-17.time.no_school_next_day"]],
  ["MA", 15, JUN, "Mon 14:00-21:00", ["MA.under16.time.school_year"]], // 9 p.m. only from July 1
  ["MA", 15, JUL, "Mon 14:00-21:00", []],
  ["MD", 17, OCT, "Mon 15:00-20:00", []],
  ["MD", 17, OCT, "Mon 15:00-20:30", ["MD.16-17.school_plus_work_12h"]],
  ["RI", 17, OCT, "Fri 17:00-01:30", []],
  ["RI", 17, OCT, "Fri 17:00-01:31", ["RI.16-17.time.no_school_next_day"]],
  ["RI", 17, OCT, "Fri 05:30-07:30", ["RI.16-17.time.earliest_last_school_day"]],
  ["RI", 17, OCT, "Sat 02:00-05:00", [], ["RI.16-17.time.no_school_next_day"]],
  ["RI", 16, OCT, "Mon 06:00-08:00; Mon 15:00-22:36; Tue 06:00-08:00; Tue 15:00-22:36; Fri 15:00-00:36; Sat 08:00-17:36; Sun 08:00-17:36", []],
  ["RI", 16, OCT, "Sat 08:00-17:36", ["RI.16-17.hours.day"]],
  // the rest
  ["OR", 16, JUL, "Mon 08:00-19:00; Tue 08:00-19:00; Wed 08:00-19:00; Thu 08:00-19:00", []],
  ["OR", 16, JUL, "Mon 08:00-19:00; Tue 08:00-19:00; Wed 08:00-19:00; Thu 08:00-19:15", ["OR.16-17.hours.week"]],
  ["AL", 17, OCT, "Tue 04:00-06:00; Fri 22:00-02:00", ["AL.16-17.time.morning"]],
  ["AK", 15, OCT, "Mon 16:00-18:00", []],
  ["AK", 15, OCT, "Mon 16:00-18:30", ["AK.14-15.hours.school_plus_work"]],
  ["AR", 16, OCT, "Mon 18:00-23:01", ["AR.16.time.night"]],
  ["AR", 16, OCT, "Fri 18:00-02:00", [], ["AR.16.time.morning", "AR.16.time.night"]],
  ["AR", 16, OCT, "Sat 12:00-22:00; Sun 06:00-08:00", [], ["AR.16.hours.day"]],
  ["AR", 16, OCT, "Sat 12:00-22:00; Sun 08:00-10:00", []], // 10 hours off: counted by calendar day
  ["AR", 17, OCT, "Mon 15:00-02:00", []],
  ["CO", 16, OCT, "Sat 14:00-22:00; Sun 08:00-10:00", [], ["CO.16-17.hours.day"]],
  ["CO", 17, OCT, "Sat 12:00-21:00", ["CO.16-17.hours.day"]],
  ["CT", 17, OCT, "Mon 18:00-22:30", [], ["CT.16-17.time.school_night"]],
  ["CT", 17, OCT, "Mon 16:30-23:00", ["CT.16-17.hours.school_day"], ["CT.16-17.time.school_night"]],
  ["DE", 17, OCT, "Mon 15:00-20:01", ["DE.under18.school_plus_work_12h"]],
  ["DC", 17, JUL, "Mon 15:00-22:01", ["DC.16-17.time"]],
  ["HI", 15, OCT, "Sun 17:00-20:00", ["US.14-15.time.default"], ["HI.14-15.time.school_night"]],
  ["HI", 15, OCT, "Mon 17:00-19:30", ["US.14-15.time.default", "HI.14-15.time.school_night"]],
  ["ID", 15, OCT, "Sat 09:00-18:30", ["US.14-15.hours.day.non_school_day", "ID.14-15.hours.day"]],
  ["IA", 15, OCT, "Sat 09:00-16:00", [], ["IA.14-15.hours.school_day"]],
  ["KY", 17, OCT, "Mon 16:00-22:00; Fri 19:00-01:00", []],
  ["KY", 17, OCT, "Fri 20:00-01:01", ["KY.16-17.time.free_night"]],
  ["KY", 17, OCT, "Fri 19:00-01:01", ["KY.16-17.hours.school_day", "KY.16-17.time.free_night"]], // also 6 h 1 min on a school day
  ["LA", 17, OCT, "Mon 18:00-00:00", []],
  ["LA", 17, OCT, "Mon 18:00-00:01", ["LA.17.time.night"]],
  ["LA", 16, OCT, "Mon 18:00-23:01", ["LA.16.time.night"]],
  ["ME", 17, OCT, "Mon 17:00-22:15; Fri 15:00-23:00; Sat 08:00-18:00", []],
  ["ME", 17, OCT, "Mon 15:00-21:01", ["ME.16-17.hours.day.school_day"]],
  ["ME", 17, OCT, "Tue 06:30-07:30", ["ME.16-17.time.school_morning"]],
  ["ME", 15, ["2026-08-31", true], "Tue 17:00-20:00", ["ME.14-15.time.school_day_in_summer"]],
  ["MN", 17, OCT, "Tue 04:30-06:00", ["MN.16-17.time.school_morning"]],
  ["MN", 16, OCT, "Sun 20:00-00:00", ["MN.16-17.time.before_school_day"]],
  ["MT", 15, JUN_SCHOOL, "Mon 18:00-20:00", [], ["MT.14-15.time.summer"]],
  ["NV", 16, OCT, "Mon 20:00-23:01", ["NV.16-17.time.latest_before_school_day"]],
  ["NH", 16, JUL, all7("09:00-10:00"), ["NH.16-17.hours.week.vacation"]],
  ["OK", 15, JUN_SCHOOL, "Mon 16:00-19:00; Tue 16:00-19:00; Wed 16:00-19:00; Thu 16:00-19:00; Sat 09:00-17:00", ["US.14-15.hours.week.school_week"], ["OK.14-15.hours.week.school_week"]],
  ["VT", 14, OCT, all7("16:00-17:00"), ["VT.14-15.days.week"]],
  ["WI", 17, OCT, "Tue 10:00-12:00", ["WI.under18.outside_school"]],
  ["WY", 15, JUL, "Mon 07:00-16:00", ["US.14-15.hours.day.non_school_day", "WY.14-15.hours.day"]],
  ["WY", 15, JUL, "Mon 07:00-11:00; Mon 16:00-21:00", ["US.14-15.hours.day.non_school_day"]], // never 8 in 12
  // given times: minutes, past midnight, and dropped shifts
  ["CA", 16, OCT, "Fri 17:00-02:00; Sat 09:00-17:00", [], [], [{ start: 1020, end: 1470 }, null]],
  ["CA", 16, OCT, "Fri 17:00-22:00; Sat 09:00-17:00", ["CA.16-17.time.before_non_school_day"], [], [{ start: 1020, end: 1471 }, { start: 540, end: 1020 }]],
  ["VT", 14, OCT, all7("16:00-17:00"), [], [], [...Array(6).fill({ start: 960, end: 1020 }), null]],
  ["TX", 15, OCT, "Mon 15:30-19:30/30", [], [], [{ start: 930, end: 1140 }]], // the break stays when the shift is cut
  ["TX", 15, OCT, "Mon 10:00-23:00", [], [], [null]],
];

let failed = 0;
for (const [state, age, when, text, breaks, unsure = [], times] of CASES) {
  const got = secondCheck(makeWeek(state, age, ...when, text), times);
  try {
    assert.deepEqual({ breaks: ids(got.breaks), unsure: ids(got.unsure) }, { breaks: [...breaks].sort(), unsure: [...unsure].sort() });
  } catch {
    failed++;
    console.log(`FAIL ${state} ${age} ${when} ${text}\n  want ${JSON.stringify({ breaks, unsure })}\n  got  ${JSON.stringify({ breaks: got.breaks, unsure: got.unsure })}`);
  }
}
assert.equal(failed, 0, `${failed} of ${CASES.length} cases failed`);

// the shape and numbers of an answer
{
  const { breaks } = secondCheck(makeWeek("TX", 15, ...OCT, "Mon 16:00-19:30"));
  const day = breaks.find((b) => b.kind === "day_hours");
  assert.deepEqual([day.date, day.actual, day.limit], ["2026-10-05", 3.5, 3]);
  const clock = breaks.find((b) => b.kind === "clock");
  assert.deepEqual([clock.date, clock.shift, clock.actual, clock.limit], ["2026-10-05", "s1", "19:30", "19:00"]);
}
// Labor Day = first Monday of September
for (const [y, iso] of [[2025, "2025-09-01"], [2026, "2026-09-07"], [2027, "2027-09-06"]]) assert.equal(new Date(laborDay(y) * 86400000).toISOString().slice(0, 10), iso);

// bad input throws
assert.throws(() => secondCheck(makeWeek("TX", 15, "2026-10-06", true, "Mon 16:00-19:00")), /Monday/);
assert.throws(() => secondCheck(makeWeek("ZZ", 15, ...OCT, "Mon 16:00-19:00")), /Unknown state/);
// Indiana and Mississippi have no hour rule of their own in the list: federal rules only (added by the job's main AI, not the checker's author)
for (const s of ["IN", "MS"]) assert.deepEqual(ids(secondCheck(makeWeek(s, 15, ...OCT, "Mon 16:00-20:00")).breaks), ["US.14-15.hours.day.school_day", "US.14-15.time.default"]);
assert.throws(() => secondCheck(makeWeek("TX", 13, ...OCT, "Mon 16:00-19:00")), /Unknown age/);
assert.throws(() => secondCheck(makeWeek("TX", 15, ...OCT, "Mon 16:00-19:00"), []), /times/);
// unknown words in limits.json throw
for (const bad of [
  { kind: "mystery" },
  { kind: "day_hours", max: 3, on: "payday" },
  { kind: "week_hours", max: 3, when: "sometimes" },
  { kind: "clock", to: "19:00", on: "any", season: "spring" },
  { kind: "clock", to: "19:00", on: "any", surprise: 1 },
  { kind: "night", from: "22:00", to: "05:00", on: "any", part: "noon" },
]) assert.throws(() => validateLimit(bad), /Unknown/);

// limits.json covers every rule, for the same state and ages
assert.equal(RULES.length, 388);
assert.deepEqual(Object.keys(LIMITS).sort(), RULES.map((r) => r.id).sort());
for (const r of RULES) assert.deepEqual([LIMITS[r.id].state, LIMITS[r.id].ages], [r.jurisdiction, r.ages], r.id);

// every single limit of every rule can fire: round-the-clock weeks in all seasons, with and without school
const hit = new Set();
const states = [...new Set(RULES.map((r) => r.jurisdiction))].filter((s) => s !== "US");
const mondays = ["2026-03-09", "2026-06-08", "2026-07-06", "2026-08-31", "2026-09-14", "2026-10-05"];
for (const state of states) for (const age of [14, 15, 16, 17]) for (const monday of mondays) for (const school of [true, false]) {
  secondCheck(makeWeek(state, age, monday, school, all7("03:00-03:00")), undefined, (id, i) => hit.add(`${id}#${i}`));
}
const every = Object.entries(LIMITS).flatMap(([id, e]) => e.limits.map((_, i) => `${id}#${i}`));
assert.deepEqual(every.filter((k) => !hit.has(k)), [], "limits that never fire");

console.log(`OK: ${CASES.length} hand-made cases; ${every.length} limits of ${RULES.length} rules all fire; ${states.length} states.`);
