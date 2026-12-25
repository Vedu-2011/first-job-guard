/**
 * 13 or younger: is the job in the story one the federal age rule leaves out (babysitting, delivering newspapers, acting, the parents'
 * own business), or farm work, where only some of it is? Read from the story's own words. Careful on purpose: a wrong "left out" is worse
 * than a missed one, so someone else's job, a job that ended, any sign of another job, or words this list doesn't know all give null, and
 * the normal "most jobs aren't allowed yet" note (which lists the exceptions) stays.
 */
import type { StoryRead } from "./schema";

export type YoungJob = "babysitting" | "newspapers" | "acting" | "parents" | "farm";

/** No "office", "company" or "work": those are often the parent's employer, not the parents' own business. */
const PLACE = "store|shop|stand|salon|business|restaurant|cafe|café|bakery|deli|diner|market|garage|food truck";
const PLACE_ES = "tienda|negocio|restaurante|panadería|taller|puesto|cafetería|taquería|salón|mercado";
const PARENT = "(?:mom|mum|mother|dad|father|parent)";
const PARENTS_ES = "(?:pap[áa]s?|padres?|mam[áa]|madre)";
/** Only known kinds of shop go between: "my moms sisters store" and "my mom's favorite restaurant" are someone else's. */
const FOOD = "pizza|taco|burger|sandwich|coffee|ice cream|bbq|donut";
const KIND_OF_PLACE = `(?:own\\s+)?(?:(?:small|little|family|${FOOD}|food|auto|car|bike|repair|grocery|corner|convenience|clothing|clothes|flower|barber|hair|nail|gift|book|hardware|pet|furniture|candy|thrift)\\s+){0,2}`;
const JOBS: [YoungJob, RegExp][] = [
  ["babysitting", /\b(?:baby-?\s?sit(?:ting(?:\s+job)?|ter)?|baby-?\s?sat)\b|(?<![\p{L}])(?:cuid(?:o|ar|ando|é)\s+(?:a\s+)?(?:(?:(?:los|unos|dos|tres)\s+)?(?:niñ[oa]s|bebés?)|mis?\s+herman\p{L}+)|(?:soy|de)\s+niñer[oa])(?![\p{L}])/giu],
  ["newspapers", /\b(?:deliver(?:ing|ed|y of)?\s+(?:the\s+)?(?:(?:morning|sunday|daily|weekly|local)\s+)?(?:news)?papers?|(?:news)?paper\s+(?:route|delivery))\b|(?<![\p{L}])repart(?:o|ir|iendo|í)\s+(?:los\s+)?periódicos\b/giu],
  ["acting", /\b(?:act(?:ing|ed)?|perform(?:ing|ed)?)\s+(?:in|on)\s+(?:(?:a|an|the|my|some)\s+)?(?:tv\s+|television\s+|local\s+|school\s+)?(?:commercials?|movies?|films?|tv|shows?|plays?|series|theat(?:er|re)|musicals?)\b|(?<![\p{L}])act(?:úo|uar|uando|ué)\s+en\s+(?:(?:un|una|el|la)\s+)?(?:comercial(?:es)?|anuncios?|películas?|serie|obra|teatro|tele(?:visión)?)(?![\p{L}])/giu],
  ["parents", new RegExp([
    // "at my parents' (pizza) restaurant". Only "my": "his mom's store" is someone else's.
    `\\b(?:at|in|for)\\s+(?:my|our)\\s+(?:(?:mom|mum|dad)\\s+and\\s+)?${PARENT}(?:['’]s|s['’]?)\\s+(?:${KIND_OF_PLACE}(?:${PLACE})|(?:${FOOD})\\s+place)\\b`,
    // "I help my parents at their restaurant"
    `\\b(?:help|helping|work(?:ing)?\\s+(?:for|with))\\s+(?:out\\s+)?my\\s+${PARENT}s?\\s+(?:out\\s+)?(?:at|in)\\s+(?:their|her|his)\\s+${KIND_OF_PLACE}(?:${PLACE})\\b`,
    // "My parents own a restaurant and I help there"
    `(?<=^|[.!?]\\s*)My\\s+${PARENT}s?\\s+owns?\\s+(?:a|an|the)\\s+${KIND_OF_PLACE}(?:${PLACE})\\s*,?\\s+(?:and|where|so)\\s+I\\s+(?:help|work)(?:\\s+out)?(?:\\s+there)?(?=\\s*(?:[.!?,]|$|on\\b|after\\b))`,
    `(?<![\\p{L}])(?:en|para)\\s+(?:el|la|un|una)\\s+(?:${PLACE_ES})\\s+de\\s+mis?\\s+${PARENTS_ES}(?![\\p{L}])`,
    `(?<![\\p{L}])ayud(?:o|ar|ando)\\s+a\\s+mis?\\s+${PARENTS_ES}\\s+en\\s+su\\s+(?:propi[oa]\\s+)?(?:${PLACE_ES})(?![\\p{L}])`,
  ].join("|"), "giu")],
  ["farm", /(?<!-)\b(?:(?:on|at|for)\s+(?:(?:a|an|the|my|our|\p{L}+['’]s)\s+){0,2}(?:\p{L}+\s+)?(?:farm|ranch|orchard)|farm\s*(?:work|hand|ing)|pick(?:ing|ed)?\s+(?:\p{L}*berries|apples|fruit|cherries|vegetables|tomatoes|corn|crops))\b(?!-to-|\s+to\s+table|\s+(?:stand|store|shop|market))|(?<![\p{L}])(?:en|para)\s+(?:un|una|el|la)\s+(?:granja|rancho|huerto|huerta|campo)(?![\p{L}]|\s+de(?:portivo)?\b)|(?<![\p{L}])(?:cosech|pisc)(?:o|ar|ando)\s+(?:la\s+|las\s+|los\s+)?(?:fresas|fruta|manzanas|uvas|verduras|tomates|maíz)(?![\p{L}])/giu],
];

/** Where the words about one job start: after a full stop, a comma or a joining word. */
const CLAUSE = /[.!?;,\n]|(?<![\p{L}])(?:and|but|so|while|because|y|pero|mientras|porque)(?![\p{L}])/giu;
/** "I don't babysit", "I was babysitting", "I want to work at…", "no cuido niños": not a job the teen has now. */
const NOT = /\b(?:want(?:s|ed)?|wish|hope|asked|applied|would|don['’]?t|do not|didn['’]?t|never|not|no longer|stopped|quit|can['’]?t|cannot|won['’]?t|was|were)\b|(?<![\p{L}])(?:no|nunca|dejé|quiero|quería|quisiera)(?![\p{L}])/iu;
/** Someone else is doing it: "my sister is babysitting". Looked for after the last "I" or "me" ("my mom lets me help at…" is the teen). */
const SOMEONE = /\b(?:he|she|they|we|friends?|sisters?|brothers?|siblings?|cousins?|mom|mum|mother|dad|father|parents?|aunt|uncle|grand\p{L}+|boss|girl|boy|guy)\b|(?<![\p{L}])(?:él|ella|ellos|herman[oa]s?|prim[oa]s?|amig[oa]s?|mamá|papá|tí[oa])(?![\p{L}])|(?:^|\s)\p{L}+\s+(?:is|are)\s+(?:\p{L}+\s+)?$/iu;
/** "I'm a babysitter", "I work as a babysitter". Not "I have a babysitter": that teen is the one being looked after. */
const IS_SITTER = /\b(?:i['’]?m|i\s+am|as|be|being)\s+(?:(?:a|the|my|our)\s+)?(?:\p{L}+(?:['’]s)?\s+)?$/iu;
const LIVES = /\b(?:live|lives|living|stay|staying|grew up)\s+$|(?<![\p{L}])viv[oe]\s+$/iu;
/** At a shop or a farm the teen has to be the one working: "I…", "lets me…", "work at…", "ayudo en…". Not "Emma works at…". */
const TEEN = /\b(?:i|im|me)\b|^\s*(?:also\s+)?(?:work|help|pick|working|helping|picking)\b|(?<![\p{L}])(?:yo|trabajo|ayudo|atiendo|limpio|lavo|vendo|cocino|sirvo|acomodo|barro|empaco|cosecho|pisco|recojo|trabajar|ayudar)(?![\p{L}])/iu;
/** A job that ended, anywhere in the story: too easy to mix up with the new one. */
const ENDED = /\b(?:used to|any\s?more|no longer|stopped|quit|fired|laid off|last (?:year|summer|month|fall|winter|spring)|until (?:last|january|february|march|april|may|june|july|august|september|october|november|december))\b|(?<![\p{L}])(?:ya no|antes(?!\s+de)|dejé|solía|(?:año|verano) pasado)(?![\p{L}])/iu;

/**
 * Every word around the allowed job must be on this list: age, days, times, pay, school, family, homes and questions. One word it doesn't
 * know ("tables", "guys", "depot", "manager", "gerente") may be another job or someone else's shop, so the age note stays.
 */
const SAFE = new Set((`
  i im ive id me my mine our we us you your it its is am are be been was were he she they him her them his their who that this these those there here
  a an the and or but so if because since when while then than as of to too also just only about around almost at in on for from by with without before after until till between up over under during through per each every
  one two three four five six seven eight nine ten twelve thirteen half couple few some many much more less most least lot lots bit all both other another any same whole no not
  am pm a.m p.m oclock noon midnight morning mornings afternoon afternoons evening evenings night nights tonight today yesterday tomorrow now day days week weeks weekend weekends weekday weekdays month months year years hour hours hr hrs minute minutes min time times
  monday tuesday wednesday thursday friday saturday sunday mondays tuesdays wednesdays thursdays fridays saturdays sundays mon tue tues wed thu thurs fri sat sun
  january february march april may june july august september october november december summer winter spring fall autumn break vacation holiday holidays christmas
  sometimes usually always often once twice late early long last next
  have has had do does did dont didnt can cant could should will get gets got go goes going start starts started finish finished end ends ended done stay know think like love need make makes making earn let lets
  pay pays paid money cash dollars bucks free fun tips
  ok okay legal illegal allowed law laws rule rules right wrong fine bad old enough young age aged turned turning permit parent parents mom moms mum mums dad dads mother mothers father fathers
  school homework class grade middle student older younger mayor menor
  kid kids child children baby babies toddler toddlers twins boy boys girl girls brother brothers sister sisters sibling siblings cousin cousins niece nephew nieces nephews aunt aunts uncle uncles grandma grandmas grandpa family families friend friends neighbor neighbors neighbour neighbours
  home house houses apartment building block street neighborhood living room little big
  yo mi mis me tu tus su sus él ella ellos el la los las lo un una unos unas y o e u pero si sí que qué porque como cómo cuando cuándo cuánto cuántas mientras de del al a en por para con sin sobre entre hasta desde antes después durante cada todos todas todo más menos muy también solo sólo casi unas no
  uno dos tres cuatro cinco seis siete ocho nueve diez doce trece media medio
  tengo tiene soy es son está están estoy hay voy va empiezo termino salgo entro puedo puede debo gano paga pagan pagó dan da gusta
  años año edad día días semana semanas mes meses hora horas mañana mañanas tarde tardes noche noches fin fines hoy ayer
  lunes martes miércoles jueves viernes sábado sábados domingo domingos enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre verano invierno primavera otoño vacaciones navidad
  escuela clases clase tarea grado dólares dinero efectivo gratis legal ilegal permitido ley leyes regla reglas bien mal permiso
  mamá papá mama papa mamás papás papas padres padre madre hermano hermana hermanos hermanas hermanito hermanita primo prima primos primas tío tía tíos tías abuela abuelo familia familias vecino vecina vecinos vecinas amigo amiga amigos amigas niño niña niños niñas bebé bebés
  casa casas edificio calle barrio apartamento pequeño pequeños pequeña pequeñas`).split(/\s+/).filter(Boolean));
const WORDS = /[\p{L}]+(?:['’.][\p{L}]+)*/gu;
const isSafe = (text: string) => [...text.matchAll(WORDS)].every(([w]) => {
  const x = w.toLowerCase().replaceAll("’", "'");
  return SAFE.has(x) || SAFE.has(x.replace(/'s$/, "")) || SAFE.has(x.replaceAll("'", ""));
});
/** "at school", or a name after "at" or "for", is a workplace: "at Wendy's". */
const AT_NAME = /◆\s+in\s+school\b|\bat\s+(?:an(?!\s+apartment)|big)\b|\b(?:at|for)\s+(?:(?:a|the|my|our)\s+)?(?:\p{L}+\s+)?school\b|\bin\s+(?:a|the|my|our)\s+(?:\p{L}+\s+)?school\b|(?<![\p{L}])(?<!est(?:oy|é)\s+)en\s+(?:una|mi|la)\s+escuela\b|\b(?:at|for|in)\s+the\s+y\b|\bat\s+(?:a\s+)?7[-\s]?11\b|\b(?:at|for)\s+(?:the\s+)?(?!(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)days?\b|I\b)\p{Lu}|(?<![\p{L}])(?:en|para)\s+(?:el\s+|la\s+)?\p{Lu}/u;
/** People with names are not workplaces: "◆ for the Smiths", "for Mrs. Lee", "at Jake's house". */
const PEOPLE = /◆\s+for\s+the\s+\p{Lu}\p{L}+s\b(?!['’]|\s+(?:\p{Lu}|&|and\s+\p{Lu}))|\bfor\s+(?:Mrs?|Ms|Miss)\.?\s+\p{Lu}\p{L}+(?!['’])|\bat\s+\p{Lu}\p{L}+['’]s\s+(?:house|home|place|apartment)\b/gu;
/** "I have a job babysitting", "trabajo cuidando niños": fine in the words that lead up to the allowed job, nowhere else. */
const WORK_WORDS = /\b(?:job|work|working|a|as)\b|(?<![\p{L}])(?:trabajo|trabajar|trabajando|ayudo|ayudar)(?![\p{L}])/giu;

/** What teens do at a family shop or farm. Only these words, and the safe ones, may lead up to "at my mom's store": "I work in a nail salon" may not. */
const CHORES = new Set((`
  stock stocking shelf shelves wash washing dish dishes clean cleaning wipe wiping table tables bus busing sweep sweeping mop mopping floor floors kitchen counter trash run running cash register cashier take taking orders
  serve serving server waiter waitress host hostess greet greeting seat seating food drink drinks customer customers box boxes bag bags bagging pack packing unpack unpacking fold folding clothes cook cooking bake baking answer answering phone phones
  help helping helped out set setting sell selling put car cars feed feeding animals chickens cows horses goats eggs water watering plants weeds
  lavo lavar limpio limpiar barro barrer trapeo trapear acomodo acomodar atiendo atender sirvo servir cocino cocinar vendo vender cobro cobrar empaco empacar doblo doblar contesto recojo recoger riego alimento ayudando platos trastes mesa mesas piso pisos
  estantes caja cajas bolsas clientes comida bebidas ropa teléfono cocina mesero mesera cajero cajera animales gallinas vacas huevos plantas`).split(/\s+/).filter(Boolean));
const HOMES = /(?<![\p{L}])(?:houses?|homes?|apartments?|buildings?|blocks?|streets?|neighborhood|casas?|edificios?|calles?|barrio|apartamentos?)(?![\p{L}])/iu;
const DAY = /^(?:(?:mon|tues|wednes|thurs|fri|satur|sun|week)days?|mon|tues?|wed|thu(?:rs)?|fri|sat|sun|weekends?|days?|lunes|martes|miércoles|jueves|viernes|sábados?|domingos?|semanas?|días?)$/i;
const DAY_PART = /^(?:mornings?|afternoons?|evenings?|nights?|mañanas?|tardes?|noches?)$/i;
/** Words inside one mention of days: "Monday to Friday", "every day of the week", "tres días a la semana". */
const DAY_LINK = /^(?:to|through|thru|till|until|of|a|the|per|in|on|every|each|al?|de|del|la|las|los|el|en|por|hasta|week|am|pm)$/i;
/** "3 hours a day" is how long, not when. */
const HOURS_A_DAY = /(?<![\p{L}])(?:hours?|hrs?|horas?)\s+(?:an?|per|each|every|al?|por|cada)\s+(?:la\s+)?(?:day|week|día|semana)(?![\p{L}])/giu;
/** Two separate mentions of days, or of times of day, in one clause. "Saturday mornings" and "Monday to Friday" are one mention. */
function twoTimes(text: string): boolean {
  const seen = [0, 0];
  let open = [false, false];
  for (const [w] of text.replace(HOURS_A_DAY, " ").matchAll(/[\p{L}]+(?:['’.][\p{L}]+)*|◆/gu)) {
    const kind = DAY.test(w) ? 0 : DAY_PART.test(w) ? 1 : -1;
    if (kind >= 0) {
      if (!open[kind]) seen[kind]++;
      open[kind] = true;
    } else if (!DAY_LINK.test(w)) open = [false, false];
  }
  return seen.some((n) => n > 1);
}
/** "I sell clothes some days … help at my mom's store Saturdays": a chore with its own day, and another day for the shop, is probably its own job. */
function choreThenDay(text: string): boolean {
  const first = [...text.matchAll(WORDS)].find(([w]) => CHORES.has(w.toLowerCase()) && !/^(?:help|helping|helped|out|ayudando)$/i.test(w));
  return first !== undefined && twoTimes(text.slice(first.index));
}
const isChores = (text: string) => !HOMES.test(text) && (text.match(/(?<![\p{L}])i(?!['’\p{L}])/giu) ?? []).length < 2
  && [...text.matchAll(WORDS)].every(([w]) => CHORES.has(w.toLowerCase()) || isSafe(w));
/** Words that may join two jobs: "I mow lawns then help at…". Each side is checked by itself. "After school" and "before 5" join nothing. */
const JOIN = /[&/+]|(?<![\p{L}])(?:then|or|also|o|u|también|(?:after|before)(?!\s+(?:school|class)|\s+\d)|when|plus|e|luego|después(?!\s+de\s+(?:la\s+escuela|clases?))|igual|cuando)(?![\p{L}])/giu;
const OTHERS = /(?<![\p{L}])(?:uncle|aunt|grandma|grandpa|brother|sister|sibling|cousin|niece|nephew|neighbou?r|friend|famil(?:y|ies)|ti[oa]|t[íi][oa]|abuel[oa]|herman[oa]|hermanit[oa]|prim[oa]|vecin[oa]|amig[oa]|familia)s?(?![\p{L}])/iu;
/** Working next to someone is no second job: "with my brother", "my cousin and I". */
const WITH = /(?<![\p{L}])(?:with|con)\s+(?:my|mis?)\s+(?:\p{L}+\s+)?\p{L}+(?!['’\p{L}])/giu;
const AND_I = /(?<=^|[.!?]\s*)my\s+(?:\p{L}+\s+)?\p{L}+\s+and\s+(?=I\b)/giu;
/** "Saturdays and Sundays", "after school and on weekends", "los sábados y domingos": one list, so it stays in one piece. */
const WHEN = "(?:(?:mon|tues|wednes|thurs|fri|satur|sun|week)days?|mon|tues?|wed|thu(?:rs)?|fri|sat|sun|weekends?|mornings?|afternoons?|evenings?|nights?|school|lunes|martes|miércoles|jueves|viernes|sábados?|domingos?|mañanas?|tardes?|noches?|escuela|fin(?:es)?\\s+de\\s+semana)";
const DAY_LIST = new RegExp(`(?<![\\p{L}])(${WHEN})(?:\\s*,\\s*(?:and|or|y|o)\\s+(?=${WHEN}(?![\\p{L}]))|(?:\\s*,\\s*|\\s+(?:and|or|y|o)\\s+|\\s*&\\s*)(?=(?:(?:on|in|the|every|los|las|el|la|en|por)\\s+){0,2}${WHEN}(?![\\p{L}])))`, "giu");
/** Someone else's name next to the family shop. "With my uncle" is fine in the shop's own words, not in "…and with my uncle on Sundays". */
const otherPeople = (left: string) => left.replace(AND_I, " ").replace(DAY_LIST, "$1 to ").replace(/,\s*(?=(?:with|con)\s|\d+\s+(?:days?|días?)\s)/giu, " ").split(CLAUSE)
  .some((c) => OTHERS.test(c.includes("◆") && !twoTimes(c) ? c.replace(WITH, " ") : c));
/** "…at my uncle's": a place. Babysitting there is one job; anything else may be a second one. */
const AT_MY = /\bat\s+(?:my|our)\s+\p{L}+['’]?s['’]?(?![\p{L}'’])(?!\s+(?:house|home|place|apartment)\b)/iu;
const ONE_MORE = /(?<![\p{L}])(?:besides|in addition|aside from|apart from|as well as|además|aparte de)(?![\p{L}])/iu;

/** The allowed job, or null when the story shows another job, a job this list doesn't know, or none. */
export function youngJob(read: Pick<StoryRead, "tasks" | "other_tasks">, story = ""): YoungJob | null {
  // The story decides. The reader's own short words count only when there is no story to look at.
  const text = story.trim() ? story : read.other_tasks.join(". ");
  if (ENDED.test(text) || ONE_MORE.test(text)) return null;
  const kinds = new Set<YoungJob>();
  const left = JOBS.reduce((now, [job, re]) => now.replace(re, (hit: string, ...rest: unknown[]) => {
    const at = rest.find((x): x is number => typeof x === "number") as number;
    const clause = now.slice(0, at).split(CLAUSE).at(-1) ?? "";
    const doer = clause.split(/\b(?:i|me)\b/i).at(-1) ?? "";
    if (NOT.test(clause) || SOMEONE.test(doer) || (/ter$/i.test(hit) && !IS_SITTER.test(clause))) return hit;
    if (job === "farm" && (LIVES.test(clause) || /\b(?:Farm|Ranch|Orchard)\b/.test(hit))) return hit;
    if ((job === "farm" || job === "parents") && !TEEN.test(clause + hit)) return hit;
    kinds.add(job);
    return " ◆ ";
  }), text).replace(PEOPLE, " ◆ ");
  if (!kinds.size || AT_NAME.test(left)) return null;
  // At the parents' business or on a farm, the usual chores may come first ("I wash dishes ◆"), but not another place ("I work at a diner ◆").
  const chores = kinds.has("parents") || kinds.has("farm");
  // "…and at my uncle's", "y a mi tío los domingos": any other person's name for a place next to the family shop may be a second job.
  if (chores && otherPeople(left)) return null;
  for (const clause of left.split(CLAUSE).flatMap((c) => c.split(JOIN))) {
    const cut = clause.lastIndexOf("◆");
    const places = clause.match(new RegExp(AT_MY.source, "giu"))?.length ?? 0;
    if (places > 1 || (places && !(cut >= 0 && kinds.size === 1 && kinds.has("babysitting")))) return null;
    if (chores && choreThenDay(clause)) return null;
    const before = cut < 0 ? "" : clause.slice(0, cut).replace(WORK_WORDS, " ");
    if (!isSafe(clause.slice(cut + 1))) return null;
    if (!(chores ? isChores(before) && !/\b(?:at|for)\b|(?<![\p{L}])(?:en|para)(?![\p{L}])/iu.test(before) : isSafe(before))) return null;
  }
  // Next to babysitting, papers or acting, any extra work the reader saw may be another job.
  const known = (x: string) => JOBS.some(([, re]) => new RegExp(re.source, re.flags.replace("g", "")).test(x));
  if (!chores && (read.tasks.length > 0 || !read.other_tasks.every(known))) return null;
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
