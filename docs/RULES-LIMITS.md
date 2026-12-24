# LIMITS — what First Job Guard can and can't check

Read on 2026-12-19 (first ten states) and 2026-12-23 (every other state, Washington, D.C., and the retried gaps). I wrote this from the rule files in this folder, so it lists the real edges of the data.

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

1. **Tip pooling and who keeps tips.** The app sees tip totals at most. It cannot tell if a boss took tips or shared them with managers. A pay stub here has no tips line. So when the hourly pay is under the full minimum but at or above the lowest cash pay for tipped workers ($2.13 in Texas), the app asks "Do you get tips at this job?". No answer, or "yes", is "can't tell" with nothing owed. Only "no" can show "may break the rule". It never adds up the tips itself. For dates before a state's first tipped number, the app asks from 30% under that number, for each year back. After the last number, it asks from that number up. The 30% is my own margin, not a legal number. It never asks under the federal $2.13. The app doesn't have the overtime math for tipped workers, so it never names an overtime amount for them. It says overtime "may break the rule" only when the stub pays less than 1.5 times the cash wage for those hours. Otherwise it is "can't tell". When it asks about tips, it names the $4.25 federal youth wage only where the full minimum is the federal $7.25. In Alaska, under 18, it asks only up to 30 hours a week, because over that the state minimum counts and tips don't.
   - **Store hours in a job ad.** "Store hours: Mon-Sat 8am-9pm, Sun 10am-6pm" is not a shift. When the words could mean either, the app keeps the time as a shift: "Open every day 4pm-10pm", or a second time that repeats a day or starts after 1 PM.
2. **Piece-rate pay.** Pay per item or per job is not an hourly rate, so I do not test it against the minimum.
3. **Farm and agricultural work.** The federal and state rules I recorded are the non-farm ones. Farm work has different age and hour rules that I did not record.
4. **Family businesses.** Work for a parent's business may be treated differently. I did not record any family-business rule, and the app cannot see who owns the business.
5. **Whether the federal or the state law covers this job.** Coverage depends on the employer's yearly sales and on the kind of work (the tests are in the federal and state laws). The app applies each rule on its own and says that the stricter one counts. If a state says its rule only covers some employers, the app cannot tell if this employer is one of them. North Carolina is the clearest case (see its gap in `STATES.md`).
6. **Work permits and papers.** The app cannot see a permit. It only says that one may be needed. Each state's permit rule, where I found one, is in the data as a reminder. Texas, Tennessee, Arizona, Idaho, Nevada and South Dakota: no clear statement found, so the app says nothing about permits there. Wyoming only asks a boss to keep proof of age.
7. **Waivers and parent or school OKs.** FL (30-hour week), NY (midnight instead of 10 PM at 16–17 with written permission from a parent, and from the school too before a school day), OH (9 PM with a parent's OK), NC (night work with a parent and principal OK), TN (midnight on up to 3 school nights with a signed parent form) and WA (longer hours with a state permit or a school program) have waivers. So do Kentucky and Minnesota (a parent's note moves the limits at 16–17), Nebraska (a state permit for later nights at 14–15), Alabama (a school superintendent can give an exemption), and Colorado, Vermont, Utah, Maine and Oklahoma (a school can release a teen from some limits). In Utah, a parent's OK also lifts the state limits for casual, now-and-then work. In West Virginia, an approved school work program can allow 23 hours in a school week. A shift past the limit shows as "may break the rule" with a note that a waiver may exist.
8. **Exceptions the app can't see.** A graduated student, a school-run work-experience program (WECEP), and the narrow federal exception for 17-year-old drivers (HO2) all depend on facts outside the schedule. The 17-year-old driving case shows "can't tell". Many states also leave out teens who finished high school, are married or are parents (Arkansas, Colorado, Connecticut, Kentucky, Louisiana, Maine, Utah, West Virginia), and some 16–17 limits count only for teens enrolled in school (Alabama, Connecticut, Maine, Minnesota, Nevada, New Hampshire). The app can't see any of that, so it may flag a teen who is fine. The sentence says who is left out.
9. **Local minimum wages.** Many California cities, some Washington cities and some Maryland counties set a higher minimum than the state. I recorded Oakland, San Francisco and Hayward. The app does not know the teen's city, so it checks the state rate and says a higher local rate may apply. Colorado (Denver, Edgewater, Boulder), Maine (Portland, Rockland), Minnesota (Minneapolis, St. Paul) and New Mexico (Santa Fe, Las Cruces) have higher local rates too. Oregon has three rates by county, so there pay from $14.55 up to $16.80 shows "can't tell". Other states may have local rates I did not look up.
10. **Whether a day was a "school day".** The app uses the school calendar the teen enters. Rules define school days differently (California: 240 minutes or more of school; federal: school in session; others: not stated). A week with one school day counts as a school week in the app. Some states need more school days than that: Maine's 24 hours at 16–17 counts only in weeks with 3 or more school days (50 hours in shorter weeks and in the first and last school week), so there the app can flag a teen who is fine. New Hampshire's 35 hours (weeks with 5 school days), North Dakota's 18 hours (weeks with 4 or more) and Delaware's 18 hours (weeks with 5) are shown, not tested.
11. **Unpaid breaks.** The app subtracts the unpaid break the teen enters. If the break was not really free time, the hours can be wrong.
12. **Midnight shifts.** Hours are counted on the date the shift started. A shift that crosses midnight is not split across two days. Arkansas (10 hours), Colorado and Minnesota (8 hours) count any 24 hours in a row, and Wyoming counts 8 hours in any 12. The app counts calendar days, so it can miss a late shift followed by an early one.
13. **Which task tag fits.** The app maps what the teen says they do (for example a deli slicer or a forklift) to a rule tag. A wrong tag gives a wrong answer.
14. **The first 90 days wage.** Federal law lets a boss pay $4.25 for the first 90 days to workers under 20. The app can't see if a boss is using this, so a low rate in that window shows "can't tell" for state minimums.
15. **How big the employer is.** Ohio's minimum ($405,000 a year in 2026, $419,000 in 2027), Missouri's (shops and service businesses under $500,000) and Maryland's (food places under $400,000) leave small employers out. So do Arkansas and Nebraska (fewer than 4 workers), Montana ($110,000 or less a year), Kentucky (some very small shops), West Virginia (fewer than 6 in one place), Vermont (one worker) and Iowa (under $300,000 a year). Some meal break rules also skip very small shifts (Rhode Island, Connecticut, Maine, North Dakota, Nevada). The app flags the pay as "may break the rule" and the wording says the size matters.
16. **What kind of job it is.** New Jersey lets 16-17s in restaurants and seasonal amusements work until 3 AM in summer; Massachusetts lets restaurant and racetrack workers go to midnight. The app only flags what breaks the rule in every kind of job, so a New Jersey summer shift ending between 11 PM and 3 AM, or a Massachusetts shift ending between 11:30 PM and midnight, is NOT flagged. The wording tells the teen the earlier limit for most jobs. In Connecticut the night limit at 16–17 depends on the job (10 PM in stores on school nights, 11 PM in restaurants), so the app only flags after 11 PM, or after midnight when there is no school the next day. Most Connecticut jobs also need you to be 16, and the ones open at 14–15 are mostly for school vacations; the app shows that but can't check it. New Mexico's 10 hours a day for hotels and restaurants and New Hampshire's caps for manual work are shown, not tested.
17. **Minimum wage under 18.** Some states leave some or all under-18 workers out, or let a boss pay them less, depending on the job, the hours or student status: New Jersey, Virginia, Washington, D.C., Oklahoma, Alaska (30 hours a week or less), Idaho (under 16, up to 4 hours a day), Kansas (part-time, 18 and under), Vermont and West Virginia (students). Where that is so, the app checks the federal $7.25, or shows "can't tell" between the two numbers. Colorado lets a boss pay under-18s 15% less, and so does Connecticut for the first 90 days of a first job. Nebraska has its own youth minimum at 14–15 ($13.50) and a 90-day training wage at 16–19.
18. **Days in a row across two weeks.** New Jersey and Pennsylvania say 6 days in a row. The app looks at one Monday-Sunday week, so a run that crosses into the next week is missed. The same is true for Maine.
19. **How a break was taken.** The app only knows how many break minutes there were, not when. It can't see if a break came too late, was split up, or was a paid break. Louisiana's check is loosened to 20 minutes, because the law forgives small slips. West Virginia's 20-minute break is normally a paid one, so there the app only ever says "can't tell".
20. **Daily overtime.** Alaska (after 8 hours), Colorado (after 12) and Nevada (after 8 at lower pay) have it. Kentucky and Connecticut restaurants have extra pay for a seventh day of work. The app checks weekly overtime only.

## Rules in the data that the app should only show, not test

These have no number to check against a shift. They are in the data for the app to display as a short reminder (their `check.type` is not one the checker uses): definitions, info, exceptions, permit reminders, minimum-age statements, complaint pages, rest breaks (CA, WA), final pay, waiting-time pay, the seventh-day rule, double time past 12 hours (CA), and the "no state limit" notes for TX, GA, IL, IN and MO 16–17, and Maryland's 8 hours off in every 24. In the newer states the same goes for school-week caps that depend on how many school days there were (New Hampshire, North Dakota), caps for one kind of job (New Mexico hotels and restaurants, New Hampshire manual work), and rest breaks with no number of minutes (Vermont).

Also not tested: Michigan's average-of-8-hours-a-day rule, and California's second meal break after 10 hours.

## Places where I could not read an official page ("can't tell")

Full list with reasons is in each `rules.*.json` under `gaps`, and in `STATES.md`.

- **California:** the hours law itself (Labor Code 1391) is still blocked, so hours rules come from two state labor agency papers that agree. Local minimum wages: Fremont, San Jose and other cities not read.
- **Texas:** work permits, nothing clear found.
- **New York:** tipped cash pay depends on the place and the kind of job, and only hotels and restaurants may count tips (`dol.ny.gov`, read 2026-12-23). The app doesn't know either, so from $10.70 (the lowest one) up to the full minimum it asks about tips and then says "can't tell".
- **Illinois under 18:** the law lets a boss count tips for up to 40% of the minimum (820 ILCS 105/4, read 2026-12-23). With the $13.00 youth minimum that makes $7.80. That is my own math: the state's labor pages print only $9.00. So pay from $7.80 up is "can't tell", never "OK".
- **Illinois:** the state gives no hours limits for 16–17 (federal has none either).
- **Ohio, Missouri:** the size of the employer (see 15).
- **Georgia:** the state does not take wage complaints; the app points to the U.S. Department of Labor. Georgia's own hours limits at 14–15 are looser than the federal ones, so the federal ones usually decide.
- **Ohio:** the state's summer ends September 1, but the app's runs through Labor Day, so a 7–9 PM shift at 14–15 in the first days of September isn't flagged under Ohio's rule.
- **Pennsylvania:** at 16–17, a school-day shift that ends between midnight and 1 AM is flagged even when there's no school the next day, though a U.S. Labor Department table says 1 AM is fine then.
- **North Carolina:** many state hours rules leave out employers covered by the federal law. The app checks both and says so.
- **New Jersey:** pay under 18, and summer nights at 16–17 (see 16 and 17).
- **Virginia:** pay under 18, and no hours rule found for 16–17.
- **Washington:** city wages, and the tipped rule at 14–15.
- **Arizona:** the 2027 minimum wage (the app uses 2026's $15.15 as a floor, and pay from there up to 10% above it shows "can't tell" in 2027), and rules for 16–17, breaks and permits.
- **Tennessee:** work permits.
- **Massachusetts:** mass.gov blocked my downloads. In June the state limit under 16 is still 7 PM, but the app uses the summer limit from June 1, so a June shift ending between 7 and 9 PM is NOT flagged.
- **Indiana:** the state's own hour numbers for 14–15; the federal numbers are used.
- **Maryland:** pay at 14–15, county wages, and tipped pay under 18.
- **Wisconsin:** no hours limits found for 16–17.
- **Alabama, Louisiana, Oklahoma:** the state gives no tipped number of its own, so only the federal tipped rule is checked. Louisiana: no state page says there is no break at 16–17.
- **Alaska, Colorado, Nevada:** daily overtime is not checked (see 20).
- **Connecticut:** seventh-day pay in restaurants, and the kind of job (see 16). In June the state limit under 16 is still 7 PM, but the app uses the summer limit from June 1, so a June shift ending between 7 and 9 PM is NOT flagged.
- **Arkansas:** a boss with a state certificate can pay full-time students 85%. The app can't see the certificate.
- **New Hampshire:** a state rule caps shifts at 8 hours in a week with more than 2 nights past 8 PM, but the law behind it was repealed in 2022. I can't tell if it still counts, so it is not checked.
- **Alabama, Nevada:** the school-night limits also cover 18-year-olds still in high school. The sentence says so, but the app doesn't check it, because it can't see who is still in school.
- **Hawaii:** no page says plainly that workers 16 and older get no meal break.
- **Idaho, Nevada, South Dakota:** work permits, nothing clear found.
- **Iowa:** no state overtime rule found.
- **Kansas:** the labor department's own site would not open, so rules come from the state law. Nothing found on breaks, or on hours at 16–17.
- **Delaware:** 8 hours off in a row at under 18 is shown, not checked. Whether the state set a lower learner wage by regulation (that page would not load).
- **Kentucky:** the 1 AM limit at 16–17 is not checked on Saturdays, and extra pay for a seventh day is not checked.
- **Mississippi (PARTIAL):** the state's own law code is only on an outside site that my tools couldn't read. The hours law I could read is only about mills, canneries and factories. For ordinary jobs, the app checks the federal rules and says so. A U.S. Labor Department table says those workplaces also need school papers under 16. Nothing found on breaks, 16–17 hours, or papers for ordinary jobs.
- **Montana:** no page says plainly that 16–17s have no hours limit, or that no permit is needed.
- **Nebraska:** the state law says nothing about working in school hours at 14–15 (the federal rule is checked). Omaha and Lincoln passed their own pay rules in 2026 and the state is fighting Omaha's in court, so the app checks the state numbers only.
- **South Carolina:** no state page says plainly that there is no state minimum wage or tipped rate, so the federal ones are checked.
- **Oregon:** pay between the lowest and highest county rate, and pay after June 30, 2027 (the new number is not out yet).
- **Rhode Island:** tipped pay at 14–15.
- **Vermont:** no page says plainly that 16–17s have no hours limit.
- **Washington, D.C.:** breaks, working in school hours at 14–15, tipped pay under 18, and pay after June 30, 2027. A new D.C. teen work bill (B26-0428) was still pending when I checked.
- **Wyoming:** the labor department's site would not open, so rules come from the state law. No weekly number at 14–15, nothing on 16–17 hours, nothing on breaks.
- **U.S. territories** (Puerto Rico, Guam and others): federal only. The app must say "federal only — can't tell for this place".

## Pages that only a copy read, not a script

The U.S. Department of Labor pages (fact sheets, minimum wage, overtime, tipped table), the California complaint and news pages, and the two Texas pages blocked automatic downloads. A separate fetch step read them, so my script could only check the quotes against that copy. See `CREDITS.md`. A person should re-open these before the app goes live.

## Rules change

Everything here is true as of the date next to each rule (2026-12-19 or 2026-12-23). Minimum wages change on January 1 in several states. Rules whose id ends in `.2026` or `.2027` count only for pay periods in their `effective`/`until` dates; that goes for tipped rules too. The app should show the "read on" date next to each rule. When a pay period ends after the last number in the table (most states: after December 31, 2027; Washington, D.C. and Oregon: after June 30, 2027), pay from that number up to 10% above it, for each year past it, shows "can't tell". The 10% is my own margin, not a legal number. Hawaii's law already sets $18.00 from January 1, 2028, so the app uses that as the number to reach then. States with a fixed amount in the law and no yearly raise keep their number.
