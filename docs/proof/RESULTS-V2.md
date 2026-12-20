# Results — the FRESH v2 held-out set (scored once)

**Headline sentence (true as written):**

> On 62 real held-out cases that I froze before scoring anything (95 facts with an age stated, 92 with a label), the plain AI model found 129 of 131 labelled violations (98.5%), the app's rule table alone found 72 of 131 (55.0%), and the app in hybrid mode (the AI reads the story, code verifies every finding) found 58 of 131 (44.3%); of what each flagged, 82.2% (plain AI), 97.3% (table) and 80.6% (hybrid) matched the label; hybrid does not clear the pre-decided bar over the table, and the plain AI model is ahead of hybrid on both. Every real case is a violation, so this says nothing about false alarms.

**Claim rules (decided before the run, docs/proof/v2/PRE-RUN.md):**

- no clear winner between App strict (rule table only) and the plain AI model; the claim "App strict (rule table only) beats the plain AI model" is NOT made. (recall 55.0% vs 98.5%, intervals do not overlap; precision 97.3% vs 82.2%, intervals do not overlap)
- the plain AI model BEATS App hybrid as shipped — verified (precision and recall both at least as high, plus an interval gap). (recall 44.3% vs 98.5%, intervals do not overlap; precision 80.6% vs 82.2%, intervals overlap)
- the plain AI model BEATS App hybrid as shipped — verified + also found by code (precision and recall both at least as high, plus an interval gap). (recall 44.3% vs 98.5%, intervals do not overlap; precision 78.4% vs 82.2%, intervals overlap)
- no clear winner between Table + plain AI on unmapped (PROOF-V2 definition) and the plain AI model; the claim "Table + plain AI on unmapped (PROOF-V2 definition) beats the plain AI model" is NOT made. (recall 87.8% vs 98.5%, intervals do not overlap; precision 85.2% vs 82.2%, intervals overlap)

- "App hybrid as shipped — verified" beats "App strict": NO (the pre-decided rule is not met) — recall 44.3% vs 55.0%, precision 80.6% vs 97.3%.
- "App hybrid as shipped — verified + also found by code" beats "App strict": NO (the pre-decided rule is not met) — recall 44.3% vs 55.0%, precision 78.4% vs 97.3%.
- "Table + plain AI on unmapped (PROOF-V2 definition)" beats "App strict": NO (the pre-decided rule is not met) — recall 87.8% vs 55.0%, precision 85.2% vs 97.3%.

**Nothing here says any system is "more accurate".** Information, not legal advice. Every real case is a violation the Department of Labor or Minnesota DLI published; "found" is the agency's word.

## How this was run

- Set: PROOF-V2.md, data repo commit `c42ea93` ("FREEZE v2"). Fingerprints checked by the script: cases.json `e10ba58ec67f3094`, split.json `1fa8144dcb7ccdb8`, baseline_prompt.json `94025c2b459c8a29`. All 62 cases (107 facts) run once, in the frozen `scoring_order`. Run folder: `docs/proof/v2/runs/20261220T053354Z-v2`. The rules for scoring were committed first (docs/proof/v2/PRE-RUN.md, commit before any call). v2 has no dev split; nothing was tuned on it.
- **Plain AI model:** frozen prompt text, `claude-opus-5-5`, max_tokens 1000, one call per fact, no system prompt, no tools, omitted (rejected by claude-opus-5-5). One run only; run-to-run spread is NOT measured. The model may have seen older DOL releases in training (the 2015–2021 ones are likelier memorised).
- **App strict:** the app's own `checkShifts`, no AI, through the dev-built regex mapping (mapping `2d0afa04e3952a89`, appRun `d788bf32bba479f3`). **This is NOT the code of the v1 held-out run:** app code is git `868e3e8` (rules tree `34210e4`; the v1 held-out run used rules tree `5ede5a7`), because rules and multi-state handling changed in job 040. No code, mapping or label changed between the three systems on v2.
- **App hybrid as shipped:** the real /story path (`lib/ai/story.ts` request, `lib/hybrid/verify.ts` verifier, hybrid tree `a3f8eff`). Input = the fact's own text + age band(s) from the fact's age + the case's state, school in session; one story per (fact, age band). Cases are NOT given as the whole press release; that matches what the plain AI model and the table saw. "verified" = findings the AI proposed and code confirmed (the headline row, as in job 040); "+ also found" adds findings the engine raised itself on the AI's confirmed facts.
- **Table + plain AI on unmapped** is PROOF-V2 section 3's own definition of hybrid, run as a separate row (the rule written in PRE-RUN.md: a stated-age fact the table could not fully handle, or with a claim the table has no rule for, takes the plain AI model's codes, tagged LLM-sourced).
- Cost: baseline $0.870 (107 calls), hybrid $1.777; total $2.648 of the $4 cap.

## Summary

56 cases and 95 facts with an age stated; 92 of those have a label. Facts inside a case and cases from the same release are not independent, so every interval is narrower than the truth.

### Strict (every labelled code)

| System | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 | Cases fully found |
|---|---|---|---|---|---|---|---|
| Plain AI model | 129 | 28 | 2 | 82.2% (129/157; 75.4%–87.4%) | 98.5% (129/131; 94.6%–99.6%) | 0.896 | 96.4% (54/56; 87.9%–99.0%) |
| App strict (rule table only) | 72 | 2 | 59 | 97.3% (72/74; 90.7%–99.3%) | 55.0% (72/131; 46.4%–63.2%) | 0.702 | 35.7% (20/56; 24.5%–48.8%) |
| App hybrid as shipped — verified | 58 | 14 | 73 | 80.6% (58/72; 70.0%–88.0%) | 44.3% (58/131; 36.1%–52.8%) | 0.571 | 23.2% (13/56; 14.1%–35.8%) |
| App hybrid as shipped — verified + also found by code | 58 | 16 | 73 | 78.4% (58/74; 67.7%–86.2%) | 44.3% (58/131; 36.1%–52.8%) | 0.566 | 23.2% (13/56; 14.1%–35.8%) |
| Table + plain AI on unmapped (PROOF-V2 definition) | 115 | 20 | 16 | 85.2% (115/135; 78.2%–90.2%) | 87.8% (115/131; 81.1%–92.3%) | 0.865 | 75.0% (42/56; 62.3%–84.5%) |

### Inside declared coverage (drops codes the app says it does not check, and facts about ages under 14)

| System | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 | Cases fully found |
|---|---|---|---|---|---|---|---|
| Plain AI model | 106 | 19 | 1 | 84.8% (106/125; 77.5%–90.0%) | 99.1% (106/107; 94.9%–99.8%) | 0.914 | 98.0% (48/49; 89.3%–99.6%) |
| App strict (rule table only) | 72 | 2 | 35 | 97.3% (72/74; 90.7%–99.3%) | 67.3% (72/107; 57.9%–75.4%) | 0.796 | 51.0% (25/49; 37.5%–64.4%) |
| App hybrid as shipped — verified | 58 | 14 | 49 | 80.6% (58/72; 70.0%–88.0%) | 54.2% (58/107; 44.8%–63.3%) | 0.648 | 34.7% (17/49; 22.9%–48.7%) |
| App hybrid as shipped — verified + also found by code | 58 | 16 | 49 | 78.4% (58/74; 67.7%–86.2%) | 54.2% (58/107; 44.8%–63.3%) | 0.641 | 34.7% (17/49; 22.9%–48.7%) |
| Table + plain AI on unmapped (PROOF-V2 definition) | 97 | 14 | 10 | 87.4% (97/111; 79.9%–92.3%) | 90.7% (97/107; 83.6%–94.8%) | 0.890 | 81.6% (40/49; 68.6%–90.0%) |

### Table + plain AI on unmapped: where its answers came from

41 of 95 stated-age facts triggered the plain AI side. LLM-sourced: 43 of its 115 true positives and 18 of its 20 false alarms. Table-sourced: 72 true positives and 2 false alarms.

### Case by case (cases fully found, strict view)

- hybrid (verified) vs plain AI model: both 13 · only App hybrid as shipped — verified 0 · only Plain AI model 41 · neither 2. Exact McNemar p = 0.000.
- table vs plain AI model: both 20 · only App strict 0 · only Plain AI model 34 · neither 2. Exact McNemar p = 0.000.
- hybrid (verified) vs table: both 10 · only App hybrid as shipped — verified 3 · only App strict 10 · neither 33. Exact McNemar p = 0.092.

## Per code (strict view; TP/FP/FN)

| Code | Labelled facts | Plain AI | Table | Hybrid (verified) | Hybrid (+ also found) | Table + plain AI | Note |
|---|---|---|---|---|---|---|---|
| AGE_UNDER_14 | 8 | 8/7/0 | 0/0/8 | 0/0/8 | 0/0/8 | 8/4/0 | not covered by the table |
| H_BEFORE_7AM | 2 | 2/3/0 | 2/0/0 | 0/2/2 | 0/2/2 | 2/2/0 | fewer than 5 facts: no claim |
| H_AFTER_7PM | 13 | 13/6/0 | 13/1/0 | 10/5/3 | 10/5/3 | 13/4/0 |  |
| H_AFTER_9PM | 13 | 11/1/2 | 7/1/6 | 2/0/11 | 2/0/11 | 9/2/4 |  |
| H_DURING_SCHOOL | 2 | 2/0/0 | 2/0/0 | 0/1/2 | 0/1/2 | 2/0/0 | fewer than 5 facts: no claim |
| H_GT3_SCHOOL_DAY | 15 | 15/1/0 | 13/0/2 | 11/0/4 | 11/1/4 | 15/1/0 |  |
| H_GT18_SCHOOL_WEEK | 9 | 9/2/0 | 4/0/5 | 5/3/4 | 5/3/4 | 6/1/3 |  |
| H_GT8_NONSCHOOL_DAY | 7 | 7/1/0 | 5/0/2 | 4/0/3 | 4/0/3 | 7/1/0 |  |
| H_GT40_NONSCHOOL_WEEK | 5 | 5/1/0 | 1/0/4 | 1/0/4 | 1/0/4 | 4/1/1 |  |
| T_FRYER | 7 | 7/0/0 | 0/0/7 | 0/0/7 | 0/0/7 | 2/0/5 | not covered by the table |
| T_BAKING_COOKING | 8 | 8/0/0 | 6/0/2 | 6/1/2 | 6/2/2 | 7/0/1 |  |
| T_DOUGH_MIXER | 5 | 5/0/0 | 3/0/2 | 1/1/4 | 1/1/4 | 3/0/2 |  |
| T_MEAT_SLICER | 4 | 4/0/0 | 4/0/0 | 4/1/0 | 4/1/0 | 4/0/0 | fewer than 5 facts: no claim |
| T_TRASH_COMPACTOR | 7 | 7/0/0 | 5/0/2 | 5/0/2 | 5/0/2 | 7/0/0 |  |
| T_DRIVING | 6 | 6/0/0 | 3/0/3 | 6/0/0 | 6/0/0 | 6/0/0 |  |
| T_FORKLIFT | 3 | 3/0/0 | 2/0/1 | 2/0/1 | 2/0/1 | 3/0/0 | fewer than 5 facts: no claim |
| T_ROOFING | 2 | 2/0/0 | 0/0/2 | 0/0/2 | 0/0/2 | 2/0/0 | fewer than 5 facts: no claim; not covered by the table |
| T_SAWMILL_WOOD | 4 | 4/0/0 | 0/0/4 | 0/0/4 | 0/0/4 | 4/0/0 | fewer than 5 facts: no claim; not covered by the table |
| T_POWER_MACHINERY | 9 | 9/2/0 | 1/0/8 | 0/0/9 | 0/0/9 | 9/1/0 |  |
| T_MEAT_POULTRY | 1 | 1/1/0 | 0/0/1 | 0/0/1 | 0/0/1 | 1/1/0 | fewer than 5 facts: no claim; not covered by the table |
| T_FREEZER_COOLER | 1 | 1/0/0 | 1/0/0 | 1/0/0 | 1/0/0 | 1/0/0 | fewer than 5 facts: no claim |
| T_BALER | 0 | 0/2/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/1/0 | fewer than 5 facts: no claim |
| CA_HAZ_JOB | 0 | 0/1/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/1/0 | fewer than 5 facts: no claim; not covered by the table |

## Every miss and every false alarm (strict view)

Reasons for table misses come from the saved app output only; hybrid reasons from the saved AI proposals and code verdicts. Audit tags are one AI's judgment (docs/proof/v2/fp-tags.json), not the agencies'.

### Plain AI model

Misses (2):

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230328-0#1 | H_AFTER_9PM | began work after midnight | the plain AI model did not name it |
| whd20230502-0~bauer#1 | H_AFTER_9PM | the 10-year-olds sometimes worked as late as 2 a.m. | the plain AI model did not name it |

False alarms (28):

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20230907#0 | T_POWER_MACHINERY | nine children operated a chop saw, rip saw and other automated machin… | a (follows from the facts) | a chop saw and rip saw are power-driven machinery; the labeller used the more specific wood code (PROOF-V2 convention note) |
| whd20210208#0 | T_BALER | operated or tended trash compactors and bottle recycling machines | b (wrong) | trash compactors and bottle recycling machines; no baler named |
| whd20160718#1 | T_POWER_MACHINERY | operated gas-powered pressure washers, open-flame grills, automatic r… | b (wrong) | gas pressure washers, grills, rotisseries and pizza ovens: cooking equipment, not named power machinery |
| whd20190924-0#1 | AGE_UNDER_14 | carried and emptied hot oil from the kitchen's deep fryer (fryer-oil … | a (follows from the facts) | the fact says the worker is 13 |
| whd20190924-0#2 | AGE_UNDER_14 | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as l… | a (follows from the facts) | age range 13-15 includes 13-year-olds |
| whd20190924-0#3 | AGE_UNDER_14 | worked more than 40 hours per week, more than 8 hours on a non-school… | a (follows from the facts) | age range 13-15 includes 13-year-olds |
| whd20190924-0#3 | H_GT18_SCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school… | b (wrong) | the release gives 40 hours in a (non-school) week and 3 hours on a school day; no school-week total |
| whd20260225#1 | H_AFTER_7PM | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_AFTER_9PM | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT3_SCHOOL_DAY | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT18_SCHOOL_WEEK | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT8_NONSCHOOL_DAY | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT40_NONSCHOOL_WEEK | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20230328-0#1 | H_BEFORE_7AM | began work after midnight | a (follows from the facts) | began work after midnight means a start between midnight and 7 a.m. |
| whd20230502-0~bauer#1 | AGE_UNDER_14 | the 10-year-olds sometimes worked as late as 2 a.m. | a (follows from the facts) | the fact says 10-year-olds |
| whd20230502-0~bauer#2 | AGE_UNDER_14 | one of the 10-year-olds operated a deep fryer | a (follows from the facts) | the fact says 10-year-olds |
| whd20220314-0~abq#0 | H_AFTER_7PM | six employees under 16 worked more than 3 hours on school days and of… | a (follows from the facts) | worked beyond 9 p.m. in a school-day context, which is also after 7 p.m. |
| whd20231030-0#0 | H_AFTER_7PM | worked more than 3 hours on school days, more than 18 hours in school… | a (follows from the facts) | until 10 p.m. on school days (>3 h on school days) is after 7 p.m. |
| whd20201230#0 | T_BALER | five minor employees loaded and operated a trash compactor and a card… | b (wrong) | a compactor is not a baler; PROOF-V2 calls this a judgment-call false alarm |
| whd20201230#0 | CA_HAZ_JOB | five minor employees loaded and operated a trash compactor and a card… | b (wrong) | California-only code on a case where the fact gives no California rule |
| whd20230502-0~archways#0 | H_BEFORE_7AM | 242 minors worked earlier or later in the day than permitted and more… | b (wrong) | 'earlier or later than permitted' does not say which |
| whd20230502-0~archways#0 | H_AFTER_7PM | 242 minors worked earlier or later in the day than permitted and more… | b (wrong) | 'earlier or later than permitted' does not say which |
| whd20210713#0 | T_MEAT_POULTRY | one 15-year-old and three 16- and 17-year-olds cleaned power-driven m… | a (follows from the facts) | power-driven meat mixers and grinders are meat-processing machines (HO 10) as well as power machinery |
| whd20250728#2 | H_BEFORE_7AM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | a (follows from the facts) | overnight shifts running until 7 a.m. include hours before 7 a.m. |
| whd20250728#2 | H_AFTER_7PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | b (wrong) | no season; the 7 p.m. limit applies only in the school year |
| whd20180719#1 | AGE_UNDER_14 | worked more than three hours on a school day, some shifts ending late… | a (follows from the facts) | age range 13-14 includes 13-year-olds |
| whd20220719#0 | H_AFTER_7PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the … | b (wrong) | no season given; 10:15 p.m. breaks the 9 p.m. limit, the 7 p.m. limit only applies in the school year |
| whd20220207#1 | AGE_UNDER_14 | the 13-year-old operated a power-driven bread slicer | a (follows from the facts) | the fact says the worker is 13 |

Audit: 13 of 28 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 89.6% (129/144; 83.5%–93.6%).

### App strict (rule table only)

Misses (59):

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230208-0~jab#0 | H_GT18_SCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT40_NONSCHOOL_WEEK, H_AFTER_7PM, H_BEFORE_7AM; the state rule may use a … |
| whd20230208-0~jab#1 | T_TRASH_COMPACTOR | workers under 18 loaded a trash compactor with the keys inserted | age "under 18" could not be turned into one age |
| whd20230907#0 | T_SAWMILL_WOOD | nine children operated a chop saw, rip saw and other automated machines used to… | my mapping did not understand the phrase, so it said can't tell |
| whd20180917-0#0 | T_SAWMILL_WOOD | a 17-year-old removed lumber from the conveyor belt of a milling machine in a s… | not covered by the app (declared before scoring) |
| whd20150731#0 | AGE_UNDER_14 | five minors under 14 employed in construction, including a 13-year-old who oper… | age "under 14" could not be turned into one age |
| whd20150731#0 | T_FORKLIFT | five minors under 14 employed in construction, including a 13-year-old who oper… | age "under 14" could not be turned into one age |
| whd20150731#1 | T_POWER_MACHINERY | a 17-year-old operated a circular saw | my mapping did not understand the phrase, so it said can't tell |
| whd20230206-2#2 | T_FRYER | a 15-year-old used a deep-fat fryer without automatic basket devices | the app only says can't tell for fryers; it never says may break |
| whd20160517#1 | T_DRIVING | a 17-year-old operated a motor vehicle to transport food to catering events | my mapping did not understand the phrase, so it said can't tell |
| whd20260824#0 | T_FRYER | minors manually lowered food into hot oil deep fryers | the app only says can't tell for fryers; it never says may break |
| whd20240306#1 | T_FRYER | a 15-year-old used manual fryers | the app only says can't tell for fryers; it never says may break |
| mn-tonydowns-2023#0 | AGE_UNDER_14 | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | my mapping did not understand the phrase, so it said can't tell |
| mn-tonydowns-2023#0 | T_MEAT_POULTRY | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | my mapping did not understand the phrase, so it said can't tell |
| whd20180724#0 | T_POWER_MACHINERY | a 16-year-old operated a man lift and a grinder for cutting metal and concrete | my mapping did not understand the phrase, so it said can't tell |
| whd20160718#0 | T_POWER_MACHINERY | operated a chain saw and a motorized utility vehicle/golf cart | age "under 18" could not be turned into one age |
| whd20160718#1 | T_BAKING_COOKING | operated gas-powered pressure washers, open-flame grills, automatic rotisseries… | the app ran, but the rule did not fire for this code (claims I extracted: T_FRYER; the state rule may use a different limit) |
| whd20190924-0#0 | AGE_UNDER_14 | employed a 13-year-old, below the minimum age of 14 | age is under 14; the app only takes ages 14 and up |
| whd20190924-0#1 | T_FRYER | carried and emptied hot oil from the kitchen's deep fryer (fryer-oil cleaning; … | age is under 14; the app only takes ages 14 and up |
| whd20190924-0#2 | H_AFTER_9PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | the app ran, but the rule did not fire for this code (claims I extracted: H_AFTER_7PM; the state rule may use a different limit) |
| whd20190924-0#3 | H_GT40_NONSCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school day, and … | the app ran, but the rule did not fire for this code (claims I extracted: H_GT8_NONSCHOOL_DAY, H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20230328-0#0 | H_GT40_NONSCHOOL_WEEK | 22 employees aged 14 and 15 worked as many as 46 hours per workweek (week type … | my mapping did not understand the phrase, so it said can't tell |
| whd20230328-0#1 | H_AFTER_9PM | began work after midnight | my mapping did not understand the phrase, so it said can't tell |
| whd20230502-0~bauer#0 | AGE_UNDER_14 | two 10-year-old children were employed | age is under 14; the app only takes ages 14 and up |
| whd20230502-0~bauer#1 | H_AFTER_9PM | the 10-year-olds sometimes worked as late as 2 a.m. | age is under 14; the app only takes ages 14 and up |
| whd20230502-0~bauer#2 | T_FRYER | one of the 10-year-olds operated a deep fryer | age is under 14; the app only takes ages 14 and up |
| whd20211208#0 | T_DOUGH_MIXER | a 17-year-old set up, operated and cleaned a power-driven dough mixer | the app ran, but the rule did not fire for this code (claims I extracted: T_DOUGH_MIXER; the state rule may use a different limit) |
| whd20220314-0~abq#0 | H_AFTER_9PM | six employees under 16 worked more than 3 hours on school days and often beyond… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20220907-0#0 | T_POWER_MACHINERY | two 17-year-olds regularly loaded and operated a power-driven woodchipper | my mapping did not understand the phrase, so it said can't tell |
| whd20201230#0 | T_TRASH_COMPACTOR | five minor employees loaded and operated a trash compactor and a cardboard comp… | age "under 18" could not be turned into one age |
| whd20221019-0#0 | T_BAKING_COOKING | eight minors, some as young as 15, cooked and baked | age "15+" could not be turned into one age |
| whd20151124-2#0 | T_SAWMILL_WOOD | a 14-year-old operated a wood planer (hand amputated) | my mapping did not understand the phrase, so it said can't tell |
| whd20210525#0 | T_ROOFING | a 16-year-old did roofing and rode on a power-driven hoisting device | not covered by the app (declared before scoring) |
| whd20210525#0 | T_POWER_MACHINERY | a 16-year-old did roofing and rode on a power-driven hoisting device | the app ran, but the rule did not fire for this code (claims I extracted: T_ROOFING; the state rule may use a different limit) |
| whd20210525#1 | H_GT8_NONSCHOOL_DAY | worked more than 8 hours a day and more than 40 hours per week at age 15 | my mapping did not understand the phrase, so it said can't tell |
| whd20210525#1 | H_GT40_NONSCHOOL_WEEK | worked more than 8 hours a day and more than 40 hours per week at age 15 | my mapping did not understand the phrase, so it said can't tell |
| whd20210713#0 | T_POWER_MACHINERY | one 15-year-old and three 16- and 17-year-olds cleaned power-driven meat mixers… | my mapping did not understand the phrase, so it said can't tell |
| whd20201019-1#0 | H_GT8_NONSCHOOL_DAY | 30 minors worked more than 8 hours per day and more than 40 hours per week in n… | my mapping did not understand the phrase, so it said can't tell |
| whd20201019-1#0 | H_GT40_NONSCHOOL_WEEK | 30 minors worked more than 8 hours per day and more than 40 hours per week in n… | my mapping did not understand the phrase, so it said can't tell |
| whd20201019-1#1 | H_GT3_SCHOOL_DAY | worked more than 3 hours daily and 18 hours weekly during school | my mapping did not understand the phrase, so it said can't tell |
| whd20201019-1#1 | H_GT18_SCHOOL_WEEK | worked more than 3 hours daily and 18 hours weekly during school | my mapping did not understand the phrase, so it said can't tell |
| whd20230502-0~bell#1 | H_GT3_SCHOOL_DAY | some worked more than the daily and weekly limits during school days and school… | my mapping did not understand the phrase, so it said can't tell |
| whd20230502-0~bell#1 | H_GT18_SCHOOL_WEEK | some worked more than the daily and weekly limits during school days and school… | my mapping did not understand the phrase, so it said can't tell |
| whd20250728#0 | AGE_UNDER_14 | minors, some as young as 13, were employed | age "13+" could not be turned into one age |
| whd20250728#2 | H_AFTER_9PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a.m. | my mapping did not understand the phrase, so it said can't tell |
| whd20180719#0 | AGE_UNDER_14 | six minors aged 13 to 14 worked as hosts and runners | my mapping did not understand the phrase, so it said can't tell |
| whd20250512#0 | T_POWER_MACHINERY | a 16-year-old suffered a thumb tip amputation operating a metal forming machine | my mapping did not understand the phrase, so it said can't tell |
| whd20220719#0 | H_AFTER_9PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the law allows | my mapping did not understand the phrase, so it said can't tell |
| whd20220329~fiveguys#0 | T_FRYER | minors operated or assisted with a trash compactor and a manual fryer | the app only says can't tell for fryers; it never says may break |
| whd20220329~fiveguys#1 | H_GT18_SCHOOL_WEEK | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT3_SCHOOL_DAY, H_GT8_NONSCHOOL_DAY, H_AFTER_7PM, H_AFTER_9PM; the state … |
| whd20220912-1~tuscan#0 | AGE_UNDER_14 | employed one 13-year-old, below the federal minimum age of 14 | age is under 14; the app only takes ages 14 and up |
| whd20190108#0 | T_DOUGH_MIXER | four minors cleaned a meat slicer with blades and a large dough mixer | the app ran, but the rule did not fire for this code (claims I extracted: T_DOUGH_MIXER, T_MEAT_SLICER; the state rule may use a different limit) |
| whd20210909#0 | T_DRIVING | 16- and 17-year-olds drove at night as part of the job | my mapping did not understand the phrase, so it said can't tell |
| whd20230310#0 | T_ROOFING | a 15-year-old did roofing work | not covered by the app (declared before scoring) |
| whd20230310#1 | T_SAWMILL_WOOD | a 15-year-old used power-driven woodworking machines | my mapping did not understand the phrase, so it said can't tell |
| whd20230310#2 | H_GT18_SCHOOL_WEEK | worked more than three hours on school days and more than 18 hours during schoo… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20220912-1~dunkin#1 | T_DRIVING | a 16-year-old drove a motor vehicle between two locations | my mapping did not understand the phrase, so it said can't tell |
| whd20220207#0 | AGE_UNDER_14 | a 13-year-old was engaged as an unpaid volunteer | age is under 14; the app only takes ages 14 and up |
| whd20220207#1 | T_POWER_MACHINERY | the 13-year-old operated a power-driven bread slicer | age is under 14; the app only takes ages 14 and up |
| whd20220912-1~coughlin#0 | T_FRYER | 18 workers used deep-fat fryers without automatic basket devices | the app only says can't tell for fryers; it never says may break |

False alarms (2):

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20231030-0#0 | H_AFTER_7PM | worked more than 3 hours on school days, more than 18 hours in school… | a (follows from the facts) | until 10 p.m. on school days (>3 h on school days) is after 7 p.m. |
| whd20240722-0~blaze#1 | H_AFTER_9PM | five 15-year-olds worked more than three hours on school days, as lat… | a (follows from the facts) | as late as 10:30 p.m. is after 9 p.m. (PROOF-V2 predicted this tag) |

Audit: 2 of 2 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 100.0% (72/72; 94.9%–100.0%).

### App hybrid as shipped — verified

Misses (73):

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230208-0~jab#0 | H_GT18_SCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_GT18_SCHOOL_WEEK |
| whd20230208-0~jab#0 | H_BEFORE_7AM | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_BEFORE_7AM |
| whd20230208-0~jab#0 | H_GT40_NONSCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_GT40_NONSCHOOL_WEEK |
| whd20230208-0~jab#1 | T_TRASH_COMPACTOR | workers under 18 loaded a trash compactor with the keys inserted | the age cannot be entered in the app (age unusable), so no story was read |
| whd20230907#0 | T_SAWMILL_WOOD | nine children operated a chop saw, rip saw and other automated machines used to… | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines, US.under18.HO4.forestry_logging_sawmill, US.14-15.banned.power_machinery; ask ca… |
| whd20180917-0#0 | T_SAWMILL_WOOD | a 17-year-old removed lumber from the conveyor belt of a milling machine in a s… | AI proposed US.under18.HO4.forestry_logging_sawmill, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO4.forestry_logging_sawmill, US.under18.HO5.woodworking_… |
| whd20150731#0 | AGE_UNDER_14 | five minors under 14 employed in construction, including a 13-year-old who oper… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20150731#0 | T_FORKLIFT | five minors under 14 employed in construction, including a 13-year-old who oper… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20150731#1 | T_POWER_MACHINERY | a 17-year-old operated a circular saw | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_ma… |
| whd20230206-2#1 | T_BAKING_COOKING | three 14- and 15-year-olds used an oven | AI proposed US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.baking_and_most_cooking — code did not verify T_BAKING_COOKING |
| whd20230206-2#2 | T_FRYER | a 15-year-old used a deep-fat fryer without automatic basket devices | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking, US.14-15.banned.power_machinery; ask cards: US.14-15.banned.fryer_m… |
| whd20260824#0 | T_FRYER | minors manually lowered food into hot oil deep fryers | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |
| whd20240306#1 | T_FRYER | a 15-year-old used manual fryers | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |
| mn-tonydowns-2023#0 | AGE_UNDER_14 | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | AI proposed US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| mn-tonydowns-2023#0 | T_MEAT_POULTRY | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | AI proposed US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| whd20180724#0 | T_POWER_MACHINERY | a 16-year-old operated a man lift and a grinder for cutting metal and concrete | AI proposed US.under18.HO7.forklift_crane_hoist, US.under18.HO14.saws_and_cutting_discs; ask cards: US.under18.HO7.forklift_crane_hoist, US.under18.HO14.saws_and_cutting… |
| whd20160718#0 | T_POWER_MACHINERY | operated a chain saw and a motorized utility vehicle/golf cart | the age cannot be entered in the app (age unusable), so no story was read |
| whd20190924-0#0 | AGE_UNDER_14 | employed a 13-year-old, below the minimum age of 14 | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20190924-0#1 | T_FRYER | carried and emptied hot oil from the kitchen's deep fryer (fryer-oil cleaning; … | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20190924-0#2 | H_AFTER_7PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | AI proposed US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_7PM |
| whd20190924-0#2 | H_AFTER_9PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | AI proposed US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20190924-0#3 | H_GT40_NONSCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school day, and … | AI proposed US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week, US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day — code did not verify … |
| whd20230328-0#0 | H_GT40_NONSCHOOL_WEEK | 22 employees aged 14 and 15 worked as many as 46 hours per workweek (week type … | AI proposed US.14-15.hours.week.school_week, US.14-15.hours.week.non_school_week — code did not verify H_GT40_NONSCHOOL_WEEK |
| whd20230328-0#1 | H_AFTER_9PM | began work after midnight | AI proposed US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_AFTER_9PM |
| whd20230502-0~bauer#0 | AGE_UNDER_14 | two 10-year-old children were employed | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230502-0~bauer#1 | H_AFTER_9PM | the 10-year-olds sometimes worked as late as 2 a.m. | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230502-0~bauer#2 | T_FRYER | one of the 10-year-olds operated a deep fryer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20211208#0 | T_DOUGH_MIXER | a 17-year-old set up, operated and cleaned a power-driven dough mixer | AI proposed US.under18.HO11.bakery_machines; ask cards: US.under18.HO11.bakery_machines — code did not verify T_DOUGH_MIXER |
| mn-smithfield-2024#0 | T_POWER_MACHINERY | at least 11 minors operated power-driven machinery, including meat grinders, sl… | AI proposed US.14-15.banned.power_machinery, US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.loading_unloading_vehicles;… |
| whd20220314-0~abq#0 | H_AFTER_9PM | six employees under 16 worked more than 3 hours on school days and often beyond… | AI proposed US.14-15.hours.day.school_day, US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code di… |
| whd20231030-0#0 | H_AFTER_9PM | worked more than 3 hours on school days, more than 18 hours in school weeks, an… | AI proposed US.14-15.hours.day.school_day, US.14-15.hours.week.school_week, US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20220907-0#0 | T_POWER_MACHINERY | two 17-year-olds regularly loaded and operated a power-driven woodchipper | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_ma… |
| whd20201230#0 | T_TRASH_COMPACTOR | five minor employees loaded and operated a trash compactor and a cardboard comp… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20221019-0#0 | T_BAKING_COOKING | eight minors, some as young as 15, cooked and baked | the age cannot be entered in the app (age unusable), so no story was read |
| whd20151124-2#0 | T_SAWMILL_WOOD | a 14-year-old operated a wood planer (hand amputated) | AI proposed US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery, US.14-15.banned.manufacturing_mining_processing, US.under18.HO4.forestry_logging_sawmil… |
| whd20210525#0 | T_ROOFING | a 16-year-old did roofing and rode on a power-driven hoisting device | AI proposed US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist; ask cards: US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist — code did not verify T… |
| whd20210525#0 | T_POWER_MACHINERY | a 16-year-old did roofing and rode on a power-driven hoisting device | AI proposed US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist; ask cards: US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist — code did not verify T… |
| whd20210525#1 | H_GT8_NONSCHOOL_DAY | worked more than 8 hours a day and more than 40 hours per week at age 15 | AI proposed US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day, US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week; ask cards: US.14-15.h… |
| whd20210525#1 | H_GT40_NONSCHOOL_WEEK | worked more than 8 hours a day and more than 40 hours per week at age 15 | AI proposed US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day, US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week; ask cards: US.14-15.h… |
| whd20230502-0~archways#0 | H_GT3_SCHOOL_DAY | 242 minors worked earlier or later in the day than permitted and more than thre… | the AI could not read the story into the schema |
| whd20210713#0 | T_POWER_MACHINERY | one 15-year-old and three 16- and 17-year-olds cleaned power-driven meat mixers… | AI proposed US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| whd20230217-2#0 | H_AFTER_7PM | 55 employees aged 14 and 15 worked after 7 p.m. on a school night | AI proposed US.14-15.time.default, FL.14-15.time.school_next_day; ask cards: US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_AFTER_7PM |
| whd20201019-1#2 | H_BEFORE_7AM | worked before 7 a.m. and later than 7 p.m. between Labor Day and June 1 | AI proposed US.14-15.time.default — code did not verify H_BEFORE_7AM |
| whd20230502-0~bell#0 | H_DURING_SCHOOL | two worked during school hours | AI proposed US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_DURING_SCHOOL |
| whd20230502-0~bell#1 | H_GT3_SCHOOL_DAY | some worked more than the daily and weekly limits during school days and school… | the AI could not read the story into the schema |
| whd20230502-0~bell#1 | H_GT18_SCHOOL_WEEK | some worked more than the daily and weekly limits during school days and school… | the AI could not read the story into the schema |
| whd20250728#0 | AGE_UNDER_14 | minors, some as young as 13, were employed | the age cannot be entered in the app (age unusable), so no story was read |
| whd20250728#2 | H_AFTER_9PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a.m. | AI proposed US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day; ask cards: US.14-15.hours.day.school_day, US.1… |
| whd20180719#0 | AGE_UNDER_14 | six minors aged 13 to 14 worked as hosts and runners | AI proposed nothing — code did not verify AGE_UNDER_14 |
| whd20250512#0 | T_POWER_MACHINERY | a 16-year-old suffered a thumb tip amputation operating a metal forming machine | AI proposed US.under18.HO8.metal_forming_punching_shearing; ask cards: US.under18.HO8.metal_forming_punching_shearing — code did not verify T_POWER_MACHINERY |
| whd20220719#0 | H_AFTER_9PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the law allows | AI proposed US.14-15.time.default, US.14-15.time.summer, NY.14-15.time.school, NY.14-15.not_in_session; ask cards: NY.14-15.not_in_session — code did not verify H_AFTER_… |
| whd20240228-0#0 | H_DURING_SCHOOL | minors worked during school hours | AI proposed US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_DURING_SCHOOL |
| whd20220329~fiveguys#0 | T_FRYER | minors operated or assisted with a trash compactor and a manual fryer | AI proposed US.under18.HO12.baler_compactor_paper_machines, US.14-15.banned.power_machinery, US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_… |
| whd20220329~fiveguys#1 | H_GT3_SCHOOL_DAY | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_GT18_SCHOOL_WEEK | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_AFTER_7PM | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_AFTER_9PM | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_GT8_NONSCHOOL_DAY | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20191231-2#0 | H_GT3_SCHOOL_DAY | 67 15-year-olds worked more than three hours on school days and more than eight… | the AI could not read the story into the schema |
| whd20191231-2#0 | H_GT8_NONSCHOOL_DAY | 67 15-year-olds worked more than three hours on school days and more than eight… | the AI could not read the story into the schema |
| whd20191231-2#1 | H_AFTER_9PM | worked past 7:00 p.m. between Labor Day and June 1, and after 9:00 p.m. from Ju… | AI proposed US.14-15.time.default, US.14-15.time.summer, TX.14-15.time.latest.before_school_day, TX.14-15.time.latest.before_non_school_day — code did not verify H_AFTER… |
| whd20190604-1#0 | H_AFTER_9PM | worked after 7 p.m. on school nights, more than 3 hours on a school day, more t… | AI proposed US.14-15.time.default, US.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20220912-1~tuscan#0 | AGE_UNDER_14 | employed one 13-year-old, below the federal minimum age of 14 | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230208-0~threegrls#0 | H_AFTER_9PM | eleven worked past 9 p.m. in summer, more than three hours on a school day, and… | AI proposed US.14-15.time.summer, US.14-15.hours.day.school_day, FL.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day — code did not verify H_AFTER_9PM |
| whd20190108#0 | T_DOUGH_MIXER | four minors cleaned a meat slicer with blades and a large dough mixer | AI proposed US.under18.HO10.meat_slicer_or_meat_machines, US.under18.HO11.bakery_machines; ask cards: US.under18.HO11.bakery_machines — code did not verify T_DOUGH_MIXER |
| whd20220407-0#0 | T_DOUGH_MIXER | workers aged 14 to 17 operated a power-driven dough mixer | AI proposed US.under18.HO11.bakery_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery, US.14-15.banned.baking_and_most_cooking; ask cards: US.u… |
| whd20230310#0 | T_ROOFING | a 15-year-old did roofing work | AI proposed US.under18.HO16.roofing, US.14-15.banned.transport_warehouse_utilities_construction; ask cards: US.under18.HO16.roofing, US.14-15.banned.transport_warehouse_… |
| whd20230310#1 | T_SAWMILL_WOOD | a 15-year-old used power-driven woodworking machines | AI proposed US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery; ask cards: US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery — code … |
| whd20230310#2 | H_GT18_SCHOOL_WEEK | worked more than three hours on school days and more than 18 hours during schoo… | AI proposed US.14-15.hours.day.school_day, FL.14-15.hours.day.school_day, US.14-15.hours.week.school_week, FL.14-15.hours.school_week — code did not verify H_GT18_SCHOOL… |
| whd20240722-0~blaze#0 | T_DOUGH_MIXER | 23 children operated industrial pizza dough mixers | AI proposed US.under18.HO11.bakery_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery; ask cards: US.under18.HO11.bakery_machines, US.14-15.ban… |
| whd20220207#0 | AGE_UNDER_14 | a 13-year-old was engaged as an unpaid volunteer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20220207#1 | T_POWER_MACHINERY | the 13-year-old operated a power-driven bread slicer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20220912-1~coughlin#0 | T_FRYER | 18 workers used deep-fat fryers without automatic basket devices | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |

False alarms (14):

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20230208-0~jab#0 | H_DURING_SCHOOL | eleven worked more than 18 hours in a school week, before 7 a.m. or a… | b (wrong) | not stated |
| mn-tonydowns-2023#0 | T_DOUGH_MIXER | at least eight children aged 14 to 17, one hired at 13, operated meat… | b (wrong) | the fact is meat-processing equipment (grinders); no dough mixer |
| mn-tonydowns-2023#0 | T_MEAT_SLICER | at least eight children aged 14 to 17, one hired at 13, operated meat… | b (wrong) | grinders are not slicers; the closer code is the meat-processing one |
| whd20190924-0#2 | H_BEFORE_7AM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as l… | b (wrong) | the fact gives late times only |
| whd20190924-0#3 | H_GT18_SCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school… | b (wrong) | the release gives 40 hours in a (non-school) week and 3 hours on a school day; no school-week total |
| whd20230328-0#0 | H_GT18_SCHOOL_WEEK | 22 employees aged 14 and 15 worked as many as 46 hours per workweek (… | a (follows from the facts) | 46 hours in a week exceeds the 18-hour school-week limit as well as the 40-hour limit |
| whd20230328-0#1 | H_BEFORE_7AM | began work after midnight | a (follows from the facts) | began work after midnight means a start between midnight and 7 a.m. |
| whd20220314-0~abq#0 | H_AFTER_7PM | six employees under 16 worked more than 3 hours on school days and of… | a (follows from the facts) | worked beyond 9 p.m. in a school-day context, which is also after 7 p.m. |
| whd20231030-0#0 | H_AFTER_7PM | worked more than 3 hours on school days, more than 18 hours in school… | a (follows from the facts) | until 10 p.m. on school days (>3 h on school days) is after 7 p.m. |
| whd20210525#1 | H_GT18_SCHOOL_WEEK | worked more than 8 hours a day and more than 40 hours per week at age… | b (wrong) | no school week stated; 8 h/day and 40 h/week are non-school limits |
| whd20250728#2 | H_AFTER_7PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | b (wrong) | no season; the 7 p.m. limit applies only in the school year |
| whd20220719#0 | H_AFTER_7PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the … | b (wrong) | no season given; 10:15 p.m. breaks the 9 p.m. limit, the 7 p.m. limit only applies in the school year |
| whd20230208-0~threegrls#0 | H_AFTER_7PM | eleven worked past 9 p.m. in summer, more than three hours on a schoo… | b (wrong) | the late time is a summer one (9 p.m.); no school-year time given |
| whd20220407-0#0 | T_BAKING_COOKING | workers aged 14 to 17 operated a power-driven dough mixer | b (wrong) | a dough mixer is its own code; baking/cooking is a different task |

Audit: 4 of 14 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 85.3% (58/68; 75.0%–91.8%).

### App hybrid as shipped — verified + also found by code

Misses (73):

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230208-0~jab#0 | H_GT18_SCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_GT18_SCHOOL_WEEK |
| whd20230208-0~jab#0 | H_BEFORE_7AM | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_BEFORE_7AM |
| whd20230208-0~jab#0 | H_GT40_NONSCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | AI proposed US.14-15.hours.week.school_week, FL.14-15.hours.school_week, US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_GT40_NONSCHOOL_WEEK |
| whd20230208-0~jab#1 | T_TRASH_COMPACTOR | workers under 18 loaded a trash compactor with the keys inserted | the age cannot be entered in the app (age unusable), so no story was read |
| whd20230907#0 | T_SAWMILL_WOOD | nine children operated a chop saw, rip saw and other automated machines used to… | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines, US.under18.HO4.forestry_logging_sawmill, US.14-15.banned.power_machinery; ask ca… |
| whd20180917-0#0 | T_SAWMILL_WOOD | a 17-year-old removed lumber from the conveyor belt of a milling machine in a s… | AI proposed US.under18.HO4.forestry_logging_sawmill, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO4.forestry_logging_sawmill, US.under18.HO5.woodworking_… |
| whd20150731#0 | AGE_UNDER_14 | five minors under 14 employed in construction, including a 13-year-old who oper… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20150731#0 | T_FORKLIFT | five minors under 14 employed in construction, including a 13-year-old who oper… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20150731#1 | T_POWER_MACHINERY | a 17-year-old operated a circular saw | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_ma… |
| whd20230206-2#1 | T_BAKING_COOKING | three 14- and 15-year-olds used an oven | AI proposed US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.baking_and_most_cooking — code did not verify T_BAKING_COOKING |
| whd20230206-2#2 | T_FRYER | a 15-year-old used a deep-fat fryer without automatic basket devices | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking, US.14-15.banned.power_machinery; ask cards: US.14-15.banned.fryer_m… |
| whd20260824#0 | T_FRYER | minors manually lowered food into hot oil deep fryers | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |
| whd20240306#1 | T_FRYER | a 15-year-old used manual fryers | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |
| mn-tonydowns-2023#0 | AGE_UNDER_14 | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | AI proposed US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| mn-tonydowns-2023#0 | T_MEAT_POULTRY | at least eight children aged 14 to 17, one hired at 13, operated meat-processin… | AI proposed US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| whd20180724#0 | T_POWER_MACHINERY | a 16-year-old operated a man lift and a grinder for cutting metal and concrete | AI proposed US.under18.HO7.forklift_crane_hoist, US.under18.HO14.saws_and_cutting_discs; ask cards: US.under18.HO7.forklift_crane_hoist, US.under18.HO14.saws_and_cutting… |
| whd20160718#0 | T_POWER_MACHINERY | operated a chain saw and a motorized utility vehicle/golf cart | the age cannot be entered in the app (age unusable), so no story was read |
| whd20190924-0#0 | AGE_UNDER_14 | employed a 13-year-old, below the minimum age of 14 | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20190924-0#1 | T_FRYER | carried and emptied hot oil from the kitchen's deep fryer (fryer-oil cleaning; … | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20190924-0#2 | H_AFTER_7PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | AI proposed US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_7PM |
| whd20190924-0#2 | H_AFTER_9PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | AI proposed US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20190924-0#3 | H_GT40_NONSCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school day, and … | AI proposed US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week, US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day — code did not verify … |
| whd20230328-0#0 | H_GT40_NONSCHOOL_WEEK | 22 employees aged 14 and 15 worked as many as 46 hours per workweek (week type … | AI proposed US.14-15.hours.week.school_week, US.14-15.hours.week.non_school_week — code did not verify H_GT40_NONSCHOOL_WEEK |
| whd20230328-0#1 | H_AFTER_9PM | began work after midnight | AI proposed US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_AFTER_9PM |
| whd20230502-0~bauer#0 | AGE_UNDER_14 | two 10-year-old children were employed | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230502-0~bauer#1 | H_AFTER_9PM | the 10-year-olds sometimes worked as late as 2 a.m. | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230502-0~bauer#2 | T_FRYER | one of the 10-year-olds operated a deep fryer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20211208#0 | T_DOUGH_MIXER | a 17-year-old set up, operated and cleaned a power-driven dough mixer | AI proposed US.under18.HO11.bakery_machines; ask cards: US.under18.HO11.bakery_machines — code did not verify T_DOUGH_MIXER |
| mn-smithfield-2024#0 | T_POWER_MACHINERY | at least 11 minors operated power-driven machinery, including meat grinders, sl… | AI proposed US.14-15.banned.power_machinery, US.14-15.banned.food_slicer_mixer, US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.loading_unloading_vehicles;… |
| whd20220314-0~abq#0 | H_AFTER_9PM | six employees under 16 worked more than 3 hours on school days and often beyond… | AI proposed US.14-15.hours.day.school_day, US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code di… |
| whd20231030-0#0 | H_AFTER_9PM | worked more than 3 hours on school days, more than 18 hours in school weeks, an… | AI proposed US.14-15.hours.day.school_day, US.14-15.hours.week.school_week, US.14-15.time.default, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20220907-0#0 | T_POWER_MACHINERY | two 17-year-olds regularly loaded and operated a power-driven woodchipper | AI proposed US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_machines; ask cards: US.under18.HO14.saws_and_cutting_discs, US.under18.HO5.woodworking_ma… |
| whd20201230#0 | T_TRASH_COMPACTOR | five minor employees loaded and operated a trash compactor and a cardboard comp… | the age cannot be entered in the app (age unusable), so no story was read |
| whd20221019-0#0 | T_BAKING_COOKING | eight minors, some as young as 15, cooked and baked | the age cannot be entered in the app (age unusable), so no story was read |
| whd20151124-2#0 | T_SAWMILL_WOOD | a 14-year-old operated a wood planer (hand amputated) | AI proposed US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery, US.14-15.banned.manufacturing_mining_processing, US.under18.HO4.forestry_logging_sawmil… |
| whd20210525#0 | T_ROOFING | a 16-year-old did roofing and rode on a power-driven hoisting device | AI proposed US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist; ask cards: US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist — code did not verify T… |
| whd20210525#0 | T_POWER_MACHINERY | a 16-year-old did roofing and rode on a power-driven hoisting device | AI proposed US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist; ask cards: US.under18.HO16.roofing, US.under18.HO7.forklift_crane_hoist — code did not verify T… |
| whd20210525#1 | H_GT8_NONSCHOOL_DAY | worked more than 8 hours a day and more than 40 hours per week at age 15 | AI proposed US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day, US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week; ask cards: US.14-15.h… |
| whd20210525#1 | H_GT40_NONSCHOOL_WEEK | worked more than 8 hours a day and more than 40 hours per week at age 15 | AI proposed US.14-15.hours.day.non_school_day, US.14-15.hours.day.school_day, US.14-15.hours.week.non_school_week, US.14-15.hours.week.school_week; ask cards: US.14-15.h… |
| whd20230502-0~archways#0 | H_GT3_SCHOOL_DAY | 242 minors worked earlier or later in the day than permitted and more than thre… | the AI could not read the story into the schema |
| whd20210713#0 | T_POWER_MACHINERY | one 15-year-old and three 16- and 17-year-olds cleaned power-driven meat mixers… | AI proposed US.under18.HO10.meat_slicer_or_meat_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery, US.14-15.banned.freezer_meat_prep; ask card… |
| whd20230217-2#0 | H_AFTER_7PM | 55 employees aged 14 and 15 worked after 7 p.m. on a school night | AI proposed US.14-15.time.default, FL.14-15.time.school_next_day; ask cards: US.14-15.time.default, FL.14-15.time.school_next_day — code did not verify H_AFTER_7PM |
| whd20201019-1#2 | H_BEFORE_7AM | worked before 7 a.m. and later than 7 p.m. between Labor Day and June 1 | AI proposed US.14-15.time.default — code did not verify H_BEFORE_7AM |
| whd20230502-0~bell#0 | H_DURING_SCHOOL | two worked during school hours | AI proposed US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_DURING_SCHOOL |
| whd20230502-0~bell#1 | H_GT3_SCHOOL_DAY | some worked more than the daily and weekly limits during school days and school… | the AI could not read the story into the schema |
| whd20230502-0~bell#1 | H_GT18_SCHOOL_WEEK | some worked more than the daily and weekly limits during school days and school… | the AI could not read the story into the schema |
| whd20250728#0 | AGE_UNDER_14 | minors, some as young as 13, were employed | the age cannot be entered in the app (age unusable), so no story was read |
| whd20250728#2 | H_AFTER_9PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a.m. | AI proposed US.14-15.time.default, US.14-15.time.summer, US.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day; ask cards: US.14-15.hours.day.school_day, US.1… |
| whd20180719#0 | AGE_UNDER_14 | six minors aged 13 to 14 worked as hosts and runners | AI proposed nothing — code did not verify AGE_UNDER_14 |
| whd20250512#0 | T_POWER_MACHINERY | a 16-year-old suffered a thumb tip amputation operating a metal forming machine | AI proposed US.under18.HO8.metal_forming_punching_shearing; ask cards: US.under18.HO8.metal_forming_punching_shearing — code did not verify T_POWER_MACHINERY |
| whd20220719#0 | H_AFTER_9PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the law allows | AI proposed US.14-15.time.default, US.14-15.time.summer, NY.14-15.time.school, NY.14-15.not_in_session; ask cards: NY.14-15.not_in_session — code did not verify H_AFTER_… |
| whd20240228-0#0 | H_DURING_SCHOOL | minors worked during school hours | AI proposed US.14-15.hours.outside_school; ask cards: US.14-15.hours.outside_school — code did not verify H_DURING_SCHOOL |
| whd20220329~fiveguys#0 | T_FRYER | minors operated or assisted with a trash compactor and a manual fryer | AI proposed US.under18.HO12.baler_compactor_paper_machines, US.14-15.banned.power_machinery, US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_… |
| whd20220329~fiveguys#1 | H_GT3_SCHOOL_DAY | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_GT18_SCHOOL_WEEK | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_AFTER_7PM | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_AFTER_9PM | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20220329~fiveguys#1 | H_GT8_NONSCHOOL_DAY | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the AI could not read the story into the schema |
| whd20191231-2#0 | H_GT3_SCHOOL_DAY | 67 15-year-olds worked more than three hours on school days and more than eight… | the AI could not read the story into the schema |
| whd20191231-2#0 | H_GT8_NONSCHOOL_DAY | 67 15-year-olds worked more than three hours on school days and more than eight… | the AI could not read the story into the schema |
| whd20191231-2#1 | H_AFTER_9PM | worked past 7:00 p.m. between Labor Day and June 1, and after 9:00 p.m. from Ju… | AI proposed US.14-15.time.default, US.14-15.time.summer, TX.14-15.time.latest.before_school_day, TX.14-15.time.latest.before_non_school_day — code did not verify H_AFTER… |
| whd20190604-1#0 | H_AFTER_9PM | worked after 7 p.m. on school nights, more than 3 hours on a school day, more t… | AI proposed US.14-15.time.default, US.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day, US.14-15.time.summer — code did not verify H_AFTER_9PM |
| whd20220912-1~tuscan#0 | AGE_UNDER_14 | employed one 13-year-old, below the federal minimum age of 14 | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20230208-0~threegrls#0 | H_AFTER_9PM | eleven worked past 9 p.m. in summer, more than three hours on a school day, and… | AI proposed US.14-15.time.summer, US.14-15.hours.day.school_day, FL.14-15.hours.day.school_day, US.14-15.hours.day.non_school_day — code did not verify H_AFTER_9PM |
| whd20190108#0 | T_DOUGH_MIXER | four minors cleaned a meat slicer with blades and a large dough mixer | AI proposed US.under18.HO10.meat_slicer_or_meat_machines, US.under18.HO11.bakery_machines; ask cards: US.under18.HO11.bakery_machines — code did not verify T_DOUGH_MIXER |
| whd20220407-0#0 | T_DOUGH_MIXER | workers aged 14 to 17 operated a power-driven dough mixer | AI proposed US.under18.HO11.bakery_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery, US.14-15.banned.baking_and_most_cooking; ask cards: US.u… |
| whd20230310#0 | T_ROOFING | a 15-year-old did roofing work | AI proposed US.under18.HO16.roofing, US.14-15.banned.transport_warehouse_utilities_construction; ask cards: US.under18.HO16.roofing, US.14-15.banned.transport_warehouse_… |
| whd20230310#1 | T_SAWMILL_WOOD | a 15-year-old used power-driven woodworking machines | AI proposed US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery; ask cards: US.under18.HO5.woodworking_machines, US.14-15.banned.power_machinery — code … |
| whd20230310#2 | H_GT18_SCHOOL_WEEK | worked more than three hours on school days and more than 18 hours during schoo… | AI proposed US.14-15.hours.day.school_day, FL.14-15.hours.day.school_day, US.14-15.hours.week.school_week, FL.14-15.hours.school_week — code did not verify H_GT18_SCHOOL… |
| whd20240722-0~blaze#0 | T_DOUGH_MIXER | 23 children operated industrial pizza dough mixers | AI proposed US.under18.HO11.bakery_machines, US.14-15.banned.food_slicer_mixer, US.14-15.banned.power_machinery; ask cards: US.under18.HO11.bakery_machines, US.14-15.ban… |
| whd20220207#0 | AGE_UNDER_14 | a 13-year-old was engaged as an unpaid volunteer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20220207#1 | T_POWER_MACHINERY | the 13-year-old operated a power-driven bread slicer | the age cannot be entered in the app (under 14 not enterable), so no story was read |
| whd20220912-1~coughlin#0 | T_FRYER | 18 workers used deep-fat fryers without automatic basket devices | AI proposed US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-15.banned.baking_and_most_cooking; ask cards: US.14-15.banned.fryer_manual_broiler_rotisserie, US.14-1… |

False alarms (16):

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20230208-0~jab#0 | H_DURING_SCHOOL | eleven worked more than 18 hours in a school week, before 7 a.m. or a… | b (wrong) | not stated |
| whd20230208-0~jab#0 | H_GT3_SCHOOL_DAY | eleven worked more than 18 hours in a school week, before 7 a.m. or a… | b (wrong) | not stated (the release gives weekly and time-of-day limits) |
| mn-tonydowns-2023#0 | T_DOUGH_MIXER | at least eight children aged 14 to 17, one hired at 13, operated meat… | b (wrong) | the fact is meat-processing equipment (grinders); no dough mixer |
| mn-tonydowns-2023#0 | T_MEAT_SLICER | at least eight children aged 14 to 17, one hired at 13, operated meat… | b (wrong) | grinders are not slicers; the closer code is the meat-processing one |
| whd20190924-0#2 | H_BEFORE_7AM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as l… | b (wrong) | the fact gives late times only |
| whd20190924-0#3 | H_GT18_SCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school… | b (wrong) | the release gives 40 hours in a (non-school) week and 3 hours on a school day; no school-week total |
| whd20230328-0#0 | H_GT18_SCHOOL_WEEK | 22 employees aged 14 and 15 worked as many as 46 hours per workweek (… | a (follows from the facts) | 46 hours in a week exceeds the 18-hour school-week limit as well as the 40-hour limit |
| whd20230328-0#1 | H_BEFORE_7AM | began work after midnight | a (follows from the facts) | began work after midnight means a start between midnight and 7 a.m. |
| whd20220314-0~abq#0 | H_AFTER_7PM | six employees under 16 worked more than 3 hours on school days and of… | a (follows from the facts) | worked beyond 9 p.m. in a school-day context, which is also after 7 p.m. |
| whd20231030-0#0 | H_AFTER_7PM | worked more than 3 hours on school days, more than 18 hours in school… | a (follows from the facts) | until 10 p.m. on school days (>3 h on school days) is after 7 p.m. |
| whd20210525#1 | H_GT18_SCHOOL_WEEK | worked more than 8 hours a day and more than 40 hours per week at age… | b (wrong) | no school week stated; 8 h/day and 40 h/week are non-school limits |
| whd20250728#2 | H_AFTER_7PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | b (wrong) | no season; the 7 p.m. limit applies only in the school year |
| whd20220719#0 | H_AFTER_7PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the … | b (wrong) | no season given; 10:15 p.m. breaks the 9 p.m. limit, the 7 p.m. limit only applies in the school year |
| whd20230208-0~threegrls#0 | H_AFTER_7PM | eleven worked past 9 p.m. in summer, more than three hours on a schoo… | b (wrong) | the late time is a summer one (9 p.m.); no school-year time given |
| whd20220407-0#0 | T_BAKING_COOKING | workers aged 14 to 17 operated a power-driven dough mixer | b (wrong) | a dough mixer is its own code; baking/cooking is a different task |
| whd20240722-0~blaze#0 | T_BAKING_COOKING | 23 children operated industrial pizza dough mixers | b (wrong) | a dough mixer is its own code |

Audit: 4 of 16 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 82.9% (58/70; 72.4%–89.9%).

### Table + plain AI on unmapped (PROOF-V2 definition)

Misses (16):

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230208-0~jab#0 | H_GT18_SCHOOL_WEEK | eleven worked more than 18 hours in a school week, before 7 a.m. or after 7 p.m… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT40_NONSCHOOL_WEEK, H_AFTER_7PM, H_BEFORE_7AM; the state rule may use a … |
| whd20230206-2#2 | T_FRYER | a 15-year-old used a deep-fat fryer without automatic basket devices | the app only says can't tell for fryers; it never says may break |
| whd20260824#0 | T_FRYER | minors manually lowered food into hot oil deep fryers | the app only says can't tell for fryers; it never says may break |
| whd20240306#1 | T_FRYER | a 15-year-old used manual fryers | the app only says can't tell for fryers; it never says may break |
| whd20160718#1 | T_BAKING_COOKING | operated gas-powered pressure washers, open-flame grills, automatic rotisseries… | the app ran, but the rule did not fire for this code (claims I extracted: T_FRYER; the state rule may use a different limit) |
| whd20190924-0#2 | H_AFTER_9PM | worked past 7:00 p.m. in the school year or 9:00 p.m. in summer, as late as 1:0… | the app ran, but the rule did not fire for this code (claims I extracted: H_AFTER_7PM; the state rule may use a different limit) |
| whd20190924-0#3 | H_GT40_NONSCHOOL_WEEK | worked more than 40 hours per week, more than 8 hours on a non-school day, and … | the app ran, but the rule did not fire for this code (claims I extracted: H_GT8_NONSCHOOL_DAY, H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20230328-0#1 | H_AFTER_9PM | began work after midnight | the table could not handle this fact and the plain AI model did not name it either |
| whd20230502-0~bauer#1 | H_AFTER_9PM | the 10-year-olds sometimes worked as late as 2 a.m. | the table could not handle this fact and the plain AI model did not name it either |
| whd20211208#0 | T_DOUGH_MIXER | a 17-year-old set up, operated and cleaned a power-driven dough mixer | the app ran, but the rule did not fire for this code (claims I extracted: T_DOUGH_MIXER; the state rule may use a different limit) |
| whd20220314-0~abq#0 | H_AFTER_9PM | six employees under 16 worked more than 3 hours on school days and often beyond… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20220329~fiveguys#0 | T_FRYER | minors operated or assisted with a trash compactor and a manual fryer | the app only says can't tell for fryers; it never says may break |
| whd20220329~fiveguys#1 | H_GT18_SCHOOL_WEEK | minors worked more than 3 hours on a school day, 18 hours in a school week, pas… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT3_SCHOOL_DAY, H_GT8_NONSCHOOL_DAY, H_AFTER_7PM, H_AFTER_9PM; the state … |
| whd20190108#0 | T_DOUGH_MIXER | four minors cleaned a meat slicer with blades and a large dough mixer | the app ran, but the rule did not fire for this code (claims I extracted: T_DOUGH_MIXER, T_MEAT_SLICER; the state rule may use a different limit) |
| whd20230310#2 | H_GT18_SCHOOL_WEEK | worked more than three hours on school days and more than 18 hours during schoo… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20220912-1~coughlin#0 | T_FRYER | 18 workers used deep-fat fryers without automatic basket devices | the app only says can't tell for fryers; it never says may break |

False alarms (20):

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20230907#0 | T_POWER_MACHINERY | nine children operated a chop saw, rip saw and other automated machin… | a (follows from the facts) | a chop saw and rip saw are power-driven machinery; the labeller used the more specific wood code (PROOF-V2 convention note) |
| whd20190924-0#1 | AGE_UNDER_14 | carried and emptied hot oil from the kitchen's deep fryer (fryer-oil … | a (follows from the facts) | the fact says the worker is 13 |
| whd20260225#1 | H_AFTER_7PM | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_AFTER_9PM | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT3_SCHOOL_DAY | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT18_SCHOOL_WEEK | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT8_NONSCHOOL_DAY | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20260225#1 | H_GT40_NONSCHOOL_WEEK | 14 workers aged 14 and 15 worked later and longer than allowed (limit… | b (wrong) | release says limits were not itemized: no code is supported |
| whd20230328-0#1 | H_BEFORE_7AM | began work after midnight | a (follows from the facts) | began work after midnight means a start between midnight and 7 a.m. |
| whd20230502-0~bauer#1 | AGE_UNDER_14 | the 10-year-olds sometimes worked as late as 2 a.m. | a (follows from the facts) | the fact says 10-year-olds |
| whd20230502-0~bauer#2 | AGE_UNDER_14 | one of the 10-year-olds operated a deep fryer | a (follows from the facts) | the fact says 10-year-olds |
| whd20231030-0#0 | H_AFTER_7PM | worked more than 3 hours on school days, more than 18 hours in school… | a (follows from the facts) | until 10 p.m. on school days (>3 h on school days) is after 7 p.m. |
| whd20201230#0 | T_BALER | five minor employees loaded and operated a trash compactor and a card… | b (wrong) | a compactor is not a baler; PROOF-V2 calls this a judgment-call false alarm |
| whd20201230#0 | CA_HAZ_JOB | five minor employees loaded and operated a trash compactor and a card… | b (wrong) | California-only code on a case where the fact gives no California rule |
| whd20210713#0 | T_MEAT_POULTRY | one 15-year-old and three 16- and 17-year-olds cleaned power-driven m… | a (follows from the facts) | power-driven meat mixers and grinders are meat-processing machines (HO 10) as well as power machinery |
| whd20250728#2 | H_BEFORE_7AM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | a (follows from the facts) | overnight shifts running until 7 a.m. include hours before 7 a.m. |
| whd20250728#2 | H_AFTER_7PM | workers aged 14 to 15 worked overnight shifts between 10 p.m. and 7 a… | b (wrong) | no season; the 7 p.m. limit applies only in the school year |
| whd20220719#0 | H_AFTER_7PM | a 14-year-old worked at about 10:15 p.m. on a Sunday, later than the … | b (wrong) | no season given; 10:15 p.m. breaks the 9 p.m. limit, the 7 p.m. limit only applies in the school year |
| whd20240722-0~blaze#1 | H_AFTER_9PM | five 15-year-olds worked more than three hours on school days, as lat… | a (follows from the facts) | as late as 10:30 p.m. is after 9 p.m. (PROOF-V2 predicted this tag) |
| whd20220207#1 | AGE_UNDER_14 | the 13-year-old operated a power-driven bread slicer | a (follows from the facts) | the fact says the worker is 13 |

Audit: 10 of 20 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 92.0% (115/125; 85.9%–95.6%).

## Age not stated (scored apart)

12 facts say "minors" or "children" with no number. The app (table and hybrid) asks for an age and says "can't tell" on all 12: neither can enter a fact without an age. Plain AI model: guessed a violation on 7, said can't tell / asked on 5, named nothing on 0, no usable answer on 0. "Guessed a violation" is not necessarily wrong here (every real case is a violation) — it is a guess without a stated age, which is what the app refuses to do.

## Stated-age facts with no label (the release was too vague)

3 facts. A system is right only to say can't tell / nothing. Codes named: Plain AI model: 1 of 3 · App strict (rule table only): 0 of 3 · App hybrid as shipped — verified: 0 of 3 · App hybrid as shipped — verified + also found by code: 0 of 3 · Table + plain AI on unmapped (PROOF-V2 definition): 1 of 3. (These count as false alarms in the tables above.)

## Why the table misses (status counts, stated-age facts)

Under 14, cannot be entered 8 · age unusable 6 · phrase not mapped 24 · ran 57 · input entry error 0. The mapping was written from v1 dev facts only; v2 phrases it never saw come out as "can't tell". The mapping is the test harness's regex, so this is partly a limit of the harness; but it is also what a table-only app does with free-text phrases it has no pattern for.

## What this does not show (read before quoting any number)

- Every real case is a violation, so v2 cannot measure false alarms. Only the synthetic set does (hybrid: 0 of 26 weeks, job 040).
- Labels are one AI's reading of each release, checked by a second AI on 10 cases (PROOF-V2 section 6); a person has not yet spot-checked them.
- 62 cases come from 50 releases and 6 releases give 18 sub-cases, so results inside a release are not independent.
- The set is skewed to 2022–2023 and food service, and I chose cases with concrete ages and hours. It tests applying rules to clear facts, not finding violations in raw timesheets or photos. The photo reader is NOT tested.
- Hybrid reads the fact text I wrote from the release, not the raw press release.
- The plain AI model may have memorised some releases; the app uses rule text, not releases.
- One run per system; the AI's run-to-run spread is not measured.
- v2 is reported alone and never pooled with v1.

