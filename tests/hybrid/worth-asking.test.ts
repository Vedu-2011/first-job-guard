// Job 060 step 3: "Worth asking about" is its own tier. It never shows as "may break a rule" and is counted on its own.
import { describe, expect, test } from "vitest";
import { tierCounts, verifyStory } from "@/lib/hybrid/verify";
import { en } from "@/lib/i18n/en";
import { es } from "@/lib/i18n/es";
import { CACHED } from "./cached-answers";

const teen = { age_band: "14-15" as const, state: "", school_in_session: true };

describe("worth asking about tier", () => {
  test("a proposal code can't verify is a question with the rule link and the fact that settles it, not a verdict", () => {
    const onlyStart = { ...CACHED.shortShift, shifts: [{ ...CACHED.shortShift.shifts[0], end: null }] };
    const r = verifyStory(teen, onlyStart);
    expect(r.ask).toHaveLength(1);
    expect(r.ask[0].source_url).toMatch(/^https:\/\//);
    expect(r.ask[0].question).toMatch(/What time did you start and finish/);
    expect(r.ask[0].question_es.length).toBeGreaterThan(0);
    const c = tierCounts(r);
    expect(c).toEqual({ may_break: 0, cant_tell: 0, worth_asking: 1, looks_ok: 0 });
  });

  test("asks are never counted as may break", () => {
    const r = verifyStory(teen, CACHED.folded);
    const c = tierCounts(r);
    expect(c.worth_asking).toBe(r.ask.length);
    const breaks = [...r.verified, ...r.codeFound].filter((f) => f.verdict === "may_break").length;
    expect(c.may_break).toBe(breaks);
    const askIds = new Set(r.ask.map((a) => a.rule_id));
    expect([...r.verified, ...r.codeFound].some((f) => askIds.has(f.rule_id))).toBe(false);
  });

  test("copy says it is worth asking, not a broken rule (EN + ES)", () => {
    expect(en.story.askTitle(2)).toBe("Worth asking about (2)");
    expect(es.story.askTitle(2)).toBe("Vale la pena preguntar (2)");
    expect(en.story.askLead).toMatch(/not a sign you broke a rule/);
    expect(en.story.askLead).not.toMatch(/may break/i);
    expect(es.story.askLead).toMatch(/no quiere decir que rompiste/);
  });
});
