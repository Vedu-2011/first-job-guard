/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * The live rule engine: evaluates jg2's rules (lib/rules/data/rules.*.json) against one week of shifts and,
 * if given, one pay stub. A TypeScript port of jg2's reference checker (_data/cosmo/rules/_build/check_fixtures.py);
 * tests/rules/fixtures.test.ts runs every fixture through it.
 *
 * Counting choices (jg2's, written in LIMITS.md — the fixtures assume them):
 *  - hours are net of the unpaid break and counted on the day the shift STARTS;
 *  - a school week is any week with at least one school day (Mon–Sun); in California a school day is 240+ school minutes;
 *  - every rule is applied on its own, so "the stricter wins" because both a federal and a state rule can fire;
 *  - tipped workers skip the plain minimum-wage rules; waivable rules still say "may break" (with a note in the wording).
 * Pure: no clock, no network. "Today" never enters; dates come from the shifts and the stub.
 */
import { loadRuleFile, isStateCode, type Rule } from "../data/rules";
import { federalRules } from "../federal";
import { extraTippedRules } from "../extra";

export type Severity = "may_break_rule" | "cant_tell";
const M: Severity = "may_break_rule";
const C: Severity = "cant_tell";

export interface CalendarDay {
  weekday: string;
  school: boolean;
  school_minutes: number;
  school_start: string | null;
  school_end: string | null;
  holiday: boolean;
  /** true when school_minutes is the app's guess (6 hours), not a length the person gave. */
  school_minutes_assumed?: boolean;
}
export interface EngineShift { date: string; start: string; end: string; unpaid_break_minutes: number; tasks: string[] }
export interface EngineProfile {
  age: number;
  state: string;
  job_start_date: string;
  tipped: boolean;
  student: boolean;
}
export interface EnginePay {
  period_start: string;
  period_end: string;
  rate_cents: number;
  hours_regular: number;
  hours_ot: number;
  ot_rate_cents: number | null;
  cash_wage_cents: number | null;
  tips_cents: number;
  premium_pay_hours: number;
  items_present: string[];
}
export interface EngineInput {
  profile: EngineProfile;
  calendar: Record<string, CalendarDay>;
  shifts: EngineShift[];
  paystub?: EnginePay | null;
}

/** What a rule found. `kind` says which number `actual` / `limit` are (hours, or minutes after midnight, or cents). */
export interface Hit {
  rule: Rule;
  severity: Severity;
  date: string | null;
  kind: "daily_hours" | "work_plus_school" | "weekly_hours" | "days_week" | "time_window" | "school_hours" | "task" | "meal" | "pay" | "overtime";
  actual?: number;
  limit?: number;
  /** Set when the rule only covers an 18-year-old who is still in high school (AL, NV). */
  at18?: true;
}
/**
 * One hit per rule, severity, date and kind. The kind matters: one rule can hold several limits (MA 16-17: 9 hours a day, 6 days and
 * 48 hours a week), and going over one must not hide going over another.
 */
export const hitKey = (h: Hit): string => `${h.rule.id}|${h.severity}|${h.date ?? ""}|${h.kind}`;
export interface PayNote { expectedOt: number; givenOt: number }
export interface EngineResult { hits: Hit[]; pay: PayNote | null; unhandled: string[] }

type Chk = Record<string, any>;
interface PreShift { date: string; a: number; b: number; net: number; brk: number; tasks: string[] }

const DAY = 1440;
const mins = (t: string): number => {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
};
const addDay = (date: string): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
};
const daysBetween = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const laborDay = (y: number): string => {
  const d = new Date(Date.UTC(y, 8, 1));
  while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const isSummer = (date: string): boolean => {
  const y = Number(date.slice(0, 4));
  return date >= `${y}-06-01` && date <= laborDay(y);
};

class Ctx {
  shifts: PreShift[];
  weekDates: string[];
  constructor(private input: EngineInput, private juris: string) {
    this.shifts = input.shifts.map((s) => {
      const a = mins(s.start);
      let b = mins(s.end);
      if (b <= a) b += DAY;
      return { date: s.date, a, b, net: b - a - s.unpaid_break_minutes, brk: s.unpaid_break_minutes, tasks: s.tasks };
    });
    this.weekDates = Object.keys(input.calendar).sort().slice(0, 7);
  }
  get cal() { return this.input.calendar; }
  get p() { return this.input.profile; }
  school(date: string): boolean {
    const e = this.cal[date];
    if (!e || !e.school) return false;
    return this.juris === "CA" ? e.school_minutes >= 240 : true;
  }
  schoolWeek(): boolean { return this.weekDates.some((d) => this.school(d)); }
  dayMinutes(): Map<string, number> {
    const t = new Map<string, number>();
    for (const s of this.shifts) t.set(s.date, (t.get(s.date) ?? 0) + s.net);
    return t;
  }
  weekday(date: string): string { return this.cal[date]?.weekday ?? ""; }
}

function whenOk(rule: Rule, ctx: Ctx, date: string, unhandled: Set<string>): boolean {
  for (const [k, v] of Object.entries(rule.when ?? {})) {
    if (k === "season") {
      if ((v === "summer" || v === "summer_or_long_holiday") && !isSummer(date)) return false;
      if (v === "not_summer" && isSummer(date)) return false;
    } else if (k === "next_day") {
      if ((v === "school_day") !== ctx.school(addDay(date))) return false;
    } else if (k === "school") {
      if (v === "in_session" && !ctx.school(date)) return false;
      if (v === "holiday_or_summer" && ctx.school(date)) return false;
    } else unhandled.add(`when:${k}`);
  }
  return true;
}

function weekOk(wt: string | null | undefined, ctx: Ctx): boolean {
  if (wt === null || wt === undefined || wt === "any") return true;
  return ctx.schoolWeek() === (wt === "school_week");
}

function dayOk(c: Chk, ctx: Ctx, date: string): boolean {
  const type = c.day_type ?? "any";
  const sch = ctx.school(date);
  const nxt = ctx.school(addDay(date));
  if (type === "school_day" && !sch) return false;
  if (type === "non_school_day" && sch) return false;
  if (type === "school_day_not_before_non_school_day" && !(sch && nxt)) return false;
  if (type === "non_school_day_or_day_before_non_school_day" && !(!sch || !nxt)) return false;
  if (type === "day_before_school_day" && !nxt) return false;
  if (c.unless === "no_school_next_day" && !nxt) return false;
  if (c.weekdays || c.holidays) {
    const hit = (c.weekdays ?? []).includes(ctx.weekday(date)) || (c.holidays && ctx.cal[date]?.holiday);
    if (!hit) return false;
  }
  const ex: string[] = c.except_days ?? [];
  if (ex.includes("sunday") && ctx.weekday(date) === "Sun") return false;
  if (ex.includes("holiday") && ctx.cal[date]?.holiday) return false;
  return weekOk(c.week_type, ctx);
}

const outsideClock = (c: Chk, s: PreShift, late: string | null | undefined = c.latest): boolean =>
  Boolean((c.earliest && s.a < mins(c.earliest)) || (late && s.b > mins(late)));

/**
 * Does a rule cover this age? jg1 addition (job 060): a federal (US.*) hazardous order that bans a task also covers a worker under 14
 * (the tables list ages 14-17 only because younger teens can't hold most jobs at all). The 14-15 hour and task rules are NOT
 * stretched to under-14, and neither are state task rules (their own age lists stand); the minimum-age note in checkShifts covers that.
 */
export function coversAge(r: Rule, age: number): boolean {
  return r.ages.includes(age) || (age < 14 && r.check.type === "hazardous_task" && r.id.startsWith("US."));
}

/** Every rule that can be checked from the shifts alone (hours, clock windows, meal breaks, tasks). */
function evalShiftRules(input: EngineInput, rules: Rule[], unhandled: Set<string>): Hit[] {
  const p = input.profile;
  const out: Hit[] = [];
  for (const r of rules) {
    if (!coversAge(r, p.age)) continue;
    const c = r.check as Chk;
    const t = c.type as string;
    const ctx = new Ctx(input, !r.id.startsWith("US") && r.id.split(".")[0] === "CA" ? "CA" : "US");
    const dm = ctx.dayMinutes();
    const hit = (severity: Severity, date: string | null, kind: Hit["kind"], actual?: number, limit?: number) =>
      out.push({ rule: r, severity, date, kind, actual, limit });

    if (t === "max_hours_day") {
      for (const [date, m] of dm) {
        if (!whenOk(r, ctx, date, unhandled)) continue;
        if (dayOk(c, ctx, date)) {
          // "3 hours a day during a week when school is in session" (MI) with no day type: the law text doesn't say whether a
          // Saturday in that week counts, so a non-school day is "can't tell", not "may break".
          const unclearDay = c.week_type === "school_week" && (c.day_type ?? "any") === "any" && !c.weekdays && !ctx.school(date);
          if (m > c.max_hours * 60) hit(unclearDay ? C : M, date, "daily_hours", m / 60, c.max_hours);
          if (c.max_work_plus_school_hours && ctx.school(date)) {
            // Work + school hours together (IL 8 h). With a guessed school day the sum is only a guess too: "can't tell".
            const day = ctx.cal[date];
            const total = m + day.school_minutes;
            if (total > c.max_work_plus_school_hours * 60)
              hit(day.school_minutes_assumed ? C : M, date, "work_plus_school", total / 60, c.max_work_plus_school_hours);
          }
        } else if (c.max_hours_non_school_day && !ctx.school(date)) {
          if (m > c.max_hours_non_school_day * 60) hit(M, date, "daily_hours", m / 60, c.max_hours_non_school_day);
        }
      }
      const total = [...dm.values()].reduce((a, b) => a + b, 0);
      if (c.max_days_week && dm.size > c.max_days_week) hit(M, null, "days_week", dm.size, c.max_days_week);
      if (c.max_hours_week && weekOk(c.week_type, ctx)) {
        if ([...dm.keys()].some((d) => dayOk(c, ctx, d)) && total > c.max_hours_week * 60) hit(M, null, "weekly_hours", total / 60, c.max_hours_week);
      }
      if (c.earliest || c.latest) {
        for (const s of ctx.shifts) {
          if (whenOk(r, ctx, s.date, unhandled) && dayOk(c, ctx, s.date) && outsideClock(c, s))
            hit(M, s.date, "time_window", s.b, c.latest ? mins(c.latest) : undefined);
        }
      }
    } else if (t === "max_hours_week") {
      const wk = [...dm.values()].reduce((a, b) => a + b, 0);
      let lim: number | null = null;
      if (c.week_type === null || c.week_type === undefined || c.week_type === "any") lim = c.max_hours;
      else if (ctx.schoolWeek() === (c.week_type === "school_week")) lim = c.max_hours;
      else if (c.max_hours_non_school_week && !ctx.schoolWeek()) lim = c.max_hours_non_school_week;
      if (lim !== null && wk > lim * 60) hit(M, null, "weekly_hours", wk / 60, lim);
      if (weekOk(c.week_type, ctx)) {
        if (c.max_hours_day) for (const [date, m] of dm) if (m > c.max_hours_day * 60) hit(M, date, "daily_hours", m / 60, c.max_hours_day);
        if (c.max_days && dm.size > c.max_days) hit(M, null, "days_week", dm.size, c.max_days);
        for (const s of ctx.shifts) if (outsideClock(c, s)) hit(M, s.date, "time_window", s.b, c.latest ? mins(c.latest) : undefined);
      }
    } else if (t === "max_days_week") {
      if (dm.size > c.max_days) hit(M, null, "days_week", dm.size, c.max_days);
    } else if (t === "time_window") {
      for (const s of ctx.shifts) {
        if (!whenOk(r, ctx, s.date, unhandled)) continue;
        let late: string | null | undefined = c.latest;
        if (c.student_late_nights && p.student) {
          if (c.student_late_nights.includes(ctx.weekday(s.date)) || !ctx.schoolWeek()) late = c.student_late_latest;
        }
        if (outsideClock(c, s, late)) hit(M, s.date, "time_window", s.b, late ? mins(late) : undefined);
      }
    } else if (t === "outside_school_hours") {
      for (const s of ctx.shifts) {
        const e = ctx.cal[s.date];
        if (ctx.school(s.date) && e.school_start && e.school_end && s.a < mins(e.school_end) && s.b > mins(e.school_start))
          hit(M, s.date, "school_hours", s.a, mins(e.school_end));
      }
    } else if (t === "banned_task") {
      for (const s of ctx.shifts) if (s.tasks.includes(c.task)) hit(M, s.date, "task");
    } else if (t === "hazardous_task") {
      for (const s of ctx.shifts) {
        if (s.tasks.includes(c.task) && p.age < c.min_age) hit(c.order === 2 && p.age === 17 ? C : M, s.date, "task");
      }
    } else if (t === "meal_break") {
      if (c.scope) continue;
      const after = c.after_hours || c.by_consecutive_hours;
      for (const s of ctx.shifts) {
        if (s.net > after * 60 && s.brk < c.minutes) {
          // TN ("if scheduled to work six hours") and IL ("7.5-hour shift") go by the whole shift, so a short break can't take the shift
          // under the line. FL goes by hours worked.
          const length = r.jurisdiction === "FL" ? s.net : s.b - s.a;
          if (c.only_if_shift_hours_at_least && length < c.only_if_shift_hours_at_least * 60) continue;
          const wv = c.waivable_if_total_hours_le;
          hit(wv && s.net <= wv * 60 ? C : M, s.date, "meal", s.net / 60, after);
        }
      }
    } else if (!HANDLED_ELSEWHERE.has(t)) unhandled.add(t);
  }
  return out;
}

const HANDLED_ELSEWHERE = new Set([
  // pay checks (need the stub)
  "min_wage", "youth_min_wage", "tipped", "overtime_weekly", "overtime_daily", "premium_pay", "wage_statement_items",
  // reminders: shown, not tested (see docs/RULES-LIMITS.md)
  "allowed_task", "definition", "info", "exception", "permit_required", "min_age", "stricter_standard_applies",
  "complaint_channel", "no_state_hours_limit", "federal_hours_apply", "state_hours_law_covers", "no_youth_min_wage",
  "local_minimum_may_apply", "state_adopts_federal_minimum", "rest_break", "rest_break_exempt", "no_break_required",
  "wage_statement_each_payday", "final_pay", "waiting_time_penalty", "overtime_seventh_day",
]);

/** Minimum wage, tipped wage, overtime and pay-stub items, from one pay stub and the shifts in its period. */
function evalPayRules(input: EngineInput, allRules: Rule[], rules: Rule[], shiftHits: Hit[]): { hits: Hit[]; note: PayNote } {
  const st = input.paystub as EnginePay;
  const p = input.profile;
  const ctx = new Ctx(input, "US");
  const out: Hit[] = [];
  const end = st.period_end;
  const totalH = st.hours_regular + st.hours_ot;
  const inYouth = p.age < 20 && daysBetween(p.job_start_date, end) + 1 <= 90;
  const workedMin = ctx.shifts.reduce((a, s) => a + s.net, 0);
  const hasNoYouth = rules.some((r) => (r.check as Chk).type === "no_youth_min_wage");
  const note: PayNote = { expectedOt: 0, givenOt: st.hours_ot };
  const hit = (r: Rule, severity: Severity, kind: Hit["kind"] = "pay", actual?: number, limit?: number) =>
    out.push({ rule: r, severity, date: null, kind, actual, limit });
  const badOtRate = () => st.hours_ot > 0 && (st.ot_rate_cents ?? 0) < 1.5 * st.rate_cents;

  for (const r of rules) {
    if (!r.ages.includes(p.age)) continue;
    const c = r.check as Chk;
    const t = c.type as string;
    const rid = r.id;
    if (t === "min_wage" && !p.tipped) {
      if (c.effective && end < c.effective) continue;
      if (c.until && end > c.until) continue;
      const least = lowestAmount(c);
      if (st.rate_cents < least) {
        if (rid === "US.wage.min" && inYouth) continue; // replaced by the youth rule for the first 90 days
        if (inYouth && !rid.startsWith("US") && !hasNoYouth) hit(r, C, "pay", st.rate_cents, least);
        else hit(r, M, "pay", st.rate_cents, least);
      }
    } else if (t === "youth_min_wage" && !p.tipped) {
      if (rid === "US.wage.youth_90_days" && inYouth && st.rate_cents < c.amount_cents) hit(r, M, "pay", st.rate_cents, c.amount_cents);
      else if ("percent_of_general" in c) {
        const amt = c[`amount_${end.slice(0, 4)}_cents`];
        // A first-90-days wage may be allowed instead (MI has its own), so in that window it is "can't tell", like the adult minimums.
        if (st.rate_cents < amt) hit(r, inYouth && !hasNoYouth ? C : M, "pay", st.rate_cents, amt);
      } else if ("max_hours_per_calendar_year" in c) {
        const adult = (allRules.find((x) => x.id === "IL.wage.min")!.check as Chk).amount_cents;
        if (st.rate_cents < c.amount_cents) hit(r, M, "pay", st.rate_cents, c.amount_cents);
        else if (st.rate_cents < adult) hit(r, C, "pay", st.rate_cents, adult);
      }
    } else if (t === "tipped" && p.tipped) {
      if (c.effective && end < c.effective) continue;
      if (c.until && end > c.until) continue;
      const tipsPerH = st.tips_cents / totalH;
      if (c.cash_wage_cents === null) {
        const prefix = rid.split(".")[0];
        const minsList = allRules
          .filter((x) => x.id.startsWith(prefix) && (x.check as Chk).type === "min_wage" && ((x.check as Chk).effective ?? "0") <= end && end <= ((x.check as Chk).until ?? "9999"))
          .map((x) => lowestAmount(x.check as Chk));
        if ((st.cash_wage_cents ?? 0) < Math.max(...minsList)) hit(r, M);
      } else {
        const credit = c.tip_credit_cents || c.max_tip_credit_cents;
        const cash = st.cash_wage_cents ?? 0;
        // Hawaii: the lower cash wage only counts when pay plus tips reach a set total.
        const underTotal = c.min_total_cents && cash < c.full_cash_cents && cash + tipsPerH < c.min_total_cents;
        if (cash < c.cash_wage_cents || cash + tipsPerH < c.cash_wage_cents + credit || underTotal) hit(r, M);
      }
    } else if (t === "overtime_weekly") {
      const need = Math.max(0, workedMin / 60 - c.after_hours);
      note.expectedOt = Math.max(note.expectedOt, need);
      if (st.hours_ot < need - 1e-9 || badOtRate()) hit(r, M, "overtime", st.hours_ot, need);
    } else if (t === "overtime_daily" && c.multiplier === 1.5) {
      let need = 0;
      for (const m of ctx.dayMinutes().values()) need += Math.max(0, Math.min(m / 60, c.up_to_hours) - c.after_hours);
      note.expectedOt = Math.max(note.expectedOt, need);
      if (st.hours_ot < need - 1e-9 || badOtRate()) hit(r, M, "overtime", st.hours_ot, need);
    } else if (t === "wage_statement_items") {
      if (!(st.items_present.includes("total_hours_worked") && st.items_present.includes("all_hourly_rates_and_hours_at_each"))) hit(r, M);
    }
  }
  // Premium pay for a missed meal (only when the shifts show a missed meal for sure).
  const missed = shiftHits.some((h) => h.rule.id.endsWith("meal.after_5h") && h.severity === M);
  if (missed && st.premium_pay_hours < 1) {
    for (const r of rules) {
      const c = r.check as Chk;
      if (c.type === "premium_pay" && c.reason === "missed_meal" && r.ages.includes(p.age)) hit(r, M);
    }
  }
  return { hits: out, note };
}

/**
 * Did this rule actually apply to at least one shift in the input (its season / school / day conditions held)?
 * Hybrid mode uses this so "checked, looks OK" is only said about a rule the engine really tested.
 */
export function ruleApplies(rule: Rule, input: EngineInput): boolean {
  if (!rule.ages.includes(input.profile.age)) return false;
  const c = rule.check as Chk;
  const ctx = new Ctx(input, !rule.id.startsWith("US") && rule.id.split(".")[0] === "CA" ? "CA" : "US");
  const ignore = new Set<string>();
  const dates = [...new Set(ctx.shifts.map((s) => s.date))];
  const t = c.type as string;
  if (t === "max_hours_day") return dates.some((d) => whenOk(rule, ctx, d, ignore) && dayOk(c, ctx, d));
  if (t === "max_hours_week") return weekOk(c.week_type, ctx) || Boolean(c.max_hours_non_school_week && !ctx.schoolWeek());
  if (t === "time_window") return dates.some((d) => whenOk(rule, ctx, d, ignore));
  if (t === "outside_school_hours") return dates.some((d) => ctx.school(d));
  return false;
}

/** The rules for a state: federal + that state's file, with repeats (duplicate_of) left out. */
export function allRulesFor(state: string): Rule[] {
  const stateRules = isStateCode(state) ? loadRuleFile(state).rules : [];
  return [...federalRules(), ...stateRules].filter((r) => !r.duplicate_of);
}

/** Evaluate one week of shifts (and an optional pay stub) against every rule that applies. */
export function evaluate(input: EngineInput): EngineResult {
  const unhandled = new Set<string>();
  const all = allRulesFor(input.profile.state);
  const shiftHits = evalShiftRules(input, all, unhandled);
  let hits = shiftHits;
  let pay: PayNote | null = null;
  if (input.paystub) {
    const r = evalPayRules(input, all, all, shiftHits);
    hits = [...shiftHits, ...r.hits];
    pay = r.note;
  }
  // Each finding counts once.
  const seen = new Set<string>();
  const unique = hits.filter((h) => {
    const key = hitKey(h);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  unique.sort((a, b) => (a.rule.id < b.rule.id ? -1 : a.rule.id > b.rule.id ? 1 : (a.date ?? "") < (b.date ?? "") ? -1 : 1));
  return { hits: unique, pay, unhandled: [...unhandled].sort() };
}

/** Shift-only evaluation (no stub). */
export const evaluateShifts = (input: EngineInput): EngineResult => evaluate({ ...input, paystub: null });

/**
 * jg1 addition (job 100): late nights the table can't settle, so silence would read as "Looks OK". Kept out of evaluate(), whose hits
 * must match jg2's fixtures. Two cases:
 *  - most jobs stop earlier than restaurants, and the kind of job is unknown: `most_jobs_latest` (MA and NJ at 16-17), or
 *    STORES_LATEST (CT at 16-17, where the rule's own sentence gives the store time but the check has no field for it);
 *  - Massachusetts and Connecticut under 16 in June: the state's 9 PM only starts July 1, but the shared "summer" starts June 1.
 */
const JUNE_STILL_7PM = new Set(["MA.under16.time.summer", "CT.14-15.time.summer"]);
/** School-night limits that also cover 18-year-olds still in high school (the rules' own notes). The app can't see who still is. */
const STUDENTS_AT_18 = new Set(["AL.16-17.time.night", "AL.16-17.time.morning", "NV.16-17.time.latest_before_school_day", "NV.16-17.time.earliest_school_day"]);
export const studentLimitsAt18 = (state: string): boolean => allRulesFor(state).some((r) => STUDENTS_AT_18.has(r.id));
const STORES_LATEST: Record<string, string> = { "CT.16-17.time.school_night": "22:00", "CT.16-17.time.free_night": "23:00" };
export function unsureLateHits(input: EngineInput): Hit[] {
  const ignore = new Set<string>();
  return allRulesFor(input.profile.state).flatMap((r) => {
    const c = r.check as Chk;
    if (input.profile.age === 18 && STUDENTS_AT_18.has(r.id))
      return evalShiftRules(input, [{ ...r, ages: [18] }], ignore).map((h): Hit => {
        // A start that is too early is told by its start time, a late end by its end.
        const start = c.earliest ? new Ctx(input, "US").shifts.find((s) => s.date === h.date && s.a < mins(c.earliest))?.a : undefined;
        return { ...h, rule: r, severity: C, at18: true, ...(start === undefined ? {} : { actual: start, limit: mins(c.earliest) }) };
      });
    const june = JUNE_STILL_7PM.has(r.id);
    const soft: string | undefined = june ? "19:00" : (c.most_jobs_latest ?? STORES_LATEST[r.id]);
    if (!soft) return [];
    return evalShiftRules(input, [{ ...r, check: { ...r.check, latest: soft } }], ignore)
      .filter((h) => h.kind === "time_window" && (h.actual ?? 0) > mins(soft) && (h.actual ?? 0) <= mins(c.latest) && (!june || h.date?.slice(5, 7) === "06"))
      .map((h) => ({ ...h, rule: r, severity: C }));
  });
}

/** Limits the tables only show as reminders, because they hold for some jobs or some weeks. Numbers from the rules' own sentences. */
const SOME_JOBS_DAY: Record<string, number> = { "NM.all.restaurant_hotel_10h": 10, "NH.under18.manual_labor": 10.25 };
const NH_WEEK = "NH.16-17.hours.week.school_week";
const NH_LABOR = "NH.under18.manual_labor";
const NH_LABOR_WEEK = 54;
const AR_MIDNIGHT = "AR.16.time.after_midnight";
/**
 * Night limits for the hours before a day off. The tables test the evening side by the day a shift starts and the 6 AM side on school days,
 * so a shift that starts after midnight on a Saturday matches neither. `schoolWeek`: the limit only holds while school is in session.
 */
const NIGHT_BEFORE_DAY_OFF: Record<string, { schoolWeek: boolean }> = {
  [AR_MIDNIGHT]: { schoolWeek: false }, "RI.16-17.time.no_school_next_day": { schoolWeek: false },
  "NY.16-17.time.school": { schoolWeek: true }, "PA.16-17.school_in_session": { schoolWeek: true }, "KY.16-17.time.free_night": { schoolWeek: true },
};
const SIX_AM = 6 * 60;

/**
 * jg1 addition (job 640): shifts over a limit that may not be this person's limit are "can't tell", never a silent "Looks OK".
 *  - NM restaurants and hotels 10 hours a day, NH hands-on labor 10 1/4 hours: the kind of job is unknown;
 *  - the same NH rule stops at 54 hours in a week;
 *  - NH 16-17, 35 hours in a week with 5 school days: the school calendar is only a guess;
 *  - AR at 16, past midnight before a day off: not allowed in many places, and the workplace is unknown;
 *  - AR, KY, NY, PA, RI: a start between midnight and 6 AM on a day off (NIGHT_BEFORE_DAY_OFF).
 */
export function unsureLimitHits(input: EngineInput): Hit[] {
  const ctx = new Ctx(input, "US");
  const days = ctx.dayMinutes();
  const out: Hit[] = [];
  const total = [...days.values()].reduce((a, b) => a + b, 0) / 60;
  for (const r of allRulesFor(input.profile.state)) {
    if (!r.ages.includes(input.profile.age)) continue;
    const night = NIGHT_BEFORE_DAY_OFF[r.id];
    if (night && (!night.schoolWeek || ctx.schoolWeek())) {
      for (const s of ctx.shifts) if (s.a < SIX_AM && !ctx.school(s.date)) out.push({ rule: r, severity: C, date: s.date, kind: "time_window", actual: s.a, limit: SIX_AM });
    }
    if (r.id === NH_LABOR && total > NH_LABOR_WEEK) out.push({ rule: r, severity: C, date: null, kind: "weekly_hours", actual: total, limit: NH_LABOR_WEEK });
    const day = SOME_JOBS_DAY[r.id];
    if (day) {
      for (const [date, m] of days) if (m > day * 60) out.push({ rule: r, severity: C, date, kind: "daily_hours", actual: m / 60, limit: day });
    } else if (r.id === NH_WEEK) {
      const c = r.check as Chk;
      if (total > c.max_hours && ctx.weekDates.filter((d) => ctx.school(d)).length >= c.min_school_days)
        out.push({ rule: r, severity: C, date: null, kind: "weekly_hours", actual: total, limit: c.max_hours });
    } else if (r.id === AR_MIDNIGHT) {
      for (const s of ctx.shifts) if (s.b > DAY && !ctx.school(addDay(s.date))) out.push({ rule: r, severity: C, date: s.date, kind: "time_window", actual: s.b, limit: DAY });
    }
  }
  return out;
}

/** The rule that asks for hours off between shifts (LA, RI, DE, MD), or null. `sameDay`: it also counts between two shifts on one day (RI). */
export function restRuleFor(state: string, ages: number[]): { rule: Rule; hours: number; sameDay: boolean; school: boolean } | null {
  for (const r of allRulesFor(state)) {
    const c = r.check as Chk;
    const hours = c.hours_between_shifts ?? c.consecutive_hours_off;
    // Delaware's and Maryland's hours off are free of work AND school; Rhode Island's count from any shift to the next one.
    if (hours && ages.some((a) => r.ages.includes(a))) return { rule: r, hours, sameDay: r.jurisdiction === "RI", school: Boolean(c.consecutive_hours_off) };
  }
  return null;
}

/** The smallest weekly-hours limit that applies to this week's shifts, or null if no weekly limit applies. */
export function weeklyLimit(input: EngineInput): number | null {
  const p = input.profile;
  const unhandled = new Set<string>();
  let best: number | null = null;
  const take = (n: number) => { best = best === null ? n : Math.min(best, n); };
  for (const r of allRulesFor(p.state)) {
    if (!r.ages.includes(p.age)) continue;
    const c = r.check as Chk;
    const ctx = new Ctx(input, r.id.split(".")[0] === "CA" ? "CA" : "US");
    if (c.type === "max_hours_week") {
      if (c.week_type === null || c.week_type === undefined || c.week_type === "any") take(c.max_hours);
      else if (ctx.schoolWeek() === (c.week_type === "school_week")) take(c.max_hours);
      else if (c.max_hours_non_school_week && !ctx.schoolWeek()) take(c.max_hours_non_school_week);
    } else if (c.type === "max_hours_day" && c.max_hours_week && weekOk(c.week_type, ctx)) {
      if ([...ctx.dayMinutes().keys()].some((d) => dayOk(c, ctx, d) && whenOk(r, ctx, d, unhandled))) take(c.max_hours_week);
    }
  }
  return best;
}

/** What a wage rule asks for on `date` in cents, or null when it sets no number then. By region (NY): the lowest one, which holds everywhere. */
function wageCents(r: Rule, date: string): number | null {
  const c = r.check as Chk;
  // A youth rate set as a share of the state minimum (MI, MD, WA) has one amount per year.
  if (c.type === "youth_min_wage") return "percent_of_general" in c ? (c[`amount_${date.slice(0, 4)}_cents`] ?? null) : null;
  if (c.type !== "min_wage" || (c.effective && date < c.effective) || (c.until && date > c.until)) return null;
  return lowestAmount(c);
}
const lowestAmount = (c: Chk): number => (c.by_region ? Math.min(...(Object.values(c.by_region) as number[])) : c.amount_cents);
/**
 * Vermont and West Virginia leave students out of the state minimum, 18-year-olds too, and the table's adult rule covers 18. The app can't
 * see who is a student, so at 18 the state number is only a maybe there. (Under 18 the tables already leave the adult rule out.)
 */
export const studentsLeftOut = (r: Rule, age: number): boolean => age >= 18 && r.check.type === "min_wage" && !r.id.startsWith("US.")
  && loadRuleFile(r.jurisdiction).rules.some((x) => x.id.endsWith(".wage.under18_students") && x.ages.includes(age));
const highestAmount = (c: Chk): number => (c.by_region ? Math.max(...(Object.values(c.by_region) as number[])) : c.amount_cents);

/**
 * Two rows have no end date and no year in their name, but their own source says the number moves every January 1:
 * Arizona's $15.15 is the 2026 number, and Florida's $15.00 is indexed from September 30, 2027, for the January after (Fla. Const. art. X, s. 24(c)).
 */
const YEARLY_UNTIL: Record<string, string> = { "AZ.wage.min": "2026-12-31", "FL.wage.min": "2027-12-31" };
/** A later number that a row's own source already sets, but the table has no row for: Hawaii's quote says "$18.00 per hour beginning January 1, 2028". */
const NEXT_STEP: Record<string, { from: string; cents: number }> = { "HI.wage.min.2026_27": { from: "2028-01-01", cents: 1800 } };
const FEDERAL_MIN_CENTS = 725;
/** Job 710: the last day a wage number surely holds, or null when the law sets a fixed amount (TX, MA). A row named for a year ("WA.wage.min.2027") is that year's number. */
function holdsUntil(r: Rule): string | null {
  const c = r.check as Chk;
  // A youth share of the adult number moves when the adult number does.
  if ("percent_of_general" in c) {
    const ends = loadRuleFile(r.jurisdiction).rules.filter((x) => x.check.type === "min_wage" && x.ages.includes(18)).map(holdsUntil);
    return ends.length && ends.every((e) => e !== null) ? (ends.sort().at(-1) ?? null) : null;
  }
  const year = /\.(20\d\d)$/.exec(r.id)?.[1];
  return c.until ?? (year ? `${year}-12-31` : YEARLY_UNTIL[r.id] ?? null);
}

/** The highest plain minimum wage (cents) that applies on `date` for this age, with the rule it comes from. `until`: see holdsUntil. */
export function minWageFor(state: string, age: number, date: string): { rule: Rule; cents: number; until: string | null } | null {
  let best: { rule: Rule; cents: number; until: string | null } | null = null;
  for (const r of allRulesFor(state)) {
    const cents = r.ages.includes(age) && !studentsLeftOut(r, age) ? wageCents(r, date) : null;
    if (cents !== null && (!best || cents > best.cents)) best = { rule: r, cents, until: holdsUntil(r) };
  }
  return best;
}

/** Not a legal number: for dates before a state's first row, a cash wage may have been up to 30% lower for each year back (job 730). */
const EARLIER_CASH = 0.7;
/** ...but not under the federal cash wage, which has been $2.13 the whole time. */
const FEDERAL_CASH = 213;

/**
 * Jobs 710 and 730: the tipped rule under which this rate can be lawful cash pay (the cash wage is at or under it), or null. The stub has no
 * tips line, so such a rate is a question, never "may break".
 *  - the state's own cash wage for this age wins; one set only for older workers is still a maybe;
 *  - a state that counts no tips (CA, WA) has no such rate;
 *  - the first and last day of the pay period are looked up on their own, so last year's cash wage still counts in a New Year period;
 *  - past a state's last row, its last cash wage answers; before its first row, EARLIER_CASH of the first one does;
 *  - the federal $2.13 only answers for a broken FEDERAL minimum, and only where the state has no higher number of its own for this person on ANY
 *    date: New York's table starts in 2027, but $2.13 was never its cash wage in 2026 either.
 */
export function tippedWageRule(state: string, ages: number[], rateCents: number, dates: string[], broken: Rule): Rule | null {
  const isFederal = (r: Rule) => r.id.startsWith("US.");
  const all = allRulesFor(state);
  const extra = extraTippedRules(state);
  // An added row is about the same workers as the synced one, only closer to the law: it replaces it for its ages.
  const tipped = [...extra, ...all.filter((r) => r.check.type === "tipped")].filter((r) => (r.check as Chk).cash_wage_cents !== null);
  const higher = (r: Rule) => (r.check.type === "min_wage" && highestAmount(r.check as Chk) > FEDERAL_MIN_CENTS) || (r.check.type === "youth_min_wage" && "percent_of_general" in r.check);
  // A tipped row with no dates belongs to the state minimum it comes with (Missouri's $7.50 is the 2026 number).
  const wageStarts = (age: number) => all.filter((r) => !isFederal(r) && r.check.type === "min_wage" && r.ages.includes(age)).map((r) => (r.check as Chk).effective as string | undefined);
  /** The rows of one group that can answer on a date, each with its lowest lawful cash pay in cents. */
  const cashOn = (rows: Rule[], age: number, date: string): { rule: Rule; cents: number }[] => {
    const starts = wageStarts(age);
    const inherited = starts.length && starts.every(Boolean) ? (starts as string[]).sort()[0] : undefined;
    const from = (r: Rule): string | undefined => (r.check as Chk).effective ?? inherited;
    const cash = (r: Rule): number => (r.check as Chk).cash_wage_cents;
    const now = rows.filter((r) => (from(r) ?? date) <= date && date <= ((r.check as Chk).until ?? date));
    if (now.length || !rows.length) return now.map((rule) => ({ rule, cents: cash(rule) }));
    // One cash wage in every row the table has (CT $6.38, NE $2.13): it didn't move, so it answers on other dates too.
    if (rows.length > 1 && rows.every((r) => cash(r) === cash(rows[0]))) return [{ rule: rows[rows.length - 1], cents: cash(rows[0]) }];
    const sorted = [...rows].sort((x, y) => (from(x) ?? "").localeCompare(from(y) ?? ""));
    const [first, last] = [sorted[0], sorted[sorted.length - 1]];
    const start = from(first);
    if (start === undefined || date > start) return [{ rule: last, cents: cash(last) }];
    const years = Math.max(1, Number(start.slice(0, 4)) - Number(date.slice(0, 4)));
    return [{ rule: first, cents: Math.min(cash(first), Math.max(FEDERAL_CASH, cash(first) * EARLIER_CASH ** years)) }];
  };
  for (const age of ages) {
    const left = all.some((r) => studentsLeftOut(r, age));
    const replaced = extra.some((r) => r.ages.includes(age));
    const mine = tipped.filter((r) => !isFederal(r) && r.ages.includes(age) && (!replaced || extra.includes(r)));
    const stateOnly = !left && (mine.length > 0 || all.some((r) => !isFederal(r) && r.ages.includes(age) && higher(r)));
    const own = !left && mine.length > 0;
    const group = own ? mine : tipped.filter((r) => !isFederal(r));
    const use = dates.flatMap((d) => cashOn(group, own ? age : 18, d));
    if (!own && !stateOnly && isFederal(broken)) use.push(...tipped.filter(isFederal).map((rule) => ({ rule, cents: (rule.check as Chk).cash_wage_cents as number })));
    const found = use.filter((x) => x.cents <= rateCents).sort((x, y) => Number(isFederal(x.rule)) - Number(isFederal(y.rule)) || y.cents - x.cents)[0];
    if (found) return found.rule;
  }
  return null;
}

/**
 * "hours": the youth rate may not hold for this many hours. "hours_seen": a week over the limit is right there on the stub or in the log.
 * `until`: the last day the number surely holds (null: no end known, or the number is for later dates).
 */
export interface WageMaybe { rule: Rule; cents: number; until: string | null; why: "age" | "region" | "dates" | "hours" | "hours_seen" }
/** Rhode Island at 14-15: the lower youth pay only holds up to 24 hours in a week. Over that, the full minimum counts. */
export function youthRateHours(state: string, age: number, date: string): { maybe: WageMaybe; hours: number } | null {
  const r = allRulesFor(state).find((x) => x.ages.includes(age) && (x.check as Chk).max_hours_week_for_rate);
  const full = r ? minWageFor(state, 18, date) : null;
  return r && full ? { maybe: { rule: r, cents: full.cents, until: full.until, why: "hours" }, hours: (r.check as Chk).max_hours_week_for_rate } : null;
}
/**
 * Overtime the tables don't hold (their "gaps" say so): by the day in AK, CO and NV, and for a 7th day in KY and CT.
 * `after`: hours in a day. `underRate`: Nevada only owes it when pay is under 1.5 times the minimum.
 */
const DAILY_GAP: Record<string, { after: number; underRate?: number }> = { AK: { after: 8 }, CO: { after: 12 }, NV: { after: 8, underRate: 1.5 } };
const SEVENTH_GAP: Record<string, { over: number; sameWeek: boolean }> = { KY: { over: 40, sameWeek: true }, CT: { over: 0, sameWeek: false } };
/** Alaska leaves out workers under 18 at 30 hours a week or less. */
export const AK_YOUTH_HOURS = 30;
export interface OvertimeGap { state: string; name: string; url: string; read_on: string; daily: number | null; seventhOver: number | null; sameWeek: boolean }
export function overtimeGapFor(state: string, rateCents: number, date: string, ages: number[], weekHours: number): OvertimeGap | null {
  const daily = DAILY_GAP[state];
  const seventh = SEVENTH_GAP[state];
  if (!isStateCode(state) || (!daily && !seventh)) return null;
  if (state === "AK" && ages.every((a) => a < 18) && weekHours <= AK_YOUTH_HOURS) return null;
  if (daily?.underRate && rateCents >= daily.underRate * (minWageFor(state, 18, date)?.cents ?? Infinity)) return null;
  const file = loadRuleFile(state);
  const gap = file.gaps.find((g) => /daily overtime|seventh day/.test(g.topic));
  if (!gap?.pointer_url) return null;
  return { state, name: file.name, url: gap.pointer_url, read_on: file.read_on, daily: daily?.after ?? null, seventhOver: seventh?.over ?? null, sameWeek: seventh?.sameWeek ?? false };
}
/**
 * jg1 addition (job 100): a higher state minimum that may or may not count, so pay under it is "can't tell", never "OK".
 *  - age: no state wage rule surely covers this age (NJ under 18, VA 16-17, MD under 16, students in VT and WV), so the adult number is only a maybe;
 *  - region: the state has a higher number in some places (NY);
 *  - dates: the table has no number for that date (before 2026 in most states, after 2027 in MO), only one for another date.
 */
export function wageMaybeFor(state: string, age: number, date: string): WageMaybe | null {
  if (!isStateCode(state)) return null;
  const all = loadRuleFile(state).rules;
  const wageRules = (a: number) => all.filter((r) => r.ages.includes(a)
    && ((r.check as Chk).type === "min_wage" || ((r.check as Chk).type === "youth_min_wage" && "percent_of_general" in r.check)));
  // Settled by the law itself: the state uses the federal number (OH under 16, TX), or leaves everyone under 16 out (VA).
  if (all.some((r) => r.ages.includes(age) && (r.check as Chk).type === "state_adopts_federal_minimum") || (state === "VA" && age < 16)) return null;
  const own = wageRules(age).filter((r) => !studentsLeftOut(r, age));
  const rules = own.length ? own : wageRules(18);
  const now = rules.flatMap((r) => { const cents = wageCents(r, date); return cents === null ? [] : [{ rule: r, cents }]; }).sort((a, b) => b.cents - a.cents)[0];
  if (!now) {
    // The closest number the table does have: the next one, or else the last one that ran out.
    const known = rules.flatMap((r) => {
      const c = r.check as Chk;
      if (c.type === "min_wage") return [{ rule: r, from: (c.effective ?? "") as string, cents: highestAmount(c) }, ...(NEXT_STEP[r.id] ? [{ rule: r, ...NEXT_STEP[r.id] }] : [])];
      return Object.entries(c).flatMap(([k, v]) => { const y = /^amount_(\d{4})_cents$/.exec(k)?.[1]; return y ? [{ rule: r, from: `${y}-01-01`, cents: v as number }] : []; });
    }).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : b.cents - a.cents));
    const next = known.find((k) => k.from > date);
    const near = next ?? known.at(-1);
    return near ? { rule: near.rule, cents: near.cents, until: next || near.from === NEXT_STEP[near.rule.id]?.from ? null : holdsUntil(near.rule), why: "dates" } : null;
  }
  if ((now.rule.check as Chk).by_region) return { rule: now.rule, cents: highestAmount(now.rule.check as Chk), until: holdsUntil(now.rule), why: "region" };
  if (own.length) return null;
  const note = all.find((r) => r.id.includes(".wage.under18") && (r.check as Chk).type === "info" && r.ages.includes(age));
  return { rule: note ?? now.rule, cents: now.cents, until: holdsUntil(now.rule), why: "age" };
}

/** Overtime rules (weekly, and daily at 1.5x) that apply to this age. */
export function overtimeRulesFor(state: string, age: number): Rule[] {
  return allRulesFor(state).filter((r) => {
    const c = r.check as Chk;
    return r.ages.includes(age) && (c.type === "overtime_weekly" || (c.type === "overtime_daily" && c.multiplier === 1.5));
  });
}
