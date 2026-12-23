import { describe, expect, test } from "vitest";
import { crossesNewYear, isYearless, monthDayText, readDate, withYear } from "@/lib/schema/readDate";

describe("dates from a photo with no year (job 620)", () => {
  test.each([
    ["2027-03-05", "2027-03-05"], ["03-05", "03-05"], ["--03-05", "03-05"], ["XXXX-03-05", "03-05"], ["0000-03-05", "03-05"], ["02-29", "02-29"],
    ["13-05", null], ["02-30", null], ["2027-02-29", null], ["March 5", null], ["3/5", null], ["", null], [null, null],
  ])("%s → %s", (got, want) => expect(readDate(got)).toBe(want));

  test("the year is added only when the person typed four digits", () => {
    expect(isYearless("03-05")).toBe(true);
    expect(isYearless("2027-03-05")).toBe(false);
    expect(withYear("03-05", "2027")).toBe("2027-03-05");
    for (const y of ["", "20", "202", "1027", "20277"]) expect(withYear("03-05", y)).toBeNull();
    expect(withYear("02-29", "2027")).toBeNull();
    expect(withYear("02-29", "2028")).toBe("2028-02-29");
  });

  test("a week over New Year: January gets the next year", () => {
    const week = ["12-30", "01-02"];
    expect(crossesNewYear(week)).toBe(true);
    expect(week.map((d) => withYear(d, "2026", week))).toEqual(["2026-12-30", "2027-01-02"]);
    expect(crossesNewYear(["01-02", "06-01", "12-30"])).toBe(false);
    expect(crossesNewYear(["01-02", "01-03"])).toBe(false);
  });

  test("month and day in words", () => {
    expect(monthDayText("03-05", "en")).toBe("March 5");
    expect(monthDayText("03-05", "es")).toBe("5 de marzo");
  });
});
