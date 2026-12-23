import type { Task } from "@/lib/schema";
import { tasksFromWords } from "@/lib/rules/taskWords";

/**
 * Finds the parts of a job ad that say a task is NOT part of the job ("does not involve driving") or is only for adults
 * ("must be 18 to use the baler"), so a careful employer isn't flagged (job 090, judges' bug N1).
 * Narrow on purpose: when the words could mean anything else ("not only", "without training", "don't mind"), the task is
 * kept and still checked. Leaving a real task out would be worse than asking about one too many.
 */

export interface NegationRead {
  /** The text with the "not in this job" and "18+ only" parts blanked (same length, so positions still match). */
  text: string;
  /** Tasks the ad keeps for people 18 or older ("must be 18 to use the baler or drive"). */
  adult_tasks: Task[];
  /** The text with only the "must be 18 to <task>" parts blanked: used to read the age the JOB asks for. */
  ageText: string;
}

const MODAL = String.raw`(?:(?:do|does|will|would|may|must|can|should|shall|is|are)\s+(?:not|never)|(?:do|does|wo|would|must|ca|should|is|are)n['’]?t|cannot|never)`;
const VERB = String.raw`(?:involv\w*|includ\w*|requir\w*|need\w*|have|operat\w*|us(?:e|ing)|driv(?:e|ing)|work\w*|handl\w*|clean\w*|touch\w*|run(?:ning)?|perform\w*|do(?:ing)?|ask(?:ed)?|allowed|permitted|expected|assigned|climb\w*|load\w*|ride|cook\w*|bak\w*|mow\w*|a|an)`;
const NOT_CUE = String.raw`\b${MODAL}\s+(?:(?:ever|be|to|currently|also)\s+){0,2}(?=${VERB}\b)`;
const NO_CUE = String.raw`\bno(?:[^\S\n]+(?=\w)|(?=body\b))`;
/** "must be 18 to …", "18+ to …", "18 or older may …". */
const GATE_CUE = String.raw`\b(?:(?:must|need\s+to|needs\s+to|have\s+to|has\s+to)\s+be\s+(?:at\s+least\s+)?(\d{2})(?:\s*\+)?(?:\s*(?:years?(?:\s+of\s+age|\s+old)?))?(?:\s*(?:or|and)\s+(?:older|over|up))?|(\d{2})\s*(?:\+|(?:years?(?:\s+old)?\s+)?(?:or|and)\s+(?:older|over|up)))\s+(?:(?:in\s+order\s+)?to|may|can)\s+(?=\S)`;

/** Words that turn a "not" into something else. Checked in the sentence before the cue. */
const BEFORE_BAD = /\b(if|unless|who|whether|why|when|because)\b/i;
/** Words inside the "not" part that mean the task may still happen, or that something else is being ruled out. */
const SCOPE_BAD = /\b(if|only|just|alone|without|unless|until|except|more\s+than|less\s+than|over|far|every|always|often|long|before|after|while|when|during|outside|unsupervised|experience\w*|experts?|expertise|licen[cs]\w*|certif\w*|cdl|train\w*|skills?|knowledge|background|previous|prior|own|degree|diploma|resume|problems?|fear\w*|afraid|scared|mind|issues?|matter|doubt|limit\w*|longer|shortage|nights?|weekends?|evenings?|holidays?|sundays?|closing|overtime|late)\b/i;
const UNTIL_ADULT = /\b(?:until|unless|before)\b[^.]{0,30}\b(?:1[89]|2[01])\b/i;
/** "under 16 may not": the task is still open to a 16- or 17-year-old, so it is kept and checked. */
const UNDER_AGE = /\b(?:under|below|younger\s+than)\s+(?:the\s+age\s+of\s+)?(\d{2})\b/i;
/** After "must be 18 to", these verbs mean the whole job, not one task. */
const JOB_VERB = /^(?:apply|be\b|work|join|qualify|get|start|have|hold|fill|take|accept|do\s+th(?:is|e)\s+job|interview)/i;

/** Where a "not" stops: a new clause, a new subject or a new duty. */
const CLAUSE_END = /\s(?:but|however|instead|though|although|yet|so|then|plus)\b|[,\s]\s*(?:and|&)\s+(?:(?:you|we|they|it|this|the\s+job|must|will|may|can|is|are|has|have|need\w*|requires|involves|includes|operates|uses|works|drives|also)\b)|\s(?:you(?:['’]ll)?|we(?:['’]ll)?|will|must)\s|[;:()]|\s[-–—|]+\s|[.!?•](?=\s|$)|\n/i;
const BARE_VERB = /^\s*(?:operate|use|run|clean|work|drive|climb|load|unload|help|assist|stock|cook|bake|mow|serve|greet|deliver|handle|must|will|may|able|ability|experience|perform|do|lift|lower|cut|slice|prepare|make)\b/i;

/** End of the words a cue covers, as an offset into `rest` (the text right after the cue). */
function scopeEnd(rest: string, bareNo: boolean): number {
  const m = CLAUSE_END.exec(rest);
  let end = m ? m.index : rest.length;
  if (bareNo) {
    // "No driving and forklift work" is unclear: only "and no …" stays inside, and that has its own "no".
    const and = /\s(?:and|&)\s/i.exec(rest.slice(0, end));
    if (and) end = and.index;
  }
  // A comma goes on only inside a list that ends in "or" / "nor" ("driving, forklifts, or ladders").
  let from = 0;
  for (;;) {
    const c = rest.slice(from, end).indexOf(",");
    if (c < 0) return end;
    const at = from + c;
    const after = rest.slice(at + 1, end);
    if (!/(?:^|\s)n?or\s/i.test(after) || (bareNo && BARE_VERB.test(after))) return at;
    from = at + 1;
  }
}

const blank = (s: string, a: number, b: number) => s.slice(0, a) + s.slice(a, b).replace(/[^\n]/g, " ") + s.slice(b);
const sentenceBefore = (s: string, at: number) => s.slice(Math.max(0, at - 160), at).split(/\n|[.;!?•](?=\s)/).pop() ?? "";

export function readNegation(input: string): NegationRead {
  let text = input;
  let ageText = input;
  const adult = new Set<Task>();

  for (const m of input.matchAll(new RegExp(GATE_CUE, "gi"))) {
    const age = Number(m[1] ?? m[2]);
    const from = m.index + m[0].length;
    const rest = input.slice(from, from + 200);
    if (age < 18 || age > 21 || JOB_VERB.test(rest) || BEFORE_BAD.test(sentenceBefore(input, m.index))) continue;
    const end = scopeEnd(rest, false);
    const tasks = tasksFromWords(rest.slice(0, end));
    if (!tasks.length) continue;
    tasks.forEach((k) => adult.add(k));
    text = blank(text, m.index, from + end);
    ageText = blank(ageText, m.index, from + end);
  }

  const drop = (cue: string, bareNo: boolean) => {
    for (const m of input.matchAll(new RegExp(cue, "gi"))) {
      const from = m.index + m[0].length;
      const rest = input.slice(from, from + 200);
      const end = scopeEnd(rest, bareNo);
      const scope = rest.slice(0, end);
      const before = sentenceBefore(input, m.index);
      const sentence = rest.split(/\n|[.;!?•](?=\s|$)/)[0];
      const under = UNDER_AGE.exec(`${before} ${sentence}`);
      if (under && Number(under[1]) < 18) continue;
      if (!under && BEFORE_BAD.test(before)) continue;
      const bad = under ? scope.replace(/\bif\b/gi, " ") : scope;
      if (SCOPE_BAD.test(bad) && !UNTIL_ADULT.test(sentence)) continue;
      // "No one drives alone" is about how, not whether; "no one under 18 may drive" is an age rule.
      if (bareNo && /^(?:one|body)\b/i.test(scope) && !under) continue;
      if (!tasksFromWords(scope).length) continue;
      text = blank(text, from, from + end);
    }
  };
  drop(NOT_CUE, false);
  drop(NO_CUE, true);

  // "Driving is not required", "Forklift use isn't part of this job": only when the task sits right before the "not".
  const POST = /((?:[\w'’-]+[^\S\n]+){1,3}?)(?:(?:use|operation|work|duties)[^\S\n]+)?(?:(?:is|are|will\s+be)[^\S\n]+not|(?:is|are)n['’]?t|not)[^\S\n]+(?:required|involved|needed|included|allowed|permitted|part\s+of\s+(?:this|the)\s+(?:job|role|position))\b([^.;!?\n]*)/gi;
  for (const m of input.matchAll(POST)) {
    if (SCOPE_BAD.test(m[0]) || BEFORE_BAD.test(sentenceBefore(input, m.index)) || !tasksFromWords(m[1]).length) continue;
    text = blank(text, m.index, m.index + m[1].length);
  }
  // A task named anywhere else in the ad is still part of the job; one kept for adults is listed only if it isn't.
  const kept = new Set(tasksFromWords(text));
  return { text, adult_tasks: [...adult].filter((k) => !kept.has(k)), ageText };
}
