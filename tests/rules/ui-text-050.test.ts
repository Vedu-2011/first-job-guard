import { describe, expect, test } from "vitest";
import { translateCite } from "@/lib/rules/live/adapt";
import { checkShifts } from "@/lib/rules";
import { buildDraft } from "@/lib/drafts";
import { MAYA_PROFILE } from "@/lib/sample/maya";
import { zipProblem, cleanZip } from "@/lib/zip";

describe("B7: Spanish source chips and drafts", () => {
  test("the 'Read the law' chip is Spanish in Spanish", () => {
    expect(translateCite("California rule · dir.ca.gov · read 2026-12-19", "es")).toBe("Regla de California · dir.ca.gov · leído 2026-12-19");
    expect(translateCite("U.S. rule · ecfr.gov · read 2026-12-19", "es")).toBe("Regla federal · ecfr.gov · leído 2026-12-19");
    expect(translateCite("My check", "es")).toBe("Mi revisión");
    expect(translateCite("Math check", "es")).toBe("Revisión de cuentas");
    expect(translateCite("U.S. rule · ecfr.gov · read 2026-12-19", "en")).toBe("U.S. rule · ecfr.gov · read 2026-12-19");
  });
  test("every real finding's chip has no English left in Spanish", () => {
    const r = checkShifts({ ...MAYA_PROFILE, age_band: "14-15", state: "CA", school_in_session: true },
      [{ date: "2027-01-12", start: "16:00", end: "21:00", tasks: [] }]);
    expect(r.findings.length).toBeGreaterThan(0);
    for (const f of r.findings) expect(translateCite(f.cite, "es")).not.toMatch(/\brule\b|\bread\b|My check/);
  });
  test("the Spanish manager draft uses the plain wording", () => {
    const r = checkShifts({ ...MAYA_PROFILE, age_band: "14-15", state: "CA", school_in_session: true },
      [{ date: "2027-01-12", start: "16:00", end: "21:00", tasks: [] }]);
    const text = buildDraft("manager", "friendly", "es", { findings: r.findings, profile: MAYA_PROFILE, owed: 0 });
    expect(text).not.toMatch(/puede que no las cumplan/);
    expect(text).toMatch(/Puede que algunas cosas no cumplan las reglas/);
  });
});

describe("B13: ZIP typing", () => {
  test("short, letters and complete ZIPs", () => {
    expect(zipProblem("9453")).toBe("short");
    expect(zipProblem("abcde")).toBe("digits");
    expect(zipProblem("94a")).toBe("digits");
    expect(zipProblem("")).toBeNull();
    expect(zipProblem("94538")).toBeNull();
    expect(zipProblem("00000")).toBeNull();
    expect(cleanZip("94538-1234")).toBe("94538");
    expect(cleanZip("ab12cd")).toBe("12");
  });
});
