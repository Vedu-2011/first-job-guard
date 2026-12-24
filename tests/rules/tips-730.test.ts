import { describe, expect, test } from "vitest";
import { checkPaystub, getRules } from "@/lib/rules";
import type { PaystubInput, Profile } from "@/lib/schema";
import { STATE_CODES } from "@/lib/rules/data/rules";
import { allRulesFor } from "@/lib/rules/live/engine";
import { extraTippedRules } from "@/lib/rules/extra";
import { ruleWords } from "@/lib/rules/live/adapt";

/* Job 730: a worker who gets tips can lawfully be paid less than the minimum. The app asks; it doesn't accuse. Made-up stubs only. */
const P = (age_band: Profile["age_band"], state: string): Profile => ({ age_band, state, school_in_session: true });
const stub = (rate: number, o: Partial<PaystubInput> = {}): PaystubInput =>
  ({ period_start: "2027-01-11", period_end: "2027-01-24", rate, hours: 30, gross: Math.round(rate * 3000) / 100, deductions: [], days_employed: 200, ...o });
const run = (p: Profile, s: PaystubInput) => checkPaystub(p, s, undefined);
const rate = (r: ReturnType<typeof run>) => r.lines.find((l) => l.key === "rate");
const day = (period_start: string, period_end: string) => ({ period_start, period_end });
const DEC25 = day("2025-12-01", "2025-12-14"), OVER26 = day("2025-12-22", "2026-01-04"), DEC26 = day("2026-12-07", "2026-12-20"), JAN28 = day("2028-01-10", "2028-01-23");

/** Pay a tipped worker can lawfully get. Before job 730 every one of these said "may break a rule" and named a dollar amount owed. */
const LAWFUL = [
  // Between the cash wage and the full minimum.
  ["TX", "18+", 5, {}], ["TX", "16-17", 2.14, {}], ["TX", "18+", 7, {}], ["", "18+", 5, {}], ["AL", "18+", 4, {}], ["FL", "18+", 12.5, {}], ["NJ", "18+", 10, {}],
  ["CO", "18+", 13, {}], ["CO", "16-17", 11, {}], ["OH", "18+", 8, {}], ["MA", "16-17", 10, {}], ["HI", "18+", 15, {}], ["ME", "18+", 9, {}], ["NE", "14-15", 6, {}],
  // New York: hotels and restaurants, both kinds of job, both regions, and in between.
  ["NY", "18+", 10.7, {}], ["NY", "18+", 11.35, {}], ["NY", "16-17", 11.35, {}], ["NY", "18+", 13.3, {}], ["NY", "14-15", 14.15, {}], ["NY", "18+", 12, {}],
  // Illinois under 18: the state page's $9.00, and 40% off the $13.00 youth minimum.
  ["IL", "16-17", 9, {}], ["IL", "16-17", 7.8, {}], ["IL", "14-15", 8.5, {}], ["IL", "16-17", 11, {}],
  // Last year's or next year's lawful cash wage, on dates the state table doesn't hold.
  ["NJ", "18+", 5.62, DEC25], ["NJ", "18+", 5.62, OVER26], ["MO", "18+", 6.88, DEC25], ["OH", "18+", 5.35, DEC25], ["VT", "18+", 7.01, DEC25], ["SD", "18+", 5.75, DEC25],
  ["MI", "18+", 4.74, DEC25], ["NY", "18+", 11.35, JAN28], ["RI", "18+", 3.89, DEC25],
] as const;

describe("tips: lawful tipped pay is a question, never 'you may be owed'", () => {
  test.each(LAWFUL)("%s %s at $%d %o asks about tips, $0 owed", (state, age, pay, o) => {
    const r = run(P(age, state), stub(pay, o));
    expect(rate(r)?.verdict).toBe("cant_tell");
    expect(r.tips).toBe("ask");
    expect(r.owed).toBe(0);
    expect(r.findings.some((f) => f.verdict === "may_break")).toBe(false);
    expect(rate(r)?.finding?.plain_words).toContain("I can't see tips on this stub");
    expect(rate(r)?.finding?.plain_words_es).toContain("No veo propinas en este talón");
  });
  test.each(LAWFUL)("%s %s at $%d %o with tips: yes is still never 'owed'", (state, age, pay, o) => {
    const r = run(P(age, state), stub(pay, { ...o, tips: "yes" }));
    expect(rate(r)?.verdict).toBe("cant_tell");
    expect(r.tips).toBe("yes");
    expect(r.owed).toBe(0);
    expect(r.findings.some((f) => f.verdict === "may_break")).toBe(false);
  });
  test("no tips: the full minimum counts, and the money is counted from it", () => {
    for (const [state, pay, owed] of [["TX", 5, 67.5], ["TX", 2.13, 153.6], ["FL", 12.5, 75], ["NY", 11.35, 139.5]] as const) {
      const r = run(P("18+", state), stub(pay, { tips: "no" }));
      expect(rate(r)?.verdict, state).toBe("may_break");
      expect(r.tips, state).toBe("no");
      expect(r.owed, state).toBe(owed);
    }
  });
  test("the words for 'yes' say how much the tips must add, in both languages", () => {
    const f = rate(run(P("18+", "TX"), stub(5, { tips: "yes" })))?.finding;
    expect(f?.plain_words).toBe("$5.00 an hour can be OK if you get tips, but pay plus tips must reach at least $7.25. For 30 hours that takes $67.50 in tips. If you got less, your boss should make up the difference.");
    expect(f?.plain_words_es).toBe("$5.00 la hora puede estar bien si recibes propinas, pero el pago más las propinas debe llegar al menos a $7.25. Para 30 horas eso son $67.50 en propinas. Si recibiste menos, tu jefe debería cubrir la diferencia.");
  });
  test("no dollar amount of tips is named when the total itself isn't sure", () => {
    for (const [state, pay, o] of [["HI", 15, {}], ["NY", 11.35, {}], ["NJ", 6.61, OVER26], ["NJ", 6.61, JAN28], ["IL", 9, {}]] as const) {
      const f = rate(run(P(state === "IL" ? "16-17" : "18+", state), stub(pay, { ...o, tips: "yes" })))?.finding;
      expect(f?.verdict, state).toBe("cant_tell");
      expect(f?.plain_words, state).not.toContain("in tips.");
    }
  });
});

describe("tips: what was caught before is still caught", () => {
  test.each([
    // Under the lowest cash wage.
    ["TX", "18+", 2.12, {}], ["FL", "18+", 11.97, {}], ["NY", "18+", 10.69, {}], ["NY", "18+", 7.5, {}], ["NY", "16-17", 2.13, DEC26], ["IL", "16-17", 7.79, {}], ["IL", "18+", 8.99, {}], ["HI", "18+", 14.74, {}],
    ["NJ", "18+", 6.05, {}], ["NJ", "18+", 2.13, DEC25], ["CO", "16-17", 10.33, {}],
    // States that count no tips.
    ["CA", "18+", 12, {}], ["WA", "18+", 15, {}], ["WA", "14-15", 9, {}], ["NV", "18+", 9, {}], ["OR", "16-17", 10, {}], ["MN", "18+", 9, {}], ["MT", "18+", 9, {}], ["AK", "18+", 9, {}],
  ] as const)("%s %s at $%d %o may break a rule, with or without tips", (state, age, pay, o) => {
    for (const tips of [undefined, "yes", "no"] as const) {
      const r = run(P(age, state), stub(pay, { ...o, tips }));
      expect(rate(r)?.verdict).toBe("may_break");
      expect(r.owed).toBeGreaterThan(0);
      expect(r.tips).toBeNull();
    }
  });
  test("no question when the pay is fine", () => {
    for (const s of ["TX", "NY", "IL", "CA"]) expect(run(P("18+", s), stub(20)).tips).toBeNull();
  });
  test("the answer changes nothing when no question was asked", () => {
    const a = run(P("16-17", "TX"), stub(8));
    expect(run(P("16-17", "TX"), stub(8, { tips: "yes" }))).toEqual(a);
  });
  test("gross pay under the stub's own rate is still caught for a tipped worker", () => {
    const r = run(P("18+", "TX"), stub(5, { gross: 100, tips: "yes" }));
    expect(r.lines.find((l) => l.key === "gross")?.verdict).toBe("may_break");
    expect(r.owed).toBe(50);
  });
  test("in every state, pay a cent under $2.13 is flagged at 18", () => {
    for (const s of STATE_CODES) expect(rate(run(P("18+", s), stub(2.12)))?.verdict, s).toBe("may_break");
  });
});

describe("the added tipped wages: New York and Illinois under 18", () => {
  test("each has an official link, a quote, a date and words in both languages, and is not in the public count", () => {
    const rows = STATE_CODES.flatMap((s) => extraTippedRules(s));
    expect(rows.map((r) => r.jurisdiction).sort()).toEqual(["IL", "NY"]);
    for (const r of rows) {
      expect(r.url).toMatch(/^https:\/\/(dol\.ny\.gov|www\.ilga\.gov)\//);
      expect(r.read_on).toBe("2026-12-23");
      expect(ruleWords(r, "en")).not.toBe(r.quote);
      expect(ruleWords(r, "es")).not.toBe(ruleWords(r, "en"));
      expect(allRulesFor(r.jurisdiction).some((x) => x.id === r.id)).toBe(false);
      expect(getRules().rules.some((x) => x.id === r.id)).toBe(false);
    }
  });
  test("the total to reach is the state's own", () => {
    const words = (age: Profile["age_band"], s: string, pay: number) => rate(run(P(age, s), stub(pay)))?.finding;
    expect(words("18+", "NY", 11.35)?.plain_words).toContain("at least $16.00 ($17.00 in some parts of the state)");
    expect(words("18+", "NY", 11.35)?.plain_words_es).toContain("al menos a $16.00 ($17.00 en algunas partes del estado)");
    expect(words("16-17", "IL", 8)?.plain_words).toContain("at least $13.00");
    expect(words("16-17", "IL", 8)?.why).toContain("only lists $9.00");
    expect(words("18+", "NY", 11.35)?.why).toContain("hotels and restaurants");
  });
});

describe("review of job 730: what the tips answer says", () => {
  const WEEK = day("2027-01-11", "2027-01-17");
  const words = (r: ReturnType<typeof run>) => `${rate(r)?.finding?.plain_words} | ${rate(r)?.finding?.plain_words_es}`;

  test("Rhode Island at 14-15 over 24 hours: the full $17.00, and no amount in tips", () => {
    const w = words(run(P("14-15", "RI"), stub(5, { ...WEEK, tips: "yes" })));
    expect(w).toContain("$17.00");
    expect(w).not.toMatch(/\$12\.75|\$232\.50/);
  });
  test("no amount in tips is named when there is overtime, or more than 40 hours", () => {
    for (const o of [{ hours: 45, ot_hours: 5, gross: 101.18 }, { hours: 45, gross: 95.85 }]) {
      const r = run(P("18+", "TX"), stub(2.13, { ...WEEK, ...o, tips: "yes" }));
      expect(rate(r)?.verdict).toBe("cant_tell");
      expect(words(r)).not.toMatch(/in tips\.|en propinas\./);
    }
    expect(words(run(P("18+", "TX"), stub(5, { ...WEEK, tips: "yes" })))).toContain("$67.50 in tips");
  });
  test("overtime paid at 1.5 times the low cash wage is not 'OK' for someone who may get tips", () => {
    const r = run(P("18+", "TX"), stub(2.13, { ...WEEK, hours: 45, ot_hours: 5, gross: 101.18 }));
    expect(r.lines.find((l) => l.key === "overtime")?.verdict).toBe("cant_tell");
    expect(r.owed).toBe(0);
  });
  test("Alaska under 18 over 30 hours in a week: no question; at 30 or less it asks", () => {
    const over = run(P("16-17", "AK"), stub(5, { ...WEEK, hours: 31, gross: 155 }));
    expect([rate(over)?.verdict, over.tips]).toEqual(["may_break", null]);
    expect(run(P("16-17", "AK"), stub(5, WEEK)).tips).toBe("ask");
  });
  test("Nebraska at 14-15: under the federal $2.13 is never lawful, on any date", () => {
    for (const d of [DEC25, day("2026-07-06", "2026-07-19"), WEEK]) for (const pay of [1.5, 2, 2.12]) expect([rate(run(P("14-15", "NE"), stub(pay, d)))?.verdict, d, pay]).toEqual(["may_break", d, pay]);
    expect(rate(run(P("14-15", "NE"), stub(2.13, DEC25)))?.verdict).toBe("cant_tell");
  });
  test("under 20 in the first 90 days: 'yes' and 'no' name the same lower wage", () => {
    const yes = words(run(P("16-17", "TX"), stub(2.13, { ...WEEK, days_employed: 20, tips: "yes" })));
    expect(yes).toContain("$4.25");
    expect(yes).not.toContain("$153.60");
    expect(words(run(P("16-17", "TX"), stub(2.13, { ...WEEK, days_employed: 20, tips: "no" })))).toContain("$4.25");
  });
});

describe("second review of job 730: tips", () => {
  const week = day("2027-01-11", "2027-01-17");
  const both = (r: ReturnType<typeof run>) => `${rate(r)?.finding?.plain_words} ${rate(r)?.finding?.plain_words_es}`;
  test.each([["RI", "16-17", 3.89], ["MD", "16-17", 3.63], ["AR", "16-17", 2.63], ["NE", "16-17", 2.13], ["MD", "18+", 3.63], ["VA", "18+", 2.13]] as const)(
    "%s %s at $%d: the $4.25 federal youth wage is not named where the state minimum is higher, and no tip amount is", (state, age, pay) => {
      for (const tips of [undefined, "yes"] as const) {
        const r = run(P(age, state), stub(pay, { ...week, hours: 20, gross: Math.round(pay * 2000) / 100, days_employed: undefined, tips }));
        expect(rate(r)?.verdict).toBe("cant_tell");
        expect(both(r)).not.toContain("$4.25");
        expect(both(r)).not.toMatch(/in tips\.|en propinas\./);
      }
    });
  test("Texas still names it", () => expect(both(run(P("16-17", "TX"), stub(2.13, { ...week, days_employed: undefined })))).toContain("$4.25"));

  test("45 hours at the tipped cash wage, no overtime on the stub: may be missing, with no made-up amount", () => {
    for (const tips of [undefined, "yes"] as const) {
      const r = run(P("18+", "TX"), stub(2.13, { ...week, hours: 45, gross: 95.85, tips }));
      const ot = r.lines.find((l) => l.key === "overtime"), gross = r.lines.find((l) => l.key === "gross");
      expect([ot?.verdict, gross?.verdict, r.owed]).toEqual(["may_break", "cant_tell", 0]);
      expect(JSON.stringify(r)).not.toMatch(/101\.1|5\.32/);
      expect(gross?.finding?.plain_words).toContain("You may have worked overtime");
      expect(gross?.finding?.plain_words).not.toContain("This stub has overtime");
    }
  });
  test("45 hours and the gross is enough to hold overtime: can't tell", () => {
    const r = run(P("18+", "TX"), stub(2.13, { ...week, hours: 45, gross: 120, tips: "yes" }));
    expect([r.lines.find((l) => l.key === "overtime")?.verdict, r.lines.find((l) => l.key === "gross")?.verdict, r.owed]).toEqual(["cant_tell", "cant_tell", 0]);
  });
  test("pay under the plain hours times the rate is still named", () => {
    const r = run(P("18+", "TX"), stub(2.13, { ...week, hours: 45, gross: 80, tips: "yes" }));
    expect(r.lines.find((l) => l.key === "gross")?.verdict).toBe("may_break");
    expect(r.owed).toBe(15.85);
  });
  test("with tips: no, the overtime math is back", () => expect(run(P("18+", "TX"), stub(2.13, { ...week, hours: 45, gross: 95.85, tips: "no" })).owed).toBeGreaterThan(200));
});
