/**
 * Hybrid mode, part 2: the rule list Claude may pick from, and the exact question to ask when a
 * proposed rule can't be proven from the facts. Both come from the live rule table (lib/rules/data + lib/rules/extra).
 */
import type { Profile } from "@/lib/schema";
import { agesFor, ruleWords } from "@/lib/rules/live/adapt";
import { allRulesFor, coversAge } from "@/lib/rules/live/engine";
import type { Rule } from "@/lib/rules/data/rules";

/** Rule types the engine can check from shifts and tasks. Others (definitions, pay, permits) are never proposed. */
export const CHECKABLE_TYPES = new Set([
  "max_hours_day", "max_hours_week", "time_window", "outside_school_hours", "banned_task", "hazardous_task", "max_days_week",
]);

/** The rules that could apply to this person: their state(s) + federal, their age band, checkable types only. */
export function candidateRules(profile: Pick<Profile, "age_band" | "state" | "also_states">): Rule[] {
  const ages = agesFor(profile.age_band);
  const states = [...new Set([profile.state, ...(profile.also_states ?? [])])];
  const seen = new Map<string, Rule>();
  for (const st of states) {
    for (const r of allRulesFor(st)) {
      if (!CHECKABLE_TYPES.has(r.check.type)) continue;
      if (!ages.some((a) => coversAge(r, a))) continue;
      if (!seen.has(r.id)) seen.set(r.id, r);
    }
  }
  return [...seen.values()];
}

/** One line per rule for the prompt: "id — plain words". */
export function catalogText(rules: Rule[]): string {
  return rules.map((r) => `${r.id} — ${ruleWords(r, "en").replace(/\s+/g, " ").slice(0, 160)}`).join("\n");
}

const QUESTIONS: Record<string, [string, string]> = {
  time_window: [
    "What time did you start and finish that day, and was it during the school year or summer?",
    "¿A qué hora empezaste y terminaste ese día, y fue durante el año escolar o en verano?",
  ],
  max_hours_day: [
    "How many hours did you work that day, not counting unpaid breaks, and was it a school day?",
    "¿Cuántas horas trabajaste ese día, sin contar descansos sin pago, y fue un día de clases?",
  ],
  max_hours_week: [
    "How many hours did you work that whole week, and did the week have any school days?",
    "¿Cuántas horas trabajaste en toda esa semana, y hubo días de clases esa semana?",
  ],
  max_days_week: [
    "How many days did you work that week?",
    "¿Cuántos días trabajaste esa semana?",
  ],
  outside_school_hours: [
    "Did any part of your shift happen while your school was in class that day?",
    "¿Alguna parte de tu turno fue durante tu horario de clases ese día?",
  ],
};

/** The exact question for a rule the facts can't prove. Tasks quote the rule so the person can say yes or no. */
export function questionFor(rule: Rule): { en: string; es: string } {
  const q = QUESTIONS[rule.check.type];
  if (q) return { en: q[0], es: q[1] };
  if (rule.check.type === "banned_task" || rule.check.type === "hazardous_task") {
    return {
      en: `The rule says: "${ruleWords(rule, "en")}" Did you do something like that? Which machine or tool was it?`,
      es: `La regla dice: "${ruleWords(rule, "es")}" ¿Hiciste algo así? ¿Qué máquina o herramienta era?`,
    };
  }
  return {
    en: `Is this what happened: "${ruleWords(rule, "en")}"? Tell me the day, the times or the task.`,
    es: `¿Pasó esto: "${ruleWords(rule, "es")}"? Dime el día, las horas o la tarea.`,
  };
}
