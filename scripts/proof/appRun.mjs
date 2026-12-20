// Runs the app's own engine (no AI) on one real-case fact, a synthetic week, or a synthetic paystub.
import { atomsForFact, findingCode } from "./mapping.mjs";

const brief = (f) => ({ rule_id: f.rule_id, kind: f.evidence?.kind ?? null, date: f.evidence?.date ?? null, actual: f.evidence?.actual ?? null, limit: f.evidence?.limit ?? null });

/** Real-case fact -> what the app says. Never sees labels. */
export function runFact(engine, fact, state) {
  const m = atomsForFact(fact, state);
  const out = {
    status: "ran",
    age_kind: m.age.kind,
    claims: m.claims,
    predicted: [], // label codes the app said "may break" for
    fired_by: {}, // code -> claims whose atom produced it (artifact check: code !== claim)
    cant_tell: [], // claims where the app said "can't tell"
    not_covered: [], // claims the app has no task/rule for
    outside_label_space: [], // may-break findings with no label code
    errors: [],
    unmapped: m.unmapped,
  };
  if (m.age.kind !== "ok") {
    out.status = m.age.kind === "not_stated" ? "age_not_stated" : m.age.kind === "under_14" ? "under_14_not_enterable" : "age_unusable";
    return out;
  }
  for (const atom of m.atoms) {
    if (atom.notCovered) {
      out.not_covered.push(atom.claim);
      continue;
    }
    const bands = atom.only_bands ? m.age.bands.filter((b) => atom.only_bands.includes(b)) : m.age.bands;
    for (const band of bands) {
      try {
        // "MD/WV" → main state MD, also check WV (job 040). Older runs passed the raw text and were frozen as-is.
        const picked = engine.parseStates ? engine.parseStates(state || "") : [];
        const where = picked.length ? { state: picked[0], also_states: picked.slice(1).length ? picked.slice(1) : undefined } : { state: /^[A-Z]{2}$/.test(state || "") ? state : "" };
        const res = engine.checkShifts({ age_band: band, ...where, school_in_session: atom.school_in_session }, atom.shifts);
        for (const f of res.findings) {
          if (f.verdict === "may_break") {
            const code = findingCode(f, atom.claim);
            if (code) {
              if (!out.predicted.includes(code)) out.predicted.push(code);
              out.fired_by[code] = [...new Set([...(out.fired_by[code] || []), atom.claim])];
            } else out.outside_label_space.push({ claim: atom.claim, band, ...brief(f) });
          } else if (f.verdict === "cant_tell" && f.evidence?.kind === "task" && !out.cant_tell.includes(atom.claim)) {
            out.cant_tell.push(atom.claim);
          }
        }
      } catch (e) {
        out.errors.push({ claim: atom.claim, band, message: String(e?.message ?? e).slice(0, 300) });
      }
    }
  }
  if (m.unmapped) out.status = "unmapped_cant_tell";
  return out;
}

const bandOf = (age) => (age <= 15 ? "14-15" : age <= 17 ? "16-17" : "18+");

/** Synthetic week -> findings. Shifts carry the day's school_day flag; no meal break is typed (no meal law is tested). */
export function runWeek(engine, week) {
  const shifts = [];
  for (const d of week.days) {
    for (const s of d.shifts) {
      shifts.push({ date: d.date, start: s.start.slice(11, 16), end: s.end.slice(11, 16), tasks: [], school_day: d.school_day });
    }
  }
  const profile = { age_band: bandOf(week.teen.age), state: week.state ?? "", school_in_session: week.school.in_session_that_week };
  const res = engine.checkShifts(profile, shifts);
  return {
    may_break: res.findings.filter((f) => f.verdict === "may_break").map(brief),
    cant_tell: res.findings.filter((f) => f.verdict === "cant_tell").map(brief),
  };
}

/** Synthetic paystub -> findings. Rate is what the stub lists; gross is what was paid. */
export function runStub(engine, stub) {
  const profile = { age_band: bandOf(stub.employee.age), state: "CA", school_in_session: false };
  const res = engine.checkPaystub(profile, {
    period_start: stub.pay_period.start,
    period_end: stub.pay_period.end,
    rate: stub.listed_hourly_rate,
    hours: stub.hours_paid,
    gross: stub.gross_pay,
    deductions: [],
  }, undefined);
  const mb = res.findings.filter((f) => f.verdict === "may_break");
  return {
    verdict: res.verdict,
    may_break: mb.map(brief),
    min_wage_flag: mb.some((f) => /wage\.min/.test(f.rule_id) || f.evidence?.line === "rate"),
    cant_tell: res.findings.filter((f) => f.verdict === "cant_tell").map(brief),
  };
}
