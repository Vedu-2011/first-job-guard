// Job 580, F4: a shift that starts too early AND ends too late shows both problems. Written before the fix.
import { describe, expect, test } from "vitest";
import { checkShifts } from "@/lib/rules/checkShifts";
import { STATE_CODES } from "@/lib/rules/data/rules";
import type { Profile, ShiftInput } from "@/lib/schema";

const P = (age_band: Profile["age_band"], state: string, school: boolean) => ({ age_band, state, school_in_session: school }) as Profile;
const S = (date: string, start: string, end: string, more: Partial<ShiftInput> = {}): ShiftInput => ({ id: `${date}-${start}`, date, start, end, tasks: [], break_min: 30, ...more });
const SUMMER = "2027-07-13";
const SCHOOL = "2027-01-12";
const clock = (p: Profile, shifts: ShiftInput[]) => checkShifts(p, shifts).findings.filter((f) => f.evidence.kind === "time_window");
const early = (fs: ReturnType<typeof clock>) => fs.filter((f) => Number(f.evidence.actual) < Number(f.evidence.limit));
const late = (fs: ReturnType<typeof clock>) => fs.filter((f) => Number(f.evidence.actual) > Number(f.evidence.limit));
const brief = (fs: ReturnType<typeof clock>) => fs.map((f) => [f.verdict, f.evidence.actual, f.evidence.limit]);

describe("both ends of one shift", () => {
  test("14-15, summer, 5:30 AM to 9:30 PM: every state that flags the start alone and the end alone flags both together", () => {
    let both = 0;
    for (const st of STATE_CODES) {
      const p = P("14-15", st, false);
      const a = early(clock(p, [S(SUMMER, "05:30", "12:00")]));
      const b = late(clock(p, [S(SUMMER, "13:30", "21:30")]));
      const got = clock(p, [S(SUMMER, "05:30", "21:30")]);
      expect(brief(early(got)), `${st} start`).toEqual(brief(a));
      expect(brief(late(got)), `${st} end`).toEqual(brief(b));
      if (a.length && b.length) both += 1;
    }
    expect(both).toBe(STATE_CODES.length);
  });
  test("the words name the start and the end, in both languages", () => {
    const got = clock(P("14-15", "", false), [S(SUMMER, "05:30", "21:30")]);
    expect(got).toHaveLength(2);
    expect(got.map((f) => f.plain_words).join(" ")).toMatch(/starts at 5:30 AM\. The earliest allowed is 7:00 AM/);
    expect(got.map((f) => f.plain_words).join(" ")).toMatch(/ends at 9:30 PM\. The latest allowed is 9:00 PM/);
    expect(got.map((f) => f.plain_words_es).join(" ")).toMatch(/empieza a las 5:30 a\. m\./);
    expect(got.map((f) => f.plain_words_es).join(" ")).toMatch(/termina a las 9:30 p\. m\./);
  });
  test("it is still one shift in the counts", () => {
    const r = checkShifts(P("14-15", "", false), [S(SUMMER, "05:30", "21:30")]);
    expect(r.summary).toEqual({ ok: 0, cant_tell: 0, may_break: 1 });
  });
  test("two shifts on one day: the early one and the late one each get their own finding", () => {
    const got = clock(P("14-15", "", false), [S(SUMMER, "05:30", "08:00", { id: "am" }), S(SUMMER, "18:00", "21:30", { id: "pm" })]);
    expect(got.map((f) => [f.evidence.shift_id, f.evidence.limit]).sort()).toEqual([["am", 420], ["pm", 1260]]);
  });
  test("the stricter start is the later one", () => {
    // Every start limit shown must be the latest "earliest" any rule for that state gives, so a start between two limits is never hidden.
    for (const st of STATE_CODES) {
      const [f] = early(clock(P("14-15", st, false), [S(SUMMER, "04:00", "12:00")]));
      const limit = Number(f.evidence.limit);
      const at = `${String(Math.floor(limit / 60)).padStart(2, "0")}:${String(limit % 60).padStart(2, "0")}`;
      expect(early(clock(P("14-15", st, false), [S(SUMMER, at, "12:00")])), st).toEqual([]);
    }
  });
});

describe("legal starts and ends stay quiet", () => {
  test("14-15, summer, 7 AM to 2 PM: no clock finding in any state that allows 7 AM", () => {
    for (const st of STATE_CODES) expect(clock(P("14-15", st, false), [S(SUMMER, "09:00", "16:00")]), st).toEqual([]);
    expect(clock(P("14-15", "", false), [S(SUMMER, "07:00", "14:00")])).toEqual([]);
  });
  test("16-17 in Texas: 5:30 AM to 1 PM and 3 PM to 11 PM are both fine", () => {
    for (const [a, b] of [["05:30", "13:00"], ["15:00", "23:00"], ["05:30", "21:30"]]) expect(clock(P("16-17", "TX", false), [S(SUMMER, a, b)]), a).toEqual([]);
  });
  test("16-17, any state: one bad end never makes the good end look bad", () => {
    for (const st of STATE_CODES) for (const [date, school] of [[SUMMER, false], [SCHOOL, true]] as const) {
      const p = P("16-17", st, school);
      const a = early(clock(p, [S(date, "05:30", "07:00")]));
      const b = late(clock(p, [S(date, "18:00", "23:59")]));
      const got = clock(p, [S(date, "05:30", "23:59")]).filter((f) => f.rule_id !== "shift.odd_times");
      if (got.length) { // over 16 hours is "I did not count it", so only compare what was counted
        expect(brief(early(got)), `${st} start`).toEqual(brief(a));
        expect(brief(late(got)), `${st} end`).toEqual(brief(b));
      }
      const whole = clock(p, [S(date, "05:30", "21:15")]);
      expect(brief(early(whole)), `${st} start, 9:15`).toEqual(brief(a));
      expect(brief(late(whole)), `${st} end, 9:15`).toEqual(brief(late(clock(p, [S(date, "18:00", "21:15")]))));
    }
  });
  test("18 or older: no clock finding outside AL and NV", () => {
    for (const st of STATE_CODES.filter((s) => s !== "AL" && s !== "NV")) expect(clock(P("18+", st, true), [S(SCHOOL, "05:00", "20:30")]), st).toEqual([]);
  });
});
