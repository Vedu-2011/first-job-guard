# Fix my week: the plan, written before any result

Written Dec 25, 2026, before the solver, the test weeks or any score existed. This is information, not legal advice.

**Rules used.** `lib/rules` at commit `ebeeb27` (tree `9f99d1e6b210b97eaebec75a1fa936debf1531a8`). This work never edits `lib/rules`.
If the tree changes later, the scores here are for the old rules and must be run again.

## What it does
One Monday to Sunday week goes in. Out comes the closest week in which the app's own checker finds no hour, night, school-time or
day-count rule that may be broken. The app says "breaks no rule we check". It never says "legal" alone: many rules are not in the table.

## Changes it may make
- Cut the end of a shift, or start it later.
- Move a shift to another time on the same date. It never gets longer.
- Drop a shift.
- Never: more hours, a new day, a new shift, a longer shift, a different break.

Every new time is a quarter hour on the clock (:00, :15, :30, :45), or the time that was already there. A shift that stays lasts at least 1 hour (or its old length, if that was shorter). The start stays on the same date.

## What "closest" means
Compared in this order. The first two are the job's rule. The rest only break ties, so the same week always gets the same answer.
1. Fewest **minutes changed**. For a shift that stays: minutes cut plus minutes it slides. For a dropped shift: its whole length on the clock.
2. Fewest shifts touched.
3. Fewest shifts dropped.
4. Fewest shifts moved into hours the person was not down for.
5. Fewest start times changed.
6. The shortest shift that stays is as long as possible (so nobody gets a 1-hour shift when 2 and 2 would do).
7. A fixed order (earlier shifts keep more time).

"Smallest" is only said when the search finished. If it runs out of time (2 seconds), the screen says "one legal option"
("one option that breaks no rule we check"), with no word like "closest" or "smallest".

## What stays "can't tell"
- A shift with no end time, or with impossible times, is left as it is and is still "can't tell". Its hours are not in the total.
- The app knows an age band (14-15 or 16-17), not an age. The new week must pass at both ages.
- School days and school hours are the app's guess unless the person set them. The guess stays the same before and after, even for a dropped shift.
- The new week may still hold a "can't tell", but only of a kind and on a day that already had a warning. The search may not make a new doubt.
- Two shifts that overlap: no fix is offered until the times are corrected.

## Things times can't fix
- A banned task: the answer is "swap the task", not new hours. It is left out of the search and said separately.
- A meal break that is missing or too short: the answer is "ask for the break", not fewer hours. Left out of the search and said separately.
- 13 or younger: most jobs start at 14, so no new hours are offered.

## Why the search can be trusted to be smallest
With the school calendar held fixed, three facts about the engine make the search safe. Tests check each on random weeks.
- **A.** Taking a shift out never makes a new "may break". So a half-built week that already breaks a rule can be dropped from the search.
- **B.** Making a shift shorter from either end never makes a new "may break" (hours, night, school-time and day-count rules).
- **C.** Every minute of work cut costs at least one minute, so (hours now − the week's limit) is a floor on the cost.

From B: a moved shift is only worth trying when the part it shares with the old shift is under the 1-hour minimum. Otherwise that shared part
passes too, changes no more minutes, and moves nobody into new hours.

These facts are arguments, not proof. The proof is step 6: on 60 practice weeks cut to 1 or 2 shifts, a separate brute force, which uses none of
the three facts, tries every option in cost order. The solver's cost must match on all 60.

## The test
- 100 practice weeks and 300 test weeks from one seeded maker. All made up. Shapes follow the violations named in the DOL case set.
- Each week has at least one hour, night, school-time or day-count rule that may be broken, so a week with nothing to fix can't add easy wins.
  In a state with no such rule for 16-17, a 14-15 week is made instead. This means the 300 are not a sample of real schedules.
- The 300 are run once. Nothing is fixed and scored again after that.
- Compared with: a **trim rule** (cut what the checker flags, one finding at a time, no search) and **one plain LLM prompt**
  (`scripts/fixweek/prompt.txt`: the week, state and age, no rule table). Both are committed before any solver result.
- In the test everyone gets the exact age (14, 15, 16 or 17) and the same school facts. In the app the age is a band, so there both ages must pass.
- Scoring is in `scripts/fixweek/SCORING.md`, committed at the same time as the prompt.
- The engine is the solver's own judge, so "passes the engine" is close to certain for the solver by design. The second checker, written by a separate
  AI that did not see the engine or the solver, is the more useful column.

Changed Dec 25, 2026, still before the solver, the weeks or any score: meal breaks were moved from "fix with hours" to "ask for the break",
because cutting a Saturday from 8 hours to 5 over a missing 30-minute break is a worse answer than the break.
