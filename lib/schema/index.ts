import { z } from "zod";

/** Contracts shared by every lane. Change only in jg1 (lead). */

/** "under-14" = 13 or younger: most jobs are not allowed yet (29 CFR 570.2), with a few exceptions. */
export const AGE_BANDS = ["under-14", "14-15", "16-17", "18+"] as const;
export const AgeBand = z.enum(AGE_BANDS);
export type AgeBand = z.infer<typeof AgeBand>;

/** "HH:MM", 24-hour clock, 00:00–23:59. */
export const Time24 = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 16:30");

/** "YYYY-MM-DD" that is a real calendar date. */
export const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2027-01-12")
  .refine((s) => {
    const [y, m, d] = s.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }, "That date does not exist");

/** Two-letter US state code, or "" when the person has not picked one. */
export const StateCode = z.union([z.string().regex(/^[A-Z]{2}$/), z.literal("")]);

export const Profile = z.object({
  age_band: AgeBand,
  state: StateCode,
  /** Other states the person also works in (e.g. "MD/WV"). Each one is checked too. */
  also_states: z.array(z.string().regex(/^[A-Z]{2}$/)).max(3).optional(),
  city: z.string().max(80).optional(),
  school_in_session: z.boolean(),
});
export type Profile = z.infer<typeof Profile>;

/** Task tags the app knows how to match against hazardous-work rules. */
export const TASKS = [
  "cashier",
  "stocking",
  "cleaning",
  "food_prep_cold",
  "cooking_grill_fryer",
  "baking",
  "food_slicer",
  "freezer_meat_cooler",
  "driving",
  "ladder",
  "forklift",
  "baler_compactor",
  "power_mower",
  "door_to_door_selling",
  // Machines and building work (added in job 060 so typed or photo-read tasks reach the right hazardous-order rule).
  "fryer_manual",
  "dough_mixer",
  "meat_grinder",
  "power_saw",
  "woodworking_machine",
  "metal_machine",
  "crane_hoist",
  "roofing",
  "demolition",
  "excavation",
  "logging_sawmill",
  "mining",
  "brick_tile",
  "other",
] as const;
export const Task = z.enum(TASKS);
export type Task = z.infer<typeof Task>;

export const Shift = z.object({
  id: z.string().optional(),
  date: IsoDate,
  start: Time24,
  /** null = the end time is unknown (e.g. unreadable on the photo) → "can't tell". End <= start means the shift ends the next day. */
  end: Time24.nullable(),
  break_min: z.number().int().min(0).max(600).optional(),
  tasks: z.array(Task).default([]),
  /** Override: is this a school day? If missing: school in session (profile) and Mon–Fri. */
  school_day: z.boolean().optional(),
  sample: z.boolean().optional(),
});
export type Shift = z.infer<typeof Shift>;
export type ShiftInput = z.input<typeof Shift>;

export const RULE_KINDS = [
  "daily_hours",
  "weekly_hours",
  "time_window",
  "break",
  "meal",
  "hazardous_task",
  "min_wage",
  "overtime",
] as const;
export const RuleKind = z.enum(RULE_KINDS);
export type RuleKind = z.infer<typeof RuleKind>;

export const DailyHoursParams = z.object({
  school_day: z.number().positive().optional(),
  non_school_day: z.number().positive().optional(),
  /** CA-style: a school day that comes right before a non-school day gets this limit instead. */
  day_before_non_school: z.number().positive().optional(),
});
export const WeeklyHoursParams = z.object({
  school_week: z.number().positive().optional(),
  non_school_week: z.number().positive().optional(),
});
/** Times are "HH:MM"; a latest time past midnight is written as minutes past start of day via `*_min` (e.g. 00:30 next day = 1470). */
export const TimeWindowParams = z.object({
  earliest: Time24,
  latest: Time24,
  summer_latest: Time24.optional(),
  /** Latest end (minutes after the start day's midnight, may be > 1440) when the next day is not a school day. */
  latest_before_non_school_min: z.number().int().optional(),
});
export const BreakParams = z.object({ after_hours: z.number().positive(), min_minutes: z.number().int().positive() });
export const HazardParams = z.object({
  tasks: z.array(Task).min(1),
  label: z.string(),
  label_es: z.string(),
  /** Set when the task is allowed in some setups (e.g. some fryers) → verdict "can't tell" with this reason. */
  unsure: z.string().optional(),
  unsure_es: z.string().optional(),
});
export const MinWageParams = z.object({
  hourly: z.number().positive(),
  /** Federal youth wage: under this age, during the first N days, this lower rate is allowed. */
  youth: z.object({ hourly: z.number().positive(), under_age: z.number().int(), first_days: z.number().int() }).optional(),
});
export const OvertimeParams = z.object({ weekly_over: z.number().positive(), multiplier: z.number().positive() });

export const Rule = z.object({
  id: z.string().min(1),
  jurisdiction: z.union([z.literal("federal"), z.string().regex(/^[A-Z]{2}$/)]),
  applies_to: z.array(AgeBand).min(1),
  kind: RuleKind,
  params: z.record(z.string(), z.unknown()),
  /** The rule in plain words (EN / ES). */
  plain: z.string().min(1),
  plain_es: z.string().min(1),
  /** Short citation shown on the chip, e.g. "29 CFR 570.35". */
  cite: z.string().min(1),
  source_url: z.url(),
  source_quote_short: z.string().min(1),
  read_on: IsoDate,
  sample: z.boolean().optional(),
});
export type Rule = z.infer<typeof Rule>;

export const Deduction = z.object({ label: z.string().min(1).max(80), amount: z.number().min(0) });
export type Deduction = z.infer<typeof Deduction>;

export const Paystub = z
  .object({
    period_start: IsoDate,
    period_end: IsoDate,
    rate: z.number().min(0).max(1000),
    hours: z.number().min(0).max(400),
    ot_hours: z.number().min(0).max(200).optional(),
    gross: z.number().min(0),
    deductions: z.array(Deduction).default([]),
    net: z.number().optional(),
    employer: z.string().max(120).optional(),
    /** Days since the person started this job, if they told us (for the federal youth wage). */
    days_employed: z.number().int().min(0).optional(),
    /** The person's own answer to "Do you get tips?". Only asked when tips could make the pay lawful. */
    tips: z.enum(["yes", "no"]).optional(),
  })
  .refine((p) => p.period_end >= p.period_start, { message: "The pay period ends before it starts", path: ["period_end"] });
export type Paystub = z.infer<typeof Paystub>;
export type PaystubInput = z.input<typeof Paystub>;

export const VERDICTS = ["ok", "may_break", "cant_tell"] as const;
export const Verdict = z.enum(VERDICTS);
export type Verdict = z.infer<typeof Verdict>;

export const EVIDENCE_KINDS = ["daily_hours", "work_plus_school", "weekly_hours", "days_week", "time_window", "school_hours", "task", "meal", "rest", "pay", "overtime"] as const;
export const Evidence = z.object({
  scope: z.enum(["shift", "day", "week", "profile", "paystub"]),
  /** Which kind of fact `actual` / `limit` are (used to word the message drafts). */
  kind: z.enum(EVIDENCE_KINDS).optional(),
  date: IsoDate.optional(),
  shift_id: z.string().optional(),
  week_start: IsoDate.optional(),
  line: z.string().optional(),
  /** What the person's data says vs what the rule allows (numbers in hours, minutes or dollars as labelled). */
  actual: z.union([z.number(), z.string()]).optional(),
  limit: z.union([z.number(), z.string()]).optional(),
  /** Estimated dollars the person may be owed because of this finding. */
  owed: z.number().optional(),
});
export type Evidence = z.infer<typeof Evidence>;

export const Finding = z.object({
  rule_id: z.string(),
  verdict: Verdict,
  /** What happened, one sentence (EN / ES). */
  plain_words: z.string(),
  plain_words_es: z.string(),
  /** The rule in plain words, or for can't tell: why we can't tell + what to add (EN / ES). */
  why: z.string(),
  why_es: z.string(),
  cite: z.string(),
  source_url: z.string(),
  evidence: Evidence,
});
export type Finding = z.infer<typeof Finding>;
