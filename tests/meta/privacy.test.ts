import { readFileSync } from "node:fs";
import { describe, expect, test, vi } from "vitest";
import { PRIVACY_COPY } from "@/components/pages/privacyCopy";
import { CSP, SECURITY_HEADERS } from "@/lib/server/headers";
import { PER_MINUTE, PER_VISITOR_DAY, TOTAL_KEY_SECONDS, VISITOR_KEY_SECONDS } from "@/lib/server/limits";
import nextConfig from "@/next.config";
import { SITE_PATHS } from "@/app/sitemap";

vi.mock("@/lib/fonts", () => ({ display: { variable: "d" }, body: { variable: "b" } }));

const words = (lang: "en" | "es") => JSON.stringify(PRIVACY_COPY[lang]);

describe("/privacy says what the code does", () => {
  test("the limits and the time the counts live match lib/server/limits.ts", () => {
    expect(words("en")).toContain(`${PER_MINUTE} a minute and ${PER_VISITOR_DAY} a day`);
    expect(words("es")).toContain(`${PER_MINUTE} por minuto y ${PER_VISITOR_DAY} al día`);
    expect(words("en")).toContain(`after ${VISITOR_KEY_SECONDS / 3600} hours`);
    expect(words("es")).toContain(`después de ${VISITOR_KEY_SECONDS / 3600} horas`);
    // Nothing in the store may outlive the time the page promises, or the page would be untrue.
    const promised = (VISITOR_KEY_SECONDS / 3600) * 3600;
    expect(VISITOR_KEY_SECONDS).toBeLessThanOrEqual(promised);
    expect(TOTAL_KEY_SECONDS).toBeLessThanOrEqual(promised);
  });
  test("both languages name the same companies and have the same sections", () => {
    for (const lang of ["en", "es"] as const) for (const who of ["Anthropic", "Vercel", "Upstash"]) expect(words(lang)).toContain(who);
    const shape = (l: "en" | "es") => PRIVACY_COPY[l].sections.map((s) => [s.id, s.text?.length, s.list?.length, s.links?.map((x) => x[1])]);
    expect(shape("es")).toEqual(shape("en"));
  });
  test("it makes no big promises", () => {
    expect(words("en") + words("es")).not.toMatch(/unhackable|100%|bank-grade|GDPR|COPPA|HIPAA|we collect nothing/i);
  });
  test("the footer on every page links to it, and the sitemap lists it", () => {
    expect(readFileSync("components/Shell.tsx", "utf8")).toContain('href(lang, "/privacy")');
    expect(SITE_PATHS).toContain("/privacy");
  });
});

describe("headers on every page", () => {
  test("next.config sends them for every path", async () => {
    const rules = await nextConfig.headers!();
    expect(rules).toEqual([{ source: "/:path*", headers: SECURITY_HEADERS }]);
    expect(nextConfig.poweredByHeader).toBe(false);
    expect(nextConfig.productionBrowserSourceMaps).toBe(false);
  });
  test("the policy only allows this site", () => {
    for (const d of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", "connect-src 'self'"]) expect(CSP).toContain(d);
    expect(CSP).not.toMatch(/https?:|\*|unsafe-eval/);
  });
});
