// Fact -> app input mapping. Written and frozen on the DEV split only (PROOF.md step 0c).
// A person typing the fact into the app would enter shifts/tasks; this does that by rules.
// One "atom" = one claim in the fact, run as its own checkShifts call. Results are unioned.

const SCHOOL_TUE = "2027-01-12"; // school year, Tuesday
const SUMMER_TUE = "2027-07-13"; // summer, Tuesday
const NONSCHOOL_SAT = "2027-01-16"; // Saturday during the school year
const SCHOOL_WEEK = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15", "2027-01-16", "2027-01-17"];
const SUMMER_WEEK = ["2027-07-12", "2027-07-13", "2027-07-14", "2027-07-15", "2027-07-16", "2027-07-17", "2027-07-18"];

const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, eighteen: 18, twenty: 20, forty: 40 };
const NUM = "(\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|eighteen|twenty|forty)";

const num = (s) => (WORDS[s] !== undefined ? WORDS[s] : Number(s));
const pad = (n) => String(n).padStart(2, "0");

/** Minutes-from-midnight -> "HH:MM". */
export function hhmm(totalMin) {
  const m = Math.round(totalMin);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Parse the fact's age text into app age bands. */
export function parseAge(ageText) {
  const t = String(ageText).trim().toLowerCase();
  if (/not stated|age not stated|unknown/.test(t)) return { kind: "not_stated", bands: [] };
  if (/^under 16$/.test(t)) return { kind: "ok", bands: ["14-15"] };
  const range = t.match(/^(\d{1,2})\s*[-–]\s*(\d{1,2})$/);
  const single = t.match(/^(\d{1,2})$/);
  let lo;
  let hi;
  if (range) [lo, hi] = [Number(range[1]), Number(range[2])];
  else if (single) lo = hi = Number(single[1]);
  else return { kind: "unparsed", bands: [] };
  if (hi < 14) return { kind: "under_14", bands: [] };
  const bands = [];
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

function hoursAtoms(text) {
  const out = [];
  const more = (s) => /more than|over|exceed/.test(s);
  // weeks
  const wk = new RegExp(`(more than |over |as many as |up to )?${NUM}\\s+hours\\b(?:(?!hours)[^,.;])*?(non-school week|school week)`, "g");
  for (const m of text.matchAll(wk)) {
    const n = num(m[2]);
    const total = more(m[1] || "") ? n + 0.5 : n;
    if (m[3] === "non-school week") out.push({ claim: "H_GT40_NONSCHOOL_WEEK", ...weekAtom(total, SUMMER_WEEK, false) });
    else out.push({ claim: "H_GT18_SCHOOL_WEEK", ...weekAtom(total, SCHOOL_WEEK, true) });
  }
  // days
  const dy = new RegExp(`(more than |over |as many as |up to )?${NUM}\\s+hours\\b(?:(?!hours)[^,.;])*?(non-school day|school day|per day)`, "g");
  for (const m of text.matchAll(dy)) {
    const n = num(m[2]);
    const len = more(m[1] || "") ? n + 0.5 : n;
    const scope = m[3];
    if (scope === "non-school day") {
      out.push({ claim: "H_GT8_NONSCHOOL_DAY", school_in_session: true, shifts: [shift(NONSCHOOL_SAT, "07:00", dur("07:00", len))] });
    } else if (scope === "school day" || /school days?/.test(text)) {
      out.push({ claim: "H_GT3_SCHOOL_DAY", school_in_session: true, shifts: [shift(SCHOOL_TUE, "15:00", dur("15:00", len))] });
    }
  }
  return out;
}

function weekAtom(total, dates, inSession) {
  // Mon-Fri blocks (3h from 15:00 in school weeks, 8h from 09:00 in summer), then Sat, then Sun.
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

function clockAtoms(text) {
  const out = [];
  const summerHint = /june 1[^.]*?labor day|\bsummer\b/.test(text);
  const after = new RegExp("(?:after|later than|past|as late as|until)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*([ap])\\.?m", "g");
  const seen = new Set();
  for (const m of text.matchAll(after)) {
    if (m[3] !== "p") continue;
    const h = Number(m[1]) + 12;
    const claim = h < 21 ? "H_AFTER_7PM" : "H_AFTER_9PM";
    if (seen.has(claim)) continue;
    seen.add(claim);
    if (claim === "H_AFTER_7PM") {
      out.push({ claim, school_in_session: true, shifts: [shift(SCHOOL_TUE, "17:00", "19:30")] });
    } else {
      const end = hhmm(Math.min(h * 60 + 30, 23 * 60 + 59));
      out.push({ claim, school_in_session: false, shifts: [shift(SUMMER_TUE, hhmm(Math.max(h - 1, 0) * 60), end)] });
      if (!summerHint) out.push({ claim, school_in_session: true, shifts: [shift(SCHOOL_TUE, hhmm(Math.max(h - 1, 0) * 60), end)] });
    }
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

// keyword -> { claim, tag } for tasks the app can take; null tag = recognised but the app has no matching task.
const TASKS = [
  [/sawmill/, "T_SAWMILL_WOOD", null],
  [/roofing|roof\b/, "T_ROOFING", null],
  [/power-driven machinery|power driven machinery/, "T_POWER_MACHINERY", "power_mower"],
  [/\boven\b|baking|\bbak(?:e|ed|es)\b/, "T_BAKING_COOKING", "baking"],
  [/fryer|rotisserie|\bgrill/, "T_FRYER", "cooking_grill_fryer"],
  [/dough mixer/, "T_DOUGH_MIXER", "food_slicer"],
  [/delivery driver|\bdriv(?:er|ing|e)\b/, "T_DRIVING", "driving"],
  [/meat slicer|slicers?/, "T_MEAT_SLICER", "food_slicer"],
  [/forklift/, "T_FORKLIFT", "forklift"],
  [/trash compactor|compactors?/, "T_TRASH_COMPACTOR", "baler_compactor"],
  [/\bbaler/, "T_BALER", "baler_compactor"],
  [/freezer|meat cooler/, "T_FREEZER_COOLER", "freezer_meat_cooler"],
  [/poultry|slaughter|meat processing/, "T_MEAT_POULTRY", null],
];

function taskAtoms(text) {
  const out = [];
  const seen = new Set();
  for (const [re, claim, tag] of TASKS) {
    if (!re.test(text) || seen.has(claim)) continue;
    seen.add(claim);
    if (claim === "T_DRIVING" && /\bdriving\b.*\bnot\b/.test(text)) continue;
    if (tag === null) out.push({ claim, notCovered: true });
    else out.push({ claim, school_in_session: true, shifts: [shift(NONSCHOOL_SAT, "09:00", "12:00", { tasks: [tag] })] });
  }
  return out;
}

const NIGHT = /(?:until|till|to|past)\s*(?:\d{1,2}\s*a\.?m|midnight)|after\s*(?:10|11)\s*p\.?m|after midnight/;
function californiaAtoms(text, state) {
  if (state !== "CA" || !NIGHT.test(text)) return [];
  return [{ claim: "CA_H_NIGHT", school_in_session: true, shifts: [shift(SCHOOL_TUE, "21:00", "23:59")] }];
}

/** All atoms for one fact. `unmapped` is true when nothing at all could be extracted. */
export function atomsForFact(fact, state) {
  const text = String(fact.what).toLowerCase();
  const age = parseAge(fact.age);
  const atoms = [...hoursAtoms(text), ...clockAtoms(text), ...taskAtoms(text), ...californiaAtoms(text, state)];
  const claims = [...new Set(atoms.map((a) => a.claim))];
  return { age, atoms, claims, unmapped: atoms.length === 0 };
}

// ---- finding -> label code ----
const TASK_FAMILIES = {
  T_MEAT_SLICER: /food_slicer_mixer|HO10/,
  T_DOUGH_MIXER: /food_slicer_mixer|HO11/,
  T_BAKING_COOKING: /baking_and_most_cooking/,
  T_FRYER: /fryer_manual_broiler_rotisserie/,
  T_DRIVING: /motor_vehicle_driving|HO2\.driving/,
  T_FORKLIFT: /HO7/,
  T_TRASH_COMPACTOR: /HO12/,
  T_BALER: /HO12/,
  T_POWER_MACHINERY: /power_machinery/,
  T_FREEZER_COOLER: /freezer_meat_prep/,
};

/** Map one engine finding to a label code, or null when it is outside the label space. */
export function findingCode(f, claim) {
  const ev = f.evidence || {};
  const id = f.rule_id || "";
  switch (ev.kind) {
    case "daily_hours":
      return ev.limit === 3 ? "H_GT3_SCHOOL_DAY" : ev.limit === 8 ? "H_GT8_NONSCHOOL_DAY" : null;
    case "weekly_hours":
      return ev.limit === 18 ? "H_GT18_SCHOOL_WEEK" : ev.limit === 40 ? "H_GT40_NONSCHOOL_WEEK" : null;
    case "time_window":
      // California time-window rules (any age) are the California night-hours limit.
      if (id.startsWith("CA.") && typeof ev.limit === "number" && ev.limit >= 1140) return "CA_H_NIGHT";
      if (ev.limit === 420) return "H_BEFORE_7AM";
      if (ev.limit === 1140) return "H_AFTER_7PM";
      if (ev.limit === 1260) return "H_AFTER_9PM";
      return null;
    case "school_hours":
      return "H_DURING_SCHOOL";
    case "task": {
      const fam = TASK_FAMILIES[claim];
      return fam && fam.test(id) ? claim : null;
    }
    default:
      return null;
  }
}
