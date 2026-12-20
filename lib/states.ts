/** U.S. states + DC + territories that appear in DOL data. */
export const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware",
  DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota",
  MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon",
  PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
  VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  PR: "Puerto Rico", GU: "Guam", VI: "U.S. Virgin Islands", AS: "American Samoa", MP: "Northern Mariana Islands",
};
/** States a person can pick on /start (50 + DC). */
export const PICKABLE_STATES = Object.keys(STATE_NAMES).filter((s) => !["PR", "GU", "VI", "AS", "MP"].includes(s))
  .sort((a, b) => STATE_NAMES[a].localeCompare(STATE_NAMES[b]));
export const stateName = (code: string) => STATE_NAMES[code] ?? code;

/** "MD/WV", "md, wv", "Maryland and West Virginia" -> ["MD", "WV"]. Unknown parts are left out; no repeats. */
export function parseStates(text: string): string[] {
  const byName = new Map(Object.entries(STATE_NAMES).map(([code, name]) => [name.toLowerCase(), code]));
  const parts = text.split(/\s*(?:\/|,|&|;|\+|\band\b|\by\b)\s*/i).map((x) => x.trim()).filter(Boolean);
  const out: string[] = [];
  for (const part of parts) {
    const code = part.length === 2 ? part.toUpperCase() : byName.get(part.toLowerCase());
    if (code && STATE_NAMES[code] && !out.includes(code)) out.push(code);
  }
  return out;
}
