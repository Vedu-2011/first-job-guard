// The checkers both comparison scripts ask: the app's engine and the second checker. Nothing here changes a score rule.
import { judgeInput, load } from "./load.mjs";
import { secondCheck } from "./second/check.mjs";
const { makeJudge } = await load("lib/fixweek/judge.ts");
const change = await load("lib/fixweek/change.ts");
export { change };

export function askersFor(week) {
  const judge = makeJudge(judgeInput(week));
  const engineRules = (times) => [...new Set(judge.check(times).breaks.map((h) => h.rule.id))].sort();
  const secondRules = (times) => {
    const { breaks, unsure } = secondCheck(week, times);
    return { breaks: [...new Set(breaks.map((b) => b.id))].sort(), unsure: [...new Set(unsure.map((b) => b.id))].sort() };
  };
  return {
    judge, engineRules, secondRules, original: week.shifts.map(change.timesOf),
    engine: (times) => engineRules(times).length === 0,
    second: (times) => secondRules(times).breaks.length === 0,
    doubts: (times) => judge.check(times).doubts.size,
  };
}
const clock = (m) => `${change.clockOf(m)}${m >= 1440 ? " next day" : ""}`;
export const say = (week, times) => week.shifts.map((s, i) => `${s.date.slice(5)} ${times[i] ? `${clock(times[i].start)}-${clock(times[i].end)}` : "off"}`).join(", ");
