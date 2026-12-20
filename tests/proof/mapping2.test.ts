// Proof mapping v2 (job 060): the readers that turn a written fact into app input. Analysis tooling, not the app.
import { describe, expect, it } from "vitest";
import { atomsForFact2, findingCode2, parseAge2 } from "../../scripts/proof/mapping2.mjs";

const claims = (what: string, age = "15", state = "") => atomsForFact2({ what, age }, state).claims as string[];

describe("parseAge2", () => {
  it("reads word ages and young ages", () => {
    expect(parseAge2("under 18").bands).toEqual(["14-15", "16-17"]);
    expect(parseAge2("13").bands).toEqual(["under-14"]);
    expect(parseAge2("12-15").bands).toEqual(["under-14", "14-15"]);
    expect(parseAge2("15+").bands).toEqual(["14-15", "16-17"]);
    expect(parseAge2("19").kind).toBe("adult");
    expect(parseAge2("not stated").kind).toBe("not_stated");
  });
});

describe("hours and clock readers", () => {
  it("reads per day / per workweek forms", () => {
    expect(claims("worked more than 8 hours a day")).toContain("H_GT8_NONSCHOOL_DAY");
    expect(claims("worked 46 hours per workweek")).toContain("H_GT40_NONSCHOOL_WEEK");
    expect(claims("more than 3 hours daily and 18 hours weekly during school weeks")).toEqual(
      expect.arrayContaining(["H_GT3_SCHOOL_DAY", "H_GT18_SCHOOL_WEEK"]),
    );
  });
  it("bound-only times land one minute past the limit", () => {
    const a = atomsForFact2({ what: "worked after 9 p.m.", age: "15" }, "").atoms;
    expect(a[0].shifts[0].end).toBe("21:01");
    expect(claims("worked after midnight")).toContain("H_AFTER_9PM");
    expect(claims("worked as late as 1:00 a.m.")).toContain("H_AFTER_9PM");
    expect(claims("worked between 10 p.m. and 7 a.m.")).toContain("H_AFTER_9PM");
  });
  it("tasks: manual fryer replaces plain fryer; drive-thru is not driving", () => {
    const a = atomsForFact2({ what: "used a fryer without automatic basket lowering", age: "15" }, "").atoms;
    expect(a.find((x: { claim: string }) => x.claim === "T_FRYER")?.shifts[0].tasks).toEqual(["fryer_manual"]);
    expect(claims("worked the drive-thru window")).not.toContain("T_DRIVING");
    expect(claims("operated a chop saw")).toContain("T_SAWMILL_WOOD");
  });
  it("an under-14 fact with nothing else becomes one plain shift", () => {
    expect(claims("was employed at a restaurant", "12")).toEqual(["AGE_UNDER_14"]);
  });
});

describe("findingCode2", () => {
  it("maps findings to label codes", () => {
    expect(findingCode2({ rule_id: "US.min_age.14", verdict: "may_break", evidence: {} })).toBe("AGE_UNDER_14");
    expect(findingCode2({ rule_id: "X", evidence: { kind: "daily_hours", limit: 3, actual: 4 } })).toBe("H_GT3_SCHOOL_DAY");
    expect(findingCode2({ rule_id: "X", evidence: { kind: "weekly_hours", limit: 40, actual: 46 } })).toBe("H_GT40_NONSCHOOL_WEEK");
    expect(findingCode2({ rule_id: "X", evidence: { kind: "weekly_hours", limit: 48, actual: 46 } })).toBeNull();
  });
});
