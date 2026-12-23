import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { ExtensionPage } from "@/components/pages/ExtensionPage";
import { MethodPage, ResearchPage } from "@/components/pages/InfoPages";
import saved from "@/lib/photoListingResults.json";
import { leaveOneOutDoc } from "@/scripts/proof/leave-one-out.mjs";
import { buildPhotoListingSummary } from "@/scripts/proof/photo-listings.mjs";

const read = (p: string) => readFileSync(join(__dirname, "../..", p), "utf8");
const text = (page: typeof ResearchPage, lang: "en" | "es") =>
  renderToStaticMarkup(createElement(page, { lang })).replace(/<[^>]+>/g, " ").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replace(/\s+/g, " ");
const one = (x: number) => (100 * x).toFixed(1);

describe("photo and listing results on the site = the saved runs", () => {
  test("the page data is what the scoring code gives today", () => {
    expect(saved).toEqual(buildPhotoListingSummary());
  });
  test("/research shows the photo test and never calls it untested", () => {
    const en = text(ResearchPage, "en"), es = text(ResearchPage, "es");
    expect(en).toContain("200 of 209 (95.7%, range 92–98%)");
    expect(en).toContain("0 of 209 (0.0%, range 0–2%)");
    expect(en).toContain("9 of 209 (4.3%, range 2–8%)");
    expect(en).toContain("I have not scored real camera photos yet");
    expect(en).not.toMatch(/photo reader is not tested|didn't test the photo/i);
    expect(es).toContain("200 de 209 (95,7%, rango 92–98%)");
    expect(es).not.toMatch(/lector de fotos no se probó/i);
  });
  test("/research and /extension both say the listing test went badly, in both languages", () => {
    for (const page of [ResearchPage, ExtensionPage]) {
      const en = text(page, "en"), es = text(page, "es");
      for (const s of ["It did badly", "7 of 22 (31.8%, range 16–53%)", "7 of 14 (50.0%, range 27–73%)", 'never said "Looks OK"', "no new score"]) expect(en).toContain(s);
      for (const s of ["Le fue mal", "7 de 22 (31,8%", "7 de 14 (50,0%", 'Nunca dijo "Se ve bien"']) expect(es).toContain(s);
      expect(es).not.toContain("It did badly");
    }
  });
  test("README and PHOTO-AND-LISTINGS.md give the same numbers", () => {
    const { photo: { right, cantTell }, listings: { caught, realFlags } } = saved;
    const range = (w: { lo: number; hi: number }) => `${one(w.lo)}–${one(w.hi)}`;
    const readme = read("README.md").replace(/\s+/g, " "), doc = read("docs/proof/PHOTO-AND-LISTINGS.md");
    expect(readme).toContain(`read ${right.k} of ${right.n} printed values right = ${one(right.k / right.n)}% (${range(right)}%), 0 wrong, and said "can't tell" on ${cantTell.k}`);
    expect(readme).toContain(`${realFlags.k} of its ${realFlags.n} "may break a rule" flags were real = ${one(realFlags.k / realFlags.n)}% (${range(realFlags)}%)`);
    expect(readme).toContain(`${caught.k} of the ${caught.n} ads that may break a rule = ${one(caught.k / caught.n)}% (${range(caught)}%)`);
    for (const w of [right, realFlags, caught]) expect(doc).toContain(`${one(w.k / w.n)}%, ${range(w)}`);
  });
});

describe("leave one out", () => {
  test("LEAVE-ONE-OUT.md is what the script gives, and README quotes it", () => {
    const doc: string = leaveOneOutDoc();
    expect(read("docs/proof/LEAVE-ONE-OUT.md")).toBe(doc);
    const cells = (name: string) => [...doc.split("\n").find((l) => l.startsWith(`| ${name}`))!.matchAll(/([\d.]+%)/g)].map((m) => m[1]);
    const [, ruleRelease, ruleState] = cells("App: rule checker"), [, aiRelease, aiState] = cells("Plain AI model");
    const readme = read("README.md").replace(/\s+/g, " ");
    expect(readme).toContain(`the rule checker finds ${ruleRelease} and plain AI ${aiRelease}`);
    expect(readme).toContain(`they find ${ruleState} and ${aiState}`);
  });
});

test("/method says why the data files hold more entries than the rules it lists", () => {
  expect(text(MethodPage, "en")).toContain("Why 368: my data files hold 374 entries, but 6 only repeat a rule");
  expect(text(MethodPage, "es")).toContain("Por qué 368: mis archivos tienen 374 entradas, pero 6 solo repiten una regla");
});
