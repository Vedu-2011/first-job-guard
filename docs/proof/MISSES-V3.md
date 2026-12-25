# Why the app missed 47 of 84 violations on v3 (job 570, analysis)

**This is not a score.** The v3 test was run once, on Dec 25, 2026 (`docs/proof/v3/RESULTS-V3.md`): the app found 37 of 84 labeled
violations (44.0%), plain AI found 78 of 84 (92.9%). On 56 legal weeks the app raised 0 false alarms and plain AI raised 1.
I have now read every miss, so v3 is used up. It may be studied. It may never be run again as a score, and no number below may be
quoted as one.

How I did it: `node scripts/proof/analysis/misses_v3.mjs` puts the AI answers saved from that run back through the app's own code.
No new AI calls, $0. It first checks that all 68 facts give the same answer as the saved run (they do), and it stops if any miss has no
cause. The answer key was written by AI and no person has checked it yet.

## The short answer

**No miss came from a missing rule.** In 43 of 47 the rule was in the app and the fact never reached it.

| Cause | Misses | Facts | Fix job |
|---|---|---|---|
| (a) Rule missing from the data | 0 | 0 | none |
| (b1) The AI reader said "this is not a work story" and returned an empty form | 25 | 10 | F1 |
| (b2) The reader left facts out, or wrote "exactly 18" for "more than 18" | 6 | 2 | F1 |
| (b3) The form has no place for the fact | 4 | 4 | F3, F6 |
| (b4) The fact was in the form and my code lost it | 7 | 7 | F2, F4, F5 |
| (b5) My word list does not know the task words | 1 | 1 | F7 |
| (c) A needed fact really is not in the text | 1 | 1 | none: asking is right |
| (d) The answer key is doubtful | 3 | 3 | F8 |
| **Total** | **47** | **25** | |

The Facts column adds up to more than 25 because one fact can have two causes.

Three things to know before reading on:

1. **Fixing the reader is not enough.** If the reader had filled the form in perfectly for the 25 refused misses, today's code would name
   16 and still miss 9. (I filled those forms in by hand, knowing the answers, so this is a what-if.)
2. **Two of the code bugs reach real teens, not just this test.** A 14- or 15-year-old who types "I worked 9 hours in one day" and does not
   say if it was a school day gets no "may break the rule" in any of the 50 states or D.C. They get questions instead. See (b4).
3. **I do not know how often a teen's own story is refused.** The refused texts are short government summaries. None of the 56 made-up
   legal weeks was refused.

## Each cause, with real examples

### (a) Rule missing: 0

For each miss I typed a plain shift with the same state and age into the rule checker. A matching rule came up for 45 of 47. The other two
are doubtful labels (see d), and the app flagged both facts under another rule. For the Washington rows marked "under 18" or "14-17", the
rule shown is the federal one for ages 14-15; Washington's own rules for ages 16-17 are in the data too.

### (b1) The reader refused the text: 25 misses, 10 facts

- "19 employees worked during school hours, more than 3 hours on a school day, more than 8 hours on a non-school day, more than 18 hours in
  a school week, and before 7 a.m. or after 7 p.m." (Georgia, 6 misses)
- "36 children worked after 7 p.m. between Labor Day and June 1, ..." (South Carolina, 5 misses)
- "Salem ICenter employed one minor under 14" (New Hampshire, 1 miss)

The reader is told "You read a short story a teen wrote about their job" and "If it is not about work, set readable to false". These texts
are about work, but they are reports about other people. That is my best explanation, not a proven one. What I can show:

- Texts that start with a count of people or cases ("19 employees ...") were refused 14 of 22 times. All other texts: 8 of 46.
- It is not steady. "The same group worked before 5 a.m." was read for one age group and refused for the other.
- A refusal throws everything away: in all 26 refused reads the rest of the form was empty.

### (b2) The reader left something out: 6 misses, 2 facts

- Florida: "33 employees worked past 7 p.m. in school, past 9 p.m. June 1 to Labor Day, more than 3 hours in school, more than 8 hours on
  non-school days and more than 18 hours in school weeks". Only the 18-hour week was filled in. (4 misses. With all five facts filled in,
  today's code names all but the 9 p.m. one, which needs F3.)
- Nevada: "worked more than 3 hours on school days, 18 hours in a school week, 8 hours on a non-school day ...". The reader wrote exactly 18
  and exactly 8, which are legal. **Partly my fault:** the government wrote "more than" each time and my short version dropped it. Plain AI
  missed the same ones. (2 misses. With "more than", today's code names both.)

### (b3) The form has no place for it: 4 misses

- "past 9 p.m. in the summer" next to a school-year fact (Utah, New Jersey, Nevada). A shift has no season box, so code puts it in January and
  checks the 7 p.m. limit. The app named the 9 p.m. summer limit 0 of 9 times on v3. Told it is summer, the same code names it for all three.
- "18 hours in a school week ... and 40 hours in a non-school week" (Nevada). There is one box for a weekly total.

A third gap shows up only once the reader is fixed: "worked during school hours" with no clock times has no box. It accounts for 3 of the 9
that a perfect form would still miss.

### (b4) My code had the fact and lost it: 7 misses

**School day or not? Neither answer is kept (3 misses: South Carolina, Florida, Illinois).** When the day is unknown, code checks the shift
both ways and keeps only a rule broken both times. But a late or long shift can break one rule on a school day and a *different* rule on any
other day. Then it keeps nothing, even though the shift breaks a rule either way. Illinois: shifts "longer than eight hours, some up to 17
hours" got only questions. Told school day, or told not, the same code names a rule every time.

I checked this with made-up stories in 50 states and D.C., age 14-15, school in session:

| Story | Told: school day | Told: not a school day | Day not given |
|---|---|---|---|
| "I worked 9 hours in one day" | 51 | 51 | **0** |
| "I worked until 10 p.m." | 51 | 51 | 38 |

The 13 for 10 p.m.: AL, AR, FL, HI, MD, NJ, NM, NY, NC, PA, RI, SC, TN.

**Early start hidden by a late end (1 miss: Nevada).** One shift that starts too early and ends too late shows only the late end. The Shifts
screen does it too: for a summer shift from 5:30 a.m. to 1 p.m. it names the 7 a.m. rule in 44 of 51 places. Make the shift end at 9:30 p.m.
and it names that rule in 0 of the 44. The teen still sees the late end.

**Under 14, no hours (3 misses: Nevada, New Hampshire, Alabama).** "Hired one employee who was then 13 years old." The age alone is the
problem, but with no hours, days or tasks the page stops at "nothing read" before the under-14 note.

### (b5) Task words: 1 miss

"At least 31 children aged 13 to 17 cleaned dangerous powered equipment on overnight shifts at meat and poultry plants" (Wisconsin). My word
list wants "meat" or "poultry" right next to "processing machine".

### (c) Really missing from the text: 1 miss

"Worked after 7 p.m. while school was in session, as well as past 9 p.m." (Florida). It does not say when "past 9 p.m." was. The label assumes
summer. Asking is the honest answer.

### (d) Doubtful answer key: 3 misses

I did not change any label.

- Washington, 16-year-old and a walk-behind trencher. The app flagged it under the federal digging rule. The answer key has no code for
  digging and uses "power machinery".
- Alabama, 13-year-old, 50 to 60 hours a week. The label is a limit for ages 14-15, and the text itself says
  "week type not stated". The app
  flagged the age.
- Illinois, "past 11 p.m. on school nights". The label wants the 7 p.m. and the 9 p.m. limits. On a school night only 7 p.m. applies, and the
  app flagged that one. Plain AI "missed" the same one.

## Plain AI's 6 misses and 1 false alarm

| What | Count | Why |
|---|---|---|
| Nevada: 18-hour week, 8-hour day, 40-hour week | 3 | My short version dropped "more than", as in (b2). It named only the 3-hour rule. |
| Washington: "under 18" worked over 8 hours a day; the same group before 5 a.m. | 2 | It said "can't tell". These do break Washington's own limits at any age under 18. But the prompt asked it only about federal and California law, and its code for an early start says "14-15 yr old". The app found the second one. |
| Illinois: 9 p.m. on a school night | 1 | Doubtful label, see (d). It named 7 p.m. |
| **False alarm:** legal week 47, Tennessee, age 16 | 1 | It answered "breaks some other state rule" and gave no reason. |

So all 6 trace back at least partly to how I set up the test: my short wording, my prompt or a debatable label. On a cleaner test plain AI
could well score higher than 78 of 84, not lower.

The false alarm: the app's saved read of that week is a cashier, 25.5 hours, Monday to Thursday ending 9 p.m. and Saturday ending 6 p.m., with
half-hour breaks. In my Tennessee rules, 16- and 17-year-olds may work until 10 p.m. before a school day and have no daily or weekly hour
limit, so nothing is broken. I can't say which rule the model had in mind. (I worked from the app's saved read because the original week file is
not on this computer.) One alarm in 56 is too few to call either system better.

## What would fix each cause

| Job | Fixes | Misses it touches | Needs paid AI calls? |
|---|---|---|---|
| F1 Reader accepts reports about other people, and must place every number it sees | b1, b2 | 31 | yes, small |
| F2 Unknown day: keep it when every answer breaks a rule | b4 | 3 | no |
| F3 A season for each shift | b3 | 3 | shares F1's calls |
| F4 Show an early start and a late end | b4 | 1 | no |
| F5 Under-14 note with no hours | b4 | 3 | no |
| F6 A second weekly total, and a "during school hours" box | b3 | 1 | shares F1's calls |
| F7 Meat-plant cleaning words | b5 | 1 | no |

"Touches" does not mean "would be found". Of F1's 31, some also need F2, F3, F5 or F6. **I make no guess at a new score.**

Every fix has the same danger: a reader or checker that tries harder can start flagging legal weeks. 0 false alarms is the app's best result,
so each job must also rerun the legal-week tests.

## How to prove a fix honestly

1. **Fix first, on other text.** Build and test with made-up stories and with v1 or v2, which are already used up. v3 may be used in unit
   tests, to check that a bug stays fixed. It may not be reported as "now finds X of 84".
2. **Freeze the code** and write down its git id.
3. **Build v4: a new held-out set** with no case, employer or incident from v1, v2 or v3. Someone who has not worked on the fixes picks the
   cases and does not look at app output.
   - Copy the source's own words. The dropped "more than" cost both systems.
   - Write the age and the season as the source gives them. If they are not stated, the right answer is "can't tell".
   - Before the freeze, add codes for digging and for state-only limits, ask plain AI about state law too, and settle the "school night after 9 p.m." question.
   - A person checks the labels before the run, or the result says no person did.
4. **Test what teens will really type.** Give the same events two ways: the agency's words, and a teen's telling written by someone who has
   not seen the app's prompt. Report them as two separate numbers. The first compares with v3's kind of text. The second is what the app is for.
5. **Make new legal weeks too,** including reports about other people ("12 teens worked ..."), because F1 opens that door.
6. **Commit the plan before the run:** the counts, the ranges, the comparison with plain AI on the same text, and what I may say if I lose.
7. **Run once. Publish whatever comes out,** next to the v3 number, not in place of it.

Until v4 is run, every page keeps the v3 numbers and says which version of the app they describe. The minute F1 to F7 are merged, "today's
app" is no longer the app that was scored.

## All 47 misses

Printed by the script. "Refused" means the reader said it was not a work story.

| # | Case / fact | State, age | Missed | Cause | What happened | Rule that is in the data |
|---|---|---|---|---|---|---|
| 1 | whd20230421/0 | GA, 14-15 | H_DURING_SCHOOL | b1 | refused | GA.under16.school_hours |
| 2 | whd20230421/0 | GA, 14-15 | H_GT3_SCHOOL_DAY | b1 | refused | US.14-15.hours.day.school_day |
| 3 | whd20230421/0 | GA, 14-15 | H_GT8_NONSCHOOL_DAY | b1 | refused | GA.14-15.hours.day.non_school_day |
| 4 | whd20230421/0 | GA, 14-15 | H_GT18_SCHOOL_WEEK | b1 | refused | US.14-15.hours.week.school_week |
| 5 | whd20230421/0 | GA, 14-15 | H_BEFORE_7AM | b1 | refused | US.14-15.time.default |
| 6 | whd20230421/0 | GA, 14-15 | H_AFTER_7PM | b1 | refused | US.14-15.time.default |
| 7 | whd20230530/0 | NV, 14-15 | H_BEFORE_7AM | b4 | early start and late end in one shift: only the late end is shown | US.14-15.time.default |
| 8 | whd20230530/0 | NV, 14-15 | H_AFTER_9PM | b3 | no box for "summer" on one shift, so code put it in January | US.14-15.time.summer |
| 9 | whd20230530/1 | NV, 14-15 | H_GT18_SCHOOL_WEEK | b2 | read as exactly 18 and exactly 8, which is legal; our own short version had dropped "more than" | US.14-15.hours.week.school_week |
| 10 | whd20230530/1 | NV, 14-15 | H_GT8_NONSCHOOL_DAY | b2 | read as exactly 18 and exactly 8, which is legal; our own short version had dropped "more than" | NV.14-15.hours.day |
| 11 | whd20230530/1 | NV, 14-15 | H_GT40_NONSCHOOL_WEEK | b3 | one box for a weekly total, already used by 18 | NV.14-15.hours.week |
| 12 | whd20230530/3 | NV, 13 | AGE_UNDER_14 | b4 | no hours to check, so the page stops before the under-14 note | US.min_age.14 |
| 13 | whd20221219-1/1 | FL, 14-15 | H_AFTER_7PM | b4 | breaks a rule both on a school day and off one, but two different rules, so code kept neither | FL.14-15.time.school_next_day |
| 14 | whd20221219-1/1 | FL, 14-15 | H_AFTER_9PM | c | "as well as past 9 p.m.": the season is not in the text | US.14-15.time.summer |
| 15 | whd20230329/0 | UT, 14-15 | H_AFTER_9PM | b3 | no box for "summer" on one shift, so code put it in January | US.14-15.time.summer |
| 16 | whd20210909-0/0 | NH, under 14 | AGE_UNDER_14 | b4 | no hours to check, so the page stops before the under-14 note | US.min_age.14 |
| 17 | whd20210909-0/1 | NH, under 14 | AGE_UNDER_14 | b1 | refused | US.min_age.14 |
| 18 | whd20230821/0 | FL, 14-15 | H_AFTER_7PM | b2 | five facts in the text; only the 18-hour week was filled in | FL.14-15.time.school_next_day |
| 19 | whd20230821/0 | FL, 14-15 | H_AFTER_9PM | b2 | five facts in the text; only the 18-hour week was filled in | US.14-15.time.summer |
| 20 | whd20230821/0 | FL, 14-15 | H_GT3_SCHOOL_DAY | b2 | five facts in the text; only the 18-hour week was filled in | FL.14-15.hours.day.school_day |
| 21 | whd20230821/0 | FL, 14-15 | H_GT8_NONSCHOOL_DAY | b2 | five facts in the text; only the 18-hour week was filled in | FL.14-15.hours.holiday_summer |
| 22 | whd20220628-0/0 | NJ, 14-15 | H_AFTER_9PM | b3 | no box for "summer" on one shift, so code put it in January | NJ.14-15.non_school_week |
| 23 | wa-lni-2024-rotschy/0 | WA, 16 | T_POWER_MACHINERY | d | the app did flag the trencher, under the digging rule; the scoring list has no code for it | **none** |
| 24 | whd20220802/0 | FL, 14-15 | H_AFTER_7PM | b1 | refused | FL.14-15.time.school_next_day |
| 25 | whd20220802/0 | FL, 14-15 | H_GT3_SCHOOL_DAY | b1 | refused | FL.14-15.hours.day.school_day |
| 26 | whd20231113/0 | AL, under 16 | H_AFTER_7PM | b1 | refused | AL.14-15.time.school |
| 27 | whd20231113/0 | AL, under 16 | H_AFTER_9PM | b1 | refused | AL.14-15.time.summer |
| 28 | whd20231113/0 | AL, under 16 | H_GT3_SCHOOL_DAY | b1 | refused | AL.14-15.hours.day.school_day |
| 29 | whd20231113/0 | AL, under 16 | H_GT18_SCHOOL_WEEK | b1 | refused | AL.14-15.hours.week.school_week |
| 30 | wa-lni-2023-tpc-snoqualmie/0 | WA, under 18 | H_GT8_NONSCHOOL_DAY | b1 | refused | US.14-15.hours.day.non_school_day |
| 31 | wa-lni-2023-tpc-snoqualmie/1 | WA, under 18 | H_DURING_SCHOOL | b1 | refused | US.14-15.hours.outside_school |
| 32 | whd20240206-0/0 | MI, 14-15 | H_GT18_SCHOOL_WEEK | b1 | refused | MI.under16.hours.week.school_week |
| 33 | whd20240206-0/0 | MI, 14-15 | H_AFTER_7PM | b1 | refused | MI.under16.time.school_year |
| 34 | whd20240206-0/0 | MI, 14-15 | H_AFTER_9PM | b1 | refused | MI.under16.time.summer |
| 35 | wa-lni-2020-fisher-scones/0 | WA, 14-17 | H_DURING_SCHOOL | b1 | refused | US.14-15.hours.outside_school |
| 36 | whd20240530/0 | AL, 13 | AGE_UNDER_14 | b4 | no hours to check, so the page stops before the under-14 note | US.min_age.14 |
| 37 | whd20240530/1 | AL, 13 | H_GT40_NONSCHOOL_WEEK | d | 14-15 limit on a 13-year-old; the text says the week type is not stated; the app did flag the age | **none** |
| 38 | whd20230822~atticus/0 | SC, 14-15 | H_AFTER_7PM | b1 | refused | SC.14-15.time.school |
| 39 | whd20230822~atticus/0 | SC, 14-15 | H_AFTER_9PM | b1 | refused | SC.14-15.time.summer |
| 40 | whd20230822~atticus/0 | SC, 14-15 | H_GT3_SCHOOL_DAY | b1 | refused | SC.14-15.hours.day.school_day |
| 41 | whd20230822~atticus/0 | SC, 14-15 | H_GT8_NONSCHOOL_DAY | b1 | refused | SC.14-15.hours.day.non_school_day |
| 42 | whd20230822~atticus/0 | SC, 14-15 | H_GT18_SCHOOL_WEEK | b1 | refused | SC.14-15.hours.week.school_week |
| 43 | il-ag-2026-lockor-mcdonalds/0 | IL, 14-15 | H_AFTER_9PM | d | "school nights": the 7 p.m. limit is the one that applies, and the app flagged it | IL.14-15.time.summer |
| 44 | il-ag-2026-lockor-mcdonalds/1 | IL, 14-15 | H_GT8_NONSCHOOL_DAY | b4 | same: over 3 h on a school day, over 8 h on any day, so code kept neither | IL.14-15.hours.day.any |
| 45 | whd20221109/0 | WI, 13-17 | T_MEAT_POULTRY | b5 | "cleaning dangerous powered equipment at meat and poultry plants" matches no task words | US.under18.HO10.meat_slicer_or_meat_machines |
| 46 | whd20221109/1 | WI, 13 | AGE_UNDER_14 | b1 | refused | US.min_age.14 |
| 47 | whd20230105-0/0 | SC, 14-15 | H_AFTER_7PM | b4 | breaks a rule both on a school day and off one, but two different rules, so code kept neither | SC.14-15.time.school |

Row codes: `H_GT3` more than 3 hours on a school day; `H_GT8` more than 8 hours on another day; `H_GT18` and `H_GT40` the school-week and
other-week totals; `T_` a banned task; `AGE_UNDER_14` below the minimum age.

## Fix jobs for the planner

Size: S = about one file plus tests, M = two to four files plus tests, L = more, or needs new data. F1, F2, F3, F5 and F6 share files, so they
belong in **one lane, in this order: F2, F5, F3 + F6, F1**. F4 and F7 can run beside them. F8 comes last.

| Job | What to do | Files | Size | Done when |
|---|---|---|---|---|
| **F2** Unknown day (do first) | When the day is unknown and each answer breaks a rule of the same kind (daily hours, or clock time), keep one "may break the rule" and show both limits: "3 hours on a school day, 8 on other days. You worked 9." If one answer breaks nothing, keep asking, as now. | `lib/hybrid/verify.ts` (`intersect`), result wording in `lib/rules/live/findings.ts` and `lib/i18n/` (EN + ES), `tests/hybrid/verify.test.ts` | M | Both rows in the table under (b4) read 51, 51, 51; a 5-hour day with no day given still only asks; legal weeks still 0 |
| **F5** Under 14, no hours | If the age is under 14 and the story is about a job, show the under-14 note even with no hours. | `lib/hybrid/storyFacts.ts`, `components/pages/StoryView.tsx`, `lib/hybrid/verify.ts`, `tests/hybrid/story-090.test.ts` | S | "I'm 13 and I work at a rink" shows the note with its exceptions |
| **F3** Season per shift | Add "summer / school year / not said" to each shift. A summer shift goes in a summer week. Show it on the confirm screen so the teen can fix it. | `lib/hybrid/schema.ts`, `lib/ai/story.ts`, `lib/hybrid/verify.ts`, `components/pages/StoryView.tsx`, `lib/i18n/`, `tests/hybrid/` | M | "Past 9 p.m. in July" names the summer limit; season not said still asks |
| **F6** Second weekly total, during-school box | Let the form hold a school-week and an other-week total, and "worked during school hours" with no clock times. | same files as F3; do them together | M | Both can be typed, confirmed and flagged; no clock time is made up on screen |
| **F1** Reader | Accept a report about other teens. "Not about work" only if there is no job in it. Each number, time and "more than" in the text must land in the form or be listed as "not placed", and the app shows that list. Add a code check that compares the numbers in the text with the form. | `lib/ai/story.ts`, `lib/hybrid/schema.ts`, `components/pages/StoryView.tsx`, `lib/i18n/`, `tests/hybrid/` | M, paid | New made-up reports and teen stories are read, the same text gives the same answer on repeat runs, and non-work text is still refused. Needs a small cap set by the planner (the v3 run was about 290 calls for $4.89) |
| **F4** Early and late | Report a too-early start and a too-late end separately for the same shift. | `lib/rules/live/engine.ts` (`outsideClock`), `lib/rules/live/adapt.ts` (`strictestHits`), `lib/rules/live/findings.ts`, `tests/rules/` | S-M | 5:30 a.m. to 9:30 p.m. names both ends in all 44 places that name an early start today; counts elsewhere on the page still add up |
| **F7** Meat-plant words | Match cleaning powered equipment at a meat or poultry plant. Do not match a deli counter, a grocery store or washing dishes. | `lib/rules/taskWords.ts`, `tests/rules/coverage-060.test.ts` | S | New yes and no examples pass |
| **F8** v4 test | As in "How to prove a fix honestly". Build and freeze in a lane that did none of F1 to F7. | `scripts/proof/` (new `v4.mjs`, codes in `mapping2.mjs`), `docs/proof/v4/`, the data repo | L, paid | Plan committed before the run, run once, published either way |

If time is short: do F2, F4 and F5. They need no AI calls and they fix what a teen sees today. If F1 to F7 ship and v4 does not, keep the v3
numbers and say plainly that they are from the version before the fixes.
