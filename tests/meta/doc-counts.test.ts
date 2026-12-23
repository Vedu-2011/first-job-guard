import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { MethodPage } from "@/components/pages/InfoPages";
import { getRules } from "@/lib/rules";
import { isCoveredState, loadRuleFile, STATE_CODES } from "@/lib/rules/data/rules";
import { PICKABLE_STATES } from "@/lib/states";
import { federalRules } from "@/lib/rules/federal";
import { allRulesFor } from "@/lib/rules/live/engine";

// The counts and scores in the docs must equal the data. If one of these fails, fix the doc, not the test.
const read = (p: string) => readFileSync(join(__dirname, "../..", p), "utf8");
const README = read("README.md");
const ARCH = read("docs/ARCHITECTURE.md");
const CREDITS = read("docs/CREDITS.md");
/** Every number a pattern captures, so a second mention with a stale number also fails. */
const nums = (s: string, re: RegExp) => [...s.matchAll(re)].map((m) => Number(m[1]));

const synced = (["US", ...STATE_CODES] as const).flatMap((j) => loadRuleFile(j).rules);
const entries = [...federalRules(), ...STATE_CODES.flatMap((s) => loadRuleFile(s).rules)];
const repeats = entries.filter((r) => r.duplicate_of).length;
const shown = getRules().rules.length;
const fixtures = readdirSync(join(__dirname, "../fixtures/rules")).filter((f) => /^fx.*\.json$/.test(f)).length;

describe("rule count: README = app = data", () => {
  test("the list on /method is exactly what the engine loads", () => {
    const checked = new Set(["", ...STATE_CODES].flatMap((s) => allRulesFor(s).map((r) => r.id)));
    expect(new Set(getRules().rules.map((r) => r.id))).toEqual(checked);
    expect(shown).toBe(checked.size);
    expect(shown).toBe(entries.length - repeats);
  });
  test("README", () => {
    const mentions = nums(README, /(\d+)\*{0,2} (?:\w+ )?rules\b/g);
    expect(mentions.length).toBeGreaterThan(0);
    for (const n of mentions) expect(n).toBe(shown);
    expect(new Set(STATE_CODES)).toEqual(new Set(PICKABLE_STATES));
    expect(README).toContain(`(federal + all ${STATE_CODES.length - 1} states and Washington, D.C.; Mississippi only in part`);
    expect(STATE_CODES.filter((s) => !isCoveredState(s))).toEqual(["MS"]);
    expect(nums(README, /lists the same (\d+)/g)).toEqual([shown]);
    expect(nums(README, /hold (\d+) entries/g)).toEqual([entries.length]);
    expect(nums(README, /(\d+) in `lib\/rules\/data`/g)).toEqual([synced.length]);
    expect(nums(README, /(\d+) in `lib\/rules\/extra`/g)).toEqual([entries.length - synced.length]);
    expect(nums(README, /but (\d+) only repeat/g)).toEqual([repeats]);
    expect(nums(README, /copies in the (\d+) /g)).toEqual([synced.length]);
  });
  test("ARCHITECTURE and CREDITS", () => {
    expect(nums(ARCH, /jg2's (\d+) checked rules/g)).toEqual([synced.length]);
    expect(nums(ARCH, /That is (\d+) entries/g)).toEqual([entries.length]);
    expect(nums(ARCH, /entries; (\d+) are marked/g)).toEqual([repeats]);
    expect(nums(ARCH, /lists (\d+) rules/g)).toEqual([shown]);
    expect(nums(ARCH, /Say (\d+) in public/g)).toEqual([shown]);
    expect(nums(CREDITS, /\((\d+) rules with source links/g)).toEqual([shown]);
  });
  test("/method says the number in both languages and has one row per rule", () => {
    for (const [lang, words] of [["en", `${shown} rules: federal, all ${STATE_CODES.length - 1} states and Washington, D.C.`], ["es", `${shown} reglas: federales, de los ${STATE_CODES.length - 1} estados y de Washington, D. C.`]] as const) {
      const html = renderToStaticMarkup(createElement(MethodPage, { lang }));
      expect(html).toContain(words);
      expect(html.match(/<tr/g)).toHaveLength(shown + 1); // + the header row
    }
  });
});

describe("fixture count: docs = data", () => {
  test("README and ARCHITECTURE", () => {
    expect(nums(README, /(\d+) saved fixtures/g)).toEqual([fixtures]);
    const arch = nums(ARCH, /(\d+) fixtures/g);
    expect(arch.length).toBeGreaterThan(0);
    for (const n of arch) expect(n).toBe(fixtures);
  });
});

describe("test counts", () => {
  test("README and CLAIMS name the same last full run", () => {
    const [, unit, browser, ext] = README.match(/Last full run, [^:]+: (\d+) unit tests, (\d+) browser tests and (\d+) extension tests, all passing/)!;
    const rows = read("docs/CLAIMS.md").split("\n").filter((l) => /unit.*browser.*extension tests/.test(l));
    expect(rows).toHaveLength(2); // the README row and the Devpost row
    expect(rows[0]).toContain(`**${unit}** unit, **${browser}** browser, **${ext}** extension tests`);
    expect(rows[1]).toContain(`${unit}, ${browser} and ${ext}, all passing`);
  });
});

describe("README scores = docs/proof", () => {
  /** "label | k = **x%** (lo–hi%) | k of n = **y%** (lo–hi%)" from a README table row, as plain numbers. */
  const readmeRow = (label: string) => {
    const row = README.split("\n").find((l) => l.startsWith(`| ${label}`));
    expect(row, label).toBeDefined();
    return (row!.split("|").slice(2).join("|").match(/\d+(\.\d+)?/g) ?? []).map(Number);
  };
  const strict = read("docs/proof/RESULTS-V2.md").split("### Strict (every labelled code)")[1].split("###")[0];
  test.each([
    ["Plain AI model", "Plain AI model"],
    ["App: rule checker", "App strict (rule table only)"],
    ["App: hybrid", "App hybrid as shipped — verified |"],
  ])("%s", (label, source) => {
    const cells = strict.split("\n").find((l) => l.startsWith(`| ${source}`))!.split("|").map((c) => c.trim());
    const cell = (c: string) => c.match(/^([\d.]+)% \((\d+)\/(\d+); ([\d.]+)%–([\d.]+)%\)$/)!.slice(1).map(Number);
    const [p, pk, pn, plo, phi] = cell(cells[5]);
    const [r, rk, rn, rlo, rhi] = cell(cells[6]);
    expect(rn).toBe(131);
    expect(readmeRow(label)).toEqual([rk, r, rlo, rhi, pk, pn, p, plo, phi]);
  });
  test("the case counts and the first test's scores", () => {
    const v2 = read("docs/proof/RESULTS-V2.md");
    const [, cases] = v2.match(/On (\d+) real held-out cases/)!;
    const [, aged] = v2.match(/(\d+) cases and \d+ facts with an age stated/)!;
    const [, federal, minnesota] = README.match(/\((\d+) from the U\.S\. Department of Labor, (\d+) from Minnesota\)/)!;
    expect(nums(README, /(\d+) real child-labor cases/g)).toEqual([Number(cases)]);
    expect(Number(federal) + Number(minnesota)).toBe(Number(cases));
    expect(nums(README, /uses the (\d+) cases/g)).toEqual([Number(aged)]);
    // First test, "Held-out" rows: | Held-out | 26 | App | precision | recall |, then the plain AI model's row.
    const rows = read("docs/proof/RESULTS.md").split("\n");
    const i = rows.findIndex((l) => l.startsWith("| Held-out |"));
    const [app, ai] = [rows[i], rows[i + 1]].map((l) => [...l.matchAll(/([\d.]+)% \(/g)].map((m) => m[1]));
    const bullet = README.split("\n- ").find((b) => b.startsWith("An earlier, smaller fair test"))!;
    expect(bullet).toContain(`(${rows[i].split("|")[2].trim()} cases)`);
    expect(bullet).toContain(`${app[0]}% for the app and ${ai[0]}% for plain AI`);
    expect(bullet).toContain(`${ai[1]}% against ${app[1]}%`);
  });
  test("the after-fix score matches its source and is labelled as not a fair test", () => {
    const after = read("docs/proof/ANALYSIS-V2-AFTER.md").split("\n").find((l) => l.startsWith("| **Rule table, after"))!;
    const [recall, precision] = [...after.matchAll(/([\d.]+)% \(([\d.]+)–([\d.]+)\)/g)].map((m) => m.slice(1));
    const found = after.split("|").map((c) => c.replaceAll("*", "").trim())[2];
    const bullet = README.split("\n- ").find((b) => b.includes(`${recall[0]}%`))!;
    expect(bullet).toContain(`${found} of 131 =`);
    expect(bullet).toMatch(/^\*\*Cases already seen, not a fair test:\*\*/);
    for (const [v, lo, hi] of [recall, precision]) expect(bullet).toContain(`${v}% (${lo}–${hi}%)`);
  });
});
