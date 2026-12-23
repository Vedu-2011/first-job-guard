import { describe, expect, test } from "vitest";
import { checkShifts } from "@/lib/rules";
import { weekHeadline } from "@/lib/rules/weekHeadline";
import { MAYA_PROFILE, MAYA_SHIFTS } from "@/lib/sample/maya";
import { t } from "@/lib/i18n";
import type { Profile } from "@/lib/schema";

const CA: Profile = { age_band: "14-15", state: "CA", school_in_session: true };
const six = [11, 12, 13, 14, 15, 16].map((d) => ({ date: `2027-01-${d}`, start: "16:00", end: "19:00", tasks: [] as never[] }));
const week = [...six, { date: "2027-01-17", start: "12:00", end: "13:00", tasks: [] as never[] }];

describe("B1: the headline counts the weekly breach", () => {
  test("seven fine shifts, 19 h in a school week", () => {
    const r = checkShifts(CA, week);
    expect(weekHeadline(r, t("en").shifts)).toBe("This week's total hours may break a rule · 7 shifts look OK");
    expect(weekHeadline(r, t("es").shifts)).toBe("El total de horas de esta semana puede romper una regla · 7 turnos se ven bien");
  });
  test("Maya: two shifts and the week", () => {
    const r = checkShifts(MAYA_PROFILE, MAYA_SHIFTS);
    expect(weekHeadline(r, t("en").shifts)).toBe("2 shifts and this week's total hours may break a rule · 3 shifts look OK · 1 shift I can't tell");
  });
  test("no weekly breach keeps the plain counts", () => {
    const r = checkShifts(CA, six.slice(0, 2));
    expect(weekHeadline(r, t("en").shifts)).toBe("0 may break a rule · 2 look OK · 0 can't tell");
  });
  test("one bad week of two, and two bad weeks", () => {
    const s = t("en").shifts;
    expect(s.summaryWeek(0, 8, 0, 1, 2)).toBe("One week's total hours may break a rule · 8 shifts look OK");
    expect(s.summaryWeek(1, 0, 0, 2, 2)).toBe("1 shift and the total hours in 2 weeks may break a rule");
  });
  test("no stray 'too' in either language", () => {
    for (const lang of ["en", "es"] as const) expect(t(lang).shifts.summaryWeek(0, 7, 0, 1, 1)).not.toMatch(/\btoo\b|también/);
  });
});
