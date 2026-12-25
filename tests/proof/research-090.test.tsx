import { describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProofResults } from "@/components/pages/ProofResults";

const text = (lang: "en" | "es") =>
  renderToStaticMarkup(createElement(ProofResults, { lang })).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

// Job 650: the newest score (v3) leads the page. These older results moved under "Earlier tests".
describe("/research keeps the older results, marked as older versions", () => {
  test("they come after today's score, under Earlier tests, with the win and then the misses", () => {
    const out = text("en");
    const lead = out.indexOf("97.3% of the time (72 of 74 flags), and every flag links to the official rule");
    const loss = out.indexOf("It found 72 of the 131 labeled violations (55.0%). The plain AI model found 129 (98.5%)");
    const earlier = out.indexOf("Earlier tests, on older versions of the app");
    expect(out).toContain("On Dec 25, the app found 37 of 84");
    expect(out.indexOf("On Dec 25, the app found 37 of 84")).toBeLessThan(200);
    expect(earlier).toBeGreaterThan(out.indexOf("On Dec 25, the app found 37 of 84"));
    expect(lead).toBeGreaterThan(earlier);
    expect(loss).toBeGreaterThan(lead);
    expect(out).toContain("82.2% of the time there (129 of 157)");
    expect(out).toContain("hybrid mode), and it was right 80.6% of the time");
    expect(out.replaceAll("I do not claim the app is more accurate", "")).not.toMatch(/more accurate|beats|outperform|better than/i);
  });
  test("Spanish has the same numbers", () => {
    const out = text("es");
    for (const x of ["97,3%", "72 de 74", "55,0%", "98,5%", "82,2%", "80,6%"]) expect(out).toContain(x);
  });
  test("N10: California says why 8 of 9 are scored", () => {
    expect(text("en")).toContain("8 of my 9 real California cases (the other one does not give an age)");
    expect(text("en")).toContain("Only 9 real California cases. One does not give an age, so I scored 8.");
  });
});
