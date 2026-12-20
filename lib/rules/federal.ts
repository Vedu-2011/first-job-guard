import { loadRuleFile, type Rule } from "./data/rules";
import { extraFederalRules } from "./extra";

let cached: Rule[] | null = null;

/** jg2's federal rules plus jg1's extra hazardous orders (lib/rules/extra). */
export function federalRules(): Rule[] {
  if (cached) return cached;
  const synced = loadRuleFile("US").rules;
  cached = [...synced, ...extraFederalRules(new Set(synced.map((r) => r.id)))];
  return cached;
}
