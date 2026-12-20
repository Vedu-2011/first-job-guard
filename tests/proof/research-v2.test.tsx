import { describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import v2 from "@/lib/proofResultsV2.json";
import { ProofResultsV2 } from "@/components/pages/ProofResultsV2";
import { pct, withRange } from "@/components/pages/proofFormat";

const html = (lang: "en" | "es") => renderToStaticMarkup(createElement(ProofResultsV2, { lang }));
const text = (lang: "en" | "es") => html(lang).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("/research shows the fresh v2 test honestly", () => {
  test("numbers match the scored run (RESULTS-V2.md headline)", () => {
    expect([v2.base.tp, v2.base.fn, v2.base.fp]).toEqual([129, 2, 28]);
    expect([v2.strict.tp, v2.strict.fn, v2.strict.fp]).toEqual([72, 59, 2]);
    expect([v2.hybrid.tp, v2.hybrid.fn, v2.hybrid.fp]).toEqual([58, 73, 14]);
    expect(v2.cases).toBe(62);
    const out = text("en");
    expect(out).toContain("129 of 131 (98.5%");
    expect(out).toContain("72 of 131 (55.0%");
    expect(out).toContain("58 of 131 (44.3%");
  });

  test("never claims the app is more accurate, and says so plainly", () => {
    const out = text("en");
    expect(out).toContain("I do not claim the app is more accurate");
    const rest = out.replace("I do not claim the app is more accurate", "");
    expect(rest).not.toMatch(/more accurate|beats|outperform|better than/i);
  });

  test("says which set, when it was frozen, and what each mode does best", () => {
    const out = text("en");
    expect(out).toContain("frozen Dec 19, 2026");
    expect(out).toContain("What each one does best");
    expect(out).toContain("rule table");
    expect(out).toContain("Hybrid mode");
  });

  test("Spanish page has the same numbers with decimal commas and no English leftovers", () => {
    const out = text("es");
    expect(out).toContain("129 de 131 (98,5%");
    expect(out).toContain("En qué es mejor cada uno");
    expect(out).not.toContain("What each one does best");
    expect(out).toContain("no afirmo que la app sea más precisa");
  });

  test("percent helpers round down to one decimal and never to a whole number", () => {
    expect(pct(129, 131, "en")).toBe("98.5%");
    expect(pct(0, 0, "en")).toBe("—");
    expect(withRange({ k: 1, n: 2, lo: 0.1, hi: 0.9 }, "es")).toBe("1 de 2 (50,0%, rango 10–90%)");
  });
});
