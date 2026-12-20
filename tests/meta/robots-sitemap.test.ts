import { describe, expect, test } from "vitest";
import robots from "@/app/robots";
import sitemap, { SITE_PATHS } from "@/app/sitemap";
import { existsSync } from "node:fs";

describe("B14: robots and sitemap", () => {
  test("robots points at the sitemap on the live address", () => {
    expect(robots().sitemap).toBe("https://first-job-guard.vercel.app/sitemap.xml");
  });
  test("every sitemap path is a real page in English and Spanish", () => {
    for (const p of SITE_PATHS) {
      expect(existsSync(`app/(en)${p}/page.tsx`)).toBe(true);
      expect(existsSync(`app/es${p}/page.tsx`)).toBe(true);
    }
    expect(sitemap()).toHaveLength(SITE_PATHS.length * 2);
  });
});
