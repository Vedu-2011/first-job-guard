# How answers are scored

Written and committed Dec 25, 2026, before the solver existed. The prompt (`prompt.txt`), the trim rule (`trimRule.mjs`) and this page are not changed after that.

Three ways to fix the same 300 made-up weeks: the **solver**, the **trim rule**, and **one plain AI prompt** (Claude Opus 5.6, no rule table, one try, answer in JSON).
Everyone gets the exact age, the state, the same school facts, the same allowed changes and the same meaning of "smallest".

For each week and each way:
1. **Allowed**: every shift is there once, same date, not longer, at least 60 minutes (or its old length if shorter). If not, the answer fails every column below.
   An answer that can't be read, a refusal, or one cut off by the length limit also fails. Times off the quarter hour are not punished.
2. **Passes the engine**: the app's rule engine finds no hour, night, school-time or day-count rule that may be broken. The engine is the solver's own
   judge, so this column is close to certain for the solver and must always be shown with that sentence.
3. **Passes the second checker**: the same question to a checker written by a separate AI from the rule table's words, without seeing the engine or the solver.
   It is an AI-made check, not a lawyer's.
4. **Minutes changed** and **shifts touched**: median and mean, only over weeks where that way passes the engine, plus the same number for the solver on those same weeks.
5. **As small as the solver's**: passes the engine and changes no more minutes than the solver, out of all weeks in the row.
6. **Can't tell**: the changed week still has a "can't tell" about hours. For the solver, also how often it ran out of time.
7. Shares have 95% Wilson ranges. Time is the median and the 95th percentile in milliseconds. AI price is dollars per week from the bill's token counts.

Meal breaks and tasks are not scored, because new hours are not the answer to them.

## The AI's money rule, set before any AI call
- Cap for the whole job: $4. Batch price (half). Answers are saved, so a stopped run picks up where it was.
- First, 6 practice weeks at medium effort, only to learn the price.
- If all 300 test weeks fit under $3.80 total at that price: medium effort on all 300.
- If not: medium effort on the first test weeks in file order, as many as fit, if that is at least 75. The file order is random, so this is not a pick.
- If fewer than 75 fit: low effort on all 300, or as many as fit. The page says which one happened and gives every other row on the same weeks too.
- Before each batch: money spent + the most that batch could cost must be under $4.

The 300 are run once. The result is reported whatever it is. No fix and re-score.
