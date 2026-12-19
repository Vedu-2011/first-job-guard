import type { Rule } from "@/lib/schema";
import { SAMPLE_RULES } from "./sample";

/**
 * Rule source switch. "sample" = jg1's stand-in set (sample.ts). "live" = jg2's rules JSON once it is copied into
 * lib/rules/data/ (not yet — falls back to the sample set and says so via `isSample`).
 */
export function getRules(): { rules: Rule[]; isSample: boolean } {
  return { rules: SAMPLE_RULES, isSample: true };
}
