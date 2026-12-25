// Job 670: the words on /pushed stay complete in both languages, careful, and free of names.
import { describe, expect, test } from "vitest";
import { CA_SHEET_CONFIRMED, PRESSURE_COPY, PRESSURE_SOURCES } from "@/components/pages/pressureCopy";
import { LINKS } from "@/lib/links";

/** The same nesting of keys and list lengths, so no sentence is missing in one language. */
const shape = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(shape) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v;
const words = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(words) : []);

describe("/pushed words", () => {
  test("English and Spanish have the same parts, none empty", () => {
    expect(shape(PRESSURE_COPY.es)).toEqual(shape(PRESSURE_COPY.en));
    for (const lang of ["en", "es"] as const) for (const w of words(PRESSURE_COPY[lang])) expect(w.trim()).not.toBe("");
  });
  test.each(["en", "es"] as const)("three situations, each with its own text to send (%s)", (lang) => {
    const s = PRESSURE_COPY[lang].situations;
    expect(s.map((x) => x.id)).toEqual(["late", "clock", "breaks"]);
    expect(new Set(s.map((x) => x.script)).size).toBe(3);
  });
  test("never says somebody broke the law", () => {
    expect(words(PRESSURE_COPY.en).join(" ")).not.toMatch(/(breaks|broke|breaking|violat\w*) the law/i);
    expect(words(PRESSURE_COPY.es).join(" ")).not.toMatch(/(rompe|rompió|viola|violó) la ley/i);
  });
  test("the research credit is the citation only", () => {
    expect(PRESSURE_COPY.en.research).toBe("Based on research by Rabbani et al. (2025).");
    expect(PRESSURE_COPY.es.research).toMatch(/Rabbani et al\. \(2025\)\.$/);
  });
  test("the phone number matches the one the rest of the app uses, and sources are official", () => {
    for (const lang of ["en", "es"] as const) expect(PRESSURE_COPY[lang].callButton).toContain(LINKS.whdPhone);
    for (const url of Object.values(PRESSURE_SOURCES)) expect(new URL(url).hostname).toMatch(/\.gov$/);
  });
  test("the California line is off until a person has read the law page", () => {
    // When someone has opened PRESSURE_SOURCES.caSheet and it matches, set CA_SHEET_CONFIRMED to true and change this line.
    expect(CA_SHEET_CONFIRMED).toBe(false);
  });
});
