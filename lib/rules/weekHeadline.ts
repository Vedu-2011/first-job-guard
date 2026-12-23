import { weekCounts, type ShiftResult } from "./checkShifts";

interface HeadlineCopy {
  summary: (b: number, o: number, c: number) => string;
  summaryWeek: (b: number, o: number, c: number, w: number, weeks: number) => string;
}

/** The one line above the week: shifts and weekly totals together, so it never says "0 may break a rule" over a weekly breach. */
export function weekHeadline(r: Pick<ShiftResult, "summary" | "weeks">, copy: HeadlineCopy): string {
  const { may_break: b, ok, cant_tell: c } = r.summary;
  const w = weekCounts(r).may_break;
  return w > 0 ? copy.summaryWeek(b, ok, c, w, r.weeks.length) : copy.summary(b, ok, c);
}
