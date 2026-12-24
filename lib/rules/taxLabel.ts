import { STATE_NAMES } from "@/lib/states";

/** Words that name a payroll tax wherever they stand. "Taxi" and "taxidermy" are not "tax", and "certificate" is not "FICA". */
const TAX = /(federal|fed\b|(?<![a-z])fica|social security|soc\.? ?sec|oasdi|medicare|state tax|income tax|withholding|\bsdi\b|\btax(?!i))/i;
/** Job 730: the Spanish names, on a label with its accents taken off. "Seguro médico" is a health plan and "Retención por uniforme" a charge, so neither is here. */
const TAX_ES = new RegExp([
  String.raw`\b(?:impuestos?|impto)\b`,
  String.raw`\bimp\b\.?\s*(?:est|fed|loc|s\/|sobre|(?:de |a )?la renta|renta)`,
  String.raw`\bseg(?:uro)?\b\.?\s*soc(?:ial)?\b`,
  String.raw`\bretencion(?:es)?\s+(?:estatal(?:es)?|fiscal(?:es)?|local(?:es)?|del estado|de(?:l)? impuestos?|de la renta)\b`,
  String.raw`^\W*retencion(?:es)?\W*$`,
  String.raw`\bcontribucion(?:es)?\s+sobre\s+(?:los\s+)?ingresos?\b`,
  // The state's own disability insurance (SDI). Without "state" it can be a private plan.
  String.raw`\b(?:in|dis)capacidad\s+(?:estatal|del estado)\b`,
  String.raw`\bseguro\s+(?:estatal|del estado)\s+(?:de|por)\s+(?:in|dis)capacidad\b`,
].join("|"), "i");
/** A tax word is on the label, but the money goes somewhere else: a credit union, a loan, tax help, a uniform. */
const NOT_TAX = /\b(?:credit union|(?:cooperativa|union) de (?:ahorro y )?credito|loans?|prestamos?|(?:tax|taxes) prep(?:aration)?|preparacion de (?:los )?impuestos|(?:withh(?:e|o)ld(?:ing)?|retencion) (?:for|por) (?:(?:the|a|el|la|un|una) )?(?!tax|fed|state|impuest|est))/i;
const plain = (label: string) => label.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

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
export function isTaxLabel(label: string): boolean {
  const s = plain(label);
  return !NOT_TAX.test(s) && (TAX.test(s) || TAX_ES.test(s) || isTaxCode(label));
}
