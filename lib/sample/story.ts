import type { StoryRead } from "@/lib/hybrid/schema";
import type { Lang } from "@/lib/i18n";
import { MAYA_PROFILE } from "./maya";

/** SAMPLE — Maya's Tuesday told as a story. The facts below were written by hand ahead of time: no AI, no network, $0.
 *  verifyStory still checks them live, the same way it checks a real story. */
export const SAMPLE_STORY_PROFILE = MAYA_PROFILE;

const TEXT: Record<Lang, string> = {
  en: "I'm 15 and I work the register at Burger Place. On Tuesday I had school, then I worked from 4 to 11:30 at night. They want me there almost every day next week.",
  es: "Tengo 15 años y trabajo en la caja de Burger Place. El martes tuve clases y luego trabajé de 4 a 11:30 de la noche. Quieren que vaya casi todos los días la próxima semana.",
};
const QUOTES: Record<Lang, { late: string; week: string }> = {
  en: { late: "from 4 to 11:30 at night", week: "almost every day next week" },
  es: { late: "de 4 a 11:30 de la noche", week: "casi todos los días la próxima semana" },
};

export function sampleStory(lang: Lang): { text: string; read: StoryRead } {
  const q = QUOTES[lang];
  return {
    text: TEXT[lang],
    read: {
      readable: true, age: 15, school_in_session: true,
      shifts: [{ weekday: "tue", date: null, start: "16:00", start_q: "exact", end: "23:30", end_q: "exact", hours: null, hours_q: "exact", school_day: true }],
      week_hours: null, week_hours_q: "exact", week_is_school_week: null, tasks: ["cashier"], other_tasks: [],
      proposals: [
        { rule_id: "US.14-15.time.default", relied_on: q.late },
        { rule_id: "US.14-15.hours.day.school_day", relied_on: q.late },
        { rule_id: "US.14-15.hours.week.school_week", relied_on: q.week },
      ],
    },
  };
}
