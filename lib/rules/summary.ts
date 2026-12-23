import { loadRuleFile, type Jurisdiction } from "./data/rules";
import { federalRules } from "./federal";
import { STATE_CODES } from "./data/rules";
import { citeFor, ruleWords } from "./live/adapt";

export interface RuleSummary {
  id: string;
  jurisdiction: Jurisdiction;
  plain: string;
  plain_es: string;
  quote: string;
  ages: number[];
  source_url: string;
  cite: string;
  read_on: string;
}

/** Every rule the checker uses, except the ones that only repeat another rule. `repeats` counts those. */
export function getRules(): { rules: RuleSummary[]; repeats: number; isSample: false } {
  const juris: Jurisdiction[] = ["US", ...STATE_CODES];
  const entries = juris.flatMap((j) => (j === "US" ? federalRules() : loadRuleFile(j).rules));
  const rules = entries.filter((r) => !r.duplicate_of)
    .map((r) => ({
      id: r.id, jurisdiction: r.jurisdiction, plain: ruleWords(r, "en"), plain_es: ruleWords(r, "es"), quote: r.quote,
      ages: r.ages, source_url: r.url, cite: citeFor(r), read_on: r.read_on,
    }));
  return { rules, repeats: entries.length - rules.length, isSample: false };
}
