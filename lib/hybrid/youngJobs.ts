/**
 * 13 or younger: is the job in the story one the federal age rule leaves out (babysitting, delivering newspapers, acting, the parents'
 * own business), or farm work, where only some of it is? Read from the story's own words. Careful on purpose: any sign of another job,
 * or words this list doesn't know, and the answer is null, so the normal "most jobs aren't allowed yet" note stays.
 */
import type { StoryRead } from "./schema";

export type YoungJob = "babysitting" | "newspapers" | "acting" | "parents" | "farm";

const PLACE = "store|shop|stand|salon|business|restaurant|cafe|café|bakery|deli|diner|market|garage|office|company|food truck";
const PLACE_ES = "tienda|negocio|restaurante|panadería|taller|puesto|oficina|cafetería|taquería|salón|empresa|mercado";
const PARENT = "(?:mom|mum|mother|dad|father|parent)";
const JOBS: [YoungJob, RegExp][] = [
  ["babysitting", /\b(?:baby-?\s?sit(?:s|ting|ter)?|baby-?\s?sat)\b|\bcuid(?:o|a|ar|ando|é|aba)\s+(?:a\s+)?(?:(?:los|unos|dos|tres)\s+)?(?:niñ[oa]s|bebés?)(?![\p{L}])/giu],
  ["newspapers", /\b(?:deliver(?:s|ing|ed|y of)?\s+(?:the\s+)?(?:morning\s+)?(?:news)?papers?|(?:news)?paper\s+(?:route|delivery))\b|\brepart(?:o|e|ir|iendo|í|ía)\s+(?:los\s+)?periódicos\b/giu],
  ["acting", /\b(?:act(?:s|ing|ed)?|perform(?:s|ing|ed)?)\s+(?:in|on)\s+(?:(?:a|an|the|my|some)\s+)?(?:tv\s+|television\s+|local\s+|school\s+)?(?:commercials?|movies?|films?|tv|shows?|plays?|series|theat(?:er|re)|musicals?)\b|\bact(?:úo|ua|uar|uando|ué)\s+en\s+(?:(?:un|una|el|la)\s+)?(?:comercial(?:es)?|anuncios?|películas?|serie|obra|teatro|tele(?:visión)?)(?![\p{L}])/giu],
  ["parents", new RegExp(`\\b(?:(?:my|his|her|their|the|our)\\s+)?${PARENT}(?:'s|’s|s'|s’)\\s+(?:own\\s+)?(?:(?!friend|boss|old|former)\\p{L}+\\s+)?(?:${PLACE})\\b|(?<![\\p{L}])(?:(?:el|la|un|una)\\s+)?(?:${PLACE_ES})\\s+de\\s+(?:mis?|sus?|tus?|los|la)\\s+(?:papás?|padres?|mamá|madre)(?![\\p{L}])`, "giu")],
  ["farm", /(?<!-)\b(?:(?:on|at|for)\s+(?:(?:a|an|the|my|our|\p{L}+'s)\s+){0,2}(?:\p{L}+\s+)?(?:farm|ranch|orchard)|farm\s*(?:work|hand|ing)|pick(?:ing|ed|s)?\s+(?:\p{L}*berries|apples|fruit|cherries|vegetables|tomatoes|corn|crops))\b(?!-to-|\s+to\s+table|\s+(?:stand|store|shop|market))|(?<![\p{L}])(?:en|para)\s+(?:un|una|el|la)\s+(?:granja|rancho|huerto|huerta)(?![\p{L}])|(?<![\p{L}])(?:cosech|pisc)(?:o|a|ar|ando)\s+(?:la\s+|las\s+|los\s+)?(?:fresas|fruta|manzanas|uvas|verduras|tomates|maíz)(?![\p{L}])/giu],
];

/** "I don't babysit", "never babysit", "no cuido niños": that job is not the one in the story. */
const NOT = /(?:\b(?:don['’]?t|do not|never|not|no longer|stopped|quit|used to)|(?<![\p{L}])(?:no|nunca|ya no|dejé de))\s+(?:\p{L}+\s+)?$/iu;
/** After "at", "for" or "in": people, homes and times are not another workplace. "◆" is where an allowed job stood. */
const FINE = "◆|neighbou?r|famil|home\\b|house|kid|child|baby|toddler|cousin|sister|brother|aunt|uncle\\b(?!['’]s)|grand|friend\\b(?!['’]s)|morning|afternoon|evening|night|weekend|week\\b|day\\b|summer|winter|spring|fall\\b|hour|few|couple|lot\\b|while|month|year|past|last|neighborhood|living|whole|same|age\\b";
const OTHER_JOB: RegExp[] = [
  new RegExp(`\\b(?:at|for|in)\\s+(?:a|an|the|my|our|this|another|some)\\s+(?:(?:other|local|big|small|new)\\s+)?(?!${FINE})\\p{L}`, "iu"),
  new RegExp(`\\b(?:work|works|working|worked|job|shifts?|hired|help|helping)\\s+(?:\\p{L}+\\s+)?(?:at|for)\\s+(?!${FINE}|a\\b|an\\b|the\\b|my\\b|our\\b|this\\b|some\\b|\\d)\\p{L}`, "iu"),
  new RegExp(`\\b(?:${PLACE}|supermarket|grocery|mall|rink|pool|warehouse|factory|plant|car\\s*wash|day\\s*care|daycare|hotel|gym|pizz\\p{L}+|second job|other job|also work)\\b`, "iu"),
  new RegExp(`(?<![\\p{L}])(?:${PLACE_ES}|supermercado|almacén|fábrica|guardería|hotel|pista|lavado de (?:autos|carros)|otro trabajo|también trabajo)(?![\\p{L}])`, "iu"),
  /(?<![\p{L}])trabaj\p{L}*\s+(?:en|para)\s+(?!◆|mis?\s+(?:vecin|famil|ti[oa]|prim|herman)|la\s+(?:noche|tarde|mañana|casa)|casa|el\s+verano|verano|los\s+)\p{L}/iu,
];

/** Shop work: a chore at the parents' store, but a sign of another job next to babysitting. */
const SHOP_WORK = /\b(?:cashier|register|customers?)\b|(?<![\p{L}])(?:cajer[oa]|clientes?)(?![\p{L}])/iu;

/** The allowed job, or null when the story shows another job, a job this list doesn't know, or none. */
export function youngJob(read: Pick<StoryRead, "tasks" | "other_tasks">, story = ""): YoungJob | null {
  const kinds = new Set<YoungJob>();
  const strip = (text: string): string => JOBS.reduce((left, [job, re]) => left.replace(re, (hit: string, ...rest: unknown[]) => {
    const at = rest.find((x): x is number => typeof x === "number") as number;
    if (NOT.test(left.slice(0, at))) return hit;
    kinds.add(job);
    return " ◆ ";
  }), text);
  const left = strip(story);
  const items = read.other_tasks.map(strip);
  if (!kinds.size) return null;
  if ([left, ...items].some((x) => OTHER_JOB.some((re) => re.test(x)))) return null;
  // At the parents' business or on a farm the chores can be anything. For the other three, extra work means there may be another job.
  const chores = kinds.has("parents") || kinds.has("farm");
  if (!chores && (read.tasks.some((k) => k !== "cleaning") || items.some((x) => !x.includes("◆")) || SHOP_WORK.test(left))) return null;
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
