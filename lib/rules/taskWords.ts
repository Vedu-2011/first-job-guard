import type { Task } from "@/lib/schema";

/**
 * Words people (or a photo read) use for a task -> the app's task tag, so a typed "meat slicer" or "roofing" reaches the
 * right rule. Job 060 (Dec 20 2026). Each pattern is narrow on purpose: a wrong match would show a rule that doesn't apply.
 * Plain fryers and grills stay "cooking_grill_fryer" ("can't tell" at 14-15), unless the words say the basket is lowered by hand.
 */
const WORDS: ReadonlyArray<readonly [Task, RegExp]> = [
  ["fryer_manual", /\b(manual(ly)?\s+(operated\s+)?(deep[- ]?(fat\s+)?)?fr(yer|ier)s?|manually\s+lower\w*|lower\w*\s+(the\s+)?(food|baskets?|fries)\s+(\w+\s+){0,3}(into|in)\s+(the\s+)?(hot\s+)?(oil|grease|fr(yer|ier))|fr(yer|ier)s?\s+(with\s+no|without(\s+an?)?)\s+(automatic|auto)[- ]?(lift|lowering|baskets?)|fryolators?|pressure\s+fr(yer|ier)s?|rotisseries?(?!\s+chickens?)|broilers?(?!\s+chickens?))\b/i],
  ["cooking_grill_fryer", /\b(deep[- ]?(fat\s+)?fr(yer|ier)s?|fr(yer|ier)s?|fry\s+cook|grill(s|ing)?|flat[- ]?tops?|hot\s+oil|grease\s+trap)\b/i],
  ["baking", /\b(bak(e|es|ed|ing)|ovens?)\b/i],
  ["dough_mixer", /\b((dough|batter)\s+(mixers?|sheeters?|brakes?|rollers?)|dough\s*sheeters?|sheeters?|bread\s+slicing\s+and\s+wrapping|cake\s+cutting\s+band\s+saws?|(industrial|commercial|power(ed)?[- ]driven)\s+mixers?)\b/i],
  ["food_slicer", /\b((meat|deli|bread|food|vegetable|cheese|power(ed)?)\s+slicers?|slicers?|slicing\s+machines?|food\s+(processors?|choppers?|cutters?))\b/i],
  ["meat_grinder", /\b(meat\s+(grinders?|saws?|band\s*saws?|mixers?|tenderizers?|processing\s+machines?|patty\s+machines?)|(power(ed)?[- ]driven\s+)?(meat|poultry)[- ]processing\s+machines?|bone\s+saws?|killing\s+floor|boning)\b/i],
  ["power_saw", /\b(chain\s*saws?|circular\s+saws?|band\s*saws?|reciprocating\s+saws?|table\s+saws?|miter\s+saws?|cut[- ]?off\s+saws?|power\s+saws?|wood\s*chippers?|chippers?|abrasive\s+(cutting\s+)?discs?|guillotine\s+shears?)\b/i],
  ["woodworking_machine", /\b(woodworking\s+machines?|wood\s*working|planers?|jointers?|wood\s+lathes?|chop\s+saws?|rip\s+saws?|wood\s+shapers?|panel\s+saws?)\b/i],
  ["metal_machine", /\b(punch(ing)?\s+press(es)?|press\s+brakes?|power\s+press(es)?|stamping\s+press(es)?|metal[- ](forming|press|stamping|shear(ing)?)\s*(machines?)?|shearing\s+machines?|metal\s+(brakes?|shears?))\b/i],
  ["crane_hoist", /\b(cranes?|hoists?|derricks?|man\s*lifts?|scissor\s+lifts?|aerial\s+lifts?|boom\s+lifts?|freight\s+elevators?)\b/i],
  ["forklift", /\b(fork\s*lifts?|lift\s+trucks?|high-lift\s+trucks?|powered\s+(industrial\s+trucks?|pallet\s+jacks?))\b/i],
  ["baler_compactor", /\b(balers?|baling|(cardboard|paper|trash)\s+(balers?|compactors?|crushers?)|compactors?)\b/i],
  ["power_mower", /\b((lawn|riding|power|zero[- ]turn)\s+mowers?|mowers?|mowing|weed[- ]?(whackers?|eaters?)|string\s+trimmers?|hedge\s+trimmers?|edgers?)\b/i],
  ["driving", /\b(driv(e|es|ing)(?![- ]?(thr(u|ough)|way|range)|-in\b|\s+in\s+(theat|movie|cinema|restaurant|window|to\s+(work|school)))(?!\s+(to\s+(work|school|and|the\s+(job|office|store|site|interview))|home|me|us|myself)\b)|drivers?(?!('s)?\s+(ed|education|license|permit)\b)|delivery\s+driver|drove(?!\s+(to|home|me|us|myself)\b))\b/i],
  ["ladder", /\b(ladders?|scaffold(s|ing)?)\b/i],
  ["roofing", /\b(roof(s|ing|er|ers)?)\b/i],
  ["demolition", /\b(demolition|demolish\w*|wrecking|ship\s*breaking)\b/i],
  ["excavation", /\b(trench(es|ing)?|excavat\w+)\b/i],
  ["logging_sawmill", /\b(logging(?!\s+(in|on|out|into|my|the|orders?|hours?|time|sales|shifts?|data|calls?|tickets?)\b)|loggers?|timber|tree\s+felling|fell(ing)?\s+trees|saw\s*mills?|lath\s+mills?|shingle\s+mills?)\b/i],
  ["mining", /\b(coal\s+mines?|(?<!(data|crypto|bitcoin|text)\s)mining|quarr(y|ies)|gravel\s+pits?|sand\s+pits?|underground\s+mines?)\b/i],
  ["brick_tile", /\b(brick\s*yards?|brick\s+kilns?|(brick|tile|clay)\s+(plants?|factor(y|ies)|kilns?|works|manufactur\w*))\b/i],
  ["freezer_meat_cooler", /\b(walk[- ]?in\s+(freezers?|coolers?)|(?<!ice\s+cream\s)freezers?(?!\s+(aisles?|sections?|cases?|doors?|bags?|pops?)\b)|meat\s+coolers?)\b/i],
  ["door_to_door_selling", /\b(door[- ]to[- ]door|street\s+sell\w*|sell\w*\s+candy)\b/i],
  ["cashier", /\b(cashier\w*|cash\s+registers?|registers?|checkout)\b/i],
  ["stocking", /\b(stock(ing|ed)?\s+(the\s+)?shelves|stocking|shelving)\b/i],
  ["cleaning", /\b(clean(ing|ed|er)?|mop(ping|ped)?|sweep(ing)?|vacuum(ing)?)\b/i],
  ["food_prep_cold", /\b(sandwich(es)?|salad\s+bar|cold\s+prep|food\s+prep)\b/i],
];

/** Task tags named in free text (other_tasks from a story or photo read, or a typed note). Each tag once, in list order. */
export function tasksFromWords(text: string): Task[] {
  if (!text.trim()) return [];
  return WORDS.filter(([, re]) => re.test(text)).map(([t]) => t);
}

/** Tags already picked plus tags found in the words, without repeats. */
export function mergeTasks(picked: readonly Task[], words: string): Task[] {
  return [...new Set([...picked, ...tasksFromWords(words)])];
}
