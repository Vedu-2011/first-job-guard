// Fact -> app input mapping, VERSION 2 (job 060, Dec 20 2026). mapping.mjs (v1) stays frozen for the old held-out numbers.
// v2 was written AFTER reading the v2 misses (docs/proof/MISSES-V2.md), so any v2 score made with it is ANALYSIS, never held-out.
// What changed from v1 (every change is listed in docs/proof/ANALYSIS-V2-AFTER.md):
//  - ages: "under 18", "under 14", "N+", ranges that start under 14, single ages under 14 -> the new "13 or younger" band
//  - hours: "a day", "daily", "per (work)week", "weekly", "hours/day", "the daily and weekly limits", "more than" carried along a list
//  - clock: "beyond", "after midnight", "between 10 p.m. and 7 a.m.", "overnight", "at about 10:15 p.m.", "as late as 1 a.m."
//  - tasks: the new task tags (fryer by hand, dough mixer, saws, woodworking, man lift, metal press, roofing, meat machines)
//  - an under-14 fact with nothing else in it is entered as one plain shift (that is all a person would type)
// Counting follows jg2's fixtures: exactly at a limit is OK; one minute past is a breach.

const SCHOOL_TUE = "2027-01-12";
const SUMMER_TUE = "2027-07-13";
const NONSCHOOL_SAT = "2027-01-16";
const SCHOOL_WEEK = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15", "2027-01-16", "2027-01-17"];
const SUMMER_WEEK = ["2027-07-12", "2027-07-13", "2027-07-14", "2027-07-15", "2027-07-16", "2027-07-17", "2027-07-18"];

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, eighteen: 18, twenty: 20, forty: 40 };
const NUM = "(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|eighteen|twenty|forty)";
const STANDARD_LIMITS = new Set([3, 8, 18, 40]);

const num = (s) => (WORDS[s] !== undefined ? WORDS[s] : Number(s));
const pad = (n) => String(n).padStart(2, "0");
export function hhmm(totalMin) {
  const m = Math.round(totalMin);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Age text -> app age bands (v2 adds "under-14"). */
export function parseAge2(ageText) {
  const t = String(ageText).trim().toLowerCase();
  if (/not stated|unknown/.test(t)) return { kind: "not_stated", bands: [] };
  if (/^under 18$/.test(t)) return { kind: "ok", bands: ["14-15", "16-17"] };
  if (/^under 16$/.test(t)) return { kind: "ok", bands: ["14-15"] };
  if (/^under 14$/.test(t)) return { kind: "ok", bands: ["under-14"] };
  const plus = t.match(/^(\d{1,2})\s*\+$/);
  const range = t.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})$/);
  const single = t.match(/^(\d{1,2})$/);
  let lo;
  let hi;
  if (plus) [lo, hi] = [Number(plus[1]), 17];
  else if (range) [lo, hi] = [Number(range[1]), Number(range[2])];
  else if (single) lo = hi = Number(single[1]);
  else return { kind: "unparsed", bands: [] };
  const bands = [];
  if (lo < 14) bands.push("under-14");
  if (lo <= 15 && hi >= 14) bands.push("14-15");
  if (lo <= 17 && hi >= 16) bands.push("16-17");
  if (bands.length === 0) return { kind: "adult", bands: [] };
  return { kind: "ok", bands };
}

const shift = (date, start, end, extra = {}) => ({ date, start, end, tasks: [], ...extra });
const dur = (start, hours) => {
  const [h, m] = start.split(":").map(Number);
  return hhmm(h * 60 + m + hours * 60);
};
// "more than N" -> one minute past N (jg2: one minute past the limit is a breach). A standard limit in a list that says
// "more than" once ("more than 3 hours daily and 18 hours weekly") carries the "more than".
const amount = (n, said, text) => (/more than|over|exceed|beyond/.test(said || "") || (STANDARD_LIMITS.has(n) && /more than/.test(text)) ? n + 1 / 60 : n);

function weekAtom(total, dates, inSession) {
  const weekday = inSession ? 3 : 8;
  const start = inSession ? "15:00" : "09:00";
  const shifts = [];
  let left = total;
  for (let i = 0; i < 5 && left > 0; i++) {
    const h = Math.min(weekday, left);
    shifts.push(shift(dates[i], start, dur(start, h)));
    left -= h;
  }
  for (let i = 5; i < 7 && left > 0; i++) {
    const h = Math.min(8, left);
    shifts.push(shift(dates[i], "09:00", dur("09:00", h)));
    left -= h;
  }
  return { school_in_session: inSession, shifts };
}

const schoolWeekAtom = (n) => ({ claim: "H_GT18_SCHOOL_WEEK", ...weekAtom(n, SCHOOL_WEEK, true) });
const summerWeekAtom = (n) => ({ claim: "H_GT40_NONSCHOOL_WEEK", ...weekAtom(n, SUMMER_WEEK, false) });
const schoolDayAtom = (n) => ({ claim: "H_GT3_SCHOOL_DAY", school_in_session: true, shifts: [shift(SCHOOL_TUE, "15:00", dur("15:00", n))] });
const offDayAtom = (n) => ({ claim: "H_GT8_NONSCHOOL_DAY", school_in_session: true, shifts: [shift(NONSCHOOL_SAT, "07:00", dur("07:00", n))] });

function hoursAtoms(text) {
  const out = [];
  const duringSchool = /during school|school days?|school weeks?|school year/.test(text) && !/non-school/.test(text);
  const wk = new RegExp(`(more than |over |as many as |up to )?${NUM}\\s+hours?\\b(?:(?!hours)[^,.;])*?(non-school weeks?|school weeks?|per workweek|per week|a week|weekly|/week)`, "g");
  for (const m of text.matchAll(wk)) {
    const n = num(m[2]);
    const total = amount(n, m[1], text);
    if (/non-school/.test(m[3])) out.push(summerWeekAtom(total));
    else if (/school week/.test(m[3])) out.push(schoolWeekAtom(total));
    else if (n <= 18 || (duringSchool && n < 40)) out.push(schoolWeekAtom(total));
    else out.push(summerWeekAtom(total));
  }
  const dy = new RegExp(`(more than |over |as many as |up to )?${NUM}\\s+hours?\\b(?:(?!hours)[^,.;])*?(non-school days?|school days?|per day|a day|daily|/day)`, "g");
  for (const m of text.matchAll(dy)) {
    const n = num(m[2]);
    const len = amount(n, m[1], text);
    if (/non-school/.test(m[3])) out.push(offDayAtom(len));
    else if (/school day/.test(m[3])) out.push(schoolDayAtom(len));
    else if (n <= 3 || (duringSchool && n < 8)) out.push(schoolDayAtom(len));
    else out.push(offDayAtom(len));
  }
  if (/more than the daily and weekly limits/.test(text) && duringSchool) out.push(schoolDayAtom(3 + 1 / 60), schoolWeekAtom(18 + 1 / 60));
  // one atom per claim + length
  const seen = new Set();
  return out.filter((a) => {
    const k = `${a.claim}|${a.shifts.map((s) => s.end).join(",")}`;
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

function lateAtom(endMin, summerHint) {
  // A night shift that ends at endMin (minutes; past midnight is > 1440): entered as 21:00 -> end, overnight when needed.
  // Two hours long, so a late shift does not also read as "more than 3 hours on a school day" (analysis fix, job 060).
  const end = hhmm(endMin % 1440);
  const start = hhmm((endMin - 120 + 1440) % 1440);
  const out = [{ claim: "H_AFTER_9PM", school_in_session: false, shifts: [shift(SUMMER_TUE, start, end)] }];
  if (!summerHint) out.push({ claim: "H_AFTER_9PM", school_in_session: true, shifts: [shift(SCHOOL_TUE, start, end)] });
  return out;
}

function clockAtoms(text) {
  const out = [];
  const summerHint = /june 1[^.]*?labor day|\bsummer\b/.test(text);
  const after = /(?:after|later than|past|beyond|as late as|until)\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m/g;
  const seen = new Set();
  for (const m of text.matchAll(after)) {
    const h = Number(m[1]) % 12;
    const min = Number(m[2] || 0);
    if (m[3] === "p") {
      const at = (h + 12) * 60 + min;
      const claim = at < 21 * 60 ? "H_AFTER_7PM" : "H_AFTER_9PM";
      if (seen.has(claim)) continue;
      seen.add(claim);
      if (claim === "H_AFTER_7PM") out.push({ claim, school_in_session: true, shifts: [shift(SCHOOL_TUE, "17:00", hhmm(at + 1))] });
      else out.push(...lateAtom(Math.min(at + 1, 23 * 60 + 59), summerHint));
    } else if (h <= 5 && !seen.has("H_AFTER_9PM")) {
      // "as late as 1 a.m." / "until 2 a.m.": a night shift that runs past midnight
      seen.add("H_AFTER_9PM");
      out.push(...lateAtom(1440 + h * 60 + min, summerHint));
    }
  }
  if (!seen.has("H_AFTER_9PM") && /after midnight|between (?:9|10|11)\s*p\.?m\.?\s*and|overnight shifts?/.test(text)) {
    seen.add("H_AFTER_9PM");
    out.push(...lateAtom(23 * 60 + 59, summerHint));
  }
  const atAbout = text.match(/at (?:about |around )?(\d{1,2})(?::(\d{2}))?\s*p\.?m/);
  if (atAbout && !seen.has("H_AFTER_9PM") && /later than|too late|late/.test(text)) {
    const at = (Number(atAbout[1]) % 12 + 12) * 60 + Number(atAbout[2] || 0);
    if (at > 21 * 60) out.push(...lateAtom(at, summerHint));
  }
  const before = text.match(/before\s*(\d{1,2})(?::\d{2})?\s*a\.?m/);
  if (before && Number(before[1]) <= 7) {
    const sh = Math.max(Number(before[1]) - 1, 0) * 60 + 30;
    out.push({ claim: "H_BEFORE_7AM", school_in_session: true, shifts: [shift(SCHOOL_TUE, hhmm(sh), hhmm(sh + 60))] });
  }
  if (/during school hours|while school (?:was|is) in session|when school (?:was|is) in session/.test(text)) {
    out.push({ claim: "H_DURING_SCHOOL", school_in_session: true, shifts: [shift(SCHOOL_TUE, "10:00", "12:00")] });
  }
  return out;
}

// [pattern, label code (claim), app task tag]. Order matters only for which tag a phrase gets; each claim is entered once
// with every tag that matched it. Label taxonomy: docs/proof/PROOF-V2.md.
const TASKS = [
  [/without automatic basket|manual(?:ly)? (?:\w+ )*?fr(?:yer|ier)s?|manually lower/, "T_FRYER", "fryer_manual"],
  [/fryer|rotisserie|\bgrills?\b|hot oil/, "T_FRYER", "cooking_grill_fryer"],
  [/\bovens?\b|baking|\bbak(?:e|ed|es)\b|\bcook(?:ed|ing)?\b/, "T_BAKING_COOKING", "baking"],
  [/dough mixer|dough sheeter|batter mixer/, "T_DOUGH_MIXER", "dough_mixer"],
  [/bread slicer/, "T_POWER_MACHINERY", "food_slicer"],
  [/meat slicer|(?<!bread )\bslicers?\b/, "T_MEAT_SLICER", "food_slicer"],
  [/chop saw|rip saw|planer|woodworking|milling machine|sawmill|lumber/, "T_SAWMILL_WOOD", "woodworking_machine"],
  [/sawmill|logging/, "T_SAWMILL_WOOD", "logging_sawmill"],
  [/chain ?saw|circular saw|wood ?chipper|abrasive/, "T_POWER_MACHINERY", "power_saw"],
  [/man ?lift|hoist|crane/, "T_POWER_MACHINERY", "crane_hoist"],
  [/metal forming|punch press|press brake|grinder for cutting metal/, "T_POWER_MACHINERY", "metal_machine"],
  [/meat mixers?|power-driven meat (?:mixers?|grinders?)/, "T_POWER_MACHINERY", "meat_grinder"],
  [/power-driven machinery|power driven machinery|golf cart|motorized utility vehicle|pressure washer/, "T_POWER_MACHINERY", "power_mower"],
  [/meat-processing|meat processing|poultry|slaughter/, "T_MEAT_POULTRY", "meat_grinder"],
  [/roofing|\broofs?\b/, "T_ROOFING", "roofing"],
  [/delivery driver|\bdriv(?:er|ing|e)\b(?![- ]?thr)|\bdrove\b|motor vehicle/, "T_DRIVING", "driving"],
  [/forklift/, "T_FORKLIFT", "forklift"],
  [/trash compactor|compactors?/, "T_TRASH_COMPACTOR", "baler_compactor"],
  [/\bbaler/, "T_BALER", "baler_compactor"],
  [/freezer|meat cooler/, "T_FREEZER_COOLER", "freezer_meat_cooler"],
];

function taskAtoms(text) {
  const byClaim = new Map();
  for (const [re, claim, tag] of TASKS) {
    if (!re.test(text)) continue;
    if (claim === "T_DRIVING" && /\bdriving\b.*\bnot\b/.test(text)) continue;
    byClaim.set(claim, [...new Set([...(byClaim.get(claim) || []), tag])]);
  }
  // A manual fryer is entered as that, not also as the plain fryer (which would add a "can't tell").
  const fry = byClaim.get("T_FRYER");
  if (fry && fry.includes("fryer_manual")) byClaim.set("T_FRYER", ["fryer_manual"]);
  return [...byClaim].map(([claim, tags]) => ({ claim, school_in_session: true, shifts: [shift(NONSCHOOL_SAT, "09:00", "12:00", { tasks: tags })] }));
}

const NIGHT = /(?:until|till|to|past)\s*(?:\d{1,2}\s*a\.?m|midnight)|after\s*(?:10|11)\s*p\.?m|after midnight|between (?:10|11) p\.?m/;
function californiaAtoms(text, state) {
  if (state !== "CA" || !NIGHT.test(text)) return [];
  return [{ claim: "CA_H_NIGHT", school_in_session: true, shifts: [shift(SCHOOL_TUE, "21:00", "23:59")] }];
}

/** All atoms for one fact (v2). */
export function atomsForFact2(fact, state) {
  const text = String(fact.what).toLowerCase();
  const age = parseAge2(fact.age);
  const atoms = [...hoursAtoms(text), ...clockAtoms(text), ...taskAtoms(text), ...californiaAtoms(text, state)];
  // Someone 13 or younger with no hours or task in the fact still has a job: one plain after-school shift.
  if (atoms.length === 0 && age.bands.includes("under-14")) {
    atoms.push({ claim: "AGE_UNDER_14", only_bands: ["under-14"], school_in_session: true, shifts: [shift(SCHOOL_TUE, "16:00", "17:00")] });
  }
  const claims = [...new Set(atoms.map((a) => a.claim))];
  return { age, atoms, claims, unmapped: atoms.length === 0 };
}

// ---- finding -> label code (v2) ----
const TASK_FAMILIES2 = {
  T_MEAT_SLICER: /food_slicer_mixer|HO10/,
  T_DOUGH_MIXER: /food_slicer_mixer|HO11/,
  T_BAKING_COOKING: /baking_and_most_cooking/,
  T_FRYER: /fryer_manual_broiler_rotisserie/,
  T_DRIVING: /motor_vehicle_driving|HO2\.driving/,
  T_FORKLIFT: /HO7/,
  T_TRASH_COMPACTOR: /HO12/,
  T_BALER: /HO12/,
  T_POWER_MACHINERY: /power_machinery|food_slicer_mixer|boiler_engine_rooms_hoisting|HO5\.|HO7\.|HO8\.|HO10\.|HO11\.|HO14\./,
  T_SAWMILL_WOOD: /power_machinery|HO4\.|HO5\.|HO14\./,
  T_ROOFING: /HO16\.|transport_warehouse_utilities_construction/,
  T_MEAT_POULTRY: /HO10\.|food_slicer_mixer/,
  T_FREEZER_COOLER: /freezer_meat_prep/,
};

/** v2 scoring map. Changes from v1: stricter-state limits also count when the federal number is broken too; under-14 note;
 * wider task families for the new task tags. */
export function findingCode2(f, claim) {
  const ev = f.evidence || {};
  const id = f.rule_id || "";
  if (id === "US.min_age.14" && f.verdict === "may_break") return "AGE_UNDER_14";
  const actual = typeof ev.actual === "number" ? ev.actual : null;
  const limit = typeof ev.limit === "number" ? ev.limit : null;
  switch (ev.kind) {
    case "daily_hours":
      if (limit === null || actual === null) return null;
      if (limit <= 3 && actual > 3) return "H_GT3_SCHOOL_DAY";
      if (limit <= 8 && actual > 8) return "H_GT8_NONSCHOOL_DAY";
      return null;
    case "weekly_hours":
      if (limit === null || actual === null) return null;
      if (limit <= 18 && actual > 18) return "H_GT18_SCHOOL_WEEK";
      if (limit <= 40 && actual > 40) return "H_GT40_NONSCHOOL_WEEK";
      return null;
    case "time_window":
      if (id.startsWith("CA.") && limit !== null && limit >= 1140) return "CA_H_NIGHT";
      if (limit === 420) return "H_BEFORE_7AM";
      if (limit === 1140) return "H_AFTER_7PM";
      if (limit === 1260) return "H_AFTER_9PM";
      return null;
    case "school_hours":
      return "H_DURING_SCHOOL";
    case "task": {
      const fam = TASK_FAMILIES2[claim];
      return fam && fam.test(id) ? claim : null;
    }
    default:
      return null;
  }
}
