# LIMITS — what First Job Guard can and can't check

Read on 2026-12-19 (first ten states) and 2026-12-23 (ten more states and the retried gaps). I wrote this from the rule files in this folder, so it lists the real edges of the data.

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
6. **Work permits and papers.** The app cannot see a permit. It only says that one may be needed. Each state's permit rule, where I found one, is in the data as a reminder. Texas, Tennessee and Arizona: no clear statement found, so the app says nothing about permits there.
7. **Waivers and parent or school OKs.** FL (30-hour week), OH (9 PM with a parent's OK), NC (night work with a parent and principal OK), TN (midnight on up to 3 school nights with a signed parent form) and WA (longer hours with a state permit or a school program) have waivers. A shift past the limit shows as "may break the rule" with a note that a waiver may exist.
8. **Exceptions the app can't see.** A graduated student, a school-run work-experience program (WECEP), and the narrow federal exception for 17-year-old drivers (HO2) all depend on facts outside the schedule. The 17-year-old driving case shows "can't tell".
9. **Local minimum wages.** Many California cities, some Washington cities and some Maryland counties set a higher minimum than the state. I recorded Oakland, San Francisco and Hayward. The app does not know the teen's city, so it checks the state rate and says a higher local rate may apply. Other states may have local rates I did not look up.
10. **Whether a day was a "school day".** The app uses the school calendar the teen enters. Rules define school days differently (California: 240 minutes or more of school; federal: school in session; others: not stated). A week with one school day counts as a school week in the app.
11. **Unpaid breaks.** The app subtracts the unpaid break the teen enters. If the break was not really free time, the hours can be wrong.
12. **Midnight shifts.** Hours are counted on the date the shift started. A shift that crosses midnight is not split across two days.
13. **Which task tag fits.** The app maps what the teen says they do (for example a deli slicer or a forklift) to a rule tag. A wrong tag gives a wrong answer.
14. **The first 90 days wage.** Federal law lets a boss pay $4.25 for the first 90 days to workers under 20. The app can't see if a boss is using this, so a low rate in that window shows "can't tell" for state minimums.
15. **How big the employer is.** Ohio's minimum ($405,000 a year in 2026, $419,000 in 2027), Missouri's (shops and service businesses under $500,000) and Maryland's (food places under $400,000) leave small employers out. The app flags the pay as "may break the rule" and the wording says the size matters.
16. **What kind of job it is.** New Jersey lets 16-17s in restaurants and seasonal amusements work until 3 AM in summer; Massachusetts lets restaurant and racetrack workers go to midnight. The app only flags what breaks the rule in every kind of job, so a New Jersey summer shift ending between 11 PM and 3 AM, or a Massachusetts shift ending between 11:30 PM and midnight, is NOT flagged. The wording tells the teen the earlier limit for most jobs.
17. **Minimum wage under 18 in New Jersey and Virginia.** Both leave some or all under-18 workers out, depending on the job or on hours and student status. Under 18, the app checks only the federal $7.25 there.
18. **Days in a row across two weeks.** New Jersey says 6 days in a row. The app looks at one Monday-Sunday week, so a run that crosses into the next week is missed.

## Rules in the data that the app should only show, not test

These have no number to check against a shift. They are in the data for the app to display as a short reminder (their `check.type` is not one the checker uses): definitions, info, exceptions, permit reminders, minimum-age statements, complaint pages, rest breaks (CA, WA), final pay, waiting-time pay, the seventh-day rule, double time past 12 hours (CA), and the "no state limit" notes for TX, GA, IL, IN and MO 16–17, and Maryland's 8 hours off in every 24.

Also not tested: Michigan's average-of-8-hours-a-day rule, and California's second meal break after 10 hours.

## Places where I could not read an official page ("can't tell")

Full list with reasons is in each `rules.*.json` under `gaps`, and in `STATES.md`.

- **California:** the hours law itself (Labor Code 1391) is still blocked, so hours rules come from two state labor agency papers that agree. Local minimum wages: Fremont, San Jose and other cities not read.
- **Texas:** work permits, nothing clear found.
- **New York:** tipped wage varies by region and kind of job, so it is not checked.
- **Illinois:** the state gives no hours limits for 16–17 (federal has none either).
- **Ohio, Missouri:** the size of the employer (see 15).
- **Georgia:** the state does not take wage complaints; the app points to the U.S. Department of Labor.
- **North Carolina:** many state hours rules leave out employers covered by the federal law. The app checks both and says so.
- **New Jersey:** pay under 18, and summer nights at 16–17 (see 16 and 17).
- **Virginia:** pay under 18, and no hours rule found for 16–17.
- **Washington:** city wages, and the tipped rule at 14–15.
- **Arizona:** the 2027 minimum wage (the app uses 2026's $15.15 as a floor, so pay between $15.15 and the real 2027 number is NOT flagged), and rules for 16–17, breaks and permits.
- **Tennessee:** work permits.
- **Massachusetts:** mass.gov blocked my downloads. In June the state limit under 16 is still 7 PM, but the app uses the summer limit from June 1, so a June shift ending between 7 and 9 PM is NOT flagged.
- **Indiana:** the state's own hour numbers for 14–15; the federal numbers are used.
- **Maryland:** pay at 14–15, county wages, and tipped pay under 18.
- **Wisconsin:** no hours limits found for 16–17.
- **Any other state** (not one of the twenty): federal only. The app must say "federal only — can't tell for this state".

## Pages that only a copy read, not a script

The U.S. Department of Labor pages (fact sheets, minimum wage, overtime, tipped table), the California complaint and news pages, and the two Texas pages blocked automatic downloads. A separate fetch step read them, so my script could only check the quotes against that copy. See `CREDITS.md`. A person should re-open these before the app goes live.

## Rules change

Everything here is true as of the date next to each rule (2026-12-19 or 2026-12-23). Minimum wages change on January 1 in several states. Rules whose id ends in `.2026` or `.2027` count only for pay periods in their `effective`/`until` dates; that goes for tipped rules too. The app should show the "read on" date next to each rule.
