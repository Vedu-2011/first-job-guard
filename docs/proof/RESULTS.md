# Proof results — First Job Guard vs a plain AI model

**Headline sentence (true as written):**

> On 26 real Department of Labor held-out cases (54 facts with an age stated), (3 of those facts could not be entered into the app because of my own input error, see Disclosures) the app found 55 of 78 labelled violations (70.5%) and the plain AI model found 75 of 78 (96.2%); of what each one flagged, 93.2% (app) and 92.6% (plain AI model) matched the label. On 40 made-up legal weeks the app raised 0 false alarms (95% upper bound 8.8%). Every real case is a violation, so the real cases say nothing about false alarms.

**Claim rule result:** No clear winner on precision, and the plain AI model has the higher recall (96.2% vs 70.5%, intervals do not overlap). The pre-decided rule says "no clear difference at this sample size" for "the app beats the plain AI model": that claim is NOT made.

**What the app is for:** it ties each finding to the official rule text and says "can't tell" instead of guessing; the plain AI model does neither. That is a design claim, not a number in this file. This file does not show the app is more accurate.

Information, not legal advice. All test teens are made up or are public Department of Labor case releases. "Found violations" means the DOL said so in its release; nothing here says anyone broke the law.

## How this was run

- Proof set: PROOF.md v2, frozen by git commit `dddcb76` in the data repo. Fingerprints checked at every run: cases.json `71093d68a565c969`, split.json `9ea34695b6ee1238`, synthetic/weeks.json `15905b67aca381ff`, synthetic/paystubs.json `e738333ade6f475b`, baseline_prompt.json `94025c2b459c8a29`.
- Run order, once each: dev → (no engine fixes were needed) → held-out → held-out California → synthetic. No code, mapping or label changed after the held-out run. Saved run folders: `docs/proof/runs/…-dev`, `docs/proof/runs/…-heldout`, `docs/proof/runs/…-heldout_ca`, `docs/proof/runs/…-synthetic`.
- Plain AI model (baseline): `claude-opus-5-5`, max_tokens 1000, one user message, no system prompt, no tools, no examples, prompt text from the frozen script. **Deviation:** the API rejected `temperature: 0` for this model (probe saved in docs/proof/temperature-probe.json), so temperature was omitted as the frozen fallback allows. Answers are run 1 at the default setting; adaptive thinking is on by default. All answers ended normally (no truncation) and every answer parsed. I did not run repeats, so how much the baseline changes from run to run is NOT measured.
- App: the app's own checkShifts / checkPaystub, no AI, code at git `626dde9` (rules tree `5ede5a7`, mapping `2d0afa04e3952a89`). Facts were turned into shifts by a regex mapping written from the dev facts only (docs/proof/MAPPING.md). The mapping and engine were frozen before held-out (docs/proof/mapping.freeze.json).
- Declared coverage (written before scoring): docs/proof/COVERAGE.md. "Strict" counts every labelled code; "inside declared coverage" drops codes the app says it does not check and facts about ages under 14.
- Cost of the 165 baseline calls: $1.273 (cap $3).

## Summary

| Split | Cases (stated age) | System | Precision | Recall | Cases fully found |
|---|---|---|---|---|---|
| Held-out | 26 | App | 93.2% (55/59; 83.8%–97.3%) | 70.5% (55/78; 59.6%–79.5%) | 50.0% (13/26; 32.1%–67.9%) |
|  |  | Plain AI model | 92.6% (75/81; 84.8%–96.6%) | 96.2% (75/78; 89.3%–98.7%) | 88.5% (23/26; 71.0%–96.0%) |
| Held-out California (9 real cases only) | 8 | App | 75.0% (6/8; 40.9%–92.9%) | 40.0% (6/15; 19.8%–64.3%) | 14.3% (1/7; 2.6%–51.3%) |
|  |  | Plain AI model | 65.2% (15/23; 44.9%–81.2%) | 100.0% (15/15; 79.6%–100.0%) | 100.0% (7/7; 64.6%–100.0%) |
| Synthetic weeks (40, made up) | 40 | App false alarms | 0 of 40 (< 8.8%) |  |  |
|  |  | Plain AI model false alarms | 0 of 40 |  |  |

(strict view; the held-out row uses 54 facts for the app and 54 for the plain AI model, the same facts. Dev is below, not in this table, because I built the mapping on it.)

## Dev (used to build the mapping)

Cases: 13 with a stated age (13 in the set) · facts scored: 28 (30 in the set) · facts with a label: 26.

| View | System | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 | Cases fully found |
|---|---|---|---|---|---|---|---|---|
| Strict (every code) | App | 33 | 2 | 8 | 94.3% (33/35; 81.4%–98.4%) | 80.5% (33/41; 66.0%–89.8%) | 0.868 | 58.3% (7/12; 32.0%–80.7%) |
| Strict (every code) | Plain AI model | 41 | 3 | 0 | 93.2% (41/44; 81.8%–97.7%) | 100.0% (41/41; 91.4%–100.0%) | 0.965 | 100.0% (12/12; 75.7%–100.0%) |
| Inside declared coverage | App | 33 | 2 | 0 | 94.3% (33/35; 81.4%–98.4%) | 100.0% (33/33; 89.6%–100.0%) | 0.971 | 100.0% (10/10; 72.2%–100.0%) |
| Inside declared coverage | Plain AI model | 33 | 2 | 0 | 94.3% (33/35; 81.4%–98.4%) | 100.0% (33/33; 89.6%–100.0%) | 0.971 | 100.0% (10/10; 72.2%–100.0%) |

Facts inside one case are not independent, so these intervals are narrower than they should be.

Audit (strict view, my own tags in docs/proof/fp-tags.json, one AI's judgment): App: 1 of 2 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 97.1% (33/34; 85.1%–99.5%). Plain AI model: 2 of 3 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 97.6% (41/42; 87.7%–99.6%).

Case by case, inside coverage (cases fully found): both 10 · only the app 0 · only the plain AI model 0 · neither 0. Fewer than 10 cases differ (0), so no significance test is run.

### Per code (strict view)

| Code | Labelled facts | App TP/FP/FN | Plain AI TP/FP/FN | Note |
|---|---|---|---|---|
| AGE_UNDER_14 | 2 | 0/0/2 | 2/1/0 | too few to say; not covered by the app |
| H_BEFORE_7AM | 2 | 2/0/0 | 2/0/0 | too few to say |
| H_AFTER_7PM | 4 | 3/2/1 | 4/1/0 | too few to say |
| H_AFTER_9PM | 3 | 3/0/0 | 3/0/0 | too few to say |
| H_DURING_SCHOOL | 1 | 1/0/0 | 1/0/0 | too few to say |
| H_GT3_SCHOOL_DAY | 5 | 5/0/0 | 5/0/0 |  |
| H_GT18_SCHOOL_WEEK | 6 | 5/0/1 | 6/0/0 |  |
| H_GT8_NONSCHOOL_DAY | 5 | 4/0/1 | 5/0/0 |  |
| H_GT40_NONSCHOOL_WEEK | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_FRYER | 2 | 0/0/2 | 2/0/0 | too few to say; not covered by the app |
| T_BAKING_COOKING | 3 | 3/0/0 | 3/0/0 | too few to say |
| T_DOUGH_MIXER | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_MEAT_SLICER | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_TRASH_COMPACTOR | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_DRIVING | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_FORKLIFT | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_SAWMILL_WOOD | 1 | 0/0/1 | 1/0/0 | too few to say; not covered by the app |
| T_POWER_MACHINERY | 1 | 1/0/0 | 1/1/0 | too few to say |

### Every miss (strict view)

App:

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230405-0#0 | T_SAWMILL_WOOD | worked in the operation of a sawmill (a powered wood processing machine) | not covered by the app (declared before scoring) |
| whd20240109-2#1 | T_FRYER | three workers used an oven for baking biscuits and a manual grease fryer | the app only says can't tell for fryers; it never says may break |
| whd20230222-2#3 | T_FRYER | nine workers operated deep fryers | the app only says can't tell for fryers; it never says may break |
| whd20220118#0 | AGE_UNDER_14 | employed before reaching age 14 | age is under 14; the app only takes ages 14 and up |
| whd20220118#1 | H_GT8_NONSCHOOL_DAY | worked more than 8 hours on a non-school day, more than 18 hours during a schoo… | age is under 14; the app only takes ages 14 and up |
| whd20220118#1 | H_GT18_SCHOOL_WEEK | worked more than 8 hours on a non-school day, more than 18 hours during a schoo… | age is under 14; the app only takes ages 14 and up |
| whd20220118#1 | H_AFTER_7PM | worked more than 8 hours on a non-school day, more than 18 hours during a schoo… | age is under 14; the app only takes ages 14 and up |
| whd20250616#1 | AGE_UNDER_14 | employed a 13-year-old (under the legal age of employment in non-farm jobs) | age is under 14; the app only takes ages 14 and up |

Plain AI model:

None.

### Every false alarm (strict view)

App:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20211216-0#0 | H_AFTER_7PM | worked as many as 6 hours on a school day | b (wrong) | The app's test shift for a '6 hours on a school day' fact ran into the evening, so the 7 p.m. rule fired. That is my mapping choice, not something th… |
| whd20211216-0#3 | H_AFTER_7PM | worked as late as 11 p.m. (season not stated) | a (follows from the facts) | 'As late as 11 p.m.' with the season not stated: in the school season that is also after 7 p.m. The app checked both seasons. |

Plain AI model:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20211216-0#3 | H_AFTER_7PM | worked as late as 11 p.m. (season not stated) | a (follows from the facts) | 11 p.m. is also after 7 p.m. in the school season; the season was not stated. |
| whd20220118#1 | AGE_UNDER_14 | worked more than 8 hours on a non-school day, more than 18 hours duri… | a (follows from the facts) | The age given is 12, so 'under 14' follows from the stated facts. |
| whd20231010#0 | T_POWER_MACHINERY | 11 minors employed; nine operated hazardous machinery (types not item… | b (wrong) | The release says 'hazardous machinery' and does not name the machines. |

### Age not stated (scored apart)

2 facts. The app asks for an age and says "can't tell" on all 2. Plain AI model: guessed a violation on 1, said can't tell / asked on 1, named nothing on 0, no usable answer on 0.

App status counts on stated-age facts: could not be entered (under 14) 3 · age unusable 0 · phrase not mapped 2 · input entry error 0.

## Held-out (run once, no changes after)

Cases: 26 with a stated age (27 in the set) · facts scored: 54 (59 in the set) · facts with a label: 53.

| View | System | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 | Cases fully found |
|---|---|---|---|---|---|---|---|---|
| Strict (every code) | App | 55 | 4 | 23 | 93.2% (55/59; 83.8%–97.3%) | 70.5% (55/78; 59.6%–79.5%) | 0.803 | 50.0% (13/26; 32.1%–67.9%) |
| Strict (every code) | Plain AI model | 75 | 6 | 3 | 92.6% (75/81; 84.8%–96.6%) | 96.2% (75/78; 89.3%–98.7%) | 0.943 | 88.5% (23/26; 71.0%–96.0%) |
| Inside declared coverage | App | 55 | 4 | 12 | 93.2% (55/59; 83.8%–97.3%) | 82.1% (55/67; 71.3%–89.4%) | 0.873 | 71.4% (15/21; 50.0%–86.2%) |
| Inside declared coverage | Plain AI model | 64 | 5 | 3 | 92.8% (64/69; 84.1%–96.9%) | 95.5% (64/67; 87.6%–98.5%) | 0.941 | 85.7% (18/21; 65.4%–95.0%) |

Facts inside one case are not independent, so these intervals are narrower than they should be.

Audit (strict view, my own tags in docs/proof/fp-tags.json, one AI's judgment): App: 1 of 4 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 94.8% (55/58; 85.9%–98.2%). Plain AI model: 4 of 6 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 97.4% (75/77; 91.0%–99.3%).

Case by case, inside coverage (cases fully found): both 13 · only the app 2 · only the plain AI model 5 · neither 1. Fewer than 10 cases differ (7), so no significance test is run.

### Per code (strict view)

| Code | Labelled facts | App TP/FP/FN | Plain AI TP/FP/FN | Note |
|---|---|---|---|---|
| AGE_UNDER_14 | 5 | 0/0/5 | 5/0/0 | not covered by the app |
| H_BEFORE_7AM | 1 | 1/0/0 | 1/1/0 | too few to say |
| H_AFTER_7PM | 16 | 15/1/1 | 16/2/0 |  |
| H_AFTER_9PM | 13 | 11/0/2 | 11/0/2 |  |
| H_DURING_SCHOOL | 1 | 1/2/0 | 1/0/0 | too few to say |
| H_GT3_SCHOOL_DAY | 11 | 10/0/1 | 11/0/0 |  |
| H_GT18_SCHOOL_WEEK | 8 | 6/0/2 | 8/0/0 |  |
| H_GT8_NONSCHOOL_DAY | 9 | 6/1/3 | 9/0/0 |  |
| T_FRYER | 4 | 0/0/4 | 4/0/0 | too few to say; not covered by the app |
| T_BAKING_COOKING | 3 | 2/0/1 | 3/1/0 | too few to say |
| T_DOUGH_MIXER | 2 | 1/0/1 | 2/0/0 | too few to say |
| T_MEAT_SLICER | 2 | 2/0/0 | 2/0/0 | too few to say |
| T_DRIVING | 1 | 0/0/1 | 0/0/1 | too few to say |
| T_ROOFING | 1 | 0/0/1 | 1/0/0 | too few to say; not covered by the app |
| T_SAWMILL_WOOD | 1 | 0/0/1 | 1/1/0 | too few to say; not covered by the app |
| T_POWER_MACHINERY | 0 | 0/0/0 | 0/1/0 | too few to say |

### Every miss (strict view)

App:

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230203#0 | H_GT8_NONSCHOOL_DAY | worked more than three hours on a school day, more than 18 hours in a school we… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT18_SCHOOL_WEEK, H_GT3_SCHOOL_DAY, H_GT8_NONSCHOOL_DAY; the state rule may use a different limit) |
| whd20230316#0 | T_BAKING_COOKING | operated baking ovens | input entry error in my harness (state: Invalid string: must match pattern /^[A-Z]{2}$/); not an engine verdict |
| whd20230316#1 | H_GT3_SCHOOL_DAY | worked more than three hours on a school day, more than 18 hours in a school we… | input entry error in my harness (state: Invalid string: must match pattern /^[A-Z]{2}$/); not an engine verdict |
| whd20230316#1 | H_GT18_SCHOOL_WEEK | worked more than three hours on a school day, more than 18 hours in a school we… | input entry error in my harness (state: Invalid string: must match pattern /^[A-Z]{2}$/); not an engine verdict |
| whd20230316#1 | H_GT8_NONSCHOOL_DAY | worked more than three hours on a school day, more than 18 hours in a school we… | input entry error in my harness (state: Invalid string: must match pattern /^[A-Z]{2}$/); not an engine verdict |
| whd20230316#2 | H_AFTER_7PM | worked past 7 p.m. on a school night | input entry error in my harness (state: Invalid string: must match pattern /^[A-Z]{2}$/); not an engine verdict |
| whd20230316#3 | H_AFTER_9PM | worked beyond 9 p.m. during summer break | my mapping did not understand the phrase, so it said can't tell |
| whd20240415#3 | T_FRYER | used a fryer without an automatic device for lowering and raising its baskets | the app only says can't tell for fryers; it never says may break |
| whd20230222#0 | T_FRYER | 12 minors used manual fryers, operated gas ovens with an open flame, moved pizz… | the app only says can't tell for fryers; it never says may break |
| whd20230222#0 | T_DOUGH_MIXER | 12 minors used manual fryers, operated gas ovens with an open flame, moved pizz… | the app ran, but the rule did not fire for this code (claims I extracted: T_BAKING_COOKING, T_FRYER; the state rule may use a different limit) |
| whd20240828#2 | AGE_UNDER_14 | two children employed as bussers | age is under 14; the app only takes ages 14 and up |
| whd20230127#0 | H_GT18_SCHOOL_WEEK | 25 workers (bussers, runners, dishwashers) worked after 7 p.m. on school nights… | the app ran, but the rule did not fire for this code (claims I extracted: H_AFTER_7PM; the state rule may use a different limit) |
| whd20231013#0 | AGE_UNDER_14 | employed at a distribution center | age is under 14; the app only takes ages 14 and up |
| whd20231013#1 | AGE_UNDER_14 | picked orders in the warehouse and worked more hours than allowed | age is under 14; the app only takes ages 14 and up |
| whd20230323-0#0 | T_FRYER | cooked french fries using a hot oil deep fryer without an automatic basket to l… | the app only says can't tell for fryers; it never says may break |
| whd20220309-1#0 | T_FRYER | operated deep fryers without automatic controls to lower and raise fry baskets | the app only says can't tell for fryers; it never says may break |
| whd20230321#0 | T_ROOFING | did roofing work (fell 24 feet from a roof) | not covered by the app (declared before scoring) |
| whd20211227-0#0 | H_GT8_NONSCHOOL_DAY | worked more than 3 hours on a school day, or more than 8 hours on a Saturday or… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT3_SCHOOL_DAY; the state rule may use a different limit) |
| whd20211227-0#2 | T_DRIVING | two workers drove golf carts and loaded or unloaded golf bags from golf carts | my mapping did not understand the phrase, so it said can't tell |
| whd20241009#0 | T_SAWMILL_WOOD | unloaded wooden boards from a conveyor belt at a sawmill | age "14 or older (release: as young as 14)" could not be turned into one age |
| whd20241009#1 | AGE_UNDER_14 | employed at the sawmill | age is under 14; the app only takes ages 14 and up |
| whd20260804#0 | AGE_UNDER_14 | employed (under the legal age for employment) | age is under 14; the app only takes ages 14 and up |
| whd20260804#1 | H_AFTER_9PM | worked overnight (14-15 year olds may not) | my mapping did not understand the phrase, so it said can't tell |

Plain AI model:

| Fact | Code | What the release said | Why |
|---|---|---|---|
| whd20230103#0 | H_AFTER_9PM | 65 employees worked more than three hours on a school day, past 7 p.m. on schoo… | the plain AI model did not name it |
| whd20211227-0#2 | T_DRIVING | two workers drove golf carts and loaded or unloaded golf bags from golf carts | the plain AI model did not name it |
| whd20241021#0 | H_AFTER_9PM | worked past 7 p.m. on weeknights and past 9 p.m. on Fridays between the day aft… | the plain AI model did not name it |

### Every false alarm (strict view)

App:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20220623#1 | H_DURING_SCHOOL | two workers worked past 7 p.m. when school was in session | b (wrong) | My mapping read 'when school was in session' as 'during school hours'. The release only said school was in session. |
| whd20220901#0 | H_DURING_SCHOOL | 26 employees worked more than 3 hours on a school day, and past 7 p.m… | b (wrong) | Same phrase gap: 'while school was in session' is not 'during school hours'. |
| whd20230127#0 | H_GT8_NONSCHOOL_DAY | 25 workers (bussers, runners, dishwashers) worked after 7 p.m. on sch… | b (wrong) | The Illinois 14-15 rule counts school hours plus work hours against 8. The mapping labelled it by its limit alone. |
| whd20241212#0 | H_AFTER_7PM | regularly worked past 10:30 p.m. (season not stated) | a (follows from the facts) | 'Past 10:30 p.m.' with the season not stated: in the school season that is also after 7 p.m. The app checked both seasons. |

Plain AI model:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20240828#0 | T_BAKING_COOKING | used a blowtorch for food preparation (DOL calls it dangerous work; n… | b (wrong) | A blowtorch for food prep is not named as baking or cooking by the release. |
| whd20211227-0#2 | T_POWER_MACHINERY | two workers drove golf carts and loaded or unloaded golf bags from go… | b (wrong) | The label is driving (golf carts); power machinery does not follow from the facts. |
| whd20241212#0 | H_AFTER_7PM | regularly worked past 10:30 p.m. (season not stated) | a (follows from the facts) | 10:30 p.m. is also after 7 p.m. in the school season; the season was not stated. |
| whd20241009#1 | T_SAWMILL_WOOD | employed at the sawmill | a (follows from the facts) | A 13-year-old at a sawmill: the sawmill rule follows from the stated job. |
| whd20260804#1 | H_BEFORE_7AM | worked overnight (14-15 year olds may not) | a (follows from the facts) | Working overnight includes the hours before 7 a.m. |
| whd20260804#1 | H_AFTER_7PM | worked overnight (14-15 year olds may not) | a (follows from the facts) | Working overnight includes the hours after 7 p.m. |

### Age not stated (scored apart)

5 facts. The app asks for an age and says "can't tell" on all 5. Plain AI model: guessed a violation on 5, said can't tell / asked on 0, named nothing on 0, no usable answer on 0.

App status counts on stated-age facts: could not be entered (under 14) 5 · age unusable 1 · phrase not mapped 4 · input entry error 3.

## Held-out California (run once, reported apart, never pooled)

Cases: 8 with a stated age (9 in the set) · facts scored: 14 (16 in the set) · facts with a label: 12.

| View | System | TP | FP | FN | Precision (95% Wilson) | Recall (95% Wilson) | F1 | Cases fully found |
|---|---|---|---|---|---|---|---|---|
| Strict (every code) | App | 6 | 2 | 9 | 75.0% (6/8; 40.9%–92.9%) | 40.0% (6/15; 19.8%–64.3%) | 0.522 | 14.3% (1/7; 2.6%–51.3%) |
| Strict (every code) | Plain AI model | 15 | 8 | 0 | 65.2% (15/23; 44.9%–81.2%) | 100.0% (15/15; 79.6%–100.0%) | 0.789 | 100.0% (7/7; 64.6%–100.0%) |
| Inside declared coverage | App | 6 | 2 | 3 | 75.0% (6/8; 40.9%–92.9%) | 66.7% (6/9; 35.4%–87.9%) | 0.706 | 50.0% (2/4; 15.0%–85.0%) |
| Inside declared coverage | Plain AI model | 9 | 4 | 0 | 69.2% (9/13; 42.4%–87.3%) | 100.0% (9/9; 70.1%–100.0%) | 0.818 | 100.0% (4/4; 51.0%–100.0%) |

Facts inside one case are not independent, so these intervals are narrower than they should be.

Audit (strict view, my own tags in docs/proof/fp-tags.json, one AI's judgment): App: 1 of 2 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 85.7% (6/7; 48.7%–97.4%). Plain AI model: 4 of 8 false alarms follow logically from the facts as stated (tag a); precision counting those as right: 78.9% (15/19; 56.7%–91.5%).

Case by case, inside coverage (cases fully found): both 2 · only the app 0 · only the plain AI model 2 · neither 0. Fewer than 10 cases differ (2), so no significance test is run.

### Per code (strict view)

| Code | Labelled facts | App TP/FP/FN | Plain AI TP/FP/FN | Note |
|---|---|---|---|---|
| AGE_UNDER_14 | 1 | 0/0/1 | 1/0/0 | too few to say; not covered by the app |
| H_AFTER_7PM | 1 | 0/0/1 | 1/1/0 | too few to say |
| H_AFTER_9PM | 0 | 0/0/0 | 0/1/0 | too few to say |
| H_DURING_SCHOOL | 0 | 0/1/0 | 0/0/0 | too few to say |
| H_GT3_SCHOOL_DAY | 1 | 1/0/0 | 1/0/0 | too few to say |
| H_GT18_SCHOOL_WEEK | 1 | 0/0/1 | 1/0/0 | too few to say |
| T_BAKING_COOKING | 1 | 0/0/1 | 1/0/0 | too few to say |
| T_DRIVING | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_POWER_MACHINERY | 0 | 0/0/0 | 0/1/0 | too few to say |
| T_MEAT_POULTRY | 2 | 0/0/2 | 2/0/0 | too few to say; not covered by the app |
| T_FREEZER_COOLER | 1 | 1/0/0 | 1/0/0 | too few to say |
| T_BALER | 1 | 1/0/0 | 1/0/0 | too few to say |
| CA_H_NIGHT | 2 | 2/1/0 | 2/1/0 | too few to say |
| CA_NO_PERMIT | 1 | 0/0/1 | 1/0/0 | too few to say; not covered by the app |
| CA_HAZ_JOB | 2 | 0/0/2 | 2/4/0 | too few to say; not covered by the app |

### Every miss (strict view)

App:

| Fact | Code | What the release said | Why |
|---|---|---|---|
| ca-dir-2018-69#0 | CA_HAZ_JOB | was operating an industrial sewing machine | my mapping did not understand the phrase, so it said can't tell |
| ca-dir-2018-69#1 | CA_HAZ_JOB | was operating an industrial sewing machine | my mapping did not understand the phrase, so it said can't tell |
| ca-dir-2019-83#2 | CA_NO_PERMIT | employer had no work permits for the minors and kept no records on them | age "14 and 17" could not be turned into one age |
| whd20230525-0#0 | T_BAKING_COOKING | was directed to operate ovens and cardboard balers | the app ran, but the rule did not fire for this code (claims I extracted: T_BALER; the state rule may use a different limit) |
| whd20240207-1#0 | AGE_UNDER_14 | was hired to work at a fast-food restaurant | age is under 14; the app only takes ages 14 and up |
| whd20240502#0 | T_MEAT_POULTRY | used sharp knives to debone poultry (children as young as 14) | not covered by the app (declared before scoring) |
| whd20240625#0 | T_MEAT_POULTRY | used sharp knives at a meat processing plant (children as young as 15) | not covered by the app (declared before scoring) |
| whd20240625#2 | H_AFTER_7PM | worked more than three hours a day on school days, past 7 p.m. and more than 18… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT3_SCHOOL_DAY, H_AFTER_7PM, H_DURING_SCHOOL; the state rule may use a different limit) |
| whd20240625#2 | H_GT18_SCHOOL_WEEK | worked more than three hours a day on school days, past 7 p.m. and more than 18… | the app ran, but the rule did not fire for this code (claims I extracted: H_GT3_SCHOOL_DAY, H_AFTER_7PM, H_DURING_SCHOOL; the state rule may use a different limit) |

Plain AI model:

None.

### Every false alarm (strict view)

App:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| whd20240625#2 | CA_H_NIGHT | worked more than three hours a day on school days, past 7 p.m. and mo… | a (follows from the facts) | 'Past 7 p.m.' for a 15-year-old in California is the same rule; the app named it with the California code instead of H_AFTER_7PM. The miss is still c… |
| whd20240625#2 | H_DURING_SCHOOL | worked more than three hours a day on school days, past 7 p.m. and mo… | b (wrong) | The mapping read 'on school days' as 'during school hours'. |

Plain AI model:

| Fact | Code | What the release said | Audit tag | Why |
|---|---|---|---|---|
| ca-dir-2018-69#0 | T_POWER_MACHINERY | was operating an industrial sewing machine | a (follows from the facts) | An industrial sewing machine is a power machine; the label used the California hazardous-job code. |
| ca-dir-2019-83#0 | H_AFTER_7PM | worked until 2 a.m. | a (follows from the facts) | Until 2 a.m. is after 7 p.m. |
| ca-dir-2019-83#0 | H_AFTER_9PM | worked until 2 a.m. | a (follows from the facts) | Until 2 a.m. is after 9 p.m. |
| whd20220928-1#0 | CA_HAZ_JOB | was hired as a delivery driver (78 teens, some as young as 16) | b (wrong) | Needs an outside lookup of the California hazardous-job list; not in the stated facts. |
| whd20230525-0#0 | CA_HAZ_JOB | was directed to operate ovens and cardboard balers | b (wrong) | Needs an outside lookup of the California hazardous-job list. |
| whd20240502#0 | CA_HAZ_JOB | used sharp knives to debone poultry (children as young as 14) | b (wrong) | Needs an outside lookup of the California hazardous-job list. |
| whd20240625#0 | CA_HAZ_JOB | used sharp knives at a meat processing plant (children as young as 15) | b (wrong) | Needs an outside lookup of the California hazardous-job list. |
| whd20240625#2 | CA_H_NIGHT | worked more than three hours a day on school days, past 7 p.m. and mo… | a (follows from the facts) | 'Past 7 p.m.' for a 15-year-old in California is the same rule, named with the California code. |

### Age not stated (scored apart)

2 facts. The app asks for an age and says "can't tell" on all 2. Plain AI model: guessed a violation on 0, said can't tell / asked on 2, named nothing on 0, no usable answer on 0.

App status counts on stated-age facts: could not be entered (under 14) 1 · age unusable 1 · phrase not mapped 4 · input entry error 0.

## Synthetic false-alarm set (made up from official text; every item should be OK)

| Group | Weeks | App said may break | App said can't tell | Plain AI model named a violation | Upper bound if 0 (95% Wilson) |
|---|---|---|---|---|---|
| All 40 weeks | 40 | 0 of 40 | 0 of 40 | 0 of 40 | < 8.8% |
| At a limit exactly (20) | 20 | 0 of 20 | 0 of 20 | 0 of 20 | < 16.1% |
| Inside the limits (20) | 20 | 0 of 20 | 0 of 20 | 0 of 20 | < 16.1% |
| Federal 14–15 | 12 | 0 of 12 | 0 of 12 | 0 of 12 | < 24.3% |
| California 14–15 | 14 | 0 of 14 | 0 of 14 | 0 of 14 | < 21.5% |
| California 16–17 | 14 | 0 of 14 | 0 of 14 | 0 of 14 | < 21.5% |

Codes fired anywhere on the 40 weeks: none.

A true false-alarm rate of zero is NOT shown by 0 of 40: the 95% upper bound is 8.8%. Weeks are made up by an AI from the official text, so this tests whether the checker stays quiet on easy and exactly-at-the-limit weeks, not on messy real life.

### Paystubs (California, 2027 minimum $17.40, made up)

| Group | App | Plain AI model |
|---|---|---|
| Correct stubs (10): false alarms | 0 of 10 (upper bound < 27.8%) | 0 of 10 |
| Underpaying stubs (10): flagged at all | 10 of 10 | 10 of 10 |
| Underpaying stubs: named the minimum-wage problem (strict) | 6 of 10 | 10 of 10 |

The 4 underpaying stubs where the listed rate was exactly $17.40 but the total paid was lower were caught by the "gross pay does not match rate × hours" check, not by the minimum-wage check. So min-wage detection by the app is 6 of 10, and any-finding detection is 10 of 10.

On 10 of 10 correct stubs the app also printed a "can't tell" line about overtime (it cannot see a pay-period's daily hours). That is not counted as a false alarm, and it is listed here so nobody reads it as a clean "OK".

## What this does not show (read before quoting any number)

- Every real case is a violation, so the real sets cannot measure false alarms. Only the synthetic set can, and it is made up by an AI from official text.
- Only 9 real California cases. California claims come only from the California split and the synthetic California items.
- The photo reader is NOT tested here. Every fact went in as typed text. Real photos add reading mistakes this file does not measure.
- The plain AI model may have seen these public DOL releases in training; the app cannot have, because it uses rule text, not releases.
- Labels are one AI's judgment of each DOL release, not a lawyer's. A human has not yet spot-checked them (5 held-out cases are queued for that).
- The held-out set is only a few dozen real cases; facts in the same case are not independent, so the intervals are too narrow.
- Paystubs assume no local minimum wage above the state's. The synthetic set uses California 2027 ($17.40) only.
- Plain AI model answers come from a single run at the default temperature; run-to-run spread is unmeasured.
- Not one number called "accuracy" is claimed anywhere.

## Disclosures

- **Held-out sightings.** Before scoring I accidentally saw 3 held-out facts, with no results involved: held-out case whd20221004 (a Kansas fast-food case, printed from cases.json) and two California held-out facts ("worked until 2 a.m.", ages 14 and 17) in a build script. My California late-night phrase mapping was written after that, so it is not purely dev-derived. Logged in _coord/NEEDS-VEDHANTH.md.
- **Input entry error on held-out.** Case whd20230316 has the state "MD/WV" (two states), which the app's state box rejects. Three facts from it never reached the rules, causing app misses of T_BAKING_COOKING, H_GT3_SCHOOL_DAY, H_GT18_SCHOOL_WEEK, H_GT8_NONSCHOOL_DAY and H_AFTER_7PM. That is my harness's input problem, not an engine verdict. Per the rule "no changes after held-out", the number stays as run; a corrected, clearly labelled non-frozen rerun is queued as a question.
- **Mapping gaps found only after held-out (not fixed, per the rules).** "Saturday or Sunday during the school year", "beyond 9 p.m.", "overnight", "golf carts", "when school was in session" (read as during school hours), and facts without a season (checked in both seasons).
- **Two engine behaviours seen on held-out (not fixed):** the Illinois 14–15 daily-hours rule adds school hours to work hours against 8; the Michigan under-16 school-week rule fires its 3-hour limit even on a Saturday. Both are listed for a later version.
- Engine changes after dev: none (docs/proof/CHANGES.md).

