import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Rule } from "@/lib/schema";
import { SAMPLE_RULES } from "@/lib/rules/data/sample";

const TEXT_DIR = join(homedir(), "Hackathons/_data/cosmo/rules/src/text");
const FILE_FOR: Record<string, string> = {
  "29 CFR 570.35": "ecfr-570.35.xml.txt", "29 CFR 570.33": "ecfr-570.33.xml.txt", "29 CFR 570.58": "ecfr-570.58.xml.txt",
  "29 CFR 570.61": "ecfr-570.61.xml.txt", "29 CFR 570.63": "ecfr-570.63.xml.txt", "29 CFR 570.52": "ecfr-570.52.xml.txt",
  "29 U.S.C. 206": "usc-206.html.txt", "29 U.S.C. 207": "usc-207.html.txt", "CA Labor Code 1391": "ca-summary.pdf.txt",
};
const norm = (s: string) =>
  s.replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

describe("sample rules", () => {
  it("every rule matches the Rule contract and has an official https source", () => {
    for (const r of SAMPLE_RULES) {
      expect(() => Rule.parse(r)).not.toThrow();
      expect(r.source_url).toMatch(/^https:\/\/www\.(ecfr\.gov|govinfo\.gov|dir\.ca\.gov)\//);
      expect(r.source_quote_short.split(/\s+/).length).toBeLessThanOrEqual(25);
    }
  });
  it("rule ids are unique", () => {
    expect(new Set(SAMPLE_RULES.map((r) => r.id)).size).toBe(SAMPLE_RULES.length);
  });
  it.skipIf(!existsSync(TEXT_DIR))("every quote is word-for-word on the saved official page", () => {
    for (const r of SAMPLE_RULES) {
      const f = FILE_FOR[r.cite];
      expect(f, r.id).toBeTruthy();
      const text = norm(readFileSync(join(TEXT_DIR, f), "utf8"));
      expect(text.includes(norm(r.source_quote_short)), `${r.id}: quote not found in ${f}`).toBe(true);
    }
  });
});
