// Independent second checker for US child-labor hour and night rules.
// Written only from rules-as-words.json (the quotes) and limits.json (their reading). See NOTES.md.
import { readFileSync } from "node:fs";

const LIMITS = JSON.parse(readFileSync(new URL("./limits.json", import.meta.url), "utf8"));

const DAY = 1440;
const SCHOOL_START = 8 * 60;
const SCHOOL_END = 15 * 60;
const SMALL_HOURS_END = 4 * 60;

// ---------- dates (day numbers since 1970-01-01, UTC) ----------
const toDay = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Bad date: ${iso}`);
  const n = Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000;
  if (toIso(n) !== iso) throw new Error(`Bad date: ${iso}`);
  return n;
};
const toIso = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
const weekday = (n) => new Date(n * 86400000).getUTCDay(); // 0 = Sunday
const yearOf = (n) => new Date(n * 86400000).getUTCFullYear();
const ymd = (y, m, d) => Date.UTC(y, m - 1, d) / 86400000;
export const laborDay = (y) => {
  const first = ymd(y, 9, 1);
  return first + ((8 - weekday(first)) % 7);
};

// ---------- clock ----------
const parseClock = (s) => {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(s);
  if (!m) throw new Error(`Bad time: ${s}`);
  return +m[1] * 60 + +m[2];
};
const fmt = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const hours = (min) => Math.round((min / 60) * 100) / 100;

// ---------- the vocabulary of limits.json: anything not listed here throws ----------
const between = (from, to) => (n) => n >= from(yearOf(n)) && n <= to(yearOf(n));
const not = (f) => (n) => !f(n);
const jun1LaborDay = between((y) => ymd(y, 6, 1), laborDay);
const jun21LaborDay = between((y) => ymd(y, 6, 21), laborDay);
const jul1LaborDay = between((y) => ymd(y, 7, 1), laborDay);
const jun1Sep1 = between((y) => ymd(y, 6, 1), (y) => ymd(y, 9, 1));

const SEASONS = {
  jun1_labor_day: jun1LaborDay,
  not_jun1_labor_day: not(jun1LaborDay),
  jun21_labor_day: jun21LaborDay,
  not_jun21_labor_day: not(jun21LaborDay),
  jul1_labor_day: jul1LaborDay,
  not_jul1_labor_day: not(jul1LaborDay),
  jun1_sep1: jun1Sep1,
  not_jun1_sep1: not(jun1Sep1),
  after_labor_day: (n) => n > laborDay(yearOf(n)),
  jan1_may31: (n) => n < ymd(yearOf(n), 6, 1),
};
// Oklahoma: "in session" = the Tuesday after Labor Day through May 31. A week counts if any of its days does.
const okSession = (n) => n < ymd(yearOf(n), 6, 1) || n > laborDay(yearOf(n));
const weekDays = (monday) => [0, 1, 2, 3, 4, 5, 6].map((i) => monday + i);
const WEEK_SEASONS = {
  ok_session_week: (monday) => weekDays(monday).some(okSession),
  not_ok_session_week: (monday) => !weekDays(monday).some(okSession),
  not_jun1_labor_day: (monday) => weekDays(monday).some(SEASONS.not_jun1_labor_day),
};

const ON = {
  any: () => true,
  school_day: (n, c) => c.isSchool(n),
  non_school_day: (n, c) => !c.isSchool(n),
  before_school_day: (n, c) => c.isSchool(n + 1),
  before_free_day: (n, c) => !c.isSchool(n + 1),
  school_day_before_school_day: (n, c) => c.isSchool(n) && c.isSchool(n + 1),
  not_school_day_before_school_day: (n, c) => !(c.isSchool(n) && c.isSchool(n + 1)),
  mon_thu: (n) => weekday(n) >= 1 && weekday(n) <= 4,
  fri_sun: (n) => [5, 6, 0].includes(weekday(n)),
  sun_thu: (n) => weekday(n) <= 4,
  fri_sat: (n) => weekday(n) >= 5,
  friday: (n) => weekday(n) === 5,
  sunday: (n) => weekday(n) === 0,
};
const WHEN = {
  any: () => true,
  in: (c) => c.inSession,
  out: (c) => !c.inSession,
};

const lookup = (table, key, what) => {
  if (!Object.hasOwn(table, key)) throw new Error(`Unknown ${what}: ${key}`);
  return table[key];
};
const appliesOn = (m, n, c) =>
  lookup(WHEN, m.when ?? "any", "when")(c) &&
  lookup(ON, m.on, "on")(n, c) &&
  (m.season === undefined || lookup(SEASONS, m.season, "season")(n));
const appliesToWeek = (m, c) =>
  lookup(WHEN, m.when, "when")(c) &&
  (m.season === undefined || lookup(WEEK_SEASONS, m.season, "week season")(c.monday));

// ---------- helpers over shifts ----------
// A shift here: { id, day, iso, start, end, brk, work, absStart, absEnd }, abs = minutes since the epoch.
const overlap = (s, from, to) => Math.max(0, Math.min(s.absEnd, to) - Math.max(s.absStart, from));
const startDays = (c) => [...new Set(c.shifts.map((s) => s.day))].sort((a, b) => a - b);
const workOn = (c, day) => c.shifts.filter((s) => s.day === day).reduce((t, s) => t + s.work, 0);
const weekWork = (c) => c.shifts.reduce((t, s) => t + s.work, 0);
const touchedDays = (s) => {
  const out = [];
  for (let d = s.day; d * DAY < s.absEnd; d++) out.push(d);
  return out;
};

const clocksOf = (c, juris) => c.rules.filter((r) => r.state === juris).flatMap((r) => r.limits.filter((m) => m.kind === "clock"));
/** Strictest settled evening limit of a day in one jurisdiction, in minutes after its midnight; undefined if none. */
const eveningLimit = (c, juris, day) => {
  const all = clocksOf(c, juris).filter((m) => !m.unsure && m.to && appliesOn(m, day, c)).map((m) => parseClock(m.to));
  return all.length ? Math.min(...all) : undefined;
};

/** Most work inside any window of `size` minutes. mode "low": breaks fall inside the window; "high": outside it. */
function busiestWindow(shifts, size, mode, accept = () => true) {
  const starts = new Set();
  for (const s of shifts) {
    for (const x of [s.absStart, s.absEnd - s.work]) starts.add(x);
    for (const x of [s.absEnd, s.absStart + s.work]) starts.add(x - size);
  }
  let best = { work: 0, last: null };
  for (const from of starts) {
    const inside = shifts.filter((s) => overlap(s, from, from + size) > 0).sort((a, b) => a.absStart - b.absStart);
    if (!inside.length || !accept(inside)) continue;
    const work = inside.reduce((t, s) => {
      const o = overlap(s, from, from + size);
      return t + (mode === "low" ? Math.max(0, o - s.brk) : Math.min(o, s.work));
    }, 0);
    if (work > best.work) best = { work, last: inside.at(-1), dates: new Set(inside.map((s) => s.day)).size };
  }
  return best;
}

// ---------- one function per kind ----------
// report(sure, { shift?, day?, actual?, limit?, why? })
const KINDS = {
  school_hours(m, c, report) {
    for (const s of c.shifts) {
      for (const d of touchedDays(s)) {
        if (c.isSchool(d) && overlap(s, d * DAY + SCHOOL_START, d * DAY + SCHOOL_END) > 0) {
          report(true, { shift: s, actual: `${fmt(s.start)}-${fmt(s.end)}`, limit: "08:00-15:00" });
          break;
        }
      }
    }
  },

  day_hours(m, c, report) {
    for (const day of startDays(c)) {
      if (!appliesOn(m, day, c)) continue;
      const work = workOn(c, day);
      const base = m.max * 60;
      if (work <= base) continue;
      const found = { day, actual: hours(work), limit: m.max };
      if (m.if_48h_in_5_days && work <= m.if_48h_in_5_days * 60 && startDays(c).length === 5) {
        // "except when 48 hours are worked in 5 days": exactly 48 lifts the day limit; near it the words are open.
        if (weekWork(c) === 48 * 60) continue;
        if (weekWork(c) < 48 * 60) {
          report(false, { ...found, why: "The longer day is for 48 hours worked in 5 days; this week has 5 days but fewer than 48 hours." });
          continue;
        }
      }
      report(true, found);
    }
  },

  week_hours(m, c, report) {
    if (appliesToWeek(m, c) && weekWork(c) > m.max * 60) report(true, { actual: hours(weekWork(c)), limit: m.max });
  },

  days_in_week(m, c, report) {
    const n = startDays(c).length;
    if (appliesToWeek(m, c) && n > m.max) report(true, { actual: n, limit: m.max });
  },

  average_day(m, c, report) {
    if (!appliesToWeek(m, c) || !c.shifts.length) return;
    const total = weekWork(c);
    const perWorked = total / startDays(c).length;
    if (total / 7 > m.max * 60) report(true, { actual: hours(total / 7), limit: m.max });
    else if (perWorked > m.max * 60) report(false, { actual: hours(perWorked), limit: m.max, why: m.unsure });
  },

  rolling_hours(m, c, report) {
    const size = m.window_hours * 60;
    const max = m.max * 60;
    const restOk = (inside) =>
      !m.rest_under_hours || inside.every((s, i) => i === 0 || s.absStart - inside[i - 1].absEnd < m.rest_under_hours * 60);
    // Report each date once: the busiest window whose last shift starts on that date.
    for (const day of startDays(c)) {
      const accept = (inside) => inside.at(-1).day === day && restOk(inside);
      const low = busiestWindow(c.shifts, size, "low", accept);
      if (low.work > max) {
        report(true, { day, actual: hours(low.work), limit: m.max });
        continue;
      }
      if (m.unsure) continue;
      const high = busiestWindow(c.shifts, size, "high", accept);
      if (high.work > max) {
        report(false, { day, actual: hours(high.work), limit: m.max, why: "It depends on when in the shift the unpaid break is." });
      }
    }
  },

  clock(m, c, report, juris) {
    const to = m.to && parseClock(m.to);
    const from = m.from && parseClock(m.from);
    for (const s of c.shifts) {
      if (to !== undefined && appliesOn(m, s.day, c) && s.end > to) {
        report(true, { shift: s, actual: fmt(s.end), limit: m.to });
      }
      if (from === undefined) continue;
      for (const d of touchedDays(s)) {
        if (!appliesOn(m, d, c)) continue;
        const startsHere = d === s.day;
        // The evening before may be allowed to run past midnight (12:30 a.m., 1 a.m., 3 a.m.).
        const eveningBefore = eveningLimit(c, juris, d - 1);
        const allowed = Math.max(0, (eveningBefore ?? 0) - DAY);
        if (!startsHere && eveningBefore !== undefined && s.end - (d - 1 - s.day) * DAY > eveningBefore) continue; // the evening limit reports it
        const early = overlap(s, d * DAY, d * DAY + from);
        if (early <= 0) continue;
        if (overlap(s, d * DAY + allowed, d * DAY + from) > 0) {
          report(true, { shift: s, actual: startsHere ? fmt(s.start) : "00:00", limit: m.from });
        } else if (startsHere) {
          report(false, {
            shift: s,
            actual: fmt(s.start),
            limit: m.from,
            why: "Starts after midnight but inside the late hours allowed for the evening before.",
          });
        }
      }
    }
  },

  // A night runs from the evening of one date to the morning of the next; `on` describes the evening's date.
  night(m, c, report) {
    const from = parseClock(m.from);
    const to = parseClock(m.to);
    if (!["evening", "morning", undefined].includes(m.part)) throw new Error(`Unknown part: ${m.part}`);
    for (const s of c.shifts) {
      for (const d of [s.day - 1, ...touchedDays(s)]) {
        const isMorningSide = d < s.day;
        if ((m.part === "evening" && isMorningSide) || (m.part === "morning" && !isMorningSide)) continue;
        if (!appliesOn(m, d, c)) continue;
        if (overlap(s, d * DAY + from, (d + 1) * DAY + to) <= 0) continue;
        report(true, {
          shift: s,
          actual: isMorningSide ? fmt(s.start) : fmt(s.end),
          limit: isMorningSide ? m.to : m.from,
        });
        break;
      }
    }
  },

  // Ohio 4109.07(D)(1): not before 7 on a school day, except after 6 if not employed after 8 p.m. the night before.
  oh_morning(m, c, report) {
    for (const s of c.shifts) {
      if (!c.isSchool(s.day) || s.start >= 7 * 60) continue;
      if (s.start < 6 * 60) {
        report(true, { shift: s, actual: fmt(s.start), limit: "06:00" });
        continue;
      }
      const lateBefore = c.shifts.some((p) => p.day < s.day && overlap(p, (s.day - 1) * DAY + 20 * 60, s.day * DAY) > 0);
      if (lateBefore) report(true, { shift: s, actual: fmt(s.start), limit: "07:00" });
      else if (s.day === c.monday) {
        report(false, { shift: s, actual: fmt(s.start), limit: "07:00", why: "6 to 7 a.m. is fine only without work after 8 p.m. the night before, and that Sunday is not in this week." });
      }
    }
  },
};

// ---------- strict validation of limits.json ----------
const FIELDS = {
  school_hours: { need: [], may: [] },
  day_hours: { need: ["max", "on"], may: ["when", "season", "unsure", "if_48h_in_5_days"] },
  week_hours: { need: ["max", "when"], may: ["season", "unsure"] },
  days_in_week: { need: ["max", "when"], may: ["unsure"] },
  average_day: { need: ["max", "when", "unsure"], may: [] },
  rolling_hours: { need: ["max", "window_hours"], may: ["unsure", "rest_under_hours"] },
  clock: { need: ["on"], may: ["from", "to", "when", "season", "unsure"] },
  night: { need: ["from", "to", "on"], may: ["when", "part"] },
  oh_morning: { need: [], may: [] },
};
export function validateLimit(m) {
  const { need, may } = lookup(FIELDS, m.kind, "kind");
  lookup(KINDS, m.kind, "kind");
  for (const f of need) if (m[f] === undefined) throw new Error(`${m.kind} needs ${f}`);
  for (const f of Object.keys(m)) if (f !== "kind" && !need.includes(f) && !may.includes(f)) throw new Error(`Unknown field on ${m.kind}: ${f}`);
  if (m.when !== undefined) lookup(WHEN, m.when, "when");
  if (m.on !== undefined) lookup(ON, m.on, "on");
  if (m.season !== undefined) lookup(m.kind === "week_hours" ? WEEK_SEASONS : SEASONS, m.season, "season");
  if (m.part !== undefined && !["evening", "morning"].includes(m.part)) throw new Error(`Unknown part: ${m.part}`);
  if (m.max !== undefined && !(typeof m.max === "number" && m.max > 0)) throw new Error(`Bad max: ${m.max}`);
  if (m.kind === "clock" && !m.from && !m.to) throw new Error("clock needs from or to");
  for (const f of ["from", "to"]) if (m[f] !== undefined) parseClock(m[f]);
}
for (const [id, e] of Object.entries(LIMITS)) {
  if (!["enforced", "enforced_with_unsure_part"].includes(e.status)) throw new Error(`${id}: unknown status ${e.status}`);
  if (!e.limits?.length) throw new Error(`${id}: no limits`);
  try {
    e.limits.forEach(validateLimit);
  } catch (err) {
    throw new Error(`${id}: ${err.message}`);
  }
}
/** No hour or night rule of their own in rules-as-words.json, so only the federal ones are checked. */
const FEDERAL_ONLY = ["IN", "MS"];
const STATES = new Set([...Object.values(LIMITS).map((e) => e.state), ...FEDERAL_ONLY]);

function readShifts(week, times, monday) {
  if (times !== undefined && times.length !== week.shifts.length) throw new Error("times must match week.shifts");
  const out = [];
  week.shifts.forEach((raw, i) => {
    let t = times === undefined ? undefined : times[i];
    if (t === null) return;
    if (t === undefined) {
      if (times !== undefined) throw new Error(`times[${i}] is missing`);
      const start = parseClock(raw.start);
      const end = parseClock(raw.end);
      t = { start, end: end <= start ? end + DAY : end };
    }
    const { start, end } = t;
    if (!(Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start < DAY && end > start && end <= start + DAY)) {
      throw new Error(`Bad times for shift ${raw.id}: ${start}-${end}`);
    }
    const day = toDay(raw.date);
    if (day < monday || day > monday + 6) throw new Error(`Shift ${raw.id} is outside the week`);
    const brk = Math.min(raw.break_min ?? 0, end - start);
    if (!(brk >= 0)) throw new Error(`Bad break for shift ${raw.id}`);
    out.push({ id: raw.id, day, start, end, brk, work: end - start - brk, absStart: day * DAY + start, absEnd: day * DAY + end });
  });
  return out.sort((a, b) => a.absStart - b.absStart);
}

/** onHit(id, limitIndex) is only for the tests: it is called whenever a limit reports something. */
export function secondCheck(week, times, onHit) {
  if (week.state === "US" || !STATES.has(week.state)) throw new Error(`Unknown state: ${week.state}`);
  if (![14, 15, 16, 17].includes(week.age)) throw new Error(`Unknown age: ${week.age}`);
  if (typeof week.school_in_session !== "boolean") throw new Error("school_in_session must be true or false");
  const monday = toDay(week.week_start);
  if (weekday(monday) !== 1) throw new Error("week_start must be a Monday");

  const c = {
    monday,
    inSession: week.school_in_session,
    // Last week and next week are like this one, so the weekday alone decides.
    isSchool: (n) => week.school_in_session && weekday(n) >= 1 && weekday(n) <= 5,
    shifts: readShifts(week, times, monday),
    rules: Object.entries(LIMITS)
      .filter(([, e]) => (e.state === "US" || e.state === week.state) && e.ages.includes(week.age))
      .map(([id, e]) => ({ id, ...e })),
  };

  const breaks = [];
  const unsure = [];
  const put = (list, rule, m, f, extra) => {
    const item = { id: rule.id, kind: m.kind };
    const day = f.shift?.day ?? f.day;
    if (day !== undefined) item.date = toIso(day);
    if (f.shift) item.shift = f.shift.id;
    item.actual = f.actual;
    item.limit = f.limit;
    Object.assign(item, extra);
    const same = (x) => x.id === item.id && x.kind === item.kind && x.date === item.date && x.shift === item.shift && x.limit === item.limit;
    if (!list.some(same)) list.push(item);
  };

  for (const rule of c.rules) {
    for (const [index, m] of rule.limits.entries()) {
      // An `unsure` text turns every finding of that limit into "unsure"; average_day decides by itself.
      const settledLimit = !m.unsure || m.kind === "average_day";
      lookup(KINDS, m.kind, "kind")(
        m,
        c,
        (sure, f) => {
          onHit?.(rule.id, index);
          if (sure && settledLimit) put(breaks, rule, m, f);
          else put(unsure, rule, m, f, { why: f.why ?? m.unsure });
        },
        rule.state,
      );
    }
  }

  // Small hours: a shift that STARTS between midnight and 4 a.m. may be the tail of the night before. If no
  // rule of that jurisdiction already breaks for the shift, but the evening before had a limit, say unsure.
  const clockKinds = ["clock", "night", "oh_morning"];
  for (const s of c.shifts.filter((x) => x.start < SMALL_HOURS_END)) {
    for (const juris of ["US", week.state]) {
      const mine = c.rules.filter((r) => r.state === juris);
      const caught = [...breaks, ...unsure].some((b) => b.shift === s.id && b.date === toIso(s.day) && clockKinds.includes(b.kind) && mine.some((r) => r.id === b.id));
      if (caught) continue;
      for (const rule of mine) {
        for (const m of rule.limits) {
          if (m.kind !== "clock" || m.unsure || !m.to || !appliesOn(m, s.day - 1, c)) continue;
          if (s.end + DAY > parseClock(m.to)) {
            put(unsure, rule, m, { shift: s, actual: fmt(s.start), limit: m.to }, { why: "Starts after midnight; the words do not say if that is still 'after' the evening limit of the day before." });
          }
        }
      }
    }
  }

  // A settled break makes the same rule's doubt about the same shift or day pointless.
  const settled = (u) => breaks.some((b) => b.id === u.id && b.date === u.date && b.shift === u.shift);
  return { breaks, unsure: unsure.filter((u) => !settled(u)) };
}

export { LIMITS };
