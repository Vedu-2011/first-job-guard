/* Cached AI answers for hybrid tests: what Claude sent back for each made-up story. No live calls in tests. */
import type { StoryRead } from "@/lib/hybrid/schema";

const shift = (o: Partial<StoryRead["shifts"][number]>): StoryRead["shifts"][number] => ({
  weekday: null, date: null, start: null, start_q: "exact", end: null, end_q: "exact", hours: null, hours_q: "exact", school_day: null, ...o,
});
const read = (o: Partial<StoryRead>): StoryRead => ({
  readable: true, age: null, school_in_session: null, shifts: [], week_hours: null, week_hours_q: "exact",
  week_is_school_week: null, tasks: [], other_tasks: [], proposals: [], ...o,
});

export const CACHED: Record<string, StoryRead> = {
  // "worked before 7 a.m., more than 3 hours a day and after 7 p.m. on school days" — real dev answer (job 040):
  // the AI folded three facts into one 07:00–19:00 shift
  folded: read({
    school_in_session: true,
    shifts: [shift({ start: "07:00", start_q: "before", end: "19:00", end_q: "after", hours: 3, hours_q: "more_than", school_day: true })],
    proposals: [
      { rule_id: "US.14-15.time.default", relied_on: "before 7 a.m. ... after 7 p.m." },
      { rule_id: "US.14-15.hours.day.school_day", relied_on: "more than 3 hours per day" },
      { rule_id: "US.14-15.hours.outside_school", relied_on: "on school days" },
    ],
  }),
  // "my manager has me close every Friday till 11"
  fridayClose: read({
    shifts: [shift({ weekday: "fri", end: "23:00" })],
    proposals: [{ rule_id: "US.14-15.time.default", relied_on: "close every Friday till 11" }],
  }),
  // "I work 4 to 6 after school" — the AI over-proposes a late-hours rule
  shortShift: read({
    shifts: [shift({ weekday: "tue", start: "16:00", end: "18:00" })],
    proposals: [{ rule_id: "US.14-15.time.default", relied_on: "4 to 6 after school" }],
  }),
  // a made-up rule id
  madeUp: read({
    shifts: [shift({ weekday: "fri", end: "23:00" })],
    proposals: [{ rule_id: "US.14-15.made_up_rule", relied_on: "till 11" }],
  }),
  // "they had me run the saw at the lumber yard" — not a task the app can check
  sawmill: read({
    other_tasks: ["ran a saw at a lumber yard"],
    proposals: [{ rule_id: "US.under18.HO4.forestry_logging_sawmill", relied_on: "run the saw at the lumber yard" }],
  }),
  // "I worked more than 8 hours on Saturday"
  longSaturday: read({
    shifts: [shift({ weekday: "sat", hours: 8, hours_q: "more_than" })],
    proposals: [{ rule_id: "US.14-15.hours.day.non_school_day", relied_on: "more than 8 hours on Saturday" }],
  }),
  // "I got off around 7:10 on a school night"
  aboutSeven: read({
    shifts: [shift({ weekday: "wed", start: "15:30", end: "19:10", end_q: "about" })],
    proposals: [{ rule_id: "US.14-15.time.default", relied_on: "around 7:10" }],
  }),
  // "this summer I did more than 40 hours a week"
  summerWeek: read({
    school_in_session: false, week_hours: 40, week_hours_q: "more_than", week_is_school_week: false,
    proposals: [{ rule_id: "US.14-15.hours.week.non_school_week", relied_on: "more than 40 hours a week" }],
  }),
  // "one day I worked 4 hours" — no day stated, school in session
  unplaced4h: read({
    shifts: [shift({ hours: 4 })],
    proposals: [{ rule_id: "US.14-15.hours.day.school_day", relied_on: "worked 4 hours" }],
  }),
  // "every school day I work 4 hours" — school day stated
  schoolDay4h: read({
    shifts: [shift({ hours: 4, school_day: true })],
    proposals: [{ rule_id: "US.14-15.hours.day.school_day", relied_on: "every school day I work 4 hours" }],
  }),
  // "I use the meat slicer at the deli"
  slicer: read({
    tasks: ["food_slicer"],
    proposals: [{ rule_id: "US.under18.HO10.meat_slicer_or_meat_machines", relied_on: "use the meat slicer" }],
  }),
};
