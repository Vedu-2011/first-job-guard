import { STATE_NAMES } from "@/lib/states";

/** Words that name a payroll tax wherever they stand. "Taxi" and "taxidermy" are not "tax", and "certificate" is not "FICA". */
const TAX = /(federal|fed\b|(?<![a-z])fica|social security|soc\.? ?sec|oasdi|medicare|state tax|income tax|withholding|\bsdi\b|\btax(?!i))/i;
/** What payroll writes around FIT (federal income tax) and SIT (state income tax). */
const PAYROLL = new Set(["fit", "sit", "fed", "federal", "state", "st", "w", "h", "wh", "withheld", "withholding", "ee", "er", "employee", "employer",
  "ytd", "current", "single", "married", "s", "m", "mfj", "mfs", "hoh", "us", "addl", "additional", "resident", "nonresident", "withhold", "deduction", "ded",
  "estimated", "est", "sui", "sdi"]);
/** State codes that are also everyday words, so they only count in capitals ("SIT IN" is Indiana, "sit in" is not). */
const WORD_CODES = new Set(["IN", "ME", "OR", "HI", "OK"]);
const STATE_NAME = new RegExp(`\\b(?:${Object.values(STATE_NAMES).join("|")})\\b`, "gi");

/** FIT and SIT are also everyday words, so they only mean a tax when every other word on the label is a payroll word, a state or a number. */
function isTaxCode(label: string): boolean {
  if (!/\b[fs]it\b/i.test(label)) return false;
  const words = label.replace(STATE_NAME, " ").split(/[^A-Za-z0-9]+/).filter(Boolean);
  return words.every((w) => PAYROLL.has(w.toLowerCase()) || /^\d+$/.test(w) || (w.toUpperCase() in STATE_NAMES && (!WORD_CODES.has(w.toUpperCase()) || w === w.toUpperCase())));
}

/** Is this deduction a normal payroll tax? If not, it is a charge the worker should ask about. */
export const isTaxLabel = (label: string): boolean => TAX.test(label) || isTaxCode(label);
