# Second checker: what the fields mean

`limits.json` is a machine reading of the 388 rules in `rules-as-words.json`. `check.mjs` applies it to one week.
Both were made only from the quotes, the notes and the linked law pages, never from the existing program.
An unknown kind, field, `on`, `when`, `season` or `part` throws when `check.mjs` loads.

## One entry
- `state`, `ages`: whose rule it is. `US` counts for every state.
- `status`: `enforced`, or `enforced_with_unsure_part` when some findings of the rule can only be "unsure".
- `limits`: each one is checked on its own.
- `reading`: why the words were read this way.

## kind
- `school_hours`: no work overlapping 08:00-15:00 on a school day. Breaks do not help.
- `day_hours` (`max`, `on`): work hours of all shifts that start on a date.
- `week_hours` (`max`, `when`): work hours Monday to Sunday.
- `days_in_week` (`max`): dates with a shift start. In one Monday-Sunday week "more than 6 days in a row" means all 7.
- `clock` (`from`, `to`, `on`): earliest start, latest end. `to` over 24:00 is the next morning (25:30 = 1:30 a.m.).
- `night` (`from`, `to`, `on`): no work from the evening of a date to the next morning. `on` describes the EVENING's date.
  `part: evening` = only shifts starting on the evening's date; `part: morning` = only shifts starting the next morning
  (some states have one id for each half). No `part` = both.
- `rolling_hours` (`max`, `window_hours`): most work in any window that long, across dates. A window that cuts a shift gets
  the shift's break taken off. If only the place of the break decides it, unsure. `rest_under_hours`: only
  when every gap between the shifts in the window is shorter than this (Arkansas).
- `average_day` (Michigan): total / 7 over the max = break; only total / days worked over the max = unsure.
- `oh_morning` (Ohio 16-17, school days): before 6 a.m. = break. 6 to 7 a.m. = break if there was work after 8 p.m. the
  evening before. On Monday that evening is not in the week, so unsure, unless the start is before 6.

## on (the date a shift starts)
`any`, `school_day`, `non_school_day`, `before_school_day` (tomorrow has school: Sunday-Thursday in a school week),
`before_free_day` (tomorrow has none: Friday, Saturday, all of vacation), `school_day_before_school_day` (Monday-Thursday),
`not_school_day_before_school_day` (all other dates), `mon_thu`, `fri_sun`, `sun_thu`, `fri_sat`, `friday`, `sunday`.

## when
`in` = `school_in_session` true, `out` = false (summer vacation), `any` = both.

## season (by the start date of the shift, first and last day included)
- `jun1_labor_day`, `jun21_labor_day`, `jul1_labor_day`, `jun1_sep1`, and `not_...` for all other dates.
- `after_labor_day`: to December 31. `jan1_may31`.
- `ok_session_week`: the week has a day from the Tuesday after Labor Day through May 31. `not_ok_session_week`: it has none.
- `not_jun1_labor_day` on `week_hours`: the week has at least one such day.

## Extra fields
- `unsure`: every finding of this limit goes to `unsure`, with this text as `why` (except `average_day`, above).
- `if_48h_in_5_days` (Rhode Island): with 5 days worked and exactly 48 hours, the day may be 9.6 hours. With 5 days and
  under 48 hours a day of 9 to 9.6 is unsure.

## Shifts past midnight
- All its hours belong to the date it starts.
- Its end is held to the evening limit of the date it starts.
- If it passes that limit, the state's morning rule is not reported again for the same shift.
- If the state has no broken evening limit that date, the hours after midnight are checked against the next date's earliest
  start. Hours the evening limit allows after midnight (12:30, 1, 1:30, 3 a.m.) are fine.
- School hours are checked on every date it touches.
- A shift that STARTS after midnight, wholly inside those allowed late hours, is unsure.
- A shift that starts from midnight to 4 a.m., where no morning rule catches it but the evening before had a limit it
  would pass, is unsure.

## Counting choices
- Exactly at a limit is fine.
- The week is always Monday-Sunday, also for Washington, whose own week is Sunday-Saturday.
- School is 7 hours, so "school plus work" limits leave 1 hour in Illinois (8), 2 in Alaska (9), 5 in Maryland and Delaware (12).
- `actual`/`limit`: hours, days, or clock text. `date` is the shift's start date. `shift` (extra) is the shift id.
- If a rule is settled as a break, its doubt about the same shift or date is dropped.

## Changes to the first reading (15 rules, 12 with different limits)
Different answers:
- PA.16-17.school_in_session: over 8 hours on a weekend in a school week is now unsure (page: "different standards may apply").
- NJ.16-17.school_week, NJ.16-17.non_school_week: 6-day limit removed, not in their quotes. NJ.under18.days.max_6_consecutive has it.
- NJ.16-17.hours.day.break_in_school_year: added unsure for over 8 hours a day in a January-May no-school week, and for
  over 40 hours a week in a no-school week outside June 1-Labor Day.
- RI.16-17.time.no_school_next_day: was a night of 1:30-4:00 a.m.; now a plain latest end of 1:30 a.m. A Saturday 2 a.m.
  start is unsure, because the note says no early limit is clear.
- SD.14-15.time.before_school_day: its own small-hours line replaced by the rule for all states.
- IL.14-15.hours.day.any, CO.14-15.hours.day, CO.16-17.hours.day, MN.14-15.hours.day, AR.16.hours.day: the words say any 24
  hours. The date count is the break; a literal 24 hours over the max is now unsure.
- CT.16-17.hours.week.vacation: 7 days in a school week is now unsure (note: the store poster lists 6 days).
Same limits, clearer text or status:
- RI.16-17.hours.day (status), IL.14-15.hours.day.school_day, MI.16-17.limits (readings).
  Michigan's average now has a settled case (total / 7).

## Added after the author finished
Indiana and Mississippi have no hour or night rule of their own in `rules-as-words.json`, so the checker stopped with an error. They now get
the federal rules only. That is the only change made to the author's files. No reading was changed after the comparison with the app's engine.
