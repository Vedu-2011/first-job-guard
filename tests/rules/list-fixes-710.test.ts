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
    // Job 730: up to 90 days on the job (or not known), the lower wage for workers under 20 is named too.
    const first90 = days_employed === undefined || days_employed <= 90;
    const [en, es] = first90 ? [" ($4.25 can be enough in the first 90 days of a job if you are under 20)", " ($4.25 puede bastar en los primeros 90 días de un trabajo si tienes menos de 20 años)"] : ["", ""];
    expect(l?.finding?.plain_words).toBe("$2.13 an hour is the lowest cash pay for someone who gets tips. Pay plus tips must reach at least $7.25" + en + ". I can't see tips on this stub, so I can't tell.");
    expect(l?.finding?.plain_words_es).toBe("$2.13 la hora es lo menos que un jefe puede pagar de su parte a quien recibe propinas. El pago más las propinas debe llegar al menos a $7.25" + es + ". No veo propinas en este talón, así que no puedo saberlo.");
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
    ["TX", "18+", 2.12], ["CO", "18+", 10.34],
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

describe("FJG-2: when the wage table runs out, pay near the last number is 'can't tell', not OK", () => {
  const day = (period_start: string, period_end: string) => ({ period_start, period_end });
  const JAN28 = day("2028-01-10", "2028-01-23");
  test.each([
    ["WA", "18+", 17.73, JAN28], ["CA", "16-17", 17.4, JAN28], ["NJ", "18+", 16.48, JAN28], ["VA", "18+", 13.75, JAN28], ["ME", "18+", 16, JAN28],
    ["CO", "18+", 15.71, JAN28], ["MO", "18+", 15, JAN28], ["FL", "18+", 15, JAN28], ["AZ", "18+", 15.2, JAN28], ["AZ", "18+", 15.2, day("2027-01-11", "2027-01-24")],
    // Rows that end mid-year, a pay period over New Year, a youth rate, an "only maybe covers you" number, and New York's higher region.
    ["DC", "18+", 18.4, day("2027-07-05", "2027-07-18")], ["OR", "18+", 16.8, day("2027-07-05", "2027-07-18")],
    ["WA", "16-17", 17.73, day("2027-12-20", "2028-01-02")], ["WA", "14-15", 15.08, JAN28], ["NJ", "16-17", 16.48, JAN28], ["NY", "18+", 17, JAN28],
    // Two raises later the gap can be wider.
    ["WA", "18+", 20, day("2029-01-08", "2029-01-21")],
  ] as const)("%s %s at $%d", (state, age, rate, dates) => {
    const r = run(P(age, state), stub(rate, dates));
    const f = line(r, "rate")?.finding;
    expect(f?.verdict).toBe("cant_tell");
    expect(f?.plain_words).toContain("the last minimum I have. A higher one may have started");
    expect(f?.plain_words_es).toContain("el último mínimo que tengo. Puede que uno más alto");
    expect(r.owed).toBe(0);
  });
  test.each([
    // The table still has the number, or it is a fixed amount in the law, or the pay is far above.
    ["WA", "18+", 17.73, day("2027-12-06", "2027-12-19")], ["DC", "18+", 18.4, day("2027-06-14", "2027-06-27")], ["FL", "18+", 15, day("2027-10-04", "2027-10-17")],
    ["FL", "18+", 15, day("2027-12-13", "2027-12-26")], ["AZ", "18+", 15.2, day("2026-12-14", "2026-12-27")], ["MA", "18+", 15, JAN28], ["TX", "18+", 7.25, JAN28],
    ["WA", "18+", 20, JAN28], ["NY", "18+", 19, JAN28],
    // Dates before the table starts are not a raise: a number above the next one is fine.
    ["WA", "18+", 17.13, day("2025-06-02", "2025-06-15")], ["MO", "18+", 15, day("2025-06-02", "2025-06-15")],
  ] as const)("%s %s at $%d is still OK", (state, age, rate, dates) => {
    expect(line(run(P(age, state), stub(rate, dates)), "rate")?.verdict).toBe("ok");
  });
  test("under the last number stays as it was", () => {
    expect(line(run(P("18+", "MO"), stub(8, JAN28)), "rate")?.finding?.plain_words).toContain("the closest state minimum I have");
    expect(line(run(P("18+", "AZ"), stub(12, JAN28)), "rate")?.verdict).toBe("may_break");
    expect(line(run(P("18+", "MO"), stub(6, JAN28)), "rate")?.verdict).toBe("may_break");
  });
});

describe("FJG-3: 'fit' and 'tax' inside an everyday word are not a tax", () => {
  const took = (label: string) => {
    const r = run(P("16-17", "TX"), stub(10, { deductions: [{ label, amount: 12 }] }));
    return line(r, "deduction");
  };
  test.each(["Uniform fit fee", "UNIFORM FIT FEE", "Taxi advance", "Taxi", "Sit-down fee", "Fit test", "Outfit", "Taxidermy class", "Sit in training", "FIT card", "Baby sit fund"])("%s is a charge to ask about", (label) => {
    const l = took(label);
    expect(l?.verdict).toBe("cant_tell");
    expect(l?.finding?.plain_words).toBe(`"${label}" took $12.00 from your pay.`);
    expect(l?.finding?.plain_words_es).toBe(`Te descontaron $12.00 por "${label}".`);
  });
  test.each(["FIT", "SIT", "fit", "Fed FIT W/H", "FIT W/H", "FIT withheld", "CA SIT", "SIT - CA", "SIT IN", "SIT: Georgia", "SIT New York", "ca sit", "FIT EE", "FIT Single 0", "FIT (M-2)", "FIT/SIT", "SIT YTD",
    "Tax", "TAXES", "TAX_FED", "TaxFed", "CA tax", "Local tax", "State tax", "Federal income tax", "FICA", "Medicare", "Social Security", "SDI", "CA SDI", "OASDI"])("%s is still a tax", (label) => {
    expect(took(label)?.verdict).toBe("ok");
    expect(took(label)?.finding).toBeNull();
  });
});

describe("review of job 710: nothing that was caught before is hidden", () => {
  const day = (period_start: string, period_end: string) => ({ period_start, period_end });
  const DEC26 = day("2026-12-07", "2026-12-20"), DEC25 = day("2025-12-01", "2025-12-14"), JAN28 = day("2028-01-10", "2028-01-23"), OVER28 = day("2027-12-27", "2028-01-09");
  test.each([["NY", "18+", DEC26], ["NY", "16-17", DEC26], ["DC", "18+", day("2027-07-05", "2027-07-18")], ["DC", "18+", day("2026-06-08", "2026-06-21")], ["CT", "18+", JAN28], ["CO", "18+", JAN28], ["HI", "18+", JAN28],
    ["NJ", "18+", DEC25], ["WA", "14-15", DEC25], ["WA", "14-15", JAN28]] as const)("%s %s at $2.13 on dates the state table doesn't cover still may break a rule", (state, age, dates) => {
    const r = run(P(age, state), stub(2.13, dates));
    expect(line(r, "rate")?.verdict).toBe("may_break");
    expect(r.owed).toBeGreaterThan(0);
  });
  test.each([["CT", 6.38, "$17.48"], ["NE", 2.13, "$15.26"]] as const)("%s at $%d over New Year 2028: the total with tips is the state's number, not $7.25", (state, rate, total) => {
    const f = line(run(P("18+", state), stub(rate, OVER28)), "rate")?.finding;
    expect(f?.verdict).toBe("cant_tell");
    expect(f?.plain_words).toContain(`at least ${total}.`);
    expect(f?.plain_words_es).toContain(`al menos a ${total}.`);
  });
  test("Nebraska and Connecticut had one cash wage every year in the table: after it ends that wage is still can't tell, and an adult gets the adult rule", () => {
    const ne = line(run(P("18+", "NE"), stub(2.13, JAN28)), "rate")?.finding;
    expect(ne?.verdict).toBe("cant_tell");
    expect(ne?.rule_id).toBe("NE.wage.tipped.2027");
    expect(ne?.plain_words).toContain("at least $15.26.");
    expect(line(run(P("18+", "CT"), stub(6.38, JAN28)), "rate")?.finding?.plain_words).toContain("at least $17.48.");
  });
  test("Hawaii: the law already sets $18.00 for 2028, so $17.75 is not OK then", () => {
    expect(line(run(P("18+", "HI"), stub(17.75, JAN28)), "rate")?.verdict).toBe("cant_tell");
    expect(line(run(P("18+", "HI"), stub(18, JAN28)), "rate")?.verdict).toBe("ok");
    expect(line(run(P("18+", "HI"), stub(17.75)), "rate")?.verdict).toBe("ok");
  });
  const took = (label: string) => line(run(P("16-17", "TX"), stub(10, { deductions: [{ label, amount: 12 }] })), "deduction")?.verdict;
  test.each(["US FIT", "FIT Addl", "SIT Resident", "FIT Withhold", "FIT MFJ", "FIT Deduction", "Estimated FIT", "NJ SIT/SUI", "EE FICA", "FICA-EE"])("%s is a tax", (l) => expect(took(l)).toBe("ok"));
  test.each(["Food handler certificate", "Food handler certification", "Identification badge", "ID verification fee"])("%s is not FICA", (l) => expect(took(l)).toBe("cant_tell"));
});
