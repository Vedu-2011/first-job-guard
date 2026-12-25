# Fix my week: the test, run once

Scored 2026-12-25 on 300 made-up weeks that were frozen first (plan, weeks, prompt, trim rule and scoring: `FROZEN.json` and the git history).
Ranges are 95% Wilson ranges. Information, not legal advice. "Passes" means a checker finds no hour, night, school-time or day-count rule that may be broken. It does not mean a week is legal.

**Read this first.** The engine is the solver's own judge, so its 'passes the engine' share is close to certain by design. The second checker was written by a
separate AI from the rule words, without seeing the engine or the solver. It is an AI-made check, not a lawyer's (`CHECKERS.md`). The weeks are made up and
each has at least one problem, so these numbers are not about real schedules.

## All 300 weeks

| 300 weeks | Solver (the app) | Trim rule |
|---|---|---|
| Follows the allowed changes | 300 of 300 = **100.0%** (98.7–100.0%) | 300 of 300 = **100.0%** (98.7–100.0%) |
| Passes the engine (the solver's own judge) | 300 of 300 = **100.0%** (98.7–100.0%) | 300 of 300 = **100.0%** (98.7–100.0%) |
| Passes the second checker (AI-made) | 293 of 300 = **97.7%** (95.3–98.9%) | 293 of 300 = **97.7%** (95.3–98.9%) |
| As small a change as the solver's | 300 of 300 = **100.0%** (98.7–100.0%) | 256 of 300 = **85.3%** (80.9–88.9%) |
| Smaller than the solver's | - | 0 |
| Minutes changed, median / mean, when it passes the engine | 270 / 320.7 | 285 / 332.5 |
| The solver on those same weeks | 270 / 320.7 | 270 / 320.7 |
| Shifts touched, mean (the solver on those weeks) | 2.6 (2.6) | 2.7 (2.6) |
| Skips every shift | 0 | 0 |
| New week still has a "can't tell" about hours | 11 | 11 |
| Ran out of time | 0 | - |
| Time per week, median / 95th percentile | 8.2 ms / 22.7 ms | 3.4 ms / 12.8 ms |
| Price per week | $0 | $0 |

## With the plain AI: 300 weeks

One frozen prompt, one try per week, no rule table, `claude-opus-5-6`, medium effort, batch price (all 300 fit at medium effort). API calls that gave no answer (left out, not counted against the AI): 0.

| 300 weeks | Solver (the app) | Trim rule | Plain AI, one prompt |
|---|---|---|---|
| Follows the allowed changes | 300 of 300 = **100.0%** (98.7–100.0%) | 300 of 300 = **100.0%** (98.7–100.0%) | 300 of 300 = **100.0%** (98.7–100.0%) |
| Passes the engine (the solver's own judge) | 300 of 300 = **100.0%** (98.7–100.0%) | 300 of 300 = **100.0%** (98.7–100.0%) | 298 of 300 = **99.3%** (97.6–99.8%) |
| Passes the second checker (AI-made) | 293 of 300 = **97.7%** (95.3–98.9%) | 293 of 300 = **97.7%** (95.3–98.9%) | 295 of 300 = **98.3%** (96.2–99.3%) |
| As small a change as the solver's | 300 of 300 = **100.0%** (98.7–100.0%) | 256 of 300 = **85.3%** (80.9–88.9%) | 280 of 300 = **93.3%** (89.9–95.6%) |
| Smaller than the solver's | - | 0 | 0 |
| Minutes changed, median / mean, when it passes the engine | 270 / 320.7 | 285 / 332.5 | 275 / 329.8 |
| The solver on those same weeks | 270 / 320.7 | 270 / 320.7 | 270 / 321.5 |
| Shifts touched, mean (the solver on those weeks) | 2.6 (2.6) | 2.7 (2.6) | 2.7 (2.6) |
| Skips every shift | 0 | 0 | 0 |
| New week still has a "can't tell" about hours | 11 | 11 | 4 |
| Ran out of time | 0 | - | - |
| Time per week, median / 95th percentile | 8.2 ms / 22.7 ms | 3.4 ms / 12.8 ms | not timed (batch) |
| Price per week | $0 | $0 | $0.0104 |



## What went wrong, with real examples

Dates are month-day. Every week and every answer is in `rows.json`.

### Solver
| What went wrong | Weeks | First example |
|---|---|---|
| second checker only: MI.under16.hours.day.school_week | 4 | test-089, MI, age 15, school week. **Before:** 11-08 15:15-19:45, 11-12 16:00-20:15, 11-13 10:45-14:00. **Answer:** 11-08 15:15-18:15, 11-12 16:00-19:00, 11-13 10:45-14:00. |
| second checker only: IL.14-15.hours.day.school_day | 3 | test-109, IL, age 14, school week. **Before:** 09-20 15:45-19:15, 09-21 16:30-19:30, 09-22 15:15-18:15, 09-24 16:00-20:15, 09-25 09:00-12:30, 09-26 13:00-20:00. **Answer:** 09-20 15:45-18:45, 09-21 16:30-19:00, 09-22 15:15-18:15, 09-24 16:00-19:00, 09-25 09:00-12:30, 09-26 13:00-16:30. |

### Trim rule
| What went wrong | Weeks | First example |
|---|---|---|
| passes, but changes more than the solver | 43 | test-008, GA, age 15, summer week. **Before:** 08-02 07:45-17:40, 08-03 07:15-16:25, 08-04 09:00-17:25, 08-05 07:45-15:10, 08-06 07:15-15:55, 08-07 09:00-18:55, 08-08 05:00-08:40. **Answer:** 08-02 07:45-16:15, 08-03 07:15-15:45, 08-04 09:00-17:25, 08-05 07:45-15:10, 08-06 07:15-15:45, 08-07 09:00-10:30, 08-08 off. **Solver:** 08-02 07:45-16:15, 08-03 07:15-15:45, 08-04 09:00-17:25, 08-05 07:45-15:10, 08-06 07:15-14:00, 08-07 09:00-10:45, 08-08 07:00-08:40. |
| second checker only: MI.under16.hours.day.school_week | 4 | test-089, MI, age 15, school week. **Before:** 11-08 15:15-19:45, 11-12 16:00-20:15, 11-13 10:45-14:00. **Answer:** 11-08 15:15-18:15, 11-12 16:00-19:00, 11-13 10:45-14:00. |
| second checker only: IL.14-15.hours.day.school_day | 3 | test-109, IL, age 14, school week. **Before:** 09-20 15:45-19:15, 09-21 16:30-19:30, 09-22 15:15-18:15, 09-24 16:00-20:15, 09-25 09:00-12:30, 09-26 13:00-20:00. **Answer:** 09-20 15:45-18:45, 09-21 16:30-19:00, 09-22 15:15-18:15, 09-24 16:00-19:00, 09-25 09:00-12:30, 09-26 13:00-16:30. |

### Plain AI
| What went wrong | Weeks | First example |
|---|---|---|
| passes, but changes more than the solver | 15 | test-039, CT, age 16, school week. **Before:** 01-11 15:45-22:30, 01-14 17:00-02:00 next day, 01-15 16:15-20:30, 01-17 10:30-21:45. **Answer:** 01-11 15:45-22:00, 01-14 17:00-22:00, 01-15 16:15-20:30, 01-17 10:30-19:00. **Solver:** 01-11 15:45-22:15, 01-14 17:00-23:00, 01-15 16:15-20:30, 01-17 10:30-19:00. |
| second checker only: MI.under16.hours.day.school_week | 4 | test-089, MI, age 15, school week. **Before:** 11-08 15:15-19:45, 11-12 16:00-20:15, 11-13 10:45-14:00. **Answer:** 11-08 15:15-18:15, 11-12 16:00-19:00, 11-13 10:45-14:00. |
| engine: PA.16-17.school_in_session | 2 | test-239, PA, age 16, school week. **Before:** 10-05 15:45-23:30, 10-08 18:00-01:00 next day, 10-09 11:15-15:15. **Answer:** 10-05 15:45-23:30, 10-08 18:00-01:00 next day, 10-09 11:15-15:15. **Solver:** 10-05 15:45-23:30, 10-08 18:00-00:00 next day, 10-09 11:15-15:15. |

## Speed

- Node on a Apple M1, busy with other work (load 24, 22, 23): in the tables above.
- In the browser with the CPU slowed 4 times (a slowed-down laptop, not a phone): tap to answer on screen, median 181 ms, 95th percentile 342 ms
  on 30 practice weeks; 270 ms on the sample week (median of 5).

Run it yourself: `node scripts/fixweek/run300.mjs practice` (free). The 300 are scored once, so `run300.mjs test` refuses to run again.
