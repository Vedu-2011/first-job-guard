import type { Task } from "@/lib/schema";
import { tasksFromWords } from "@/lib/rules/taskWords";
import { readNegation } from "./negation";

/**
 * Reads a job listing's text with code (no AI): the duties it names, shift times it shows, weekly hours and any age it asks for.
 * Used by the Chrome extension and by the /extension/draft page. Narrow on purpose: a word it can't place is left out, never guessed.
 */

/** A shift time range from the listing, minutes after midnight. `end` may be <= `start` when it runs past midnight. */
export interface TimeRange {
  start: number; end: number; text: string;
  /** Which days the listing ties this time to, from the words on the same line ("Saturday shifts 9 AM-3 PM" → weekend). */
  days: "weekday" | "weekend" | "any";
}

export interface ListingFacts {
  /** Tasks the ad gives this job. Tasks it plainly rules out are in the next two lists instead. */
  tasks: Task[];
  /** Tasks the ad keeps for people 18 or older ("must be 18 to use the baler"): shown to a teen as "can't tell", never as a break. */
  adult_tasks: Task[];
  /** Tasks the ad says are not part of the job ("does not involve driving"): shown to a teen as "can't tell", with a question. */
  ruled_out_tasks: Task[];
  /** The ad looks Spanish. Task words are read in English only, so duties may be missed: never a plain "Looks OK". */
  spanish: boolean;
  ranges: TimeRange[];
  /** Highest weekly hours the listing mentions with no season ("20-25 hours a week" → 25). */
  weekly_hours: number | null;
  /** Weekly hours the ad ties to summer or to the school year ("40 hrs/wk in summer, 15 hrs/wk in school year"). */
  weekly_summer: number | null;
  weekly_school: number | null;
  /** Lowest age the listing asks for ("must be 16 or older" → 16). */
  min_age: number | null;
  /** Words that mean late or overnight work without a clear clock time ("closing shifts", "overnight", "until 11pm"). */
  late_words: string[];
  /** The ad plainly calls THIS job full-time. Not set for "full-time or part-time", "benefits for full-time staff" or summer jobs. */
  full_time: boolean;
  /** Clock ranges with no AM/PM at all ("7:00-9:30"): shown as "can't tell", never guessed. */
  unclear_times: string[];
}

export const MAX_LISTING_CHARS = 20000;

/**
 * Phrases in job ads that use a task word for something else ("drive sales", "drive-thru", "register online").
 * They are blanked before matching so they can't raise a false alarm.
 */
const NOT_TASKS: RegExp[] = [
  /\bdriv(e|es|ing)\s+(sales|results|growth|traffic|revenue|engagement|success|change|customer\s+(satisfaction|experience|service|loyalty|engagement|delight|success)|guest\s+(satisfaction|experience|service|loyalty|engagement|delight)|performance|loyalty|excellence|the\s+business|business)\b/gi,
  /\b(self|highly|results?|customer|data|goal|guest|mission|purpose|people|team)[- ]driven\b/gi,
  /\bdriv(e|ing)(?:[- ]?thr(u|ough)|-in|in|\s+in(?=\s+(?:theat|movie|cinema|restaurant|window)\w*))\b/gi,
  /\b(valid\s+)?driver'?s?\s+licen[cs]e\s+(is\s+)?(not\s+required|not\s+needed)\b/gi,
  /\b(reliable|own)\s+transportation\b/gi,
  /\bregister(ed)?\s+(online|now|for|to|today|here)\b/gi,
  /\b(clean|cleanly)\s+(background|record|driving\s+record|criminal)\b/gi,
  // An upload button on the apply form ("Attach, Dropbox, Google Drive").
  /\bgoogle drives?\b/gi,
  /\bwhat (?:really |truly )?drives (?:you|us|me)\b/gi,
  /\bdriv(?:e|es|ing) (?:(?:store|company|team|sales|overall|long-term) )?profitability\b/gi,
];

const PLAN_HAZARD = String.raw`(?:cranes?|hoists?|demolition|excavation|trench(?:es|ing)?|scaffold(?:s|ing)?)`;
const PLAN_DOC = String.raw`(?:plans?|drawings?|submittals?|permits?|specifications?|calculations?|estimates?|maps?)`;
/**
 * The ONLY words allowed inside a desk-work phrase. Any other word ("review the plans and ERECT the crane") ends the phrase, so the
 * task still counts. An allowed list is safer than a list of work verbs, which would always miss some.
 */
const PLAN_WORD = String.raw`(?:${PLAN_HAZARD}|the|all|any|our|other|and|or|of|for|such|as|large|construction|installation|alterations?|repairs?|buildings?|sites?|structures?|systems?|equipment|engineering|process|structural|mechanical|electrical|hvac|plumbing|shop|safety|contractor|submitted|proposed|valves|piping|pumps|fans|blowers|engines|tanks|conveyors)`;
const PLAN_GAP = "[ ,/&]+";
const PLAN_WORDS = String.raw`(?:${PLAN_GAP}${PLAN_WORD}\b)*`;
const PLAN_ACT = String.raw`(?:${PLAN_HAZARD}|construction|installation|alterations?|repairs?)`;
const PLAN_KIT = String.raw`(?:(?:large |heavy )?(?:cranes?|hoists?|valves|piping|pumps|fans|blowers|engines|tanks|conveyors))`;
/**
 * After "plans", only these shapes belong to them: "for cranes, hoists and demolition" (dangerous things only), "for the construction,
 * demolition or alteration" (an "or" list), "for pumps, fans and hoists" (equipment only), "for building sites" (no commas), "for equipment such as pumps, hoists".
 * Anything else ("Review plans, demolition, trenching" or "plans for the site, demolition, trenching") is a list of duties and counts.
 */
const PLAN_FOR = String.raw`(?: (?:for|of)(?: the| all| any)?(?: ${PLAN_HAZARD}\b(?:(?:, and |, or |, | and | or )${PLAN_HAZARD}\b)*(?! or\b)| ${PLAN_KIT}\b(?:(?:, and |, or |, | and | or )${PLAN_KIT}\b)+| ${PLAN_ACT}\b(?:, ${PLAN_ACT}\b)*,? or ${PLAN_ACT}\b|(?:(?: | and )(?!such\b)${PLAN_WORD}\b|, (?!such\b)(?:hvac|plumbing|electrical|mechanical|structural)\b|, and (?:hvac|plumbing|electrical|mechanical|structural)\b)*(?:,? such as(?:${PLAN_GAP}${PLAN_WORD}\b)*)?))?`;
/** Desk work about dangerous equipment: an engineer who reviews crane or demolition plans doesn't run the crane. */
const DESK_WORK: RegExp[] = [
  new RegExp(String.raw`\breview(?:s|ing)?(?:${PLAN_GAP}(?:${PLAN_WORD}|${PLAN_DOC})\b)*${PLAN_GAP}${PLAN_DOC}\b${PLAN_FOR}`, "gi"),
  // Only when the job is to write or check the design. "Follow / use / work from design drawings for demolition" is hands-on.
  new RegExp(String.raw`(?<!\b(?:follow(?:s|ing)?|us(?:e|es|ing)|from|with|per|read(?:s|ing)?) (?:the )?)\bdesign (?:calculations|estimates)(?: and (?:calculations|estimates))?\b${PLAN_FOR}`, "gi"),
  new RegExp(String.raw`\b(?:prepar|review|check|develop|complet|approv)(?:e|es|s|ing|ed|ation of)? (?:the |all )?design ${PLAN_DOC}(?:(?:, | and |, and )${PLAN_DOC})*\b${PLAN_FOR}`, "gi"),
  new RegExp(String.raw`\binspection of\b${PLAN_WORDS} to comply with\b`, "gi"),
];
/** Blanks only the equipment words inside a desk-work phrase; the same words anywhere else in the ad still count. */
const blankDeskWork = (m: string) => m.replace(new RegExp(String.raw`\b${PLAN_HAZARD}\b`, "gi"), " ");

const FOOD = String.raw`(?:soups?|salads?|sandwich(?:es)?|coffees?|teas?|drinks?|beverages?|juices?|smoothies|ice cream|pastries|desserts?|snacks?|bagels?|pizza|lunch|breakfast|food|foods|comfort|gifts?|flowers?|groceries|produce)`;
const MENU = new RegExp(String.raw`(?:\b(?:sell(?:s|ing)?|serv(?:e|es|ing)|offer(?:s|ing)?|known for|menu|featur(?:es|ing)|enjoy|selection of)|\b${FOOD})(?:[ ,&:]+(?:${FOOD}|our|the|a|an|and|or|of|with|fresh|freshly|hot|cold|homemade|local|delicious|tasty|great|other|made-from-scratch)\b)*[ ,&:]+$`, "i");
const MAKING = /\b(?:mak(?:e|es|ing)|prepar\w*|prep(?:s|ping)?|produc(?:es|ing|tion)|creat(?:e|es|ing)|cook(?:s|ing)?|bak(?:e|es|er|ers|ing)|mix(?:es|ing)?|knead\w*|scoop\w*|proof\w*|glaz\w*|frost\w*|icing|decorat\w*|roll(?:ing)?|shap(?:e|es|ing)|finish(?:es|ing)?|assembl\w*|responsible|ovens?)\b/i;
const MADE_AFTER = /^ (?:from scratch|production|prep|preparation|maker|assembly|(?:from|in|into) (?:the |hot )*(?:ovens?|racks?)|are (?:made|prepared|baked))\b/i;
/**
 * "Baked goods" is only food on the menu right after a selling word or other food ("serve coffee and baked goods", "soups, salads and
 * baked goods"), with no making word anywhere in the sentence. Anything else keeps counting as baking work.
 */
function blankMenuFood(s: string): string {
  return s.replace(/\bbaked goods\b/gi, (m, at: number) => {
    const before = s.slice(0, at).split(/[.;!?](?=\s)/).pop() ?? "";
    return MENU.test(before.slice(-120)) && !MAKING.test(before) && !MADE_AFTER.test(s.slice(at + m.length)) ? " " : m;
  });
}

/** Keeps line breaks (they tell which day a shift time belongs to) and squeezes other spaces. */
export function cleanListing(raw: string): string {
  let s = raw.slice(0, MAX_LISTING_CHARS).replace(/\r/g, "").replace(/[^\S\n]+/g, " ").replace(/\n\s*/g, "\n");
  for (const re of NOT_TASKS) s = s.replace(re, " ");
  for (const re of DESK_WORK) s = s.replace(re, blankDeskWork);
  return blankMenuFood(s);
}

// "4pm", "4 PM", "4:30 p.m.", "7a", "3p" ("7a"/"3p" only when stuck to the number, so "3-5 a week" stays out).
const CLOCK = String.raw`(\d{1,2})(?::(\d{2}))?((?:\s*(?:a\.?\s?m\.?|p\.?\s?m\.?)(?![a-z]))|(?:[ap](?![a-z])))?`;
const WORD_CLOCK = String.raw`(noon|midnight)`;
const ONE = String.raw`(?:${CLOCK}|${WORD_CLOCK})`;
const RANGE = new RegExp(String.raw`(?<![\d$:.,])${ONE}[^\S\n]*(?:-|–|—|to|until|till|thru|through)[^\S\n]*${ONE}(?![\d%])`, "gi");

const DAY_WORD = /\b(sat(?:urday)?s?|sun(?:day)?s?|weekends?)\b|\b(weekdays?|week\s*nights?|mon(?:day)?s?|tue(?:s|sday)?s?|wed(?:nesday)?s?|thu(?:rs?|rsday)?s?|fri(?:day)?s?|after[- ]school|school\s+(?:days?|nights?)|afternoons?|evenings?)\b/gi;
/** A time RIGHT AFTER these words is not a shift ("Walk-in interviews 1-2 pm"). Only words before the time count. */
const NOT_SHIFT = /\b(interviews?|open\s+house|hiring\s+(event|fair)|job\s+fair|orientation|webinar|info(rmation)?\s+session)\b[^.\n]{0,25}$/i;
/** The same for the place's own hours. Only these can start a list of hours: the time after an interview time is a shift. */
const NOT_SHIFT_HOURS = /\b(call\s+(us|between)|office\s+hours|store\s+hours|we('| a)re\s+open|open\s+(daily|from))\b[^.\n]{0,25}$/i;

/** Places that open to the public. A kitchen, a bar or a warehouse is left out: "Kitchen open 4pm-9pm" can be a free job. */
const PLACE = String.raw`(?:stores?|shops?|restaurants?|pizzerias?|caf[eé]s?|coffee\s*houses?|malls?|locations?|doors?|gyms?|baker(?:y|ies)|supermarkets?|markets?|pharmac(?:y|ies)|salons?|barbershops?|librar(?:y|ies)|pools?|theat(?:er|re)s?|cinemas?|museums?|parks?|arcades?|banks?|hotels?|diners?|boutiques?|showrooms?|studios?|business(?:es)?)`;
const PLACE_ES = String.raw`(?:tiendas?|restaurantes?|pizzer[ií]as?|panader[ií]as?|farmacias?|gimnasios?|supermercados?|mercados?|bibliotecas?|cafeter[ií]as?|salones|sal[oó]n|piscinas?|cines?|museos?|parques?|negocios?|locales|local)`;
/** Words that may stand between "open" and the time: days and small joining words, nothing about work. */
const DAY_GAP = String.raw`(?:[\s:,(&–-]|\b(?:from|daily|every|days?|\d|seven|six|a|week|and|through|thru|to|weekdays?|weekends?|holidays?|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:days?)?|de|diario|todos los d[ií]as|d[ií]as|semana|por|la|los|y|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?|lun|mar|jue|vie|s[aá]b|dom|fines? de semana)\b)*`;
/** Work tied to the store's hours is work: "keep our busy store open 4pm-9pm", "work when the gym is open 4pm-9pm". */
const NOT_TIED = String.raw`(?<!\b(?:keep(?:ing)?|get(?:ting)?|when(?:ever)?|while|during|within|mantener|cuando|mientras|durante)\s+(?:[\w'’á-ú-]+\s+){0,3})`;

/**
 * Jobs 710 and 730: "Store open 8am-9pm", "Business hours: 8am-9pm", "Open to the public 8am-9pm" say when the store is open, not when you work.
 * "Open" needs a place, "Hours:", "we are" or "to the public" with it, and only day words may stand between it and the time. A bare
 * "Open 5am-1pm" can be the opening shift, so it still counts, and so does work tied to those hours (NOT_TIED).
 */
const STORE_OPEN = new RegExp([
  String.raw`^\W*(?:hours|horario)\s*:?\s*(?:now\s+)?(?:opens?|abiert[oa]s?|abren?)\b`,
  String.raw`${NOT_TIED}\b(?:${PLACE}\s+(?:(?:is|are)\s+)?|${PLACE_ES}\s+(?:est[aá]n?\s+)?|we(?:\s+a|['’])re\s+|estamos\s+)(?:now\s+)?(?:opens?|abiert[oa]s?|abren?)(?:\s+to\s+(?:the\s+)?(?:public|customers|guests)|\s+al\s+p[uú]blico)?\b`,
  String.raw`^\W*(?:open|abiert[oa]s?)\s+(?:to\s+(?:the\s+)?(?:public|customers|guests)|al\s+p[uú]blico)`,
  // Names for the hours only count at the start of a line: "work during business hours 9am-5pm" is work.
  String.raw`^\W*(?:(?:our|the|${PLACE})\s+)*(?:(?:store|shop|business|opening|operating)\s+hours|hours\s+of\s+operation)(?:\s+are)?\b`,
  String.raw`^\W*(?:nuestro\s+)?horarios?\s+(?:de\s+(?:la\s+|el\s+)?|del\s+)(?:${PLACE_ES}|atenci[oó]n(?:\s+al\s+(?:p[uú]blico|cliente))?|apertura)(?![a-zá-ú])`,
].map((x) => `(?:${x})`).join("|").replace(/^/, "(?:").concat(`)${DAY_GAP}$`), "i");
/** No place is named here, so it only counts for more hours than one shift: "Open every day 4pm-10pm" can be a job. */
const OPEN_DAILY = new RegExp(String.raw`^\W*(?:open|abiert[oa]s?)\s+(?:(?:7|seven)\s+days\s+a\s+week|every\s+day|todos\s+los\s+d[ií]as)${DAY_GAP}$`, "i");
/** Work words in the same part of the sentence: "Shifts at our store open 4pm-9pm", "You will work the hours the store is open, 4pm-9pm". */
const WORK_WORD = /\b(?:work(?:s|ing)?|jobs?|spots?|positions?|openings?|shifts?|roles?|slots?|available|availability|turnos?|puestos?|empleos?|vacantes?|trabaj\w+|disponibles?|disponibilidad|mant[eé]n)(?![a-zá-ú])/i;
/** More hours than one plain shift. */
const LONG_SHIFT = 8 * 60;
/**
 * "Shifts vary (store is open 8am-9pm)", "Cashier jobs: our store is open 8am-9pm": the store words stand on their own, so the work words
 * before don't count. Only for more hours than one shift: "Cashier shifts (store open 4pm-11pm)" can be either, so it stays a shift.
 */
const NEW_CLAUSE = /\(\s*(?:(?:our|the|la|el|nuestr[oa])\s+)?$/i;
/** After a colon it takes a whole sentence ("our store IS open"): "Job openings: Park open 4pm-9pm" is work. */
const NEW_SENTENCE = /:\s*(?:(?:our|the|la|el|nuestr[oa])\s+)?$/i;
const HAS_VERB = /\b(?:is|are)\s|\bwe['’]re\b|\best(?:[aá]n?|amos)(?![a-zá-ú])/i;
/** Do these words say the time after them is when the store is open? */
function saysStoreOpen(line: string, open: number): boolean {
  const m = STORE_OPEN.exec(line);
  if (!m) return false;
  const lead = line.slice(0, m.index);
  return (open > LONG_SHIFT && (NEW_CLAUSE.test(lead) || (NEW_SENTENCE.test(lead) && HAS_VERB.test(m[0])))) || !WORK_WORD.test(lead.split(/[,;]|\s[-–—]\s/).pop() ?? "");
}
/** Words right after a later time in a list that make it a shift: "Sat 9am-5pm cashier shift". Not after a comma or a dash: "Sat 9am-5pm, now hiring". */
const JOB_AFTER = /\b(?:cashiers?|servers?|baristas?|cooks?|hosts?|hostess(?:es)?|stockers?|baggers?|crew|lifeguards?|team\s+members?|associates?|clerks?|dishwashers?|help|needed|wanted|hiring|cajer[oa]s?|meser[oa]s?|cociner[oa]s?|ayudantes?|se\s+busca)(?![a-zá-ú])/i;
const ONLY_DAYS = new RegExp(`^${DAY_GAP}$`, "i");
/** A time and then "(store hours)", with nothing after it. Not "business hours": "Schedule: 9am-5pm business hours" is work. */
const HOURS_AFTER = /^\s*\(?\s*(?:(?:are|is)\s+)?(?:our\s+|the\s+)?(?:(?:store|shop)\s+hours|horario\s+de\s+(?:la\s+)?tienda)\s*\)?\s*$/i;
const DAY_NAME = /\b(?:(mon|lun)|(tue|mar)|(wed|mi[eé])|(thu|jue)|(fri|vie)|(sat|s[aá]b)|(sun|dom))[a-zé]*|\b(weekdays?)\b|\b(weekends?|fines? de semana)\b|\b(daily|every\s*day|days\s+a\s+week|diario|todos los d[ií]as)/gi;
/** The days a piece of text names, Monday = 0. "Mon-Fri" and "lunes a viernes" are all the days between. */
function dayNumbers(s: string): Set<number> {
  const days = new Set<number>();
  let last: { day: number; end: number } | null = null;
  for (const m of s.matchAll(DAY_NAME)) {
    const day = m.slice(1, 8).findIndex(Boolean);
    const end = m.index + m[0].length;
    if (day < 0) {
      for (const d of m[8] ? [0, 1, 2, 3, 4] : m[9] ? [5, 6] : [0, 1, 2, 3, 4, 5, 6]) days.add(d);
      last = null;
      continue;
    }
    if (last && /^\s*(?:[-–—]|to|thru|through|a|al)\s*$/i.test(s.slice(last.end, m.index))) for (let d: number = last.day; d !== day; d = (d + 1) % 7) days.add(d);
    days.add(day);
    last = { day, end };
  }
  return days;
}
/** A store opens by 1 PM. A later start next to store hours is read as the shift. */
const LATEST_OPENING = 13 * 60;
/** More hours than this from 6 AM on are a store's day, not a shift. */
const STORE_DAY = 10 * 60;
const STORE_DAY_START = 6 * 60;
/** "Sun 10am-6pm, Mon-Sat 8am-9pm": weekdays start earlier than a weekend listed first, but a 5 AM start is still the shift. */
const WEEKDAY_OPENING = 7 * 60;
/** "Mon." and "Sat." don't end a sentence. Same length, so the places in the text stay right. */
const undotDays = (s: string): string => s.replace(/\b(mon|tues?|wed|thu(?:rs)?|fri|sat|sun|lun|mar|jue|vie|dom)\.(?=\s*(?:[-–,&\d]|to\b|thru\b|through\b|a\b|and\b|y\b))/gi, "$1 ");
/** "open Mon-Sun. 4pm": the dot ends the sentence, because "Mon" has none. In "open Tue.-Sat. 4pm" both have one, so it only shortens the word. */
const dotEnds = (raw: string): boolean => /\.\s*$/.test(raw) && [...raw.matchAll(DAY_NAME)].some((m) => raw[m.index + m[0].length] !== ".");
/** The whole line or sentence before a time (STORE_OPEN needs its real start, not the text since the previous time). */
const lineBefore = (text: string, at: number): string => (at > 400 ? `x${text.slice(at - 400, at)}` : text.slice(0, at)).split(/\n|[.;!?•](?=\s)/).pop() ?? "";
/** The line above, when this time's own line holds only day words: "Store hours:" and then "Mon-Fri 8am-9pm". */
function headingAbove(text: string, at: number): string {
  const lines = text.slice(Math.max(0, at - 400), at).split("\n");
  return lines.length > 1 && ONLY_DAYS.test(lines[lines.length - 1]) ? lines[lines.length - 2].split(/[.;!?•](?=\s)/).pop() ?? "" : "";
}

/** The part of the text a time belongs to: from the previous time (or line / sentence start) up to this one, and on to the next time. */
function segments(text: string, start: number, end: number, prevEnd: number, nextStart: number): { before: string; after: string } {
  const from = Math.max(prevEnd, start - 80);
  const before = (text.slice(from, start).split(/\n|[.;!?•](?=\s)/).pop() ?? "");
  const after = (text.slice(end, Math.min(nextStart, end + 60)).split(/\n|[.;!?•](?=\s|$)/)[0] ?? "");
  return { before, after };
}

/**
 * Day words since the previous time (else just after this one, up to a comma). Both kinds ("Afternoon and weekend shifts")
 * → "any", so the time is checked on a school day AND a Saturday (the safer reading).
 */
function daysFor(before: string, after: string): TimeRange["days"] {
  const pick = (s: string): TimeRange["days"] | null => {
    const ms = [...s.matchAll(DAY_WORD)];
    if (!ms.length) return null;
    const we = ms.some((m) => m[1]);
    const wd = ms.some((m) => m[2]);
    return we && wd ? "any" : we ? "weekend" : "weekday";
  };
  return pick(before) ?? pick(after) ?? "any";
}

type Mer = "am" | "pm" | null;
function toMin(h: string | undefined, m: string | undefined, ap: string | undefined, word: string | undefined): { min: number; ap: Mer; h: number; mm: number } | null {
  if (word) return word.toLowerCase() === "noon" ? { min: 720, ap: "pm", h: 12, mm: 0 } : { min: 0, ap: "am", h: 12, mm: 0 };
  if (h === undefined) return null;
  const hh = Number(h);
  const mm = m === undefined ? 0 : Number(m);
  if (hh > 23 || mm > 59) return null;
  const mer: Mer = ap ? (ap.trim().toLowerCase().startsWith("p") ? "pm" : "am") : null;
  if (mer === null) return { min: hh * 60 + mm, ap: null, h: hh, mm };
  if (hh < 1 || hh > 12) return null;
  const h24 = (hh % 12) + (mer === "pm" ? 12 : 0);
  return { min: h24 * 60 + mm, ap: mer, h: hh, mm };
}

const len = (start: number, end: number) => ((end - start + 1440) % 1440) || 1440;
/**
 * The 12-hour reading of a time with no am/pm that gives the shorter forward shift against the other time.
 * null when both readings are believable shifts and the short one is under 2 hours ("10am-11": 11 AM or 11 PM?).
 */
function pickHalf(h: number, mm: number, other: number, isStart: boolean): number | null {
  const am = (h % 12) * 60 + mm;
  const pm = am + 720;
  const l = (x: number) => (isStart ? len(x, other) : len(other, x));
  const [short, long] = l(am) <= l(pm) ? [am, pm] : [pm, am];
  if (l(short) < 120 && l(long) <= 16 * 60) return null;
  return short;
}
/** 24-hour time when an hour is over 12 or written with a leading 0 ("16:00", "07:30"). */
const is24 = (h: string | undefined) => h !== undefined && (Number(h) > 12 || (h.length === 2 && h.startsWith("0")));

export interface RangeRead { ranges: TimeRange[]; unclear: string[]; spans: [number, number][] }

/**
 * "4pm-10pm", "4:00 PM – 11:30 PM", "16:00-22:00", "5 to 9 p.m.", "6pm-12", "11-7am", "noon to 8pm".
 * A bare "3-5" with no am/pm/colon is skipped (could be "3-5 years"). "7:00-9:30" with no am/pm at all is UNCLEAR:
 * it is returned in `unclear` (shown as "can't tell"), never guessed.
 */
export function readRangesFull(raw: string): RangeRead {
  const text = undotDays(raw);
  const ranges: TimeRange[] = [];
  const unclear: string[] = [];
  const spans: [number, number][] = [];
  let prevEnd = 0;
  /** The last time read as store hours: where it ends (-1: none), the days listed so far, and if they stand after the time ("8am-9pm weekdays"). */
  let store: { end: number; days: Set<number>; daysAfter: boolean; opens: number; event: boolean } = { end: -1, days: new Set(), daysAfter: false, opens: 0, event: false };
  const all = [...text.matchAll(RANGE)];
  for (const [k, m] of all.entries()) {
    const [whole, h1, m1, ap1, w1, h2, m2, ap2, w2] = m;
    const at = m.index ?? 0;
    const a = toMin(h1, m1, ap1, w1);
    const b = toMin(h2, m2, ap2, w2);
    const { before, after } = segments(text, at, at + whole.length, prevEnd, all[k + 1]?.index ?? text.length);
    const gap = text.slice(prevEnd, at);
    const lastEnd = prevEnd;
    const goesOn: boolean = store.end === prevEnd && ONLY_DAYS.test(gap);
    prevEnd = at + whole.length;
    if (!a || !b) continue;
    if (!(ap1 || ap2 || w1 || w2 || m1 || m2)) continue;
    // "Store open: 4pm-9pm shift" is a shift; in "Store open 8am-9pm. Shifts 4pm-10pm." the time itself ends the sentence.
    const endsHere = /(?<![ap]\.\s?m)\.$/i.test(whole.trim());
    const saysShift = !endsHere && /^\s*(shifts?|turnos?)\b/i.test(after);
    const right = endsHere ? "" : after.split(/[,;|(]|\s[-–—]\s/)[0];
    const saysJob = WORK_WORD.test(right) || JOB_AFTER.test(right);
    // The time as it will be read: "9-6pm" starts at 9 AM. null: can't tell which half of the day.
    const no12 = is24(h1) || is24(h2);
    const from = a.ap !== null || is24(h1) || (b.ap === null && no12) ? a.min : b.ap === null ? null : pickHalf(a.h, a.mm, b.min, true);
    const to = b.ap !== null || is24(h2) || (a.ap === null && no12) ? b.min : a.ap === null ? null : pickHalf(b.h, b.mm, a.min, false);
    const open = from === null || to === null ? 0 : len(from, to);
    // "Our shop is open Mon-Sun. 4pm-10pm cashier needed.": before a time too late for an opening, the full stop after a day ends the sentence.
    const lineText = lineBefore(text, at);
    const src = from !== null && from > LATEST_OPENING && dotEnds(raw.slice(at - Math.min(lineText.length, at), at)) ? raw : text;
    const own = lineBefore(src, at);
    const hoursWord = NOT_SHIFT_HOURS.test(src === raw ? segments(raw, at, prevEnd, lastEnd, text.length).before : before);
    const named = hoursWord || saysStoreOpen(headingAbove(src, at), open) || saysStoreOpen(own, open)
      || (OPEN_DAILY.test(own) && open > LONG_SHIFT)
      || (HOURS_AFTER.test(after) && ONLY_DAYS.test(own) && all[k + 1]?.index !== prevEnd + after.length);
    // "Store open Mon-Sat 8am-9pm, Sun 10am-6pm": the same list goes on, but only for days not listed yet and from an opening time.
    // "Store open Mon-Sat 8am-9pm, Sat 4pm-9pm" names Saturday twice, so the second time is the shift, and
    // "Store open Mon-Fri 8am-9pm, Sat 5am-1pm" starts hours before the store opens. A full stop ends the list too.
    const newDays = dayNumbers(store.daysAfter ? after : gap);
    const ended = /(?<![ap]\.\s?m)\.$/i.test(text.slice(0, at - gap.length));
    const goesOnNew: boolean = goesOn && !ended && !saysJob && store.days.size > 0 && newDays.size > 0 && [...newDays].every((d) => !store.days.has(d));
    // "Hiring event: Fri 10am-4pm, Sat 9am-8pm" is one event on two days. "Orientation Monday 9am-1pm, Tue-Fri 10am-8pm" goes on to the work week.
    const moreEvent: boolean = goesOnNew && store.event && newDays.size <= 2 && !gap.includes("\n");
    const more: boolean = goesOnNew && !store.event && from !== null && from <= LATEST_OPENING
      && (from >= store.opens - 60 || (open > STORE_DAY && from >= STORE_DAY_START) || (from >= WEEKDAY_OPENING && [...store.days].every((d) => d > 4)));
    if (moreEvent) { store = { ...store, end: prevEnd, days: new Set([...store.days, ...newDays]) }; continue; }
    if (NOT_SHIFT.test(before)) { store = { end: prevEnd, days: dayNumbers(own), daysAfter: false, opens: 0, event: true }; continue; }
    if (hoursWord || ((named || more) && !saysShift)) {
      if (more && !named) store = { ...store, end: prevEnd, days: new Set([...store.days, ...newDays]) };
      else {
        const daysAfter = dayNumbers(own).size === 0 && /^[\s(]*[a-zá-ú]/i.test(after);
        store = { end: prevEnd, days: dayNumbers(daysAfter ? after : own), daysAfter, opens: from ?? a.min, event: false };
      }
      continue;
    }
    spans.push([at, at + whole.length]);
    const label = whole.trim().replace(/(?<![ap]\.\s?m)[.,;]$/i, "");
    let start = a.min;
    let end = b.min;
    if (a.ap === null && b.ap === null) {
      // No am/pm on either side: only trust it as 24-hour time.
      if (!(is24(h1) || is24(h2))) { if (!unclear.includes(label)) unclear.push(label); continue; }
    } else if (a.ap === null && !is24(h1)) {
      const x = pickHalf(a.h, a.mm, end, true);
      if (x === null) { if (!unclear.includes(label)) unclear.push(label); continue; }
      start = x;
    } else if (b.ap === null && !is24(h2)) {
      const x = pickHalf(b.h, b.mm, start, false);
      if (x === null) { if (!unclear.includes(label)) unclear.push(label); continue; }
      end = x;
    }
    const length = len(start, end);
    if (length > 16 * 60 || length < 60) continue;
    const days = daysFor(before, after);
    if (!ranges.some((r) => r.start === start && r.end === end && r.days === days)) ranges.push({ start, end, text: label, days });
  }
  return { ranges, unclear: unclear.slice(0, 4), spans };
}

export const readRanges = (text: string): TimeRange[] => readRangesFull(text).ranges;

const HRS = String.raw`(?:hours?|hrs?\b\.?|h\b)`;
const SPAN = String.raw`(\d{1,3})(?:\s*(?:-|–|to)\s*(\d{1,3}))?`;
/** "20-25 hours a week", "30 hrs. per week", "30h/week", "30 hours of work in a week". */
const WEEKLY = new RegExp(String.raw`\b${SPAN}\+?\s*${HRS}(?:\s+of\s+work)?(?:\s*(?:per|an?|\/|each|every|in\s+(?:a|one))\s*(?:week|wk)\b|\s+weekly\b)`, "gi");
const WEEKLY_UPTO = new RegExp(String.raw`\bup\s+to\s+(\d{1,3})()\s*(?:hours|hrs)\b(?!\.?\s*(?:of\s+work\s+)?(?:(?:per|an?|each|every|weekly|in\s+(?:a|one))\b|\/))`, "gi");
/** "30 weekly hours", "Weekly hours: 30". */
const WEEKLY_WORD = [new RegExp(String.raw`\b${SPAN}\+?\s+weekly\s+${HRS}`, "gi"), new RegExp(String.raw`\bweekly\s+hours\s*(?::|-|–|are|is)?\s*(?:up\s+to\s+)?${SPAN}(?!\s*(?:%|:))`, "gi")];
const NUMBER_WORDS: [RegExp, string][] = [["fifteen", 15], ["twenty", 20], ["thirty", 30], ["forty", 40], ["fifty", 50], ["sixty", 60]].flatMap(([w, n]) => [
  [new RegExp(`\\b${w}[- ]five(?=\\s+(?:hours|hrs))`, "gi"), String(Number(n) + 5)] as [RegExp, string],
  [new RegExp(`\\b${w}(?=\\s+(?:hours|hrs))`, "gi"), String(n)] as [RegExp, string],
]);
/** More than this in a week isn't a work schedule (a store "open 168 hours a week"). */
export const MAX_WEEKLY = 120;

export interface WeeklyRead { any: number | null; summer: number | null; school: number | null }
const LEAD = String.raw`(?:(?:in|during|over|for)\s+)?(?:(?:the|this)\s+)?`;
const SUMMER = `(?:${LEAD}(?:summers?(?:\\s+(?:months|time|break|vacation|hours))?|summertime|school\\s+(?:breaks?|vacations?))|when\\s+(?:school\\s+is\\s+(?:out|not\\s+in\\s+session)|not\\s+in\\s+school))`;
const SCHOOL_YEAR = `(?:${LEAD}(?:school(?:\\s+(?:year|weeks?|months?|term|semester))?|fall|winter|spring)|when\\s+(?:school\\s+is\\s+in(?:\\s+session)?|in\\s+school))`;
/** After the season the thought must end, or go on to another number of hours. */
const NEXT = String.raw`(?=\s*(?:$|[.;,!)(/\n]|(?:and|but|\/)\s+(?:up\s+to\s+)?\d{1,2}(?:\s*(?:-|–|to)\s*\d{1,2})?\s*(?:hours|hrs)))`;
/** Words that say the hours also run outside the season they were named with. */
const ALL_YEAR = /\b(year[- ]round|all\s+year|includ\w*|continu\w*|after\s+summer|rest\s+of\s+the\s+year)\b/i;
const ANY_SUMMER = /\bsummer|\bschool\s+(?:breaks?|vacations?|is\s+(?:out|not))|\bnot\s+in\s+school/i;
const ANY_SCHOOL = /\bschool\s+(?:years?|weeks?|months?|term|semester)|(?<!\bnot\s)\b(?:in|during)\s+(?:the\s+)?school\b(?!\s+(?:breaks?|vacations?))|\b(?:fall|autumn|winter|spring|also|same|too)\b/i;
const HOUR_COUNT = /\d{1,3}\+?\s*(?:hours?|hrs?)\b/gi;

/**
 * The season a weekly number belongs to: only when the season is named right next to it and nothing else is ("40 hours a week in summer").
 * Anything looser ("year-round including summer", "summer hire, 30 hours a week, continues in fall") counts for the whole year.
 */
function seasonOf(text: string, start: number, end: number): "summer" | "school" | "any" {
  const line = (x: string) => x.split(/[.;!](?=\s|$)|\n/);
  // Only the words since the last hours number belong to this one.
  const before = (line(text.slice(Math.max(0, start - 80), start)).pop() ?? "").split(HOUR_COUNT).pop() ?? "";
  const after = text.slice(end, end + 80);
  const whole = `${line(text.slice(Math.max(0, start - 160), start)).pop()} ${line(text.slice(end, end + 160))[0]}`;
  if (ALL_YEAR.test(whole)) return "any";
  // One number and both seasons ("school year and summer: 30 hours a week"): it counts for both.
  if (!whole.match(HOUR_COUNT) && ANY_SUMMER.test(whole) && ANY_SCHOOL.test(whole)) return "any";
  const next = (s: string) => new RegExp(`^\\s*[,(]?\\s*${s}${NEXT}`, "i").test(after);
  const prev = (s: string) => new RegExp(`(?:^\\s*(?:and|but)?|[,(/]\\s*(?:and|but)?)\\s*${s}\\s*[:,–-]?\\s*(?:up\\s+to\\s+)?$`, "i").test(before);
  if (next(SUMMER)) return "summer";
  if (next(SCHOOL_YEAR)) return "school";
  // Something else follows the number ("30 hours a week and more in fall"): the season before it isn't the whole story.
  if (!/^\s*(?:$|[.;,)\n/]|(?:and|but)\s)/.test(after)) return "any";
  return prev(SUMMER) ? "summer" : prev(SCHOOL_YEAR) ? "school" : "any";
}

/** Highest weekly hours the ad mentions, kept apart when it names summer or the school year. */
export function readWeekly(raw: string): WeeklyRead {
  const text = NUMBER_WORDS.reduce((s, [re, n]) => s.replace(re, n), raw);
  const out: WeeklyRead = { any: null, summer: null, school: null };
  const add = (n: number, at: number, len: number) => {
    if (!(n > 0 && n <= MAX_WEEKLY)) return;
    const k = seasonOf(text, at, at + len);
    out[k] = Math.max(out[k] ?? 0, n);
  };
  for (const re of [WEEKLY, WEEKLY_UPTO, ...WEEKLY_WORD]) for (const m of text.matchAll(re)) add(Number(m[2] || m[1]), m.index, m[0].length);
  return out;
}

/** The highest weekly number of any season. */
export function readWeeklyHours(text: string): number | null {
  const w = readWeekly(text);
  const ok = [w.any, w.summer, w.school].filter((n) => n !== null);
  return ok.length ? Math.max(...ok) : null;
}

const AGE = [
  /\b(?:must|need\s+to|have\s+to)\s+be\s+(?:at\s+least\s+)?(\d{2})\s*(?:\+|years?(?:\s+of\s+age|\s+old)?|or\s+older)?/gi,
  /\b(?:ages?|aged)\s+(\d{2})\s*(?:\+|and\s+(?:up|older)|or\s+older)/gi,
  /\b(\d{2})\s*(?:\+|or\s+older|and\s+older)\s*(?:to\s+apply|only|years)/gi,
  /\bminimum\s+age(?:\s+(?:is|of|:))?\s*(\d{2})\b/gi,
];

export function readMinAge(text: string): number | null {
  const ages: number[] = [];
  for (const re of AGE) for (const m of text.matchAll(re)) {
    // "You don't have to be 18" and "no need to be 18" ask for nothing.
    if (/(?:\bnot|n['’]t|\bno|\bnever)\s+$/i.test(text.slice(Math.max(0, m.index - 12), m.index))) continue;
    ages.push(Number(m[1]));
  }
  const ok = ages.filter((a) => a >= 12 && a <= 21);
  return ok.length ? Math.min(...ok) : null;
}

/**
 * Words that hide the real hours: late, overnight or closing work, a lone end time ("until 11pm"), "full-time" and
 * hour counts not said per week ("25-30 hours"). Read AFTER the clock ranges are blanked out.
 */
const LATE_SRC = String.raw`full[- ]time|\d{1,2}\s*(?:-|–|to)\s*\d{1,2}\s*(?:hours|hrs)\b(?!\.?\s*(?:of\s+work\s+)?(?:(?:per|a|each|every|weekly|in\s+(?:a|one))\b|\/))|overnight|over-night|graveyard|night\s+shifts?|closing(?:\s+shifts?)?|close\s+the\s+(?:store|restaurant|shop)|(?:until|till|til|to|-|–)\s*close\b|late\s+nights?|third\s+shift|midnight|(?:until|till|til)\s+\d{1,2}(?::\d{2})?\s*(?:a\.?m\.?|p\.?m\.?)`;
// "-close" may sit right after "4pm" (no space), so it gets its own branch without the letter guard.
const LATE = new RegExp(String.raw`(?<![a-z\d])(?:${LATE_SRC})(?![a-z])|[-–]\s*close(?![a-z])`, "gi");
/** One late word on its own (checks a draft link). */
export const LATE_ONE = new RegExp(String.raw`^(?:${LATE_SRC})$`, "i");

export function readLateWords(text: string): string[] {
  return [...new Set([...text.matchAll(LATE)].map((m) => m[0].toLowerCase().replace(/^[-–]\s*/, "until ").replace(/\s+/g, " ").trim()))].slice(0, 5);
}

/** Any mention of part-time, also "Part/Full Time", "part or full-time", "full/part time" and "Full-time, PT". */
const PART_TIME = /\bpart[- ]time\b|\bpart\s*(?:[-\/&,]|or|and)[-\s]*full\b|\bfull\s*(?:[-\/&,]|or|and)[-\s]*part\b/i;
const PT = /\bP\/?T\b|\b[Ff]ull[- ][Tt]ime\W{1,3}pt\b|\bpt\W{1,3}[Ff]ull[- ][Tt]ime\b/;
const SUMMER_JOB = /\bseasonal\b|\bsummer\s+(?:jobs?|positions?|roles?|work|hires?|help|season|staff|employment|internships?|camps?)\b/i;
/** What stands right before "full-time" when it describes the job: the start of the line, a mark, or "a / this is / hiring". "To a" and "with our" point at someone else. */
const FT_BEFORE = /(?:^|[,:;()|\/–—•*·-]|\b(?:is|are|a|an|this|our|the|work|working|hiring|seeking|need|needed|permanent|regular|temporary|\d+ hours(?: (?:a|per) week)?))\s*$/i;
const FT_NOT_BEFORE = /\bnot\b|n['’]t\b|\bno\b|\bnever\b|\bwithout\b|\bthan\b|\b(?:benefits?|insurance)\b|\b(?:to|with|alongside|by|from|under)\s+(?:an?|the|our)\s*$/i;
/** What follows "full-time" when it is about something else: past experience, who gets benefits, school, summer. */
const FT_OTHER = /^\s*(?:[a-z-]+\s+){0,3}(?:experience|employees?|associates?|team\s+members?|staff|workers?|students?|benefits?|equivalent|enrol\w+|school|college|opportunit\w+|options?)\b|^\s*(?:hours\s+)?(?:available|possible|optional|preferred|only)\b/i;
/** The words right after "full-time" name the job itself, or a verb shows it is about a person ("Our full-time chef will train you"). */
const FT_JOB = /^\s*(?:(?!will\b|is\b|are\b|who\b|has\b)[a-z-]+\s+){0,3}(?:job|position|role|shift|schedule|opening)s?\b/i;
const FT_PERSON = /\b(?:not|will|who|is|are|was|has|train\w*|report\w*|gets?|receives?|earns?|helps?|leads?)\b/i;
/** Other jobs listed under this one. */
const OTHER_JOBS = /^\W*(?:(?:similar|related|other|more|recommended)\s+(?:open\s+)?(?:jobs|openings|positions|roles)|(?:jobs|roles)\s+(?:you|for\s+you|like|near)|(?:people|others|candidates)\s+also\s+(?:viewed|applied|searched)|you\s+(?:may|might)\s+also\s+like)\b/im;
const HIRING = /\b(?:hiring|seeking|need|needed|looking\s+for)\s+(?:an?\s+)?$/i;
/** Words in the same sentence that make it a "maybe" or a "later" ("can become full-time", "full-time after you turn 18"). */
const FT_MAYBE = /\b(?:if|when|once|after|could|may|might|can|become|lead|leads|leading|grow|move|advance|eligible|vacations?|breaks?|summer|(?:over|under|turn|be|age|ages)\s+18|18\s*(?:\+|(?:or|and|years)\b))/i;

/** True only when the ad plainly says this job is full-time. Anything looser stays a late word, shown as "can't tell". */
export function readFullTime(text: string): boolean {
  if (PART_TIME.test(text) || PT.test(text) || SUMMER_JOB.test(text)) return false;
  const own = text.split(OTHER_JOBS)[0];
  return own.split(/\n|(?<=[.;!?])\s/).some((line) => !/\?$/.test(line.trim()) && [...line.matchAll(/\bfull[- ]time\b/gi)].some((m) => {
    const before = line.slice(0, m.index);
    const after = line.slice(m.index + m[0].length);
    if (!FT_BEFORE.test(before) || FT_NOT_BEFORE.test(before) || FT_MAYBE.test(line)) return false;
    if (/^\s*(?:or|and|&|\/)\s*(?:weekends?|evenings?|flexible|temporary|temp|internships?|contract|casual|on-call)\b|^,\s*(?:internships?|temporary|temp|contract|casual)\b/i.test(after)) return false;
    if (HIRING.test(before)) return true;
    if (/^\s*(?:job|position|role)s?\b/i.test(after)) return true;
    return !FT_OTHER.test(after) && (FT_JOB.test(after) || (!/\b(?:a|an|the|our)\s*$/i.test(before) && !/^\s*or\b/i.test(after) && !FT_PERSON.test(after)));
  }));
}

/** Spanish job words, and small Spanish words. */
const ES_JOB = /(?<![\p{L}])(montacargas|camionetas?|rebanadora|manejar|conducir|chofer(?:es)?|reparto|repartidor\w*|techos?|techado|techador\w*|demolici[oó]n|construcci[oó]n|andamios?|escaleras?|gr[uú]as?|m[aá]quinas?|limpiar|limpieza|cocinar|cociner[oa]s?|cajer[oa]s?|meser[oa]s?|ayudantes?|operador(?:es)?|operarios?|trabajador\w*|trabajar|trabajo|empleo|puesto|horario|horas|semana|s[aá]bados?|domingos?|entregas|cargar|descargar|sierra|compactadora|parrilla|freidora|albañil(?:es)?|soldador\w*|jardiner\w*|solicitan?)(?![\p{L}])/giu;
const ES_SMALL = /(?<![\p{L}])(el|la|los|las|de|del|para|con|una?|que|por|y|en|se|su|tu|al|sin|eres|debes?|ser|más|años)(?![\p{L}])/gu;
/**
 * A lowercase or ALL-CAPS Spanish job word, a capital one next to a small Spanish word ("Chofer de reparto"), or five small words.
 * A capital word alone is often a name ("Puesto in La Jolla", "Sierra Vista"), and a menu has a few small words ("pico de gallo").
 */
export function looksSpanish(text: string): boolean {
  const jobs = [...text.matchAll(ES_JOB)].map((m) => m[1]);
  const small = new Set([...text.matchAll(ES_SMALL)].map((m) => m[1]));
  return jobs.some((w) => w === w.toLowerCase() || w === w.toUpperCase()) || (jobs.length > 0 && small.size > 0) || small.size >= 5;
}

export function readListing(raw: string): ListingFacts {
  const text = cleanListing(raw);
  const { ranges, unclear, spans } = readRangesFull(text);
  // Late words are read with the clock ranges blanked, so "5pm to midnight" isn't counted twice.
  let rest = text;
  for (const [a, b] of spans) rest = rest.slice(0, a) + " ".repeat(b - a) + rest.slice(b);
  const neg = readNegation(text);
  const week = readWeekly(text);
  return {
    tasks: tasksFromWords(neg.text),
    adult_tasks: neg.adult_tasks,
    ruled_out_tasks: neg.ruled_out_tasks,
    spanish: looksSpanish(text),
    ranges,
    weekly_hours: week.any,
    weekly_summer: week.summer,
    weekly_school: week.school,
    min_age: readMinAge(neg.ageText),
    late_words: readLateWords(rest),
    full_time: readFullTime(text),
    unclear_times: unclear,
  };
}
