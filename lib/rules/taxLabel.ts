import { STATE_NAMES } from "@/lib/states";

const STATES = Object.values(STATE_NAMES).join("|");
/** Words that name a payroll tax wherever they stand. "Taxi" and "taxidermy" are not "tax", and "certificate" is not "FICA". */
const TAX = /(federal|fed\b|(?<![a-z])fica|social security|soc\.? ?sec|oasdi|medicare|state tax|income tax|withholding|\bsdi\b|\btax(?!i))/i;
/** Job 730: the Spanish names, on a label with its accents taken off. "Seguro médico" is a health plan and "Retención por uniforme" a charge, so neither is here. */
const TAX_ES = new RegExp([
  String.raw`\b(?:impuestos?|impto)\b`,
  // "Imp." can also be short for "importe" (an amount), so only a state, a number or another tax word may come after.
  String.raw`\bimp\b\.?\s*(?:est(?:atal|ado)?|fed(?:eral)?|loc(?:al)?|(?:de la )?ciudad|(?:s\/|sobre|de|a)?\s*(?:la\s+)?(?:renta|ingresos?))\b(?:\W+(?:estatal|federal|local|est|fed|retenido|ytd|del estado|sobre(?: la)? renta|s\/ ?renta|${STATES}|[a-z]{2}|\d+)\b)*\W*$`,
  String.raw`\bisr\b`,
  String.raw`\bseg(?:uro)?\b\.?\s*soc(?:ial)?\b`,
  String.raw`\bret(?:encion(?:es)?)?\b\.?\s+(?:estatal(?:es)?|fiscal(?:es)?|local(?:es)?|del estado|de(?:l)? impuestos?|de la renta)\b`,
  String.raw`^\W*retencion(?:es)?\W*$`,
  String.raw`\bcontribucion(?:es)?\s+sobre\s+(?:los\s+)?ingresos?\b`,
  // The state's own disability insurance (SDI). Without "state" it can be a private plan.
  String.raw`\b(?:in|dis)capacidad\s+(?:estatal|del estado)\b`,
  String.raw`\bseguro\s+(?:estatal|del estado)\s+(?:de|por)\s+(?:in|dis)capacidad\b`,
].join("|"), "i");
/** A tax word is on the label, but the money goes somewhere else: a credit union, savings, a loan, tax help, a uniform. */
const NOT_TAX = /\b(?:credit union|(?:cooperativa|union) de (?:ahorro y )?credito|federal savings|cajas? de ahorros?|loans?|prestamos?|(?:tax|taxes) prep(?:aration)?|preparacion de (?:los )?impuestos|uniforme?s?|lockers?|gafetes?)\b/i;
/** "Withholding for ...": what comes after says if it is a tax ("Social Security") or a charge ("cash shortage"). */
const HELD_FOR = /^(.*?)\b(?:withh(?:e|o)ld(?:ing)?|retencion(?:es)?)\s+(?:for|por)\s+(.*)$/i;
/** ...and these are a charge, even in "Tax withheld for tools". Not when it names one tax ("FICA withheld for meals") or a kind of pay ("cash tips", "training pay"). */
const HELD_CHARGE = /\b(?:tools?|equipment|shortages?|cash|drawer|breakage|damages?|meals?|food|supplies|training|herramientas?|equipo|faltantes?|caja|danos?|comidas?)\b/i;
const ONE_TAX = /\b(?:fica|oasdi|social security|medicare|federal|state|income|seguro social|estatal)\b/i;
const KIND_OF_PAY = /\b(?:tips?|pay|wages?|income|earnings|propinas?|sueldo|salario)\b/i;
/** "Withholding for" a place or a filing status is a tax too: "PA", "New York", "city", "single". */
const HELD_PLACE = new Set(["city", "county", "local", "state", "ciudad", "condado", "estado", "single", "married", "mfj", "mfs", "hoh", "sui", "sdi", "fit", "sit"]);
const plain = (label: string) => label.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** What payroll writes around FIT (federal income tax) and SIT (state income tax). */
const PAYROLL = new Set(["fit", "sit", "fed", "federal", "state", "st", "w", "h", "wh", "withheld", "withholding", "ee", "er", "employee", "employer",
  "ytd", "current", "single", "married", "s", "m", "mfj", "mfs", "hoh", "us", "addl", "additional", "resident", "nonresident", "withhold", "deduction", "ded",
  "estimated", "est", "sui", "sdi"]);
/** State codes that are also everyday words, so they only count in capitals ("SIT IN" is Indiana, "sit in" is not). */
const WORD_CODES = new Set(["IN", "ME", "OR", "HI", "OK"]);
const STATE_NAME = new RegExp(`\\b(?:${STATES})\\b`, "gi");

const isStateCode = (w: string) => w.toUpperCase() in STATE_NAMES && (!WORD_CODES.has(w.toUpperCase()) || w === w.toUpperCase());

/** FIT and SIT are also everyday words, so they only mean a tax when every other word on the label is a payroll word, a state or a number. */
function isTaxCode(label: string): boolean {
  if (!/\b[fs]it\b/i.test(label)) return false;
  const words = label.replace(STATE_NAME, " ").split(/[^A-Za-z0-9]+/).filter(Boolean);
  return words.every((w) => PAYROLL.has(w.toLowerCase()) || /^\d+$/.test(w) || isStateCode(w));
}
/** Only places and filing statuses, nothing else. */
function isHeldPlace(what: string): boolean {
  const words = what.replace(STATE_NAME, " state ").split(/[^A-Za-z0-9]+/).filter(Boolean);
  return words.length > 0 && words.every((w) => HELD_PLACE.has(w.toLowerCase()) || isStateCode(w));
}

/** Is this deduction a normal payroll tax? If not, it is a charge the worker should ask about. */
export function isTaxLabel(label: string): boolean {
  const s = plain(label);
  if (NOT_TAX.test(s)) return false;
  const held = HELD_FOR.exec(s);
  if (held) return (!HELD_CHARGE.test(held[2]) || ONE_TAX.test(held[1]) || KIND_OF_PAY.test(held[2])) && (isTaxLabel(held[1]) || isTaxLabel(held[2]) || isHeldPlace(held[2]) || /^(?:the |el )?(?:state|estado)\b/i.test(held[2]));
  return TAX.test(s) || TAX_ES.test(s) || isTaxCode(label);
}
