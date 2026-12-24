import { describe, expect, test } from "vitest";
import { checkPaystub } from "@/lib/rules";
import type { PaystubInput, Profile } from "@/lib/schema";

/* Job 710: the wrong answers from the Dec 23 bug hunt. Made-up stubs only. */
const P = (age_band: Profile["age_band"], state: string): Profile => ({ age_band, state, school_in_session: true });
const stub = (rate: number, o: Partial<PaystubInput> = {}): PaystubInput =>
  ({ period_start: "2027-01-11", period_end: "2027-01-24", rate, hours: 30, gross: Math.round(rate * 3000) / 100, deductions: [], days_employed: 200, ...o });
const run = (p: Profile, s: PaystubInput) => checkPaystub(p, s, undefined);
const line = (r: ReturnType<typeof run>, key: string) => r.lines.find((l) => l.key === key);

describe("FJG-1: a tipped worker's cash wage is 'can't tell', never 'you are owed'", () => {
  test.each([["18+", 200], ["18+", undefined], ["18+", 30], ["16-17", undefined], ["16-17", 200], ["14-15", 200]] as const)("Texas server at $2.13, %s, day %s", (age, days_employed) => {
    const r = run(P(age, "TX"), stub(2.13, { days_employed }));
    const l = line(r, "rate");
    expect(l?.verdict).toBe("cant_tell");
    expect(l?.finding?.rule_id).toBe("TX.wage.tipped");
    expect(l?.finding?.plain_words).toBe("$2.13 an hour is the lowest cash pay for someone who gets tips. Pay plus tips must reach at least $7.25. I can't see tips on this stub, so I can't tell.");
    expect(l?.finding?.plain_words_es).toBe("$2.13 la hora es el pago en efectivo más bajo para quien recibe propinas. El pago más las propinas debe llegar al menos a $7.25. No veo propinas en este talón, así que no puedo saberlo.");
    expect(line(r, "gross")?.verdict).toBe("ok");
    expect(line(r, "effective")).toBeUndefined();
    expect(r.owed).toBe(0);
    expect(r.verdict).toBe("cant_tell");
    expect(r.adds_up).toBe(false);
  });
  test.each([
    // The state's own cash wage, at the ages it covers.
    ["FL", "18+", 11.98], ["NH", "18+", 3.27], ["CO", "18+", 12.69], ["CO", "16-17", 10.34], ["NJ", "18+", 6.61], ["PA", "16-17", 2.83], ["OH", "18+", 5.7],
    // No state number of its own, or a state minimum that may leave this person out: the federal cash wage can hold.
    ["AL", "18+", 2.13], ["SC", "16-17", 2.13], ["NJ", "16-17", 2.13], ["AK", "16-17", 2.13], ["WV", "18+", 2.13], ["WV", "18+", 2.62],
    // The table has a tipped wage, but only for older workers.
    ["CT", "14-15", 6.38], ["MD", "16-17", 3.63],
  ] as const)("%s %s at $%d can't tell, $0 owed", (state, age, rate) => {
    const r = run(P(age, state), stub(rate));
    expect(line(r, "rate")?.verdict).toBe("cant_tell");
    expect(line(r, "rate")?.finding?.rule_id).toContain(".wage.tipped");
    expect(r.owed).toBe(0);
  });
  test.each([
    // No tip credit in these states, at any age.
    ["CA", "18+", 2.13], ["WA", "18+", 2.13], ["WA", "14-15", 2.13], ["AK", "18+", 2.13], ["NV", "16-17", 2.13], ["OR", "18+", 2.13], ["MN", "18+", 2.13], ["MT", "18+", 2.13],
    // The state's own cash wage is higher than the federal one.
    ["FL", "18+", 2.13], ["NH", "18+", 2.13], ["PA", "18+", 2.13], ["CT", "14-15", 2.13], ["NY", "18+", 2.13],
    // Not a tipped cash wage at all.
    ["TX", "18+", 5], ["TX", "18+", 2.12], ["TX", "18+", 2.14], ["CO", "18+", 10.34],
  ] as const)("%s %s at $%d may still break a rule, and money is owed", (state, age, rate) => {
    const r = run(P(age, state), stub(rate));
    expect(line(r, "rate")?.verdict).toBe("may_break");
    expect(r.owed).toBeGreaterThan(0);
  });
  test("New York at $2.13 stays 'may break' with the start date left blank, too", () => {
    expect(line(run(P("18+", "NY"), stub(2.13, { days_employed: undefined })), "rate")?.verdict).toBe("may_break");
  });
  test("a pay period over New Year counts last year's cash wage and this year's", () => {
    const o = { period_start: "2026-12-21", period_end: "2027-01-03" };
    expect(line(run(P("18+", "NJ"), stub(6.05, o)), "rate")?.verdict).toBe("cant_tell");
    expect(line(run(P("18+", "NJ"), stub(6.61, o)), "rate")?.verdict).toBe("cant_tell");
    expect(line(run(P("18+", "NJ"), stub(6.05)), "rate")?.verdict).toBe("may_break");
  });
  test("a stub that pays less than its own cash wage is still caught", () => {
    const r = run(P("18+", "TX"), stub(2.13, { gross: 50 }));
    expect(line(r, "gross")?.verdict).toBe("may_break");
    expect(r.owed).toBe(13.9);
  });
});
