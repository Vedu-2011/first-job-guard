import { z } from "zod";
import { Finding, MinWageParams, OvertimeParams, Paystub, Profile, Rule, Shift, Verdict, type PaystubInput, type ShiftInput } from "@/lib/schema";
import { applicableRules, parseOrThrow, stateCoverageFinding, worstOf } from "./common";
import { fmtHours, fmtMoney } from "./format";
import { shiftSpan, tzForState, weekStart } from "./time";

export type LineKey = "hours" | "rate" | "overtime" | "gross" | "deduction" | "net";
export interface PaystubLine {
  key: LineKey;
  label: string;
  label_es: string;
  stub: string;
  should: string | null;
  verdict: Verdict;
  finding: Finding | null;
}
export interface PaystubResult { lines: PaystubLine[]; findings: Finding[]; notes: Finding[]; owed: number; verdict: Verdict }

const WHERE_TO_ASK = "https://www.dol.gov/agencies/whd/state/contacts";
const TAX = /(federal|fed\b|fica|social security|soc\.? ?sec|oasdi|medicare|state tax|income tax|withholding|\bfit\b|\bsit\b|\bsdi\b|\btax)/i;
const round2 = (n: number) => Math.round(n * 100) / 100;

const mathFinding = (id: string, verdict: Verdict, en: string, es: string, why: string, why_es: string, ev: Finding["evidence"]): Finding => ({
  rule_id: id, verdict, plain_words: en, plain_words_es: es, why, why_es, cite: "Math check", source_url: WHERE_TO_ASK, evidence: ev,
});

const fromRule = (r: Rule, verdict: Verdict, en: string, es: string, ev: Finding["evidence"], why?: string, why_es?: string): Finding => ({
  rule_id: r.id, verdict, plain_words: en, plain_words_es: es, why: why ?? r.plain, why_es: why_es ?? r.plain_es,
  cite: r.cite, source_url: r.source_url, evidence: ev,
});

export function checkPaystub(profileIn: unknown, stubIn: PaystubInput, shiftsIn: ShiftInput[] | undefined, rulesIn: Rule[]): PaystubResult {
  const profile = parseOrThrow(Profile, profileIn);
  const stub = parseOrThrow(Paystub, stubIn);
  const shifts = shiftsIn ? parseOrThrow(z.array(Shift), shiftsIn) : undefined;
  const rules = applicableRules(profile, parseOrThrow(z.array(Rule), rulesIn), ["min_wage", "overtime"]);
  const lines: PaystubLine[] = [];
  const ev = (line: string, actual?: number | string, limit?: number | string, owed?: number): Finding["evidence"] =>
    ({ scope: "paystub", line, actual, limit, ...(owed ? { owed: round2(owed) } : {}) });

  // ---- shift log inside the pay period ----
  const tz = tzForState(profile.state);
  const inPeriod = (shifts ?? []).filter((s) => s.date >= stub.period_start && s.date <= stub.period_end);
  const spans = inPeriod.map((s) => ({ s, span: shiftSpan(s, tz) }));
  const logged = spans.reduce((a, x) => a + (x.span.workedMin ?? 0), 0) / 60;
  const loggedUnknown = spans.some((x) => x.span.workedMin === null);

  // ---- minimum wage (highest applicable rate wins) ----
  const mwRules = rules.filter((r) => r.kind === "min_wage");
  const mw = mwRules.reduce<{ r: Rule; hourly: number } | null>((best, r) => {
    const h = MinWageParams.parse(r.params).hourly;
    return !best || h > best.hourly ? { r, hourly: h } : best;
  }, null);
  let payRate = stub.rate;
  if (mw) {
    const youth = MinWageParams.parse(mwRules.find((r) => r.jurisdiction === "federal")?.params ?? { hourly: 1 }).youth;
    const stateHasMw = mwRules.some((r) => r.jurisdiction !== "federal");
    let f: Finding;
    const short = mw.hourly - stub.rate;
    if (short <= 1e-9) {
      f = fromRule(mw.r, "ok", `${fmtMoney(stub.rate)} an hour is at or above the ${fmtMoney(mw.hourly)} minimum.`,
        `${fmtMoney(stub.rate)} la hora está igual o arriba del mínimo de ${fmtMoney(mw.hourly)}.`, ev("rate", stub.rate, mw.hourly));
    } else if (youth && !stateHasMw && stub.rate >= youth.hourly - 1e-9 && (stub.days_employed === undefined || stub.days_employed <= youth.first_days)) {
      f = fromRule(mw.r, "cant_tell", `${fmtMoney(stub.rate)} an hour is below ${fmtMoney(mw.hourly)}.`,
        `${fmtMoney(stub.rate)} la hora está por debajo de ${fmtMoney(mw.hourly)}.`, ev("rate", stub.rate, mw.hourly),
        `If you're under ${youth.under_age} and this is one of your first ${youth.first_days} days at this job, ${fmtMoney(youth.hourly)} can be legal under federal law. Your state may not allow it.`,
        `Si tienes menos de ${youth.under_age} años y estás en tus primeros ${youth.first_days} días, ${fmtMoney(youth.hourly)} puede ser legal según la ley federal. Tu estado puede no permitirlo.`);
    } else {
      payRate = mw.hourly;
      f = fromRule(mw.r, "may_break", `${fmtMoney(stub.rate)} an hour is below the ${fmtMoney(mw.hourly)} minimum.`,
        `${fmtMoney(stub.rate)} la hora está por debajo del mínimo de ${fmtMoney(mw.hourly)}.`, ev("rate", stub.rate, mw.hourly, short * stub.hours));
    }
    lines.push({ key: "rate", label: "Pay rate", label_es: "Tarifa por hora", stub: fmtMoney(stub.rate), should: `${fmtMoney(mw.hourly)}+`, verdict: f.verdict, finding: f });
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
  const otRule = rules.find((r) => r.kind === "overtime");
  let otExpected = stub.ot_hours ?? 0;
  if (otRule) {
    const { weekly_over, multiplier } = OvertimeParams.parse(otRule.params);
    const days = (Date.parse(stub.period_end) - Date.parse(stub.period_start)) / 86400000 + 1;
    const given = stub.ot_hours ?? 0;
    let expected: number | null;
    if (days <= 7) expected = Math.max(0, hoursTotal - weekly_over);
    else if (spans.length && !loggedUnknown) {
      const perWeek = new Map<string, number>();
      for (const x of spans) perWeek.set(weekStart(x.s.date), (perWeek.get(weekStart(x.s.date)) ?? 0) + (x.span.workedMin ?? 0) / 60);
      expected = [...perWeek.values()].reduce((a, h) => a + Math.max(0, h - weekly_over), 0);
    } else expected = hoursTotal <= weekly_over ? 0 : null;
    let f: Finding;
    if (expected === null) {
      f = fromRule(otRule, "cant_tell", `This stub covers ${days} days and ${fmtHours(hoursTotal)} hours.`,
        `Este talón cubre ${days} días y ${fmtHours(hoursTotal)} horas.`, ev("overtime", given, "per week"),
        "Overtime counts week by week. Add your shifts so I can check each week.",
        "Las horas extra se cuentan por semana. Agrega tus turnos para revisar cada semana.");
    } else if (expected > given + 0.01) {
      otExpected = expected;
      const owed = (expected - given) * payRate * (multiplier - 1);
      f = fromRule(otRule, "may_break", `${fmtHours(expected - given)} hours over ${weekly_over} in a week weren't paid as overtime.`,
        `${fmtHours(expected - given)} horas de más de ${weekly_over} en una semana no se pagaron como extra.`, ev("overtime", given, round2(expected), owed));
    } else {
      otExpected = Math.max(given, expected);
      f = fromRule(otRule, "ok", expected === 0 ? `No week went over ${weekly_over} hours, so no overtime was due.` : `${fmtHours(given)} overtime hours are on the stub.`,
        expected === 0 ? `Ninguna semana pasó de ${weekly_over} horas, así que no tocaban horas extra.` : `El talón muestra ${fmtHours(given)} horas extra.`,
        ev("overtime", given, round2(expected)));
    }
    lines.push({ key: "overtime", label: "Overtime", label_es: "Horas extra", stub: fmtHours(given), should: expected === null ? null : fmtHours(expected), verdict: f.verdict, finding: f });

    // ---- gross pay: what the stub's own rate + hours should add up to ----
    const shouldGross = round2(payRate * (hoursTotal - otExpected) + payRate * multiplier * otExpected);
    const gf = stub.gross + 0.01 < shouldGross
      ? mathFinding("paystub.gross", "may_break", `Gross pay is ${fmtMoney(stub.gross)}, but your hours and rate add up to ${fmtMoney(shouldGross)}.`,
        `El pago bruto es ${fmtMoney(stub.gross)}, pero tus horas y tarifa suman ${fmtMoney(shouldGross)}.`,
        "Gross pay = regular hours × rate + overtime hours × 1.5 × rate.", "Pago bruto = horas normales × tarifa + horas extra × 1.5 × tarifa.",
        ev("gross", stub.gross, shouldGross, shouldGross - stub.gross))
      : mathFinding("paystub.gross", "ok", `Gross pay ${fmtMoney(stub.gross)} adds up.`, `El pago bruto de ${fmtMoney(stub.gross)} cuadra.`,
        "Gross pay = regular hours × rate + overtime hours × 1.5 × rate.", "Pago bruto = horas normales × tarifa + horas extra × 1.5 × tarifa.",
        ev("gross", stub.gross, shouldGross));
    lines.push({ key: "gross", label: "Gross pay", label_es: "Pago bruto", stub: fmtMoney(stub.gross), should: fmtMoney(shouldGross), verdict: gf.verdict, finding: gf });
  }

  // ---- deductions ----
  for (const d of stub.deductions) {
    if (TAX.test(d.label)) {
      lines.push({ key: "deduction", label: d.label, label_es: d.label, stub: fmtMoney(d.amount), should: null, verdict: "ok", finding: null });
      continue;
    }
    const f = mathFinding("paystub.deduction", "cant_tell", `"${d.label}" took ${fmtMoney(d.amount)} from your pay.`,
      `"${d.label}" te quitó ${fmtMoney(d.amount)} del pago.`,
      "Some states limit charges like uniforms, cash shortages or broken items. Ask your state labor office.",
      "Algunos estados limitan cobros como uniformes, faltantes de caja o cosas rotas. Pregunta en la oficina laboral de tu estado.",
      ev(`deduction:${d.label}`, d.amount));
    lines.push({ key: "deduction", label: d.label, label_es: d.label, stub: fmtMoney(d.amount), should: null, verdict: f.verdict, finding: f });
  }

  // ---- net pay ----
  if (stub.net !== undefined) {
    const should = round2(stub.gross - stub.deductions.reduce((a, d) => a + d.amount, 0));
    const off = Math.abs(should - stub.net) > 0.01;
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
  const note = stateCoverageFinding(profile, rulesIn, ["min_wage"], "pay");
  if (note) notes.push(note);
  if (!shifts) notes.push(mathFinding("paystub.no_log", "cant_tell", "I didn't compare hours with a shift log.", "No comparé las horas con un registro de turnos.",
    "Add your shifts to catch hours missing from the stub.", "Agrega tus turnos para encontrar horas que falten en el talón.", { scope: "paystub", line: "hours" }));
  return { lines, findings, notes, owed: round2(owed), verdict: worstOf(findings.map((f) => f.verdict)) };
}
