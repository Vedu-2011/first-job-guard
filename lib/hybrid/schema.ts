/**
 * Hybrid mode, part 1: what Claude may send back after reading a free-text story.
 * Claude only (a) copies facts that the story states and (b) PROPOSES rule ids it thinks may apply.
 * It never sends a verdict. lib/hybrid/verify.ts turns the facts into shifts and lets the rule engine decide.
 */
import { z } from "zod";
import { TASKS } from "@/lib/schema";

export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
/** How sure the story is about a time or an hour count. "before 7 a.m." = before, "till 11" = exact, "around 9" = about. */
export const QUALIFIERS = ["exact", "before", "after", "about"] as const;
export const HOUR_QUALIFIERS = ["exact", "more_than", "about"] as const;
export const STORY_MAX_CHARS = 1200;

/* What the model fills. Plain (no defaults, no length limits) so it maps cleanly to structured outputs. */
export const StoryShiftAi = z.object({
  weekday: z.enum(WEEKDAYS).nullable().describe("day of the week if the story names one, else null"),
  date: z.string().nullable().describe("YYYY-MM-DD only if the story gives a full date, else null"),
  start: z.string().nullable().describe("24-hour HH:MM start time if stated, else null"),
  start_q: z.enum(QUALIFIERS).describe("exact, or before/after/about if the story says so"),
  end: z.string().nullable().describe("24-hour HH:MM end time if stated (\"till 11\" at night = 23:00), else null"),
  end_q: z.enum(QUALIFIERS),
  hours: z.number().nullable().describe("hours worked that day if stated and no times are given, else null"),
  hours_q: z.enum(HOUR_QUALIFIERS),
  school_day: z.boolean().nullable().describe("true/false only if the story says whether it was a school day"),
});
export const StoryAi = z.object({
  readable: z.boolean().describe("false if this is not a story about someone's work"),
  age: z.number().nullable().describe("the worker's age if the story states it"),
  school_in_session: z.boolean().nullable().describe("true = school year, false = summer/break, null = not said"),
  shifts: z.array(StoryShiftAi),
  week_hours: z.number().nullable().describe("total hours in one week if the story states it"),
  week_hours_q: z.enum(HOUR_QUALIFIERS),
  week_is_school_week: z.boolean().nullable(),
  tasks: z.array(z.enum(TASKS)).describe("only tasks the story says the person did"),
  other_tasks: z.array(z.string()).describe("tasks or machines in the story that are not in the list, in a few words"),
  proposals: z.array(z.object({
    rule_id: z.string().describe("an id copied exactly from the rule list"),
    relied_on: z.string().describe("the words in the story this is based on"),
  })),
});
export type StoryAi = z.infer<typeof StoryAi>;

/* The stricter app copy: the model's answer is re-checked with this before code uses it. */
const Hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const Iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const StoryShift = z.object({
  weekday: z.enum(WEEKDAYS).nullable(),
  date: Iso.nullable().catch(null),
  start: Hhmm.nullable().catch(null),
  start_q: z.enum(QUALIFIERS),
  end: Hhmm.nullable().catch(null),
  end_q: z.enum(QUALIFIERS),
  hours: z.number().min(0).max(24).nullable().catch(null),
  hours_q: z.enum(HOUR_QUALIFIERS),
  school_day: z.boolean().nullable(),
});
export type StoryShift = z.infer<typeof StoryShift>;
export const StoryRead = z.object({
  readable: z.boolean(),
  age: z.number().int().min(0).max(99).nullable().catch(null),
  school_in_session: z.boolean().nullable(),
  shifts: z.array(StoryShift).max(14),
  week_hours: z.number().min(0).max(120).nullable().catch(null),
  week_hours_q: z.enum(HOUR_QUALIFIERS),
  week_is_school_week: z.boolean().nullable(),
  tasks: z.array(z.enum(TASKS)).max(15),
  other_tasks: z.array(z.string().max(80)).max(10),
  proposals: z.array(z.object({ rule_id: z.string().max(120), relied_on: z.string().max(300) })).max(20),
});
export type StoryRead = z.infer<typeof StoryRead>;

/** A question card: the AI pointed at a rule, but the facts can't prove it either way. Never a verdict. */
export interface AskCard {
  rule_id: string;
  rule_words: string;
  rule_words_es: string;
  question: string;
  question_es: string;
  relied_on: string;
  source_url: string;
  /** The story has the facts, but its age doesn't match the profile: only the right age settles this. */
  because_age?: true;
}
