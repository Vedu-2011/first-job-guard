// Job 060: like appRun.runFact, but with mapping v2 (mapping2.mjs). ANALYSIS only — v2 was read before this was written.
// Differences from runFact: the "13 or younger" band can be entered, and profile notes (the under-14 minimum-age note)
// are scored too, not only res.findings.
import { atomsForFact2, findingCode2 } from "./mapping2.mjs";

const brief = (f) => ({ rule_id: f.rule_id, kind: f.evidence?.kind ?? null, actual: f.evidence?.actual ?? null, limit: f.evidence?.limit ?? null });

/** Real-case fact -> what the app says (v2 mapping). Never sees labels. */
export function runFact2(engine, fact, state) {
  const m = atomsForFact2(fact, state);
  const out = { status: "ran", age_kind: m.age.kind, claims: m.claims, predicted: [], fired_by: {}, cant_tell: [], outside_label_space: [], errors: [], unmapped: m.unmapped };
  if (m.age.kind !== "ok") {
    out.status = m.age.kind === "not_stated" ? "age_not_stated" : "age_unusable";
    return out;
  }
  const picked = engine.parseStates(state || "");
  const where = picked.length ? { state: picked[0], also_states: picked.length > 1 ? picked.slice(1) : undefined } : { state: "" };
  for (const atom of m.atoms) {
    const bands = atom.only_bands ? m.age.bands.filter((b) => atom.only_bands.includes(b)) : m.age.bands;
    for (const band of bands) {
      try {
        const res = engine.checkShifts({ age_band: band, ...where, school_in_session: atom.school_in_session }, atom.shifts);
        for (const f of [...res.findings, ...(res.notes ?? [])]) {
          if (f.verdict === "may_break") {
            const code = findingCode2(f, atom.claim);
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
