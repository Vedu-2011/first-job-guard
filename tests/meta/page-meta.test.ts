import { describe, expect, test, vi } from "vitest";

// next/font only works inside the Next build; the font files are not what this test is about.
vi.mock("@/lib/fonts", () => ({ display: { variable: "d" }, body: { variable: "b" } }));

import { OG_IMAGE, SITE_URL, pageMeta, pageTitle, type PageKey } from "@/lib/pageMeta";
import { rootMetadata } from "@/components/RootDoc";

const KEYS: PageKey[] = ["start", "shifts", "check", "paystub", "act", "near-me", "method", "research", "about", "more", "story", "pushed"];

describe("link previews", () => {
  test.each(["en", "es"] as const)("og:image and twitter:image are on the live address, never localhost (%s)", (lang) => {
    const m = rootMetadata(lang);
    expect(String(m.metadataBase)).toBe(`${SITE_URL}/`);
    expect(String(m.metadataBase)).not.toMatch(/localhost|127\.0\.0\.1/);
    const og = m.openGraph?.images as string[];
    const tw = m.twitter?.images as string[];
    expect(og).toEqual([OG_IMAGE]);
    expect(tw).toEqual([OG_IMAGE]);
    expect(new URL(OG_IMAGE, m.metadataBase as URL).href).toBe("https://first-job-guard.vercel.app/icons/og.png");
    expect((m.twitter as { card?: string }).card).toBe("summary_large_image");
  });
});

describe("per-page titles", () => {
  test.each(["en", "es"] as const)("every page has its own non-empty title (%s)", (lang) => {
    const titles = KEYS.map((k) => pageTitle(lang, k));
    for (const x of titles) expect(x.trim().length).toBeGreaterThan(2);
    expect(new Set(titles).size).toBe(titles.length);
    const def = (rootMetadata(lang).title as { default: string }).default;
    expect(titles).not.toContain(def);
  });
  test("English and Spanish titles differ where the words differ, and each page names its own address", () => {
    expect(pageTitle("es", "paystub")).toBe("Revisar un talón de pago");
    const m = pageMeta("es", "shifts");
    expect(m.alternates?.canonical).toBe("/es/shifts");
    expect(m.alternates?.languages).toEqual({ en: "/shifts", es: "/es/shifts" });
  });
});
