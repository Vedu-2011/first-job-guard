import { z } from "zod";
import { Paystub, Profile, Shift, type Finding, type PaystubInput, type ShiftInput, type Verdict } from "@/lib/schema";
import { isCoveredState, type Rule } from "./data/rules";
import { WHERE_TO_ASK, parseOrThrow, worstOf } from "./common";
import { fmtHours, fmtMoney } from "./format";
import { isTaxLabel } from "./taxLabel";
import { shiftSpan, tzForState } from "./time";
import { agesFor, groupByWeek, toEngineShift } from "./live/adapt";
import { engineInput } from "./live/adapt";
import { AK_YOUTH_HOURS, evaluate, minWageFor, overtimeGapFor, overtimeRulesFor, studentsLeftOut, tippedWageRule, wageMaybeFor, youthRateHours, type EnginePay, type Hit, type WageMaybe } from "./live/engine";
import { overtimeGapFinding, ruleFinding, stateNote } from "./live/findings";

export type LineKey = "hours" | "rate" | "effective" | "overtime" | "gross" | "deduction" | "net";
export interface PaystubLine {
  key: LineKey;
  label: string;
  label_es: string;
  stub: string;
  should: string | null;
  verdict: Verdict;
  finding: Finding | null;
}
export interface PaystubResult {
  lines: PaystubLine[]; findings: Finding[]; notes: Finding[]; owed: number; verdict: Verdict;
  /** Rate, gross, net and logged hours are all fine; only things the stub can't answer are open (state not picked, overtime by the day). */
  adds_up: boolean;
  /** Tips could make this pay lawful: "ask" (not answered yet) or the person's own answer. null: tips don't matter here, so don't ask. */
  tips: "ask" | "yes" | "no" | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
/** Money is compared in whole cents: 174 / 10 in floating point is 17.399…, which used to read as $17.39. */
const cents = (n: number) => Math.round(n * 100);
/** Payroll rounds each line, so a stub may be one cent off and still be right. */
const PENNY = 1;
/** The federal minimum wage, in cents. */
const FEDERAL_MIN = 725;
/** More paid hours per calendar day than this means the dates or the hours are wrong. */
const MAX_HOURS_PER_DAY = 16;
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * 86400000).toISOString().slice(0, 10);

const mathFinding = (id: string, verdict: Verdict, en: string, es: string, why: string, why_es: string, ev: Finding["evidence"]): Finding => ({
  rule_id: id, verdict, plain_words: en, plain_words_es: es, why, why_es, cite: "Math check", source_url: WHERE_TO_ASK, evidence: ev,
});

const fromRule = (r: Rule, verdict: Verdict, en: string, es: string, ev: Finding["evidence"]): Finding => ruleFinding(r, verdict, en, es, ev);
const BIG_OT_RATE = 10_000_000;
/** Not a legal number: past the last minimum in the table, pay up to 10% above it (for each year past it) is "can't tell", since a raise may have started. */
const RAISE_MARGIN = 1.1;

/** Why a higher state minimum may or may not count (see wageMaybeFor). */
const MAYBE_WORDS: Record<WageMaybe["why"], Record<"en" | "es", (need: string) => string>> = {
  age: {
    en: (n) => `is below the state's ${n} minimum. That one may not cover everyone your age`,
    es: (n) => `está por debajo del mínimo estatal de ${n}. Puede que ese no cubra a todos los de tu edad`,
  },
  region: {
    en: (n) => `is below ${n}, the minimum in some parts of the state. I don't know where your job is`,
    es: (n) => `está por debajo de ${n}, el mínimo en algunas partes del estado. No sé dónde está tu trabajo`,
  },
  dates: {
    en: (n) => `is below ${n}, the closest state minimum I have. I don't have the number for these dates`,
    es: (n) => `está por debajo de ${n}, el mínimo estatal más cercano que tengo. No tengo el número para estas fechas`,
  },
  hours: {
    en: (n) => `is below the full state minimum of ${n}. The lower youth wage only counts up to 24 hours in a week, and I can't see your weeks`,
    es: (n) => `está por debajo del mínimo estatal completo de ${n}. El sueldo menor para jóvenes solo cuenta hasta 24 horas por semana, y no veo tus semanas`,
  },
  hours_seen: {
    en: (n) => `is below the full state minimum of ${n}. The lower youth wage only counts up to 24 hours in a week, and this looks like more. Your boss's week may start on another day`,
    es: (n) => `está por debajo del mínimo estatal completo de ${n}. El sueldo menor para jóvenes solo cuenta hasta 24 horas por semana, y esto parece ser más. La semana de tu jefe puede empezar otro día`,
  },
};

export function checkPaystub(profileIn: unknown, stubIn: PaystubInput, shiftsIn: ShiftInput[] | undefined): PaystubResult {
  const profile = parseOrThrow(Profile, profileIn);
  const stub = parseOrThrow(Paystub, stubIn);
  const shifts = shiftsIn ? parseOrThrow(z.array(Shift), shiftsIn) : undefined;
  const lines: PaystubLine[] = [];
  const ev = (line: string, actual?: number | string, limit?: number | string, owed?: number): Finding["evidence"] =>
    ({ scope: "paystub", line, actual, limit, ...(owed ? { owed: round2(owed) } : {}) });

  // ---- shift log inside the pay period ----
  const tz = tzForState(profile.state);
  const inPeriod = (shifts ?? []).filter((s) => s.date >= stub.period_start && s.date <= stub.period_end);
  const spans = inPeriod.map((s) => ({ s, span: shiftSpan(s, tz) }));
  const logged = spans.reduce((a, x) => a + (x.span.workedMin ?? 0), 0) / 60;
  const loggedUnknown = spans.some((x) => x.span.workedMin === null);

  // ---- the live rules: minimum wage + overtime (one engine run per week of logged shifts) ----
  // Minimum wage and overtime have no age floor, but the wage rules start at 14: a 13-year-old is paid like a 14-year-old.
  const ages = profile.age_band === "under-14" ? [14] : agesFor(profile.age_band);
  const stubDays = (Date.parse(stub.period_end) - Date.parse(stub.period_start)) / 86400000 + 1;
  const jobStart = new Date(Date.parse(stub.period_end) - ((stub.days_employed ?? 0) - 1) * 86400000).toISOString().slice(0, 10);
  const otGiven = stub.ot_hours ?? 0;
  const regularHours = Math.max(0, stub.hours - otGiven);
  const otRateCents = otGiven > 0 ? Math.round(((stub.gross - stub.rate * regularHours) / otGiven) * 100) : null;
  // A Mon–Sun week can start before the pay period: use the whole week's shifts, keep weeks that touch the period.
  const weeksInPeriod = groupByWeek((shifts ?? []).map((s, i) => ({ ...s, id: s.id ?? `p${i}` })).filter((s) => s.end !== null))
    .filter((w) => w.week_start <= stub.period_end && addDays(w.week_start, 6) >= stub.period_start);
  const runs = weeksInPeriod.length ? weeksInPeriod : [{ week_start: stub.period_start, known: [] as Shift[], unknownEnd: [] as Shift[], all: [] as Shift[] }];
  const payHits: Hit[] = [];
  let otExpectedLogged = 0;
  const otRuleHit = new Map<string, Rule>();
  for (const age of ages) {
    // job_start unknown → treat as "maybe in the first 90 days" (the lenient reading shows "can't tell", not "may break")
    const jobStartDate = stub.days_employed === undefined ? stub.period_end : jobStart;
    let expectedForAge = 0;
    for (const wk of runs) {
      const base = engineInput(wk, profile, age, jobStartDate);
      const enginePay: EnginePay = {
        period_start: stub.period_start, period_end: stub.period_end, rate_cents: Math.round(stub.rate * 100),
        hours_regular: regularHours, hours_ot: 0, ot_rate_cents: BIG_OT_RATE, cash_wage_cents: null, tips_cents: 0,
        premium_pay_hours: 1, items_present: ["total_hours_worked", "all_hourly_rates_and_hours_at_each"],
      };
      const res = evaluate({ ...base, shifts: wk.known.map(toEngineShift), paystub: enginePay });
      payHits.push(...res.hits.filter((h) => h.kind === "pay" && !studentsLeftOut(h.rule, age)));
      expectedForAge += res.pay?.expectedOt ?? 0;
      for (const h of res.hits) if (h.kind === "overtime") otRuleHit.set(h.rule.id, h.rule);
    }
    otExpectedLogged = Math.max(otExpectedLogged, expectedForAge);
  }
  const otRules = ages.flatMap((age) => overtimeRulesFor(profile.state, age));

  // The log only settles hours by the day or by the week when it covers every hour on the stub.
  const logFull = inPeriod.length > 0 && !loggedUnknown && logged >= stub.hours - 0.25;
  const weekHours = (known: Shift[]) => known.reduce((h, s) => h + (shiftSpan(s, tz).workedMin ?? 0), 0) / 60;

  // ---- minimum wage (the worst case of every rule that applies) ----
  const wageHits = [...new Map(payHits.map((h) => [`${h.rule.id}|${h.severity}`, h])).values()];
  const worstWage = wageHits.filter((h) => h.severity === "may_break_rule").sort((x, y) => (y.limit ?? 0) - (x.limit ?? 0))[0]
    ?? wageHits.filter((h) => h.severity === "cant_tell").sort((x, y) => (y.limit ?? 0) - (x.limit ?? 0))[0];
  const bestMw = ages.map((a) => minWageFor(profile.state, a, stub.period_end)).filter((x) => x !== null).sort((x, y) => y.cents - x.cents)[0];
  // A higher state minimum that may or may not cover this age (NJ, VA, MD), or a date the table has no state number for.
  const maybeMw = ages.map((a) => wageMaybeFor(profile.state, a, stub.period_end)).filter((x) => x !== null).sort((x, y) => y.cents - x.cents)[0];
  // Rhode Island at 14-15: the lower youth pay stops at 24 hours in a week.
  const youthHours = ages.map((a) => youthRateHours(profile.state, a, stub.period_end)).find((x) => x !== null);
  const overYouthHours = !!youthHours && stub.hours > youthHours.hours && stub.rate < youthHours.maybe.cents / 100
    && !(logFull && weeksInPeriod.every((w) => weekHours(w.known) <= youthHours.hours));
  const seenOver = !!youthHours && (stubDays <= 7 || weeksInPeriod.some((w) => weekHours(w.known) > youthHours.hours));
  // The table's last number may have run out by the end of this pay period (AZ after 2026, most states after 2027): job 710.
  const top = maybeMw && (!bestMw || maybeMw.cents > bestMw.cents) ? maybeMw : bestMw;
  const yearsPast = top?.until && stub.period_end > top.until ? Math.max(1, Number(stub.period_end.slice(0, 4)) - Number(top.until.slice(0, 4))) : 0;
  // The minimum on the first day is lower than on the last (New Year): the stub doesn't say which hours came after, so only the first is sure.
  const oldMw = ages.map((a) => minWageFor(profile.state, a, stub.period_start)).filter((x) => x !== null).sort((x, y) => y.cents - x.cents)[0];
  const wentUp = !!oldMw && !!bestMw && oldMw.cents < bestMw.cents;
  // ...or the table just has no state number for the first day, and the federal one stands in. Then I can't say it "started" now.
  const oldUnknown = ages.some((a) => wageMaybeFor(profile.state, a, stub.period_start)?.why === "dates");
  const openMw: WageMaybe | undefined = overYouthHours ? { ...youthHours.maybe, why: seenOver ? "hours_seen" : "hours" } : maybeMw;
  // A tipped worker can lawfully be paid from the cash wage (TX $2.13) up when tips make up the rest, and a stub here has no tips line.
  // So the app asks, and only says "you may be owed" when the person says they get no tips.
  // Paid at least the minimum of the first day: that is "can't tell" with or without tips (below), so there is nothing to ask.
  const newYearOnly = wentUp && (worstWage?.limit ?? 0) > oldMw.cents && cents(stub.rate) >= oldMw.cents;
  // Alaska counts no tips, but leaves out workers under 18 up to 30 hours a week. Over that in every week, tips don't change the answer.
  const noTipCredit = profile.state === "AK" && ages.every((a) => a < 18)
    && ((stubDays <= 7 && stub.hours > AK_YOUTH_HOURS) || (logFull && weeksInPeriod.every((w) => weekHours(w.known) > AK_YOUTH_HOURS)));
  const tipRule = worstWage?.severity === "may_break_rule" && !newYearOnly && !noTipCredit
    ? tippedWageRule(profile.state, ages, cents(stub.rate), [stub.period_start, stub.period_end], worstWage.rule) : null;
  let payRate = stub.rate;
  if (tipRule && stub.tips !== "no") {
    const tc = tipRule.check as unknown as { cash_wage_cents: number; min_total_cents?: number; total_open?: boolean };
    // Hawaii's lower cash pay needs a set total with tips; everywhere else the total is the plain minimum: the highest one I know up to the last day.
    const late = maybeMw?.why === "dates" && ages.every((a) => maybeMw.rule.ages.includes(a)) ? maybeMw : null;
    const total = (tc.min_total_cents ?? Math.max(bestMw?.cents ?? 0, oldMw?.cents ?? 0, worstWage.limit ?? 0, late?.until ? late.cents : 0, overYouthHours && seenOver ? youthHours.maybe.cents : 0)) / 100;
    // Under 20 in the first 90 days, the "no tips" answer uses the lower federal youth wage, so both answers name it.
    // Only where the full minimum is the federal one: a higher state minimum is not lowered by the federal youth wage. There, no tip amount is named either.
    const maybeYouth = !tc.min_total_cents && (worstWage.limit ?? 0) < total * 100 && ages.some((a) => a < 20) && (stub.days_employed === undefined || stub.days_employed <= 90);
    const youth = maybeYouth && cents(total) === FEDERAL_MIN ? fmtMoney((worstWage.limit ?? 0) / 100) : null;
    const region = maybeMw?.why === "region" && maybeMw.cents > total * 100 ? fmtMoney(maybeMw.cents / 100) : null;
    const goal = `${fmtMoney(total)}${region ? ` (${region} in some parts of the state)` : youth ? ` (${youth} can be enough in the first 90 days of a job if you are under 20)` : ""}`;
    const goalEs = `${fmtMoney(total)}${region ? ` (${region} en algunas partes del estado)` : youth ? ` (${youth} puede bastar en los primeros 90 días de un trabajo si tienes menos de 20 años)` : ""}`;
    const pay = fmtMoney(stub.rate);
    // The dollars the tips must add are only named when that total holds for every hour on the stub.
    // Overtime needs more than the plain minimum, so no amount is named for a stub that has it or may need it.
    const sure = !tc.min_total_cents && !tc.total_open && !wentUp && !maybeMw && yearsPast === 0 && stub.hours > 0
      && !overYouthHours && !maybeYouth && otGiven === 0 && otExpectedLogged === 0 && stub.hours <= 40;
    const need = fmtMoney(round2((total - stub.rate) * stub.hours));
    const [en, es] = stub.tips === "yes"
      ? [`${pay} an hour can be OK if you get tips, but pay plus tips must reach at least ${goal}. ${sure ? `For ${fmtHours(stub.hours)} hours that takes ${need} in tips. If you got less, your boss should make up the difference.` : "I can't see your tips, so I can't tell."}`,
        `${pay} la hora puede estar bien si recibes propinas, pero el pago más las propinas debe llegar al menos a ${goalEs}. ${sure ? `Para ${fmtHours(stub.hours)} horas eso son ${need} en propinas. Si recibiste menos, tu jefe debería cubrir la diferencia.` : "No veo tus propinas, así que no puedo saberlo."}`]
      : tc.cash_wage_cents === cents(stub.rate) && !tc.total_open
      ? [`${pay} an hour is the lowest cash pay for someone who gets tips. Pay plus tips must reach at least ${goal}. I can't see tips on this stub, so I can't tell.`,
        `${pay} la hora es lo menos que un jefe puede pagar de su parte a quien recibe propinas. El pago más las propinas debe llegar al menos a ${goalEs}. No veo propinas en este talón, así que no puedo saberlo.`]
      : [`${pay} an hour is below the full minimum, but it can be OK for someone who gets tips. Pay plus tips must reach at least ${goal}. I can't see tips on this stub, so I can't tell.`,
        `${pay} la hora está por debajo del mínimo completo, pero puede estar bien para quien recibe propinas. El pago más las propinas debe llegar al menos a ${goalEs}. No veo propinas en este talón, así que no puedo saberlo.`];
    const f = fromRule(tipRule, "cant_tell", en, es, ev("rate", stub.rate, total));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: null, verdict: "cant_tell", finding: f });
  } else if (worstWage?.severity === "may_break_rule" && newYearOnly) {
    const need = (worstWage.limit ?? 0) / 100;
    const f = fromRule(worstWage.rule, "cant_tell",
      oldUnknown ? `${fmtMoney(stub.rate)} an hour is below ${fmtMoney(need)}. I don't have the state's number for the start of this pay period, so I can't tell.`
        : `${fmtMoney(stub.rate)} an hour is below ${fmtMoney(need)}, which started during this pay period. The stub doesn't show which hours came after, so I can't tell.`,
      oldUnknown ? `${fmtMoney(stub.rate)} la hora está por debajo de ${fmtMoney(need)}. No tengo el número del estado para el inicio de este periodo de pago, así que no puedo saberlo.`
        : `${fmtMoney(stub.rate)} la hora está por debajo de ${fmtMoney(need)}, que empezó durante este periodo de pago. El talón no muestra qué horas fueron después, así que no puedo saberlo.`,
      ev("rate", stub.rate, need));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(need)}+`, verdict: "cant_tell", finding: f });
  } else if (worstWage) {
    // Under the old number too: count what is owed from the old one, which holds for every hour.
    const useOld = wentUp && worstWage.severity === "may_break_rule" && (worstWage.limit ?? 0) > oldMw.cents;
    const need = (useOld ? oldMw.cents : worstWage.limit ?? 0) / 100;
    const broke = worstWage.severity === "may_break_rule";
    if (broke) payRate = need;
    const f = fromRule(useOld ? oldMw.rule : worstWage.rule, broke ? "may_break" : "cant_tell",
      `${fmtMoney(stub.rate)} an hour is below ${fmtMoney(need)}.`,
      `${fmtMoney(stub.rate)} la hora está por debajo de ${fmtMoney(need)}.`,
      ev("rate", stub.rate, need, broke ? (need - stub.rate) * stub.hours : 0));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(need)}+`, verdict: f.verdict, finding: f });
  } else if (bestMw && stub.rate < bestMw.cents / 100 && ages.some((a) => a < 20) && (stub.days_employed === undefined || stub.days_employed <= 90)) {
    // Under 20 in the first 90 days a lower federal wage can apply, and the app can't know the start date: say so, never "ok".
    const need = bestMw.cents / 100;
    const f = fromRule(bestMw.rule, "cant_tell",
      `${fmtMoney(stub.rate)} an hour is below ${fmtMoney(need)}. A lower wage is allowed for under-20s in the first 90 days of a job, so I can't tell.`,
      `${fmtMoney(stub.rate)} la hora está por debajo de ${fmtMoney(need)}. Se permite pagar menos a quienes tienen menos de 20 años en los primeros 90 días de un trabajo, así que no puedo saberlo.`,
      ev("rate", stub.rate, need));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(need)}+`, verdict: "cant_tell", finding: f });
  } else if (openMw && stub.rate < openMw.cents / 100) {
    const need = openMw.cents / 100;
    const f = fromRule(openMw.rule, "cant_tell",
      `${fmtMoney(stub.rate)} an hour ${MAYBE_WORDS[openMw.why].en(fmtMoney(need))}, so I can't tell.`,
      `${fmtMoney(stub.rate)} la hora ${MAYBE_WORDS[openMw.why].es(fmtMoney(need))}, así que no puedo saberlo.`,
      ev("rate", stub.rate, need));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: null, verdict: "cant_tell", finding: f });
  } else if (top && yearsPast > 0 && cents(stub.rate) < top.cents * RAISE_MARGIN ** yearsPast) {
    const need = top.cents / 100;
    const f = fromRule(top.rule, "cant_tell",
      `${fmtMoney(stub.rate)} an hour is at or above ${fmtMoney(need)}, the last minimum I have. A higher one may have started by the end of this pay period, so I can't tell.`,
      `${fmtMoney(stub.rate)} la hora está igual o arriba de ${fmtMoney(need)}, el último mínimo que tengo. Puede que uno más alto haya empezado antes del final de este periodo de pago, así que no puedo saberlo.`,
      ev("rate", stub.rate, need));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(need)}+`, verdict: "cant_tell", finding: f });
  } else if (bestMw) {
    // Paid at least the highest region's number (NY): name that one.
    const need = (maybeMw?.why === "region" ? maybeMw.cents : bestMw.cents) / 100;
    const f = fromRule(bestMw.rule, "ok", `${fmtMoney(stub.rate)} an hour is at or above the ${fmtMoney(need)} minimum.`,
      `${fmtMoney(stub.rate)} la hora está igual o arriba del mínimo de ${fmtMoney(need)}.`, ev("rate", stub.rate, need));
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(need)}+`, verdict: "ok", finding: f });
  }

  // ---- hours on the stub vs the person's own log ----
  let hoursTotal = stub.hours;
  if (shifts) {
    let f: Finding;
    if (logged > stub.hours + 0.25) {
      hoursTotal = logged;
      const diff = logged - stub.hours;
      f = mathFinding("paystub.hours_vs_log", "may_break",
        `${fmtHours(diff)} hours from your shift log aren't on this stub.`,
        `${fmtHours(diff)} horas de tu registro de turnos no están en este talón.`,
        "Every hour you work must be paid. Check your log against the stub with your manager.",
        "Cada hora que trabajas se debe pagar. Revisa tu registro y el talón con tu gerente.",
        ev("hours", stub.hours, round2(logged), diff * payRate));
    } else if (logged < stub.hours - 0.25 && !loggedUnknown) {
      f = mathFinding("paystub.hours_vs_log", "cant_tell",
        `The stub shows ${fmtHours(stub.hours - logged)} more hours than your log (${fmtHours(logged)}).`,
        `El talón muestra ${fmtHours(stub.hours - logged)} horas más que tu registro (${fmtHours(logged)}).`,
        "Your log may be missing a shift. Add it and I'll compare again.", "Puede que falte un turno en tu registro. Agrégalo y comparo otra vez.",
        ev("hours", stub.hours, round2(logged)));
    } else if (loggedUnknown) {
      f = mathFinding("paystub.hours_vs_log", "cant_tell", "A shift in your log has no end time, so I can't compare hours.",
        "Un turno de tu registro no tiene hora de salida, así que no puedo comparar las horas.",
        "Add the missing end time and I'll compare again.", "Agrega la hora de salida que falta y comparo otra vez.", ev("hours", stub.hours, round2(logged)));
    } else {
      f = mathFinding("paystub.hours_vs_log", "ok", `The stub's ${fmtHours(stub.hours)} hours match your log (${fmtHours(logged)}).`,
        `Las ${fmtHours(stub.hours)} horas del talón coinciden con tu registro (${fmtHours(logged)}).`,
        "Every hour you work must be paid.", "Cada hora que trabajas se debe pagar.", ev("hours", stub.hours, round2(logged)));
    }
    lines.unshift({ key: "hours", label: "Hours worked", label_es: "Horas trabajadas", stub: fmtHours(stub.hours), should: fmtHours(logged), verdict: f.verdict, finding: f });
  }

  // ---- overtime ----
  const otRule = [...otRuleHit.values()][0] ?? otRules[0];
  let otExpected = otGiven;
  let onlyDailyOpen = false;
  // More hours than (daily limit × days in the period) means some day went over it, whatever the schedule was.
  const dailyAfter = otRules.flatMap((r) => { const c = r.check as { type: string; after_hours?: number }; return c.type === "overtime_daily" && c.after_hours ? [c.after_hours] : []; });
  const overDaily = dailyAfter.length ? hoursTotal - Math.min(...dailyAfter) * stubDays : 0;
  // Overtime by the day (AK, CO, NV) or for a 7th day (KY, CT) that the tables only list as a gap.
  const mostInAWeek = logFull ? Math.max(...weeksInPeriod.map((w) => weekHours(w.known))) : hoursTotal;
  const gap = overtimeGapFor(profile.state, cents(stub.rate), stub.period_end, ages, mostInAWeek);
  const byDate = new Map<string, number>();
  for (const s of shifts ?? []) byDate.set(s.date, (byDate.get(s.date) ?? 0) + (shiftSpan(s, tz).workedMin ?? 0) / 60);
  const gapAfter = gap?.daily ?? null;
  const inStub = (d: string) => d >= stub.period_start && d <= stub.period_end;
  const openEnds = new Set((shifts ?? []).filter((x) => x.end === null).map((x) => x.date));
  // Hours on a 7th day in a row (it starts over after each 7th day). A shift with no end time there counts as "some".
  const seventhHours = new Map<string, number>();
  if (gap?.seventhOver != null) {
    let run: string[] = [];
    for (const d of [...byDate.keys()].sort()) {
      run = run.length && addDays(run[run.length - 1], 1) === d ? [...run, d] : [d];
      if (run.length < 7) continue;
      seventhHours.set(d, openEnds.has(d) ? Infinity : (byDate.get(d) ?? 0));
      run = [];
    }
    // Kentucky counts all 7 days of one work week, and only when that week goes over 40 hours. The app's week is Monday to Sunday.
    if (gap.sameWeek) {
      seventhHours.clear();
      for (const w of weeksInPeriod) {
        const days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(w.week_start, n));
        const last = days[6];
        if (days.every((d) => byDate.has(d)) && weekHours(w.known) > gap.seventhOver) seventhHours.set(last, openEnds.has(last) ? Infinity : (byDate.get(last) ?? 0));
      }
    }
  }
  // Week by week, the larger of: hours over 40, hours over the daily limit, and hours on a 7th day. One week's overtime can't cover another's.
  let gapDue = 0;
  let longDays = false;
  let seventhOpen = false;
  for (const w of weeksInPeriod) {
    const days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(w.week_start, n)).filter(inStub);
    const weekly = Math.max(0, weekHours(w.known) - 40);
    const daily = gapAfter === null ? 0 : days.reduce((n, d) => n + Math.max(0, (byDate.get(d) ?? 0) - gapAfter), 0);
    const seventh = days.reduce((n, d) => n + (seventhHours.get(d) ?? 0), 0);
    longDays ||= daily > weekly;
    seventhOpen ||= seventh > weekly;
    gapDue += Math.max(weekly, daily, seventh);
  }
  const short = gapDue > otGiven + 0.01;
  longDays &&= short;
  seventhOpen &&= short;
  const dayOpen = gapAfter !== null && hoursTotal > gapAfter && (longDays || !logFull);
  // No full log: 7 days in a row can't be ruled out when the stub is long enough for them.
  const seventhUnseen = gap?.seventhOver != null && !logFull && stubDays >= 7 && hoursTotal > gap.seventhOver;
  if (otRule) {
    const weeklyOver = (otRules.find((r) => (r.check as { type: string }).type === "overtime_weekly")?.check as { after_hours?: number } | undefined)?.after_hours ?? 40;
    const multiplier = 1.5;
    let expected: number | null;
    if (inPeriod.length && !loggedUnknown) expected = otExpectedLogged;
    else if (stubDays <= 7) expected = Math.max(0, hoursTotal - weeklyOver);
    else if (hoursTotal <= weeklyOver) expected = 0;
    // Even if every hour fell in one week, no more than (total − 40) could be weekly overtime: the stub already pays that.
    else expected = otGiven > 0 && otGiven >= hoursTotal - weeklyOver ? otGiven : null;
    const lowRate = otGiven > 0 && otRateCents !== null && cents(stub.gross) + PENNY < cents(stub.rate * regularHours + 1.5 * stub.rate * otGiven);
    // Overtime for someone who gets tips is more than 1.5 times the low cash wage, and the app doesn't have that math. So it names no amount, and it
    // says "may break" only when the stub pays less than even 1.5 times the cash wage.
    const tipped = !!tipRule && stub.tips !== "no";
    const tippedOpen = tipped && expected !== null && expected > otGiven + 0.01 && !lowRate
      && cents(stub.gross) + PENNY >= cents(payRate * (hoursTotal - expected) + 1.5 * payRate * expected);
    let f: Finding;
    if (tippedOpen) {
      otExpected = expected as number;
      f = fromRule(otRule, "cant_tell", `${fmtHours(otExpected - otGiven)} overtime hours aren't on the stub, but the pay may include them. Overtime for someone who gets tips is worked out in a different way, so I can't tell if it was paid right.`,
        `${fmtHours(otExpected - otGiven)} horas extra no están en el talón, pero puede que el pago las incluya. Para quien recibe propinas se calculan de otra manera, así que no puedo saber si se pagaron bien.`, ev("overtime", otGiven, round2(otExpected)));
    } else if (expected === null) {
      f = fromRule(otRule, "cant_tell", `This stub covers ${stubDays} days and ${fmtHours(hoursTotal)} hours.`,
        `Este talón cubre ${stubDays} días y ${fmtHours(hoursTotal)} horas.`, ev("overtime", otGiven, "per week"));
    } else if (expected > otGiven + 0.01 || lowRate) {
      otExpected = Math.max(expected, otGiven);
      // More overtime than the week's total explains: it comes from long days.
      const overWeek = weeksInPeriod.reduce((n, w) => n + Math.max(0, weekHours(w.known) - weeklyOver), 0);
      const byDay = dailyAfter.length > 0 && weeksInPeriod.length > 0 && expected > overWeek + 0.01;
      const owed = tipped ? 0 : (otExpected - Math.min(otGiven, otExpected)) * payRate * (multiplier - 1) + (lowRate ? otGiven * (1.5 * stub.rate - (otRateCents as number) / 100) : 0);
      f = fromRule(otRule, "may_break",
        lowRate && expected <= otGiven + 0.01 ? `The overtime hours on the stub are paid at less than time and a half.` : byDay ? `${fmtHours(expected - otGiven)} hours over ${Math.min(...dailyAfter)} in a day weren't paid as overtime.` : `${fmtHours(expected - otGiven)} hours over ${weeklyOver} in a week weren't paid as overtime.`,
        lowRate && expected <= otGiven + 0.01 ? `Las horas extra del talón se pagan a menos de tiempo y medio.` : byDay ? `${fmtHours(expected - otGiven)} horas de más de ${Math.min(...dailyAfter)} en un día no se pagaron como extra.` : `${fmtHours(expected - otGiven)} horas de más de ${weeklyOver} en una semana no se pagaron como extra.`,
        ev("overtime", otGiven, round2(expected), owed));
    } else if (overDaily > otGiven + 0.01 && !logFull) {
      const perDay = Math.min(...dailyAfter);
      f = fromRule(otRule, "cant_tell",
        `${fmtHours(hoursTotal)} hours in ${stubDays} ${stubDays === 1 ? "day" : "days"} is more than ${perDay} a day. This state pays overtime after ${perDay} hours in a day, so some overtime may be missing.`,
        `${fmtHours(hoursTotal)} horas en ${stubDays} ${stubDays === 1 ? "día" : "días"} son más de ${perDay} al día. Este estado exige pagar horas extra después de ${perDay} horas en un día, así que puede faltar pago extra.`,
        ev("overtime", otGiven, round2(overDaily)));
    } else if (expected === 0 && otGiven === 0 && otRules.some((r) => (r.check as { type: string }).type === "overtime_daily") && !logFull) {
      onlyDailyOpen = true;
      f = fromRule(otRule, "cant_tell", `This state also counts overtime by the day, and I can't check that without a full shift log.`,
        `Este estado también cuenta las horas extra por día, y no puedo revisarlo sin un registro completo de turnos.`, ev("overtime", otGiven, "per day"));
    } else if (gap && (dayOpen || seventhOpen || seventhUnseen)) {
      // A long day we can see, or more hours than the days can hold, is a real question. Without one the stub still adds up.
      const packed = gapAfter !== null && hoursTotal > gapAfter * stubDays;
      onlyDailyOpen = !(seventhOpen || longDays || packed);
      f = overtimeGapFinding(gap, longDays || packed ? "long_day" : seventhOpen ? "seventh" : dayOpen ? "no_log" : "seventh_no_log", ev("overtime", otGiven, "per day"));
    } else if (tipped && otGiven > 0) {
      otExpected = Math.max(otGiven, expected);
      f = fromRule(otRule, "cant_tell", `${fmtHours(otGiven)} overtime hours are on the stub. Overtime for someone who gets tips is worked out in a different way, so I can't tell if it was paid right.`,
        `El talón muestra ${fmtHours(otGiven)} horas extra. Para quien recibe propinas se calculan de otra manera, así que no puedo saber si se pagaron bien.`, ev("overtime", otGiven, round2(expected)));
    } else {
      otExpected = Math.max(otGiven, expected);
      f = fromRule(otRule, "ok", expected === 0 && otGiven === 0 ? `No week went over ${weeklyOver} hours, so no overtime was due.` : `${fmtHours(otGiven)} overtime hours are on the stub.`,
        expected === 0 && otGiven === 0 ? `Ninguna semana pasó de ${weeklyOver} horas, así que no te debían horas extra.` : `El talón muestra ${fmtHours(otGiven)} horas extra.`,
        ev("overtime", otGiven, round2(expected)));
    }
    lines.push({ key: "overtime", label: "Overtime", label_es: "Horas extra", stub: fmtHours(otGiven), should: expected === null ? null : fmtHours(expected), verdict: f.verdict, finding: f });

    // ---- gross pay: what the stub's own rate + hours should add up to ----
    // With tips and overtime only the plain hours times the rate are sure.
    const tippedOt = tipped && otExpected > 0;
    const shouldGross = round2(tippedOt ? payRate * hoursTotal : payRate * (hoursTotal - otExpected) + payRate * multiplier * otExpected);
    // Payroll may round the overtime rate to the cent ($26.025 → $26.03), so allow half a cent for each overtime hour.
    const gf = cents(stub.gross) + PENNY < cents(shouldGross)
      ? mathFinding("paystub.gross", "may_break", `Gross pay is ${fmtMoney(stub.gross)}, but your hours and rate add up to ${fmtMoney(shouldGross)}.`,
        `El pago bruto es ${fmtMoney(stub.gross)}, pero tus horas y tarifa suman ${fmtMoney(shouldGross)}.`,
        "Gross pay = regular hours × rate + overtime hours × 1.5 × rate.", "Pago bruto = horas normales × tarifa + horas extra × 1.5 × tarifa.",
        ev("gross", stub.gross, shouldGross, shouldGross - stub.gross))
      : tippedOt
      ? mathFinding("paystub.gross", "cant_tell", `Gross pay is ${fmtMoney(stub.gross)}. ${otGiven > 0 ? "This stub has overtime" : "You may have worked overtime"} and you may get tips, so I can't tell what it should add up to.`,
        `El pago bruto es ${fmtMoney(stub.gross)}. ${otGiven > 0 ? "Este talón tiene horas extra" : "Puede que hayas trabajado horas extra"} y puede que recibas propinas, así que no puedo saber cuánto debería sumar.`,
        "Ask how your overtime was worked out.", "Pregunta cómo calcularon tus horas extra.", ev("gross", stub.gross, "with overtime"))
      : cents(stub.gross) > cents(shouldGross) + PENNY + Math.ceil(otExpected / 2)
      ? mathFinding("paystub.gross", "cant_tell", `Gross pay is ${fmtMoney(stub.gross)}, more than the ${fmtMoney(shouldGross)} your hours and rate add up to.`,
        `El pago bruto es ${fmtMoney(stub.gross)}, más que los ${fmtMoney(shouldGross)} que suman tus horas y tarifa.`,
        "It may include tips, a bonus, double time or hours the stub doesn't show. Ask what the extra pay is for.",
        "Puede incluir propinas, un bono, pago doble u horas que el talón no muestra. Pregunta de qué es el pago extra.",
        ev("gross", stub.gross, shouldGross))
      : mathFinding("paystub.gross", "ok", `Gross pay ${fmtMoney(stub.gross)} adds up.`, `El pago bruto de ${fmtMoney(stub.gross)} cuadra.`,
        "Gross pay = regular hours × rate + overtime hours × 1.5 × rate.", "Pago bruto = horas normales × tarifa + horas extra × 1.5 × tarifa.",
        ev("gross", stub.gross, shouldGross));
    lines.push({ key: "gross", label: "Gross pay", label_es: "Pago bruto", stub: fmtMoney(stub.gross), should: tippedOt && gf.verdict === "cant_tell" ? null : fmtMoney(shouldGross), verdict: gf.verdict, finding: gf });
  }

  // ---- minimum wage from what was actually paid: the listed rate can be fine while gross ÷ hours is below the floor ----
  const rateLine = lines.find((l) => l.key === "rate");
  const paidHours = regularHours + 1.5 * otGiven;
  const rateFine = rateLine?.verdict === "ok" || (!worstWage && !!bestMw && stub.rate >= bestMw.cents / 100);
  if (bestMw && rateFine && paidHours > 0) {
    const need = bestMw.cents / 100;
    if (cents(stub.gross) + PENNY < Math.round(bestMw.cents * paidHours)) {
      const effective = Math.floor(cents(stub.gross) / paidHours) / 100;
      const maybeYouth = ages.some((a) => a < 20) && (stub.days_employed === undefined || stub.days_employed <= 90);
      const maybeOld = !maybeYouth && wentUp && cents(stub.gross) + PENNY >= Math.round(oldMw.cents * paidHours);
      const f = fromRule(bestMw.rule, maybeYouth || maybeOld ? "cant_tell" : "may_break",
        maybeYouth
          ? `Your gross pay works out to ${fmtMoney(effective)} an hour, below the ${fmtMoney(need)} minimum. A lower wage is allowed for under-20s in the first 90 days of a job, so I can't tell.`
          : maybeOld ? `Your gross pay works out to ${fmtMoney(effective)} an hour, below ${fmtMoney(need)}. That minimum may not count for the whole pay period, so I can't tell.`
          : `Your gross pay works out to ${fmtMoney(effective)} an hour, below the ${fmtMoney(need)} minimum.`,
        maybeYouth
          ? `Tu pago bruto sale a ${fmtMoney(effective)} la hora, por debajo del mínimo de ${fmtMoney(need)}. Se permite pagar menos a quienes tienen menos de 20 años en los primeros 90 días de un trabajo, así que no puedo saberlo.`
          : maybeOld ? `Tu pago bruto sale a ${fmtMoney(effective)} la hora, por debajo de ${fmtMoney(need)}. Puede que ese mínimo no cuente para todo el periodo de pago, así que no puedo saberlo.`
          : `Tu pago bruto sale a ${fmtMoney(effective)} la hora, por debajo del mínimo de ${fmtMoney(need)}.`,
        ev("effective", effective, need));
      const at = lines.findIndex((l) => l.key === "rate") + 1;
      lines.splice(at, 0, { key: "effective", label: "Pay per hour (gross ÷ hours)", label_es: "Pago por hora (bruto ÷ horas)",
        stub: fmtMoney(effective), should: `${fmtMoney(need)}+`, verdict: f.verdict, finding: f });
    }
  }

  // ---- deductions ----
  for (const d of stub.deductions) {
    if (isTaxLabel(d.label)) {
      lines.push({ key: "deduction", label: d.label, label_es: d.label, stub: fmtMoney(d.amount), should: null, verdict: "ok", finding: null });
      continue;
    }
    const f = mathFinding("paystub.deduction", "cant_tell", `"${d.label}" took ${fmtMoney(d.amount)} from your pay.`,
      `Te descontaron ${fmtMoney(d.amount)} por "${d.label}".`,
      "Some states limit charges like uniforms, cash shortages or broken items. Ask your state labor office.",
      "Algunos estados limitan cobros como uniformes, faltantes de caja o cosas rotas. Pregunta en la oficina laboral de tu estado.",
      ev(`deduction:${d.label}`, d.amount));
    lines.push({ key: "deduction", label: d.label, label_es: d.label, stub: fmtMoney(d.amount), should: null, verdict: f.verdict, finding: f });
  }

  // ---- net pay ----
  if (stub.net !== undefined) {
    const should = round2(stub.gross - stub.deductions.reduce((a, d) => a + d.amount, 0));
    const off = Math.abs(cents(should) - cents(stub.net)) > PENNY;
    const f = mathFinding("paystub.net", off ? "cant_tell" : "ok",
      off ? `Gross minus deductions is ${fmtMoney(should)}, but the stub says ${fmtMoney(stub.net)}.` : `Net pay ${fmtMoney(stub.net)} adds up.`,
      off ? `El bruto menos las deducciones es ${fmtMoney(should)}, pero el talón dice ${fmtMoney(stub.net)}.` : `El pago neto de ${fmtMoney(stub.net)} cuadra.`,
      off ? "Something on the stub may be missing or misread. Check the photo, then ask your manager." : "Net pay = gross pay − deductions.",
      off ? "Puede faltar algo o haberse leído mal. Revisa la foto y pregunta a tu gerente." : "Pago neto = pago bruto − deducciones.",
      ev("net", stub.net, should));
    lines.push({ key: "net", label: "Net pay", label_es: "Pago neto", stub: fmtMoney(stub.net), should: fmtMoney(should), verdict: f.verdict, finding: f });
  }

  const findings = lines.flatMap((l) => (l.finding ? [l.finding] : []));
  const grossLine = lines.find((l) => l.key === "gross");
  const owed = grossLine?.finding?.verdict === "may_break" ? (grossLine.finding.evidence.owed ?? 0) : 0;
  const notes: Finding[] = [];
  const note = stateNote(profile, isCoveredState(profile.state), "pay");
  if (note) notes.push(note);
  if (!shifts) notes.push(mathFinding("paystub.no_log", "cant_tell", "I didn't compare hours with a shift log.", "No comparé las horas con un registro de turnos.",
    "Add your shifts to catch hours missing from the stub.", "Agrega tus turnos para encontrar horas que falten en el talón.", { scope: "paystub", line: "hours" }));
  const tooManyHours = stub.hours > stubDays * MAX_HOURS_PER_DAY;
  if (tooManyHours) {
    notes.unshift(mathFinding("paystub.hours_vs_days", "cant_tell",
      `This stub shows ${fmtHours(stub.hours)} hours in ${stubDays} ${stubDays === 1 ? "day" : "days"}. That's too many to be right.`,
      `Este talón muestra ${fmtHours(stub.hours)} horas en ${stubDays} ${stubDays === 1 ? "día" : "días"}. Son demasiadas para estar bien.`,
      "Check the pay period dates and the hours, then check the stub again.", "Revisa las fechas del periodo y las horas, y vuelve a revisar el talón.",
      ev("hours", stub.hours, stubDays * MAX_HOURS_PER_DAY)));
  }
  // The overall answer honours the "no state picked", "state not covered" and "too many hours" notes (not the "no shift log" reminder).
  const counted = notes.filter((n) => n.rule_id !== "paystub.no_log").map((n) => n.verdict);
  const adds_up = !tooManyHours && !!grossLine
    && lines.every((l) => l.verdict === "ok" || (l.key === "overtime" && onlyDailyOpen));
  return { lines, findings, notes, owed: round2(owed), verdict: worstOf([...findings.map((f) => f.verdict), ...counted]), adds_up, tips: tipRule ? stub.tips ?? "ask" : null };
}
