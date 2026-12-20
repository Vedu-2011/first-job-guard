/**
 * What the photo readers return. AI fills these loosely (any field may be null = "couldn't read");
 * the person then checks and fixes every field before the strict Shift / Paystub schemas are applied.
 */
import { z } from "zod";
import { Task } from "./index";

const MaybeStr = z.string().max(40).nullable();
const MaybeNum = z.number().nullable();

export const SHIFT_FIELDS = ["date", "start", "end", "break_min"] as const;
export const ReadShift = z.object({
  date: MaybeStr,
  start: MaybeStr,
  end: MaybeStr,
  break_min: MaybeNum,
  tasks: z.array(Task).default([]),
  unsure: z.array(z.enum(SHIFT_FIELDS)).default([]),
});
export type ReadShift = z.infer<typeof ReadShift>;
export const ScheduleRead = z.object({
  readable: z.boolean(),
  shifts: z.array(ReadShift).max(40),
});
export type ScheduleRead = z.infer<typeof ScheduleRead>;

export const PAYSTUB_FIELDS = ["period_start", "period_end", "rate", "hours", "ot_hours", "gross", "net", "employer"] as const;
export const PaystubRead = z.object({
  readable: z.boolean(),
  period_start: MaybeStr,
  period_end: MaybeStr,
  rate: MaybeNum,
  hours: MaybeNum,
  ot_hours: MaybeNum,
  gross: MaybeNum,
  net: MaybeNum,
  employer: z.string().max(120).nullable(),
  deductions: z.array(z.object({ label: z.string().max(80), amount: z.number() })).max(30).default([]),
  unsure: z.array(z.enum(PAYSTUB_FIELDS)).default([]),
});
export type PaystubRead = z.infer<typeof PaystubRead>;

export const READ_ERRORS = ["unreadable", "too_big", "bad_type", "rate_limited", "daily_cap", "server", "offline"] as const; // "offline" is set in the browser only
export type ReadError = (typeof READ_ERRORS)[number];
export type ReadResponse<T> = { ok: true; data: T; demo: boolean } | { ok: false; error: ReadError };
