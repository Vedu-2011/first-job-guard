import { z } from "zod";
import type { Finding, Profile, Rule, RuleKind, Verdict } from "@/lib/schema";
import { isWeekday } from "./time";

export class InvalidInputError extends Error {
  constructor(public readonly issues: z.core.$ZodIssue[]) {
    super(issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    this.name = "InvalidInputError";
  }
}

export function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const r = schema.safeParse(value);
  if (!r.success) throw new InvalidInputError(r.error.issues);
  return r.data;
}

const RANK: Record<Verdict, number> = { ok: 0, cant_tell: 1, may_break: 2 };
export const worse = (a: Verdict, b: Verdict): Verdict => (RANK[a] >= RANK[b] ? a : b);
export const worstOf = (vs: Verdict[]): Verdict => vs.reduce<Verdict>((acc, v) => worse(acc, v), "ok");

export function applicableRules(profile: Profile, rules: Rule[], kinds?: readonly RuleKind[]): Rule[] {
  return rules.filter(
    (r) =>
      r.applies_to.includes(profile.age_band) &&
      (r.jurisdiction === "federal" || r.jurisdiction === profile.state) &&
      (!kinds || kinds.includes(r.kind)),
  );
}

/** "Can't tell for your state" note when the person's state has no rules of these kinds in the set. */
export function stateCoverageFinding(profile: Profile, rules: Rule[], kinds: readonly RuleKind[], topic: "hours" | "pay"): Finding | null {
  const topicEs = topic === "hours" ? "horas" : "pago";
  if (profile.state === "") {
    return {
      rule_id: "state.not_set", verdict: "cant_tell",
      plain_words: `You didn't pick a state, so I only checked federal ${topic} rules.`,
      plain_words_es: `No elegiste un estado, así que solo revisé las reglas federales de ${topicEs}.`,
      why: "Your state may have stricter rules. Add your state to check them.",
      why_es: "Tu estado puede tener reglas más estrictas. Agrega tu estado para revisarlas.",
      cite: "29 CFR 570", source_url: "https://www.dol.gov/agencies/whd/state/child-labor", evidence: { scope: "profile" },
    };
  }
  const covered = rules.some((r) => r.jurisdiction === profile.state && kinds.includes(r.kind));
  if (covered) return null;
  return {
    rule_id: "state.not_covered", verdict: "cant_tell",
    plain_words: `Can't tell for your state: I only know federal ${topic} rules for ${profile.state} so far.`,
    plain_words_es: `No se sabe para tu estado: por ahora solo conozco las reglas federales de ${topicEs} para ${profile.state}.`,
    why: "Federal rules still apply. Your state may add stricter ones.",
    why_es: "Las reglas federales siguen aplicando. Tu estado puede tener reglas más estrictas.",
    cite: "29 CFR 570", source_url: "https://www.dol.gov/agencies/whd/state/child-labor", evidence: { scope: "profile" },
  };
}

/** School day: the shift's own override, else school in session (profile) and Mon–Fri. */
export function isSchoolDay(date: string, profile: Profile, override?: boolean): boolean {
  if (override !== undefined) return override;
  return profile.school_in_session && isWeekday(date);
}

export function baseFinding(rule: Rule, verdict: Verdict, text: { en: string; es: string; why?: string; why_es?: string }, evidence: Finding["evidence"]): Finding {
  return {
    rule_id: rule.id, verdict,
    plain_words: text.en, plain_words_es: text.es,
    why: text.why ?? rule.plain, why_es: text.why_es ?? rule.plain_es,
    cite: rule.cite, source_url: rule.source_url, evidence,
  };
}

/** Stricter standard wins: among findings for the same kind + scope, keep the worst verdict (ties: the smaller limit). */
export function strictest(findings: Finding[]): Finding {
  return findings.reduce((best, f) => {
    if (RANK[f.verdict] !== RANK[best.verdict]) return RANK[f.verdict] > RANK[best.verdict] ? f : best;
    const lb = typeof best.evidence.limit === "number" ? best.evidence.limit : Infinity;
    const lf = typeof f.evidence.limit === "number" ? f.evidence.limit : Infinity;
    return lf < lb ? f : best;
  });
}
