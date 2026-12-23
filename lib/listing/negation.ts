import type { Task } from "@/lib/schema";
import { tasksFromWords } from "@/lib/rules/taskWords";

/**
 * Finds the parts of a job ad that plainly say a task is NOT part of the job ("does not involve driving") or is only for adults
 * ("must be 18 to use the baler"), so a careful employer isn't flagged (job 090, judges' bug N1).
 *
 * It works from a list of words that ARE allowed in such a sentence, never from a list of exceptions: one word it doesn't know
 * ("no car needed to drive", "not in your first week", "never use the slicer with bare hands") and the task stays in and is checked.
 * And a task it does set aside is still shown to a teen as "can't tell", with a question for the employer. It is never a silent OK.
 */

export interface NegationRead {
  /** The text with the "not in this job" and "18+ only" parts blanked (same length, so positions still match). */
  text: string;
  /** Tasks the ad keeps for people 18 or older ("must be 18 to use the baler", "under 18 may not operate the slicer"). */
  adult_tasks: Task[];
  /** Tasks the ad says are not part of the job ("does not involve driving"). */
  ruled_out_tasks: Task[];
  /** The text with only the "must be 18 to <task>" parts blanked: used to read the age the JOB asks for. */
  ageText: string;
}

const words = (s: string) => new Set(s.trim().split(/\s+/));
/** Things a task phrase may be made of. Anything else ("highway", "operator", "daily", "crew") means: not a plain phrase, keep the task. */
const NOUNS = words(`
  a an any the our this that of on with or nor and either work job jobs duty duties task tasks use using operating operation running handling
  cleaning working machine machines machinery equipment tool tools power powered powerdriven commercial heavy
  driving forklift forklifts fork lift lifts truck trucks van vans vehicle vehicles car cars delivery deliveries
  roof roofs roofing demolition excavation trenching trench trenches slicer slicers slicing meat deli food bread cheese grinder grinders
  mixer mixers dough baler balers compactor compactors trash cardboard paper ladder ladders climbing scaffold scaffolds scaffolding
  saw saws chainsaw chainsaws band circular table fryer fryers grill grills frying grilling cooking baking oven ovens
  mower mowers mowing lawn riding crane cranes hoist hoists scissor boom logging mining freezer freezers cooler coolers walk-in walk in`);
const VERBS = words("operate use drive work handle clean touch run perform do climb load unload ride cook bake mow to be asked allowed permitted expected assigned required have");
const END = words("required needed involved included allowed permitted");
const BARE_VERBS = words("operate use drive work handle clean touch run perform do climb load unload ride cook bake mow");

const tokens = (s: string) => s.toLowerCase().replace(/[’]/g, "'").split(/[\s,/]+/).map((w) => w.replace(/^["'“”*-]+|["'“”*-]+$/g, "")).filter(Boolean);
const known = (w: string, verbs: boolean) => NOUNS.has(w) || (verbs && VERBS.has(w)) || (w.includes("-") && w.split("-").every((x) => NOUNS.has(x) || x === "driven"));

/** Words anywhere else in the sentence that make a plain "not" uncertain. */
const UNSURE = /\b(if|unless|until|till|except|without|only|just|while|when|whenever|during|before|after|alone|first|later|eventually|soon|once|yet|might|maybe|sometimes|occasional\w*|usually|often|mostly|mainly|primarily|always|preferred|plus|helpful|bonus|extra|optional|encouraged|desired|problem|worry|worries|train\w*|waive\w*|exceptions?|it\s+is|it['’]s|but\s+(?:may|can|could|will|it|you|helps?))\b|:\s*(?:yes|no)\b/i;
/** Younger people right after an "18 or older" line: the task may be open to them after all. */
const YOUNGER = /\b(?:minors?|teens?|teenagers?|younger|1[4-7])\b/i;
/** A next sentence that takes the "not" back ("You will run it.", "Except on weekends.", "After 30 days you will."). */
const TAKES_BACK = /^\s*(?:except|unless|until|but|after\s+\d+)\b|\b(?:will|can|may|must)\s+(?:\w+\s+){0,2}(?:it|them|one)\b|\b(?:waive\w*|exceptions?)\b|\b(?:minors?|teens?|teenagers?|1[4-7][- ]year[- ]olds?)\s+(?:can|may|will|are\s+(?:allowed|ok|okay))\b(?!\s+not)/i;
/** The one kind of "until / if / unless" that is clear: it names 18 (or older). */
const ADULT_TAIL = String.raw`\s*,?\s+(?:(?:until|unless)\s+(?:(?:you|they)\s+(?:turn|are)|you['’]re|they['’]re|(?:the\s+)?age(?:\s+of)?)|before(?:\s+(?:you\s+(?:turn|are)|(?:the\s+)?age(?:\s+of)?))?|if\s+(?:(?:you|they)\s+are|you['’]re|they['’]re)\s+(?:under|below|younger\s+than))\s+(?:at\s+least\s+)?(1[89]|2[01])(?:\s+years?(?:\s+old|\s+of\s+age)?|\s+or\s+older)?`;
const UNDER_ADULT = String.raw`(?:who\s+(?:are|is)\s+)?(?:under|below|younger\s+than)\s+(?:the\s+age\s+of\s+)?(1[89]|2[01])(?:\s+years?(?:\s+old|\s+of\s+age)?)?`;
const PEOPLE = String.raw`(?:(?:all|our)\s+)?(?:applicants?|employees?|workers?|people|persons?|staff|team\s+members?|crew\s+members?|associates?|teens?|students?|anyone|those|individuals?)`;
const MINORS = String.raw`(?:minors|a\s+minor|minor\s+employees|workers\s+who\s+are\s+minors)`;

const MODAL = String.raw`(?:(?:do|does|will|would|may|must|can|should|shall|is|are)\s+(?:not|never)|(?:do|does|wo|would|must|ca|should|is|are)n['’]?t|cannot)`;
const LINK = String.raw`(?:\s+(?:involve|include|require)|\s+(?:ever\s+)?(?:be\s+)?(?=[a-z]))`;
const SUBJECT = String.raw`(?:(?:this|the|our)\s+(?:job|role|position|work)|this|it|you|${MINORS}|${UNDER_ADULT}|${PEOPLE}(?:\s+${UNDER_ADULT})?)`;
/** Where a sentence part may begin: the start, or after a separator. */
const START = String.raw`(?:^|[.;:!?•()\n,–—|]|\s-)\s*(?:(?:and|but|so|please\s+note(?:\s+that)?|note(?:\s+that)?|also)[\s:,]+)?`;

const CUES: { re: RegExp; verbs: boolean }[] = [
  { re: new RegExp(`${START}(${SUBJECT})\\s+${MODAL}${LINK}`, "gi"), verbs: true },
  { re: new RegExp(`${START}(?:(?:there\\s+is|there['’]s|with|absolutely|strictly|has|involves|includes)\\s+)?no[^\\S\\n]+(?=[a-z])`, "gi"), verbs: false },
  { re: new RegExp(`${START}(no\\s*(?:one|body)\\s+${UNDER_ADULT})\\s+(?:may|can|will|is|should)\\s+`, "gi"), verbs: true },
];
/** "must be 18 to …", "18+ to …", "18 or older may …". */
const GATE = new RegExp(String.raw`(?:\b(?:must|need\s+to|needs\s+to|have\s+to|has\s+to)\s+be\s+(?:at\s+least\s+)?(\d{2})(?:\s*\+)?(?:\s*(?:years?(?:\s+of\s+age|\s+old)?))?(?:\s*(?:or|and)\s+(?:older|over|up))?|\b(\d{2})\s*(?:\+|(?:years?(?:\s+old)?\s+)?(?:or|and)\s+(?:older|over|up)))\s+(?:(?:in\s+order\s+)?to|may|can)\s+(?=\S)`, "gi");
const NOT_BEFORE = /\b(?:not|never|no|nobody|without|if|whether|who|why|unless|or|than|do\s+(?:i|you|we))\b|n['’]t\b/i;
/** After "must be 18 to", these verbs mean the whole job, not one task. */
const JOB_VERB = /^(?:apply|be\b|work(?!\s+(?:on|with)\b)|join|qualify|get|start|have|hold|fill|take|accept|do\s+th(?:is|e)\s+job|interview)/i;

const blank = (s: string, a: number, b: number) => s.slice(0, a) + s.slice(a, b).replace(/[^\n]/g, " ") + s.slice(b);
/** The rest of the sentence, without its end mark. */
const sentence = (s: string) => /^(?:[^.!?;•\n]|\.(?=\S))*/.exec(s)?.[0] ?? "";
const sentenceBefore = (s: string, at: number) => s.slice(Math.max(0, at - 200), at).split(/\n|[.;!?•](?=\s)/).pop() ?? "";

interface Phrase { end: number; tasks: Task[]; adult: boolean }

/**
 * The task phrase right after a cue: the longest part made only of known words, cut at a comma, "and" or "but".
 * null when a word doesn't belong there or the rest of the sentence makes the "not" uncertain.
 */
function phraseAfter(rest: string, verbs: boolean): Phrase | null {
  const full = sentence(rest);
  if (rest[full.length] === "?" || TAKES_BACK.test(sentence(rest.slice(full.length + 1)))) return null;
  const tail = new RegExp(`${ADULT_TAIL}\\s*$`, "i").exec(full);
  const body = tail ? full.slice(0, tail.index) : full;
  const cuts = [...body.matchAll(/,|\s(?:and|but|however|though|although|so|then)\b|\s[-–—|]\s|[():]/gi)].map((m) => m.index);
  for (const end of [body.length, ...cuts.reverse()]) {
    const part = body.slice(0, end);
    const left = body.slice(end);
    if (UNSURE.test(left)) return null;
    const ws = tokens(part);
    // "No driving required": the last word may close the phrase.
    if (!verbs && ws.length > 1 && END.has(ws[ws.length - 1])) ws.pop();
    if (!ws.length || !ws.every((w) => known(w, verbs))) continue;
    // After a comma or "and", a plain verb starts a new duty ("No driving, operate the slicer") unless an "or" list ties it to the "not".
    const orList = /(?:^|\s)n?or\s/i.test(part);
    const items = part.split(/,|\s(?:and|or|nor)\s/i).slice(1).map((x) => tokens(x)[0]);
    if (items.some((w) => w && BARE_VERBS.has(w)) && !(verbs && orList && !/\sand\s/i.test(part))) continue;
    // "No driving, forklifts" with no "or" could be a list of duties: only the first part counts.
    if (part.includes(",") && !orList) continue;
    const found = tasksFromWords(part);
    if (!found.length) continue;
    return { end, tasks: found, adult: tail !== null };
  }
  return null;
}

export function readNegation(input: string): NegationRead {
  let text = input;
  let ageText = input;
  const adult = new Set<Task>();
  const out = new Set<Task>();

  for (const m of input.matchAll(GATE)) {
    const age = Number(m[1] ?? m[2]);
    const from = m.index + m[0].length;
    const rest = input.slice(from, from + 240);
    if (age < 18 || age > 21 || JOB_VERB.test(rest) || NOT_BEFORE.test(sentenceBefore(input, m.index))) continue;
    // "… or have a parent's OK", "… or 16 with training": an exception, so it isn't only for adults.
    const p = /\bor\s+(?:\d|have|get|with|be)/i.test(sentence(rest)) || YOUNGER.test(sentence(rest)) ? null : phraseAfter(rest, true);
    if (!p) continue;
    p.tasks.forEach((k) => adult.add(k));
    text = blank(text, m.index, from + p.end);
    ageText = blank(ageText, m.index, from + p.end);
  }

  for (const { re, verbs } of CUES) {
    for (const m of input.matchAll(re)) {
      const from = m.index + m[0].length;
      const lead = m[0];
      if (/\b(?:if|unless|when|because|whether|why)\b/i.test(sentenceBefore(input, m.index + 1))) continue;
      const p = phraseAfter(input.slice(from, from + 240), verbs);
      if (!p) continue;
      const forAdults = p.adult || new RegExp(`${UNDER_ADULT}|\\b${MINORS}\\b`, "i").test(lead);
      p.tasks.forEach((k) => (forAdults ? adult : out).add(k));
      text = blank(text, from, from + p.end);
    }
  }

  // "Driving is not required", "Forklift use isn't part of this job": the task phrase must be the whole subject and end the thought.
  const POST = new RegExp(`${START}([a-z][a-z ’'-]{2,40}?)\\s+(?:(?:is|are|will\\s+be)\\s+not|(?:is|are)n['’]?t|not)\\s+(?:required|involved|needed|included|allowed|permitted|part\\s+of\\s+(?:this|the)\\s+(?:job|role|position))(?:\\s+(?:for|in)\\s+(?:this|the)\\s+(?:job|role|position))?(?=\\s*(?:[.;!,\\n]|$|\\sbut\\b|\\sand\\b))`, "gi");
  for (const m of input.matchAll(POST)) {
    const at = m.index + m[0].indexOf(m[1]);
    const rest = sentence(input.slice(m.index + m[0].length));
    if (UNSURE.test(rest) || TAKES_BACK.test(sentence(input.slice(m.index + m[0].length + rest.length + 1))) || !tokens(m[1]).every((w) => known(w, false))) continue;
    const found = tasksFromWords(m[1]);
    if (!found.length) continue;
    found.forEach((k) => out.add(k));
    text = blank(text, at, at + m[1].length);
  }

  // A task named anywhere else in the ad is still part of the job.
  const kept = new Set(tasksFromWords(text));
  const adult_tasks = [...adult].filter((k) => !kept.has(k));
  return { text, adult_tasks, ruled_out_tasks: [...out].filter((k) => !kept.has(k) && !adult.has(k)), ageText };
}
