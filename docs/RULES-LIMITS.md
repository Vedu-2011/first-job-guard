# LIMITS — what First Job Guard can and can't check

Read on 2026-12-19. I wrote this from the rule files in this folder, so it lists the real edges of the data.

## The exact disclaimer sentence

Show this sentence, word for word, wherever the app shows a result (it is also `DISCLAIMER` in `ts/rules.ts` and `disclaimer` in every `rules.*.json`):

> This is information, not legal advice. A shift that may break a rule is not a finding that anyone broke the law; only a court or the labor agency can decide that.

Wording the app must use: "may break the rule", "can't tell". Never "your boss broke the law".

## What the app can check (from hours, dates and pay only)

- Daily and weekly hour limits, the clock window (earliest start, latest end), days in a row, and meal breaks that are on the schedule.
- Pay against the minimum wage, tipped cash wage, and overtime, when the pay stub shows hours and pay.
- Tasks, only when the teen (or the app) picks a task tag.

## What the app can NOT check

These need facts the app never sees. Each one should show as "can't tell", never as a finding.

1. **Tip pooling and who keeps tips.** The app sees tip totals at most. It cannot tell if a boss took tips or shared them with managers.
2. **Piece-rate pay.** Pay per item or per job is not an hourly rate, so I do not test it against the minimum.
3. **Farm and agricultural work.** The federal and state rules I recorded are the non-farm ones. Farm work has different age and hour rules that I did not record.
4. **Family businesses.** Work for a parent's business may be treated differently. I did not record any family-business rule, and the app cannot see who owns the business.
5. **Whether the federal or the state law covers this job.** Coverage depends on the employer's yearly sales and on the kind of work (the tests are in the federal and state laws). The app applies each rule on its own and says that the stricter one counts. If a state says its rule only covers some employers, the app cannot tell if this employer is one of them. North Carolina is the clearest case (see its gap in `STATES.md`).
6. **Work permits and papers.** The app cannot see a permit. It only says that one may be needed. California needs a school permit for everyone under 18; I did not check permit rules for the other states beyond a reminder.
7. **Waivers and parent or school OKs.** FL (30-hour week), OH (9 PM with a parent's OK) and NC (night work with a parent and principal OK) have waivers. A shift past the limit shows as "may break the rule" with a note that a waiver may exist.
8. **Exceptions the app can't see.** A graduated student, a school-run work-experience program (WECEP), and the narrow federal exception for 17-year-old drivers (HO2) all depend on facts outside the schedule. The 17-year-old driving case shows "can't tell".
9. **Local minimum wages.** Many California cities and counties set a higher minimum than the state. I could not read those city pages, so the app uses the state rate and says a higher local rate may apply. Other states may have local rates I did not look up.
10. **Whether a day was a "school day".** The app uses the school calendar the teen enters. Rules define school days differently (California: 240 minutes or more of school; federal: school in session; others: not stated). A week with one school day counts as a school week in the app.
11. **Unpaid breaks.** The app subtracts the unpaid break the teen enters. If the break was not really free time, the hours can be wrong.
12. **Midnight shifts.** Hours are counted on the date the shift started. A shift that crosses midnight is not split across two days.
13. **Which task tag fits.** The app maps what the teen says they do (for example a deli slicer or a forklift) to a rule tag. A wrong tag gives a wrong answer.
14. **The first 90 days wage.** Federal law lets a boss pay $4.25 for the first 90 days to workers under 20. The app can't see if a boss is using this, so a low rate in that window shows "can't tell" for state minimums.

## Rules in the data that the app should only show, not test

These have no number to check against a shift. They are in the data for the app to display as a short reminder (their `check.type` is not one the checker uses): definitions, info, exceptions, permit reminders, minimum-age statements, complaint pages, rest breaks (CA), final pay, waiting-time pay, the seventh-day rule, double time past 12 hours (CA), and the "no state limit" notes for TX, GA and IL 16–17.

Also not tested: Michigan's average-of-8-hours-a-day rule, and California's second meal break after 10 hours.

## Places where I could not read an official page ("can't tell")

Full list with reasons is in each `rules.*.json` under `gaps`, and in `STATES.md`.

- **California:** the hours law itself (Labor Code 1391) was blocked, so hours rules come from the state labor agency's summary chart, which cites it. Local 2027 minimum wages: can't tell.
- **Florida:** the state minimum wage page was blocked. $15.00 comes from the U.S. Department of Labor table only. Work permit rules: not recorded.
- **New York:** meal break rule and any youth minimum wage: not recorded. Tipped wage: varies by region and employer, so not a single number.
- **Pennsylvania:** two state pages disagree on the under-16 night limit. I used the Child Labor Act page and marked the other as can't tell.
- **Illinois:** the meal rule for 16–17 and adults: not recorded.
- **Ohio:** the state's own minimum wage page was not reached, so the 2027 rate is can't tell. The $11.00 and $5.50 figures come from the U.S. Department of Labor table (employers with $405,000 or more in yearly sales).
- **Georgia, Texas:** no break rule found.
- **North Carolina:** no clock window for 14–15 on the page I saved, so the federal one is used. The FLSA-covered-employer exemption is noted but not tested.
- **Michigan:** the state complaint page was blocked, and the 2027 tipped cash wage is not on the table I read.
- **Any other state** (not one of the ten): federal only. The app must say "federal only — can't tell for this state".

## Pages that only a copy read, not a script

The U.S. Department of Labor pages (fact sheets, minimum wage, overtime, tipped table), the California complaint and news pages, and the two Texas pages blocked automatic downloads. A separate fetch step read them, so my script could only check the quotes against that copy. See `CREDITS.md`. A person should re-open these before the app goes live.

## Rules change

Everything here is true as of 2026-12-19. Minimum wages change on January 1 in several states. The app should show the "read on" date next to each rule.
