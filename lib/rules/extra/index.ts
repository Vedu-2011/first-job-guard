// Rules jg1 added on top of jg2's synced table (lib/rules/data is overwritten by `npm run sync:rules`, so these live here).
// Job 060 (Dec 20 2026): federal Hazardous Orders 3, 9 and 13 were missing. Each has its eCFR link, a short quote and the date read.
// When jg2's table gets the same ids, the synced copy wins and these are skipped (no double counting).
import { validateRuleFile, type Rule } from "../data/rules";
import extraFederal from "./rules.federal.extra.json";
import extraTipped from "./rules.tipped.extra.json";
import extraWording from "./wording.extra.json";

export interface ExtraWording { id: string; en: string; es: string }

const file = validateRuleFile(extraFederal, "extra/rules.federal.extra.json");

/** Extra federal rules, minus any id the synced table already has. */
export function extraFederalRules(syncedIds: ReadonlySet<string>): Rule[] {
  return file.rules.filter((r) => !syncedIds.has(r.id));
}

const tippedFile = validateRuleFile(extraTipped, "extra/rules.tipped.extra.json");

/** Job 730: tipped cash wages the synced table lacks (NY, IL under 18). Only the tips question reads them; they are not in the public rule count. */
export function extraTippedRules(state: string): Rule[] {
  return tippedFile.rules.filter((r) => r.jurisdiction === state);
}

export const EXTRA_WORDING: ExtraWording[] = extraWording as ExtraWording[];
