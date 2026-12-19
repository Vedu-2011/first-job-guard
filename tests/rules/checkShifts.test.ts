import { describe, expect, it } from "vitest";
import { checkShifts, InvalidInputError } from "@/lib/rules";
import { SAMPLE_RULES } from "@/lib/rules/data/sample";
import type { Profile, ShiftInput } from "@/lib/schema";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { shiftSpan } from "@/lib/rules/time";

const R = SAMPLE_RULES;
const teen: Profile = { age_band: "14-15", state: "", school_in_session: true };
const ca1617: Profile = { age_band: "16-17", state: "CA", school_in_session: true };
const one = (profile: Profile, s: ShiftInput) => checkShifts(profile, [s], R);
const find = (res: ReturnType<typeof checkShifts>, id: string) => res.findings.find((f) => f.rule_id === id);

describe("14–15 federal hours (29 CFR 570.35)", () => {
  it("allows exactly 3 hours on a school day and flags more", () => {
    // Tue 2027-01-12 is a school day
    expect(find(one(teen, { date: "2027-01-12", start: "15:30", end: "18:30" }), "US.14-15.daily_hours")?.verdict).toBe("ok");
    const over = find(one(teen, { date: "2027-01-12", start: "15:00", end: "18:30" }), "US.14-15.daily_hours");
    expect(over?.verdict).toBe("may_break");
    expect(over?.evidence).toMatchObject({ actual: 3.5, limit: 3 });
    expect(over?.plain_words).toContain("3.5 hours");
  });

  it("counts Friday as a school day (3 hours, not 8)", () => {
    expect(find(one(teen, { date: "2027-01-15", start: "15:00", end: "19:00" }), "US.14-15.daily_hours")?.verdict).toBe("may_break");
  });

  it("flags a school-night shift that ends after 7 PM", () => {
    expect(find(one(teen, { date: "2027-01-12", start: "16:00", end: "19:00" }), "US.14-15.time_window")?.verdict).toBe("ok");
    const late = find(one(teen, { date: "2027-01-12", start: "17:00", end: "19:30" }), "US.14-15.time_window");
    expect(late?.verdict).toBe("may_break");
    expect(late?.plain_words).toContain("ends at 7:30 PM");
  });

  it("flags a start before 7 AM", () => {
    const early = find(one(teen, { date: "2027-01-16", start: "06:30", end: "09:00" }), "US.14-15.time_window");
    expect(early?.verdict).toBe("may_break");
    expect(early?.plain_words).toContain("starts at 6:30 AM");
  });

  it("allows until 9 PM in summer (June 1 – Labor Day)", () => {
    const summer: Profile = { ...teen, school_in_session: false };
    expect(find(one(summer, { date: "2027-07-06", start: "13:00", end: "21:00" }), "US.14-15.time_window")?.verdict).toBe("ok");
    expect(find(one(summer, { date: "2027-07-06", start: "13:00", end: "21:00" }), "US.14-15.daily_hours")?.verdict).toBe("ok");
    expect(find(one(summer, { date: "2027-07-06", start: "14:00", end: "21:30" }), "US.14-15.time_window")?.verdict).toBe("may_break");
    // Labor Day 2027 is Sep 6: still summer; Sep 7 is not
    expect(find(one(summer, { date: "2027-09-06", start: "13:00", end: "20:30" }), "US.14-15.time_window")?.verdict).toBe("ok");
    expect(find(one(summer, { date: "2027-09-07", start: "13:00", end: "20:30" }), "US.14-15.time_window")?.verdict).toBe("may_break");
  });

  it("caps a school week at 18 hours", () => {
    const week = (sat: string): ShiftInput[] => [
      ...["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"].map((date) => ({ date, start: "15:00", end: "18:00" })),
      { date: "2027-01-16", start: "10:00", end: sat },
    ];
    const ok = checkShifts(teen, week("13:00"), R); // 15 + 3 = 18
    expect(find(ok, "US.14-15.weekly_hours")?.verdict).toBe("ok");
    expect(ok.weeks[0]).toMatchObject({ hours: 18, limit: 18, school_week: true });
    const over = checkShifts(teen, week("14:00"), R); // 19
    expect(find(over, "US.14-15.weekly_hours")?.verdict).toBe("may_break");
    expect(over.weeks[0].verdict).toBe("may_break");
  });

  it("allows 40 hours in a week with no school", () => {
    const summer: Profile = { ...teen, school_in_session: false };
    const days = ["2027-07-05", "2027-07-06", "2027-07-07", "2027-07-08", "2027-07-09"];
    const res = checkShifts(summer, days.map((date) => ({ date, start: "09:00", end: "17:00" })), R);
    expect(find(res, "US.14-15.weekly_hours")).toMatchObject({ verdict: "ok", evidence: { actual: 40, limit: 40 } });
  });
});

describe("16–17 California rule (Labor Code 1391)", () => {
  it("flags more than 4 hours on a school day", () => {
    const res = one(ca1617, { date: "2027-01-12", start: "15:00", end: "20:00" });
    expect(find(res, "CA.16-17.daily_hours")).toMatchObject({ verdict: "may_break", evidence: { actual: 5, limit: 4 } });
    expect(res.notes).toHaveLength(0);
  });

  it("allows 8 hours on a Friday before a non-school day", () => {
    expect(find(one(ca1617, { date: "2027-01-15", start: "14:00", end: "20:00" }), "CA.16-17.daily_hours")?.verdict).toBe("ok");
  });

  it("federal rules set no daily cap for 16–17 outside California", () => {
    const tx: Profile = { ...ca1617, state: "TX" };
    const res = one(tx, { date: "2027-01-12", start: "15:00", end: "23:00" });
    expect(res.findings.filter((f) => f.rule_id.includes("daily"))).toHaveLength(0);
  });
});

describe("overnight and daylight saving", () => {
  it("handles a shift that crosses midnight", () => {
    // Sat → Sun, CA 16–17: latest is 12:30 AM before a non-school day
    const res = one(ca1617, { date: "2027-01-16", start: "20:00", end: "01:00" });
    const w = find(res, "CA.16-17.time_window");
    expect(w?.verdict).toBe("may_break");
    expect(w?.plain_words).toContain("ends at 1:00 AM the next day");
    expect(res.shifts[0].span).toMatchObject({ overnight: true, endMin: 25 * 60, workedMin: 300 });
    expect(find(one(ca1617, { date: "2027-01-16", start: "19:00", end: "00:30" }), "CA.16-17.time_window")?.verdict).toBe("ok");
  });

  it("counts real hours on the spring-forward night (Mar 14, 2027)", () => {
    // 10 PM Sat → 7 AM Sun looks like 9 hours on the clock, but the clock skips an hour: 8 real hours
    const res = one(ca1617, { date: "2027-03-13", start: "22:00", end: "07:00" });
    expect(res.shifts[0].span.workedMin).toBe(8 * 60);
    expect(find(res, "CA.16-17.daily_hours")).toMatchObject({ verdict: "ok", evidence: { actual: 8, limit: 8 } });
  });

  it("counts real hours on the fall-back night (Nov 7, 2027)", () => {
    expect(shiftSpan({ date: "2027-11-06", start: "22:00", end: "06:00" }, "America/Los_Angeles").workedMin).toBe(9 * 60);
    expect(shiftSpan({ date: "2027-11-06", start: "22:00", end: "06:00" }).workedMin).toBe(8 * 60);
  });
});

describe("input checks", () => {
  it.each([
    [{ date: "2027-01-12", start: "25:00", end: "18:00" }],
    [{ date: "2027-01-12", start: "4pm", end: "18:00" }],
    [{ date: "2027-02-30", start: "15:00", end: "18:00" }],
    [{ date: "2027-01-12", start: "15:00", end: "18:00", break_min: -5 }],
  ])("rejects bad times and dates %#", (s) => {
    expect(() => checkShifts(teen, [s as ShiftInput], R)).toThrow(InvalidInputError);
  });

  it("rejects a bad profile", () => {
    expect(() => checkShifts({ age_band: "12", state: "", school_in_session: true }, [], R)).toThrow(InvalidInputError);
  });
});

describe("state coverage", () => {
  it("unknown state → federal rules only, labelled can't tell for your state", () => {
    const res = one({ ...teen, state: "WY" }, { date: "2027-01-12", start: "16:00", end: "21:00" });
    expect(find(res, "US.14-15.daily_hours")?.verdict).toBe("may_break");
    expect(res.notes[0]).toMatchObject({ rule_id: "state.not_covered", verdict: "cant_tell" });
    expect(res.notes[0].plain_words).toContain("Can't tell for your state");
  });

  it("no state picked → says only federal rules were checked", () => {
    expect(one(teen, { date: "2027-01-12", start: "16:00", end: "18:00" }).notes[0].rule_id).toBe("state.not_set");
  });
});

describe("hazardous tasks", () => {
  it("flags baking at 14–15 and says can't tell for some cooking", () => {
    const res = one(teen, { date: "2027-01-16", start: "10:00", end: "14:00", tasks: ["baking", "cooking_grill_fryer"] });
    expect(find(res, "US.14-15.banned.baking")?.verdict).toBe("may_break");
    expect(find(res, "US.14-15.banned.cooking")?.verdict).toBe("cant_tell");
    expect(find(res, "US.14-15.banned.cooking")?.why).toContain("electric grill");
  });

  it("flags a forklift at 16–17 and nothing for cashier work", () => {
    expect(find(one(ca1617, { date: "2027-01-16", start: "10:00", end: "14:00", tasks: ["forklift"] }), "US.16-17.hazard.forklift")?.verdict).toBe("may_break");
    const res = one(ca1617, { date: "2027-01-16", start: "10:00", end: "14:00", tasks: ["cashier"] });
    expect(res.findings.filter((f) => f.rule_id.includes("hazard"))).toHaveLength(0);
  });
});

describe("breaks (engine supports them; test-only rule)", () => {
  const meal = {
    id: "TEST.meal", jurisdiction: "CA", applies_to: ["16-17"], kind: "meal", params: { after_hours: 5, min_minutes: 30 },
    plain: "test", plain_es: "test", cite: "test", source_url: "https://example.org/", source_quote_short: "test", read_on: "2026-12-19",
  } as const;
  const rules = [...R, { ...meal, applies_to: [...meal.applies_to] }];
  it("no break listed → can't tell; short break → may break", () => {
    const a = checkShifts(ca1617, [{ date: "2027-01-16", start: "09:00", end: "16:00" }], rules);
    expect(find(a, "TEST.meal")?.verdict).toBe("cant_tell");
    expect(find(a, "TEST.meal")?.why).toContain("didn't show a break");
    const b = checkShifts(ca1617, [{ date: "2027-01-16", start: "09:00", end: "16:00", break_min: 15 }], rules);
    expect(find(b, "TEST.meal")?.verdict).toBe("may_break");
  });
});

describe("Maya's SAMPLE week (matches WIREFRAMES.md)", () => {
  const res = checkShifts(MAYA_PROFILE, MAYA_SHIFTS, R);
  it("2 shifts may break, 3 look OK, 1 can't tell; the week is over 18", () => {
    expect(res.summary).toEqual({ may_break: 2, ok: 3, cant_tell: 1 });
    const v = Object.fromEntries(res.shifts.map((s) => [s.shift.id, s.verdict]));
    expect(v).toEqual({ "maya-mon": "ok", "maya-tue": "may_break", "maya-thu": "ok", "maya-fri": "may_break", "maya-sat": "ok", "maya-sun": "cant_tell" });
    expect(res.weeks[0]).toMatchObject({ hours: 25.5, unknown: true, limit: 18, verdict: "may_break" });
  });
  it("Tuesday's flags say the time and the limit in plain words", () => {
    const tue = res.shifts.find((s) => s.shift.id === "maya-tue")!;
    const words = tue.findings.map((f) => f.plain_words).join(" ");
    expect(words).toContain("ends at 11:30 PM");
    expect(words).toContain("7.5 hours on Tue, Jan 12, a school day");
    expect(tue.findings.every((f) => f.source_url.startsWith("https://"))).toBe(true);
  });
  it("every finding has Spanish words too", () => {
    for (const f of res.findings) {
      expect(f.plain_words_es.length).toBeGreaterThan(5);
      expect(f.why_es.length).toBeGreaterThan(5);
    }
  });
});
