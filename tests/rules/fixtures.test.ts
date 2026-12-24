import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluate, type EngineInput } from "@/lib/rules/live/engine";

const DIR = join(__dirname, "../fixtures/rules");
const files = readdirSync(DIR).filter((f) => /^fx.*\.json$/.test(f)).sort();

interface Fixture extends EngineInput {
  id: string;
  title: string;
  expected: { rule_id: string; severity: string; date: string | null }[];
}

const key = (id: string, sev: string, date: string | null) => `${id}|${sev}|${date ?? "-"}`;

describe("jg2 rule fixtures (all of them, each fixture's own dates)", () => {
  it("has all 333 fixtures", () => expect(files).toHaveLength(333));
  const seenUnhandled = new Set<string>();
  for (const f of files) {
    const fx = JSON.parse(readFileSync(join(DIR, f), "utf8")) as Fixture;
    it(`${fx.id}: ${fx.title}`, () => {
      const res = evaluate(fx);
      res.unhandled.forEach((u) => seenUnhandled.add(u));
      const got = new Set(res.hits.map((h) => key(h.rule.id, h.severity, h.date)));
      const want = new Set(fx.expected.map((e) => key(e.rule_id, e.severity, e.date)));
      expect([...got].sort()).toEqual([...want].sort());
    });
  }
  it("leaves no rule type or condition unhandled", () => expect([...seenUnhandled]).toEqual([]));
});
