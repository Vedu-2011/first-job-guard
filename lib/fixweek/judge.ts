import type { Profile, Shift } from "@/lib/schema";
import { addDays, isWeekday } from "@/lib/rules/time";
import { engineInput, type WeekInput } from "@/lib/rules/live/adapt";
import { evaluateShifts, restRuleFor, unsureLateHits, unsureLimitHits, type Hit } from "@/lib/rules/live/engine";
import { clockOf, timesOf, type NewTimes } from "./change";

/** The rules new times can fix. Tasks and meal breaks have their own answers ("swap the task", "ask for the break"). */
export const HOUR_KINDS: ReadonlySet<Hit["kind"]> = new Set(["daily_hours", "weekly_hours", "days_week", "time_window", "school_hours"]);
const DOUBT_KINDS: ReadonlySet<Hit["kind"]> = new Set([...HOUR_KINDS, "work_plus_school"]);
const JOB_START_UNKNOWN = "1900-01-01"; // same as checkShifts; only pay rules read it
const SCHOOL_STARTS = 8 * 60;

export interface JudgeInput {
  profile: Profile;
  /** Every age that must pass. The app gives both ages of the band. */
  ages: number[];
  /** The states to check ("" = federal rules only). */
  states: string[];
  week_start: string;
  /** Shifts with a known end that may be changed. */
  known: Shift[];
  /** Every shift of the original week: the school calendar is read from these and never changes, even for a dropped shift. */
  all: Shift[];
  /** Shifts of the days around this week, for the hours off between shifts. They never change. */
  around?: Shift[];
}
export interface Verdicts { breaks: Hit[]; doubts: Set<string> }
export interface Judge {
  /** `times[i]` is the new time of `known[i]`; undefined = that shift is not decided yet and is left out. */
  check(times: readonly (NewTimes | undefined)[]): Verdicts;
  /** What the engine says about far too much work on these dates (seven all-day shifts on each), so every hour and day-count limit shows itself. */
  tooMuch(dates: readonly string[]): Hit[];
  calls(): number;
}

const key = (h: Pick<Hit, "kind" | "date">) => `${h.kind}|${h.date ?? "week"}`;
const dayNo = (date: string) => Date.parse(date) / 86_400_000;

/** Asks the app's own engine about a changed week, for every age and state. The engine is not changed or copied. */
export function makeJudge(input: JudgeInput): Judge {
  let calls = 0;
  const runs = input.states.flatMap((state) => input.ages.map((age) => ({ age, profile: { ...input.profile, state, also_states: undefined } })));
  const rests = input.states.map((state) => restRuleFor(state, input.ages)).filter((r) => r !== null);
  const schoolOn = (date: string) => input.all.find((s) => s.date === date && s.school_day !== undefined)?.school_day
    ?? (input.profile.school_in_session && isWeekday(date));

  /**
   * Short time off between shifts (LA, RI, DE, MD) is "can't tell" in the app. Same count as checkShifts, except that two shifts with no gap at
   * all also count here, so the search can't open a small gap and call it new.
   */
  const restDoubts = (shifts: Shift[]): string[] => {
    if (!rests.length) return [];
    const abs = [...shifts, ...(input.around ?? [])].filter((s) => s.end !== null).map((s) => {
      const t = timesOf({ start: s.start, end: s.end as string });
      return { date: s.date, a: dayNo(s.date) * 1440 + t.start, b: dayNo(s.date) * 1440 + t.end };
    }).sort((x, y) => x.a - y.a);
    return rests.flatMap((rest) => abs.flatMap((x, i) => {
      const out: string[] = [];
      const next = abs[i + 1];
      const gap = next ? (next.a - x.b) / 60 : Infinity;
      if (next && gap >= 0 && gap < rest.hours && (rest.sameDay || next.date !== x.date)) out.push(`rest|${next.date}`);
      const tomorrow = addDays(x.date, 1);
      const free = (dayNo(tomorrow) * 1440 + SCHOOL_STARTS - x.b) / 60;
      if (rest.school && schoolOn(tomorrow) && free > 0 && free < rest.hours) out.push(`rest_school|${x.date}`);
      return out;
    }));
  };

  const ask = (known: Shift[]) => {
    const week: WeekInput = { week_start: input.week_start, known, unknownEnd: [], all: input.all };
    return runs.map((run) => { calls++; return engineInput(week, run.profile, run.age, JOB_START_UNKNOWN); });
  };
  const isBreak = (h: Hit) => h.severity === "may_break_rule" && HOUR_KINDS.has(h.kind);

  return {
    calls: () => calls,
    tooMuch(dates) {
      const long = dates.flatMap((date): Shift[] => Array.from({ length: 7 }, () => ({ date, start: "00:00", end: "23:59", tasks: [] })));
      return ask(long).flatMap((e) => evaluateShifts(e).hits.filter(isBreak));
    },
    check(times) {
      const known = input.known.flatMap((s, i): Shift[] => {
        const t = times[i];
        return t ? [{ ...s, start: clockOf(t.start), end: clockOf(t.end) }] : [];
      });
      const breaks: Hit[] = [];
      const doubts = new Set<string>(restDoubts(known));
      for (const e of ask(known)) {
        for (const h of [...evaluateShifts(e).hits, ...unsureLateHits(e), ...unsureLimitHits(e)]) {
          if (isBreak(h)) breaks.push(h);
          else if (h.severity === "cant_tell" && DOUBT_KINDS.has(h.kind)) doubts.add(key(h));
        }
      }
      return { breaks, doubts };
    },
  };
}

/** Doubts of the original week that a fix may keep: any day and kind that already had a "may break" or a "can't tell". */
export const oldWarnings = (v: Verdicts): Set<string> => new Set([...v.doubts, ...v.breaks.map(key)]);
export const newDoubts = (now: Verdicts, old: Set<string>): string[] => [...now.doubts].filter((d) => !old.has(d));
