/**
 * 13 or younger: is the job in the story one the federal age rule leaves out (babysitting, delivering newspapers, acting, the parents'
 * own business), or farm work, where only some of it is? Read from the story's own words. Careful on purpose: a wrong "left out" is worse
 * than a missed one, so someone else's job, a job that ended, any sign of another job, or words this list doesn't know all give null, and
 * the normal "most jobs aren't allowed yet" note (which lists the exceptions) stays.
 */
import type { StoryRead } from "./schema";

export type YoungJob = "babysitting" | "newspapers" | "acting" | "parents" | "farm";

/** No "office" or "work": those are often the parent's employer, not the parents' own business. */
const PLACE = "store|shop|stand|salon|business|restaurant|cafe|café|bakery|deli|diner|market|garage|company|food truck";
const PLACE_ES = "tienda|negocio|restaurante|panadería|taller|puesto|cafetería|taquería|salón|empresa|mercado";
const PARENT = "(?:mom|mum|mother|dad|father|parent)";
const PARENTS_ES = "(?:pap[áa]s?|padres?|mam[áa]|madre)";
const KIND_OF_PLACE = "(?:own\\s+)?(?:(?!friend|boss|old\\b|former|work\\b)\\p{L}+\\s+)?";
const END = "(?!\\p{L}|\\s+(?:manager|owner|friend|boss))";
const JOBS: [YoungJob, RegExp][] = [
  ["babysitting", /\b(?:baby-?\s?sit(?:ting|ter)?|baby-?\s?sat)\b|(?<![\p{L}])(?:cuid(?:o|ar|ando|é)\s+(?:a\s+)?(?:(?:(?:los|unos|dos|tres)\s+)?(?:niñ[oa]s|bebés?)|mis?\s+herman\p{L}+)|(?:soy|de)\s+niñer[oa])(?![\p{L}])/giu],
  ["newspapers", /\b(?:deliver(?:ing|ed|y of)?\s+(?:the\s+)?(?:(?:morning|sunday|daily|weekly|local)\s+)?(?:news)?papers?|(?:news)?paper\s+(?:route|delivery))\b|(?<![\p{L}])repart(?:o|ir|iendo|í)\s+(?:los\s+)?periódicos\b/giu],
  ["acting", /\b(?:act(?:ing|ed)?|perform(?:ing|ed)?)\s+(?:in|on)\s+(?:(?:a|an|the|my|some)\s+)?(?:tv\s+|television\s+|local\s+|school\s+)?(?:commercials?|movies?|films?|tv|shows?|plays?|series|theat(?:er|re)|musicals?)\b|(?<![\p{L}])act(?:úo|uar|uando|ué)\s+en\s+(?:(?:un|una|el|la)\s+)?(?:comercial(?:es)?|anuncios?|películas?|serie|obra|teatro|tele(?:visión)?)(?![\p{L}])/giu],
  ["parents", new RegExp([
    // "at my parents' (pizza) restaurant". Only "my": "his mom's store" is someone else's.
    `\\b(?:at|in|for)\\s+(?:my|our)\\s+(?:(?:mom|mum|dad)\\s+and\\s+)?${PARENT}(?:['’]s|s['’]?)\\s+(?:${KIND_OF_PLACE}(?:${PLACE})|(?!work\\b)\\p{L}+\\s+place)${END}`,
    // "I help my parents at their restaurant"
    `\\b(?:help|helping|work(?:ing)?\\s+(?:for|with))\\s+(?:out\\s+)?my\\s+${PARENT}s?\\s+(?:out\\s+)?(?:at|in)\\s+(?:their|her|his)\\s+${KIND_OF_PLACE}(?:${PLACE})${END}`,
    // "My parents own a restaurant and I help there"
    `(?<=^|[.!?]\\s*)My\\s+${PARENT}s?\\s+owns?\\s+(?:a|an|the)\\s+${KIND_OF_PLACE}(?:${PLACE})\\s*,?\\s+(?:and|where|so)\\s+I\\s+(?:help|work)(?:\\s+out)?(?:\\s+there)?(?=\\s*(?:[.!?,]|$|on\\b|after\\b))`,
    `(?<![\\p{L}])(?:en|para)\\s+(?:el|la|un|una)\\s+(?:${PLACE_ES})\\s+de\\s+mis?\\s+${PARENTS_ES}(?![\\p{L}])`,
    `(?<![\\p{L}])ayud(?:o|ar|ando)\\s+a\\s+mis?\\s+${PARENTS_ES}\\s+en\\s+su\\s+(?:propi[oa]\\s+)?(?:${PLACE_ES})(?![\\p{L}])`,
  ].join("|"), "giu")],
  ["farm", /(?<!-)\b(?:(?:on|at|for)\s+(?:(?:a|an|the|my|our|\p{L}+['’]s)\s+){0,2}(?:\p{L}+\s+)?(?:farm|ranch|orchard)|farm\s*(?:work|hand|ing)|pick(?:ing|ed)?\s+(?:\p{L}*berries|apples|fruit|cherries|vegetables|tomatoes|corn|crops))\b(?!-to-|\s+to\s+table|\s+(?:stand|store|shop|market))|(?<![\p{L}])(?:en|para)\s+(?:un|una|el|la)\s+(?:granja|rancho|huerto|huerta|campo)(?![\p{L}]|\s+de(?:portivo)?\b)|(?<![\p{L}])(?:cosech|pisc)(?:o|ar|ando)\s+(?:la\s+|las\s+|los\s+)?(?:fresas|fruta|manzanas|uvas|verduras|tomates|maíz)(?![\p{L}])/giu],
];

/** The reader's short form of the same thing ("work at mom's shop", "la tienda de sus papás"). Trusted only when the story itself shows the parents' business. */
const PARENTS_SHORT = new RegExp(`\\b${PARENT}(?:['’]s|s['’]?)\\s+${KIND_OF_PLACE}(?:${PLACE})${END}|(?<![\\p{L}])(?:${PLACE_ES})\\s+de\\s+(?:[mst]us?\\s+|mis?\\s+|los\\s+)?${PARENTS_ES}(?![\\p{L}])`, "giu");

/** Where the words about one job start: after a full stop, a comma or a joining word. */
const CLAUSE = /[.!?;,\n]|(?<![\p{L}])(?:and|but|so|while|because|y|pero|mientras|porque)(?![\p{L}])/giu;
/** "I don't babysit", "I was babysitting", "no cuido niños": not a job the teen has now. */
const NOT = /\b(?:don['’]?t|do not|didn['’]?t|never|not|no longer|stopped|quit|can['’]?t|cannot|won['’]?t|was|were)\b|(?<![\p{L}])(?:no|nunca|dejé)(?![\p{L}])/iu;
/** Someone else is doing it: "my sister is babysitting". Looked for after the last "I" or "me" ("my mom lets me help at…" is the teen). */
const SOMEONE = /\b(?:he|she|they|we|friends?|sisters?|brothers?|siblings?|cousins?|mom|mum|mother|dad|father|parents?|aunt|uncle|grand\p{L}+|boss|girl|boy|guy)\b|(?<![\p{L}])(?:él|ella|ellos|herman[oa]s?|prim[oa]s?|amig[oa]s?|mamá|papá|tí[oa])(?![\p{L}])|(?:^|\s)\p{L}+\s+(?:is|are)\s+(?:\p{L}+\s+)?$/iu;
const LIVES = /\b(?:live|lives|living|stay|staying|grew up)\s+$|(?<![\p{L}])viv[oe]\s+$/iu;
/** A job that ended, anywhere in the story: too easy to mix up with the new one. */
const ENDED = /\b(?:used to|any\s?more|no longer|stopped|quit|fired|laid off|last (?:year|summer|month|fall|winter|spring))\b|(?<![\p{L}])(?:ya no|antes(?!\s+de)|dejé|solía|(?:año|verano) pasado)(?![\p{L}])/iu;

/** After "at", "for" or "in": people, homes, times and pay are not another workplace. "◆" is where an allowed job stood. */
const FINE = "◆|neighbou?r|famil|home\\b|house\\b|houses\\b|kids?\\b|child\\b|children\\b|baby\\b|babies\\b|toddler|cousin|sister|brother|aunt|uncle\\b(?!['’]s)|grand|friend\\b(?!['’]s)|friends\\b|morning|afternoon|evening|night|weekend|week\\b|day\\b|summer|winter|spring|fall\\b|hour|few|couple|lot\\b|while|month|year|school\\s+year|past|last|neighborhood|building\\b|block\\b|street\\b|apartment|living|whole|same|age\\b";
const FINE_BARE = `${FINE}|a\\b|an\\b|the\\b|my\\b|our\\b|this\\b|some\\b|\\d|one\\b|two\\b|three\\b|four\\b|five\\b|six\\b|seven\\b|eight\\b|nine\\b|ten\\b|her\\b|him\\b|them\\b|people\\b|other\\s+famil|money\\b|cash\\b|pay\\b|fun\\b|free\\b|about\\b|around\\b|almost\\b|over\\b|more\\b|less\\b|only\\b|just\\b|least\\b|most\\b|(?:mon|tues|wednes|thurs|fri|satur|sun)days?\\b`;
const OTHER_JOB: RegExp[] = [
  new RegExp(`\\b(?:at|for|in)\\s+(?:a|an|the|my|our|this|another|some)\\s+(?:(?:other|local|big|small|new)\\s+)?(?!${FINE})\\p{L}`, "iu"),
  new RegExp(`\\b(?:at|for)\\s+(?!${FINE_BARE})\\p{L}`, "iu"),
  new RegExp(`\\b(?:${PLACE}|office|supermarket|grocery|groceries|mall|rink|pool|warehouse|factory|plant|car\\s*wash|day\\s*care|daycare|hotel|gym|pizz\\p{L}+|second job|other job|also work)\\b`, "iu"),
  new RegExp(`(?<![\\p{L}])(?:${PLACE_ES}|oficina|supermercado|almacén|fábrica|guardería|hotel|pista|lavado de (?:autos|carros)|otro trabajo|también trabajo)(?![\\p{L}])`, "iu"),
  /(?<![\p{L}])trabaj\p{L}*\s+(?:en|para)\s+(?!◆|mis?\s+(?:vecin|famil|ti[oa]|prim|herman)|la\s+(?:noche|tarde|mañana|casa)|casa|el\s+verano|verano|los\s+)\p{L}/iu,
  // A name after "at" or "for" is a workplace: "at Wendy's".
  /\b(?:at|for)\s+(?:the\s+)?(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?\b|I\b)\p{Lu}|(?<![\p{L}])(?:en|para)\s+(?:el\s+|la\s+)?\p{Lu}/u,
];
/** People with names are not workplaces: "◆ for the Smiths", "for Mrs. Lee", "at Jake's house". */
const PEOPLE = /◆\s+for\s+the\s+\p{Lu}\p{L}+s\b(?!['’]|\s+(?:\p{Lu}|&|and\s+\p{Lu}))|\bfor\s+(?:Mrs?|Ms|Miss)\.?\s+\p{Lu}\p{L}+(?!['’])|\bat\s+\p{Lu}\p{L}+['’]s\s+(?:house|home|place|apartment)\b/gu;

/** Shop work or odd jobs: a chore at the parents' store, but a sign of another job next to babysitting. */
const OTHER_WORK = /\b(?:cashier|register|customers?|(?:mow|scoop|bagg?|clean|wash|sell|stock|buss?|serv|cook|rak|shovel|paint|pack|load|unload|sweep|mopp?|landscap)(?:e|s|es|ing|ed)?)\b|\bdeliver\p{L}*\s+(?:pizza|food|flyers|packages)|(?<![\p{L}])(?:cajer[oa]|clientes?|(?:limpi|vend|lav|cocin|sirv|cort|empac|pint)(?:o|ar|er|ir|ando|iendo))(?![\p{L}])/iu;

/** The allowed job, or null when the story shows another job, a job this list doesn't know, or none. */
export function youngJob(read: Pick<StoryRead, "tasks" | "other_tasks">, story = ""): YoungJob | null {
  if (ENDED.test(story)) return null;
  const strip = (text: string): { left: string; kinds: YoungJob[] } => {
    const kinds: YoungJob[] = [];
    const left = JOBS.reduce((now, [job, re]) => now.replace(re, (hit: string, ...rest: unknown[]) => {
      const at = rest.find((x): x is number => typeof x === "number") as number;
      const clause = now.slice(0, at).split(CLAUSE).at(-1) ?? "";
      const doer = clause.split(/\b(?:I|me)\b/).at(-1) ?? "";
      if (NOT.test(clause) || SOMEONE.test(doer)) return hit;
      if (job === "farm" && (LIVES.test(clause) || /\b(?:Farm|Ranch|Orchard)\b/.test(hit))) return hit;
      kinds.push(job);
      return " ◆ ";
    }), text);
    return { left: left.replace(PEOPLE, " ◆ "), kinds };
  };
  const told = strip(story);
  const items = read.other_tasks.map((x) => strip(told.kinds.includes("parents") ? x.replace(PARENTS_SHORT, " ◆ ") : x));
  // The story decides. The reader's own short words count only when there is no story to look at.
  const kinds = new Set(story.trim() ? told.kinds : items.flatMap((x) => x.kinds));
  if (!kinds.size) return null;
  if ([told, ...items].some((x) => OTHER_JOB.some((re) => re.test(x.left)))) return null;
  // At the parents' business or on a farm the chores can be anything. For the other three, extra work means there may be another job.
  const chores = kinds.has("parents") || kinds.has("farm");
  if (!chores && (read.tasks.length > 0 || items.some((x) => !x.kinds.length) || OTHER_WORK.test(told.left))) return null;
  // The parents' exception doesn't cover factory, mining or dangerous work.
  if (kinds.has("parents") && /\b(?:factory|manufactur\w*|mine|mining|construction|roofing|demolition|sawmill)\b|fábrica|construcción/iu.test(`${story} ${read.other_tasks.join(" ")}`)) return null;
  return kinds.has("farm") ? "farm" : [...kinds][0];
}

export const YOUNG_JOB_WORDS: Record<Exclude<YoungJob, "farm">, { en: string; es: string }> = {
  babysitting: { en: "babysitting", es: "cuidar niños" },
  newspapers: { en: "delivering newspapers", es: "repartir periódicos" },
  acting: { en: "acting", es: "actuar" },
  parents: { en: "working in your parents' own business", es: "trabajar en el negocio de tus padres" },
};
