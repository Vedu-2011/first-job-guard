# Two checkers, compared on the 100 practice weeks

Dec 25, 2026. Made-up weeks. Information, not legal advice.

- **The engine** is the app's own rule checker. The solver uses it as its judge.
- **The second checker** (`scripts/fixweek/second/`) was written by a separate AI. It got only the words of the 388 hour and night rules and their
  law links. It did not see the engine, the solver or the rule table's machine form. It is an **AI-made check, not a lawyer's**.
  Its author read the same quotes the rule table was made from, so a wrong or missing quote would fool both.

| 100 practice weeks | Both say OK | Both flag | Only the engine flags | Only the second checker flags |
|---|---|---|---|---|
| As made (every week has a problem) | 0 | 100 | 0 | 0 |
| After the solver | 98 | 0 | 0 | 2 |
| After the trim rule | 98 | 0 | 0 | 2 |

In 295 of the 300 rows they name exactly the same rules. All 5 differences come from 2 weeks and 2 rules.
In both, the engine says "can't tell" where the second checker says "breaks":

1. **Rhode Island, 16-17, 9 hours a day** (`RI.16-17.hours.day`, week practice-003, 3 rows). The law has an exception: more than 9 hours is fine when
   48 hours are worked in 5 days. This teen works a 10.4-hour Saturday in a 7-day week. The engine sees the exception in the rule and stops at
   "can't tell". The second checker works out that a 7-day week can't use it. The second checker's reading looks right to me, so the engine is too careful here.
2. **Illinois, 14-15, work plus school** (`IL.14-15.hours.day.school_day`, week practice-059, 2 rows). Work and school together may be 8 hours at most.
   The engine doesn't know how long the school day is, so it says "can't tell". The second checker takes school as 8:00 to 15:00, 7 hours with
   lunch, which leaves 1 hour of work. Both follow from what each was told.

What this means for the app: the solver can hand back a week that still holds one of these "can't tell" warnings. Then the
line under the headline says "I can't tell about everything", and the warning is shown below the new week. Nothing in the engine or in the second checker's readings was changed after this comparison.

Every row that differs is in `CHECKERS.json`. Run it again: `node scripts/fixweek/compareCheckers.mjs`.
