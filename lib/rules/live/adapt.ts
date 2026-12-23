import type { Jurisdiction, Rule } from "../data/rules";
import wordingJson from "../data/wording.json";
import { EXTRA_WORDING } from "../extra";
import type { Profile, Shift, Task, Verdict } from "@/lib/schema";
import { addDays, weekday, weekStart } from "../time";
import type { CalendarDay, EngineInput, EngineShift, Hit } from "./engine";

/** Plain sentence for each rule (jg2, EN + ES). */
interface Wording { id: string; en: string; es: string }
const WORDING = new Map<string, Wording>([...EXTRA_WORDING, ...(wordingJson as Wording[])].map((w) => [w.id, w]));
export const ruleWords = (r: Rule, lang: "en" | "es"): string => WORDING.get(r.id)?.[lang] ?? r.quote;

const JURIS_NAME: Record<string, { en: string; es: string }> = {
  US: { en: "U.S. rule", es: "Regla federal" },
  CA: { en: "California rule", es: "Regla de California" },
  TX: { en: "Texas rule", es: "Regla de Texas" },
  FL: { en: "Florida rule", es: "Regla de Florida" },
  NY: { en: "New York rule", es: "Regla de Nueva York" },
  PA: { en: "Pennsylvania rule", es: "Regla de Pensilvania" },
  IL: { en: "Illinois rule", es: "Regla de Illinois" },
  OH: { en: "Ohio rule", es: "Regla de Ohio" },
  GA: { en: "Georgia rule", es: "Regla de Georgia" },
  NC: { en: "North Carolina rule", es: "Regla de Carolina del Norte" },
  MI: { en: "Michigan rule", es: "Regla de Míchigan" },
  NJ: { en: "New Jersey rule", es: "Regla de Nueva Jersey" },
  VA: { en: "Virginia rule", es: "Regla de Virginia" },
  WA: { en: "Washington rule", es: "Regla de Washington" },
  AZ: { en: "Arizona rule", es: "Regla de Arizona" },
  TN: { en: "Tennessee rule", es: "Regla de Tennessee" },
  MA: { en: "Massachusetts rule", es: "Regla de Massachusetts" },
  IN: { en: "Indiana rule", es: "Regla de Indiana" },
  MD: { en: "Maryland rule", es: "Regla de Maryland" },
  MO: { en: "Missouri rule", es: "Regla de Missouri" },
  WI: { en: "Wisconsin rule", es: "Regla de Wisconsin" },
};
/** Short label for the "Read the law" chip: the official site + the date I read it. */
export function citeFor(r: Rule): string {
  const host = new URL(r.url).hostname.replace(/^www\./, "");
  return `${JURIS_NAME[r.jurisdiction]?.en ?? r.jurisdiction} · ${host} · read ${r.read_on}`;
}
/** The "Read the law" chip text in Spanish: "California rule · dir.ca.gov · read 2026-12-19" -> "Regla de California · dir.ca.gov · leído 2026-12-19". */
export function translateCite(cite: string, lang: "en" | "es"): string {
  if (lang === "en") return cite;
  if (cite === "My check") return "Mi revisión";
  if (cite === "Math check") return "Revisión de cuentas";
  const parts = cite.split(" · ");
  if (parts.length !== 3) return cite;
  const label = Object.values(JURIS_NAME).find((j) => j.en === parts[0])?.es ?? parts[0];
  return `${label} · ${parts[1]} · ${parts[2].replace(/^read /, "leído ")}`;
}
export const jurisdictionLabel = (j: Jurisdiction, lang: "en" | "es"): string => JURIS_NAME[j]?.[lang] ?? j;

/** The app's task tags -> the rule tags jg2 used. A tag can fit more than one rule tag; each rule has its own ages. */
export const TASK_TO_RULE_TAGS: Record<Task, string[]> = {
  cashier: ["cashier_sales", "bagging_carry_out"],
  stocking: ["stock_shelve_price"],
  cleaning: ["cleanup_vacuum_grounds"],
  food_prep_cold: ["kitchen_prep_serve"],
  // Some cooking is allowed at 14–15 and some is not; the app can't tell which, so it says "can't tell" (see unsureTasks).
  cooking_grill_fryer: [],
  baking: ["baking_and_most_cooking"],
  food_slicer: ["food_slicer_mixer", "meat_slicer_or_meat_machines"],
  freezer_meat_cooler: ["freezer_meat_prep"],
  driving: ["driving", "motor_vehicle_driving"],
  ladder: ["ladders_scaffolds"],
  forklift: ["forklift_crane_hoist"],
  baler_compactor: ["baler_compactor_paper_machines"],
  power_mower: ["power_machinery"],
  door_to_door_selling: ["door_to_door_or_street_selling"],
  // Job 060: machines and building work. Each maps to the 14–15 ban (29 CFR 570.33) and the under-18 hazardous order (Subpart E).
  fryer_manual: ["fryer_manual_broiler_rotisserie"],
  dough_mixer: ["bakery_machines", "food_slicer_mixer"],
  meat_grinder: ["meat_slicer_or_meat_machines", "food_slicer_mixer"],
  power_saw: ["saws_and_cutting_discs", "power_machinery"],
  woodworking_machine: ["woodworking_machines", "power_machinery"],
  metal_machine: ["metal_forming_punching_shearing", "power_machinery"],
  crane_hoist: ["forklift_crane_hoist", "boiler_engine_rooms_hoisting"],
  roofing: ["roofing", "transport_warehouse_utilities_construction"],
  demolition: ["demolition", "transport_warehouse_utilities_construction"],
  excavation: ["excavation_trenches", "transport_warehouse_utilities_construction"],
  logging_sawmill: ["forestry_logging_sawmill", "power_machinery"],
  mining: ["coal_mining", "mining_other_than_coal", "manufacturing_mining_processing"],
  brick_tile: ["brick_tile_clay_products", "manufacturing_mining_processing"],
  other: [],
};

/** Ages the app tries for a band. The person only says "14–15", so a rule that fires at either age is shown. */
export function agesFor(band: Profile["age_band"]): number[] {
  if (band === "under-14") return [13];
  return band === "14-15" ? [14, 15] : band === "16-17" ? [16, 17] : [18];
}

/** Mon..next Mon calendar for one week (the engine looks at the next day for "day before school" rules). */
function calendarFor(week: string, profile: Profile, shifts: Shift[]): Record<string, CalendarDay> {
  const cal: Record<string, CalendarDay> = {};
  for (let i = 0; i < 8; i++) {
    const date = addDays(week, i);
    const own = shifts.find((s) => s.date === date && s.school_day !== undefined);
    const dow = weekday(date);
    const school = own ? own.school_day === true : profile.school_in_session && dow >= 1 && dow <= 5;
    cal[date] = {
      weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow],
      school,
      school_minutes: school ? 360 : 0,
      school_start: school ? "08:00" : null,
      school_end: school ? "15:00" : null,
      holiday: false,
      school_minutes_assumed: school,
    };
  }
  return cal;
}

export interface WeekInput {
  week_start: string;
  /** The shifts with a known end time; the unknown ones are reported separately. */
  known: Shift[];
  unknownEnd: Shift[];
  all: Shift[];
}

export function groupByWeek(shifts: Shift[]): WeekInput[] {
  const weeks = [...new Set(shifts.map((s) => weekStart(s.date)))].sort();
  return weeks.map((ws) => {
    const all = shifts.filter((s) => weekStart(s.date) === ws);
    return { week_start: ws, all, known: all.filter((s) => s.end !== null), unknownEnd: all.filter((s) => s.end === null) };
  });
}

export function toEngineShift(s: Shift): EngineShift {
  const tasks = s.tasks.flatMap((t) => TASK_TO_RULE_TAGS[t]);
  return { date: s.date, start: s.start, end: s.end as string, unpaid_break_minutes: s.break_min ?? 0, tasks };
}

export function engineInput(week: WeekInput, profile: Profile, age: number, jobStart: string): EngineInput {
  return {
    profile: { age, state: profile.state, job_start_date: jobStart, tipped: false, student: profile.school_in_session },
    calendar: calendarFor(week.week_start, profile, week.all),
    shifts: week.known.map(toEngineShift),
    paystub: null,
  };
}

const sevToVerdict = (s: Hit["severity"]): Verdict => (s === "cant_tell" ? "cant_tell" : "may_break");

/** Stricter standard wins: for the same kind of fact on the same day/week, keep the worst verdict, then the smaller limit. */
const GROUPED: Hit["kind"][] = ["days_week", "daily_hours", "weekly_hours", "time_window", "task"];
export function strictestHits(hits: Hit[]): Hit[] {
  const out: Hit[] = [];
  const best = new Map<string, Hit>();
  for (const h of hits) {
    if (!GROUPED.includes(h.kind)) { out.push(h); continue; }
    const key = `${h.kind}|${h.kind === "task" ? h.rule.id : ""}|${h.date ?? ""}`;
    const cur = best.get(key);
    const worse = !cur || (h.severity === "may_break_rule" && cur.severity === "cant_tell")
      || (h.severity === cur.severity && (h.limit ?? Infinity) < (cur.limit ?? Infinity));
    if (worse) best.set(key, h);
  }
  return [...out, ...best.values()];
}

export { sevToVerdict };
