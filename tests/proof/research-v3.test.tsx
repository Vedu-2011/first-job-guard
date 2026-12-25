import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ProofResults } from "@/components/pages/ProofResults";
import { ProofResultsV3 } from "@/components/pages/ProofResultsV3";
import page from "@/lib/proofResultsV3.json";
import saved from "@/docs/proof/v3/errors.json";
import { errors } from "@/scripts/proof/v3_errors.mjs";
import { pageData } from "@/scripts/proof/v3_page.mjs";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const RUN = "docs/proof/v3/runs/20261225T145422Z-v3";
const text = (c: (p: { lang: "en" | "es" }) => ReturnType<typeof ProofResults>, lang: "en" | "es") =>
  renderToStaticMarkup(createElement(c, { lang })).replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("v3: the score for the app on Dec 25", () => {
  test("the page data is exactly what the saved results give", () => {
    expect(page).toEqual(pageData());
    expect(errors(json(`${RUN}/rows.json`), json("docs/proof/v3/story-cache.json"))).toEqual(saved);
    expect(page.missedTotal).toBe(page.app.found.n - page.app.found.k);
  });

  test("the page leads with the loss and shows both sides", () => {
    const out = text(ProofResults, "en");
    const headline = "On Dec 25, the app found 37 of 84 labeled violations (44.0%). A plain AI model, given only a list of violation types, found 78 (92.9%).";
    expect(out).toContain(headline);
    expect(out.indexOf(headline)).toBeLessThan(200);
    expect(out).toContain("On labeled facts only (worked out after the run) it was 90.2% against 85.7%");
    expect(out).toContain("23 of these facts have no violation label");
    expect(out).toContain("given a list of the 25 kinds of violation");
    expect(out).toContain("it was right 37 of 42 times (88.1%). The plain AI model was right 78 of 106 times (73.6%)");
    expect(out).toContain("if the app flags nothing, that does not mean nothing is wrong");
    for (const x of ["range 34–55%", "range 85–97%", "range 75–95%", "range 64–81%", "range 43–66%", "range 9–27%"]) expect(out).toContain(x);
    expect(out).toContain("0 of 56 (0.0%)");
    expect(out).toContain("1 of 56 (1.8%)");
    expect(out).toContain("17 of 56 (30.4%)");
    expect(out).toContain("could not find a work story in the words. It did that on 26 of 79 tries");
    expect(out).toContain("A person has not checked the labels yet");
  });

  test("the page and the README say the score is from before the job 580 fixes, and nothing gives a new score", () => {
    const words = "The 37 of 84 result is from before these fixes; I haven't scored the fixed version on new cases yet.";
    const md = readFileSync("README.md", "utf8");
    expect(text(ProofResultsV3, "en")).toContain(words);
    expect(md).toContain(words);
    expect(text(ProofResultsV3, "es")).toContain("El resultado de 37 de 84 es de antes de estos arreglos; todavía no he calificado la versión arreglada con casos nuevos.");
    for (const x of [text(ProofResultsV3, "en"), md]) {
      expect(x).not.toMatch(/today's app/i);
      expect([...x.matchAll(/(\d+) of 84/g)].map((m) => m[1]).filter((n) => n !== "37" && n !== "78")).toEqual([]);
    }
  });

  test("the README table has the same numbers as the saved results", () => {
    const md = readFileSync("README.md", "utf8");
    const range = (w: { lo: number; hi: number }) => `(${(100 * w.lo).toFixed(1)}–${(100 * w.hi).toFixed(1)}%)`;
    const cell = (w: { k: number; n: number; lo: number; hi: number }) => `${w.k} of ${w.n} = **${((100 * w.k) / w.n).toFixed(1)}%** ${range(w)}`;
    for (const [label, key] of [["Violations found", "found"], ["Flags that matched a label", "precision"], ["No rule named, could not tell", "cant_tell"]] as const) {
      expect(md).toContain(`| ${label} | ${cell(page.app[key])} | ${cell(page.base[key])} |`);
    }
    expect(md).toContain(`on ${page.readsUnreadable} of ${page.reads} tries`);
    expect(md).toContain(`${page.misses.unreadable} of its ${page.missedTotal} misses`);
  });

  test("no win claim the plan does not allow", () => {
    const out = text(ProofResultsV3, "en").replace("I do not claim the app is more accurate", "");
    expect(out).not.toMatch(/more accurate|beats|outperform|better than|fewer false alarms/i);
  });

  test("Spanish has the same numbers", () => {
    const out = text(ProofResultsV3, "es");
    for (const x of ["44,0%", "92,9%", "88,1%", "73,6%", "30,4%", "1,8%", "no afirmo que la app sea más precisa"]) expect(out).toContain(x);
  });
});
