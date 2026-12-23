import type { Jurisdiction, Rule } from "../data/rules";
import { NEW_JURIS_NAME } from "../data/juris-names";

/** Names of the places and the "Read the law" chip text. Kept away from the rule data, so a page that only shows a
 *  finished result (the home page) does not need the whole rule book to show its first screen. adapt.ts re-exports all of it. */
const JURIS_NAME: Record<string, { en: string; es: string }> = {
  US: { en: "U.S. rule", es: "Regla federal" },
  CA: { en: "California rule", es: "Regla de California" },
  TX: { en: "Texas rule", es: "Regla de Texas" },
  FL: { en: "Florida rule", es: "Regla de Florida" },
  NY: { en: "New York rule", es: "Regla de Nueva York" },
  PA: { en: "Pennsylvania rule", es: "Regla de Pensilvania" },
  IL: { en: "Illinois rule", es: "Regla de Illinois" },
  OH: { en: "Ohio rule", es: "Regla de Ohio" },
  GA: { en: "Georgia rule", es: "Regla de Georgia" },
  NC: { en: "North Carolina rule", es: "Regla de Carolina del Norte" },
  MI: { en: "Michigan rule", es: "Regla de Míchigan" },
  NJ: { en: "New Jersey rule", es: "Regla de Nueva Jersey" },
  VA: { en: "Virginia rule", es: "Regla de Virginia" },
  WA: { en: "Washington rule", es: "Regla de Washington" },
  AZ: { en: "Arizona rule", es: "Regla de Arizona" },
  TN: { en: "Tennessee rule", es: "Regla de Tennessee" },
  MA: { en: "Massachusetts rule", es: "Regla de Massachusetts" },
  IN: { en: "Indiana rule", es: "Regla de Indiana" },
  MD: { en: "Maryland rule", es: "Regla de Maryland" },
  MO: { en: "Missouri rule", es: "Regla de Missouri" },
  WI: { en: "Wisconsin rule", es: "Regla de Wisconsin" },
  ...NEW_JURIS_NAME,
};
/** Short label for the "Read the law" chip: the official site + the date I read it. */
export function citeFor(r: Pick<Rule, "url" | "jurisdiction" | "read_on">): string {
  const host = new URL(r.url).hostname.replace(/^www\./, "");
  return `${JURIS_NAME[r.jurisdiction]?.en ?? r.jurisdiction} · ${host} · read ${r.read_on}`;
}
/** The "Read the law" chip text in Spanish: "California rule · dir.ca.gov · read 2026-12-19" -> "Regla de California · dir.ca.gov · leído 2026-12-19". */
export function translateCite(cite: string, lang: "en" | "es"): string {
  if (lang === "en") return cite;
  if (cite === "My check") return "Mi revisión";
  if (cite === "Math check") return "Revisión de cuentas";
  const parts = cite.split(" · ");
  if (parts.length !== 3) return cite;
  const label = Object.values(JURIS_NAME).find((j) => j.en === parts[0])?.es ?? parts[0];
  return `${label} · ${parts[1]} · ${parts[2].replace(/^read /, "leído ")}`;
}
export const jurisdictionLabel = (j: Jurisdiction, lang: "en" | "es"): string => JURIS_NAME[j]?.[lang] ?? j;
