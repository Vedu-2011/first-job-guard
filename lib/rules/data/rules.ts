// First Job Guard — typed loader for the rules JSON (read on 2026-12-19 and 2026-12-23; each rule has its own date).
// Copy this file and the rules.*.json files into lib/rules/data (or lib/rules) in the app.
// No dependencies. Needs "resolveJsonModule": true in tsconfig.
// Meaning of each check type: see schema_note inside every JSON file and _build/check_fixtures.py.
import federal from "./rules.federal.json";
import CA from "./rules.CA.json";
import TX from "./rules.TX.json";
import FL from "./rules.FL.json";
import NY from "./rules.NY.json";
import PA from "./rules.PA.json";
import IL from "./rules.IL.json";
import OH from "./rules.OH.json";
import GA from "./rules.GA.json";
import NC from "./rules.NC.json";
import MI from "./rules.MI.json";
import NJ from "./rules.NJ.json";
import VA from "./rules.VA.json";
import WA from "./rules.WA.json";
import AZ from "./rules.AZ.json";
import TN from "./rules.TN.json";
import MA from "./rules.MA.json";
import IN from "./rules.IN.json";
import MD from "./rules.MD.json";
import MO from "./rules.MO.json";
import WI from "./rules.WI.json";
import RI from "./rules.RI.json";
import OR from "./rules.OR.json";
import AL from "./rules.AL.json";
import AK from "./rules.AK.json";
import AR from "./rules.AR.json";
import CO from "./rules.CO.json";
import CT from "./rules.CT.json";
import DE from "./rules.DE.json";
import DC from "./rules.DC.json";
import HI from "./rules.HI.json";
import ID from "./rules.ID.json";
import IA from "./rules.IA.json";
import KS from "./rules.KS.json";
import KY from "./rules.KY.json";
import LA from "./rules.LA.json";
import ME from "./rules.ME.json";
import MN from "./rules.MN.json";
import MS from "./rules.MS.json";
import MT from "./rules.MT.json";
import NE from "./rules.NE.json";
import NV from "./rules.NV.json";
import NH from "./rules.NH.json";
import NM from "./rules.NM.json";
import ND from "./rules.ND.json";
import OK from "./rules.OK.json";
import SC from "./rules.SC.json";
import SD from "./rules.SD.json";
import UT from "./rules.UT.json";
import VT from "./rules.VT.json";
import WV from "./rules.WV.json";
import WY from "./rules.WY.json";

export const STATE_CODES = ["CA", "TX", "FL", "NY", "PA", "IL", "OH", "GA", "NC", "MI",
  "NJ", "VA", "WA", "AZ", "TN", "MA", "IN", "MD", "MO", "WI",
  "RI", "OR", "AL", "AK", "AR", "CO", "CT", "DE", "DC", "HI",
  "ID", "IA", "KS", "KY", "LA", "ME", "MN", "MS", "MT", "NE",
  "NV", "NH", "NM", "ND", "OK", "SC", "SD", "UT", "VT", "WV",
  "WY"] as const;
export type StateCode = (typeof STATE_CODES)[number];
export type Jurisdiction = "US" | StateCode;

export type QuoteKind = "verbatim" | "fragment" | "table_row";

/** The check is a loose object: `type` says what it is, the rest are numbers/flags for that type. */
export interface RuleCheck {
  type: string;
  [key: string]: unknown;
}

export interface Rule {
  id: string;
  jurisdiction: Jurisdiction;
  category: string;
  ages: number[];
  when: Record<string, unknown>;
  check: RuleCheck;
  /** true = stricter than federal, false = same or looser, null = mixed or not applicable */
  stricter_than_federal: boolean | null;
  source_id: string;
  url: string;
  /** <= 25 words copied from the official page */
  quote: string;
  quote_kind: QuoteKind;
  /** ISO date I opened the page: 2026-12-19 or 2026-12-23 */
  read_on: string;
  note: string | null;
  quote_checked_by_script: boolean;
  /** if set, this rule repeats another rule (same fact, second page): show only the primary */
  duplicate_of: string | null;
}

export interface Source {
  id: string;
  url: string;
  title: string;
  read_on: string;
  page_date: string | null;
  read_via: string;
  quote_checkable_by_script: boolean;
}

export interface Gap {
  jurisdiction: Jurisdiction;
  topic: string;
  status: "cant_tell";
  why: string;
  pointer_url: string | null;
}

export interface RuleFile {
  jurisdiction: Jurisdiction;
  name: string;
  read_on: string;
  disclaimer: string;
  schema_note: string;
  rule_count: number;
  sources: Source[];
  rules: Rule[];
  gaps: Gap[];
  /** Only on a state whose key official pages would not open (reason in plain words). Keep the "can't tell for your state" note there. */
  partial?: string;
}

const FILES: Record<Jurisdiction, unknown> = { US: federal, CA, TX, FL, NY, PA, IL, OH, GA, NC, MI,
  NJ, VA, WA, AZ, TN, MA, IN, MD, MO, WI,
  RI, OR, AL, AK, AR, CO, CT, DE, DC, HI,
  ID, IA, KS, KY, LA, ME, MN, MS, MT, NE,
  NV, NH, NM, ND, OK, SC, SD, UT, VT, WV,
  WY };

/** Light runtime check: throws a plain error if a file is not shaped the way the app expects. */
export function validateRuleFile(raw: unknown, label: string): RuleFile {
  const f = raw as Partial<RuleFile>;
  if (!f || typeof f !== "object") throw new Error(`${label}: not an object`);
  if (!Array.isArray(f.rules) || !Array.isArray(f.sources) || !Array.isArray(f.gaps)) {
    throw new Error(`${label}: missing rules, sources or gaps`);
  }
  const sourceIds = new Set(f.sources.map((s) => s.id));
  const seen = new Set<string>();
  for (const r of f.rules) {
    if (!r.id || seen.has(r.id)) throw new Error(`${label}: bad or repeated rule id ${r.id}`);
    seen.add(r.id);
    if (!r.url || !r.quote || !r.read_on) throw new Error(`${label}: ${r.id} needs url, quote and read_on`);
    if (r.quote.trim().split(/\s+/).length > 25) throw new Error(`${label}: ${r.id} quote is over 25 words`);
    if (!sourceIds.has(r.source_id)) throw new Error(`${label}: ${r.id} has unknown source ${r.source_id}`);
    if (!r.check || typeof r.check.type !== "string") throw new Error(`${label}: ${r.id} has no check.type`);
    if (!Array.isArray(r.ages) || r.ages.length === 0) throw new Error(`${label}: ${r.id} has no ages`);
  }
  return f as RuleFile;
}

const cache = new Map<Jurisdiction, RuleFile>();

export function loadRuleFile(j: Jurisdiction): RuleFile {
  const hit = cache.get(j);
  if (hit) return hit;
  const file = validateRuleFile(FILES[j], `rules.${j}.json`);
  cache.set(j, file);
  return file;
}

export function isStateCode(s: string): s is StateCode {
  return (STATE_CODES as readonly string[]).includes(s);
}

/**
 * Rules that apply to a worker: federal + that state's, for the worker's age.
 * Rules marked duplicate_of are left out. The app should check EACH rule on its own;
 * when two rules say different numbers, both can fire and the stricter one is shown first.
 */
export function rulesFor(state: string, age: number): Rule[] {
  const files: RuleFile[] = [loadRuleFile("US")];
  if (isStateCode(state)) files.push(loadRuleFile(state));
  return files
    .flatMap((f) => f.rules)
    .filter((r) => !r.duplicate_of && r.ages.includes(age));
}

/** Things the rules could not settle ("can't tell") for this state, plus the federal ones. */
export function gapsFor(state: string): Gap[] {
  const gaps = [...loadRuleFile("US").gaps];
  if (isStateCode(state)) gaps.push(...loadRuleFile(state).gaps);
  return gaps;
}

/** States I could not read an official page for show up here as "federal only — can't tell for this state". */
export function isCoveredState(state: string): boolean {
  // A PARTIAL state (most of its own rules are missing) must keep the "can't tell for your state" note.
  return isStateCode(state) && !loadRuleFile(state).partial;
}

export const DISCLAIMER: string = (federal as unknown as RuleFile).disclaimer;
/** The newest read date. Show each rule's own read_on next to the rule. */
export const RULES_READ_ON = "2026-12-23";
