# Claims: every number and where it comes from

Made Dec 23 2026 (job 600) for two texts: this repo's `README.md` and the Devpost draft (`_data/cosmo/story/DEVPOST-v2.md`, not in this repo).
Each row has the line where the number is said, and the file and line that proves it. A path that starts with `_data/` or `_coord/` is a
planning folder on my computer, not in this repo. Line numbers move when a file changes, so if a line looks wrong, search the file for the number.
`tests/meta/doc-counts.test.ts` fails if the README's rule counts, fixture count or test scores stop matching the data.

"Not measured" means nobody timed it. Those are not facts yet.

## README.md

| Line | Number | Source | Status |
|---|---|---|---|
| 11 | Cosmo Hacks **2026** | https://cosmohacks.com/rules.html section 2 (Dec 19, 2026 to Jan 18, 2027) | OK |
| 23 | Extension install takes "about **a minute**" | no source | NOT MEASURED: an estimate. Time it once or cut it |
| 40 | **368** rules, federal + **20** states listed by code | `tests/meta/doc-counts.test.ts:23` counts the data; states: `lib/rules/data/rules.ts:27` | OK |
| 42 | **368** on the method page, **374** entries | `tests/meta/doc-counts.test.ts:23`, `tests/meta/doc-counts.test.ts:21` | OK |
| 42 | **371** in `lib/rules/data`, **3** in `lib/rules/extra` | `tests/meta/doc-counts.test.ts:20`; the 3: `lib/rules/extra/rules.federal.extra.json:39` | OK |
| 42 | **6** only repeat another rule | `tests/meta/doc-counts.test.ts:22` | OK |
| 43 | `npm run sync:rules` copies in **371** | `tests/meta/doc-counts.test.ts:20` | OK |
| 45 | Maya is **15** (made up) | `lib/sample/maya.ts:3` | OK |
| 50 | **62** real cases | `docs/proof/RESULTS-V2.md:5` | OK |
| 50 | **60** from the U.S. Department of Labor, **2** from Minnesota | `_data/cosmo/data/proof/v2/PROOF-V2.md:14` | OK |
| 51 | **56** cases with an age | `docs/proof/RESULTS-V2.md:31` | OK |
| 51 | **131** labelled violations; "each system was scored **once**"; **95%** ranges | `docs/proof/RESULTS-V2.md:37`; `docs/proof/RESULTS-V2.md:1`; `docs/proof/RESULTS-V2.md:35` | OK |
| 55 | Plain AI: **129** = **98.5%** (94.6–99.6); **129 of 157** = **82.2%** (75.4–87.4) | `docs/proof/RESULTS-V2.md:37` | OK |
| 56 | Rule checker: **72** = **55.0%** (46.4–63.2); **72 of 74** = **97.3%** (90.7–99.3) | `docs/proof/RESULTS-V2.md:38` | OK |
| 57 | Hybrid: **58** = **44.3%** (36.1–52.8); **58 of 72** = **80.6%** (70.0–88.0) | `docs/proof/RESULTS-V2.md:39` | OK |
| 59 | "Missed **almost half**" (59 of 131 = 45.0%) | `docs/proof/RESULTS-V2.md:38` | OK |
| 61 | First test: **26** cases; app precision **93.2%**, plain AI **92.6%** | `docs/proof/RESULTS.md:26`, `docs/proof/RESULTS.md:27` | OK |
| 62 | First test, found: plain AI **96.2%**, app **70.5%** | `docs/proof/RESULTS.md:27`, `docs/proof/RESULTS.md:26` | OK |
| 66 | "Got **three** more mapping fixes" | `docs/proof/ANALYSIS-V2-AFTER.md:72` | OK |
| 67 | After the fixes: **128 of 131** = **97.7%** (93.5–99.2); precision **88.9%** (82.7–93.0) | `docs/proof/ANALYSIS-V2-AFTER.md:18` | OK, must stay labelled "not a fair test" |
| 76 | Port **3070** (2 mentions) | `docs/SETUP.md:11` | OK |
| 90 | **141** saved fixtures | `tests/meta/doc-counts.test.ts:24` counts `tests/fixtures/rules/fx*.json` | OK |
| 90 | Checks at **375** and **1440** px | `playwright.config.ts:12`, `playwright.config.ts:13` | OK |
| 94 | Model **claude-opus-5-5** | `lib/ai/read.ts:13` | OK |

## DEVPOST-v2.md (below its paste line)

| Line | Number | Source | Status |
|---|---|---|---|
| 0 | **56** cases, **131** violations | `docs/proof/RESULTS-V2.md:31`, `docs/proof/RESULTS-V2.md:37` | OK |
| 0 | **129** (**98.5%**), **82.2%** | `docs/proof/RESULTS-V2.md:37` | OK |
| 0 | **72** (**55.0%**), **97.3%** | `docs/proof/RESULTS-V2.md:38` | OK |
| 0 | **128 of 131**, **88.9%**, down from **97.3%** | `docs/proof/ANALYSIS-V2-AFTER.md:18`, `docs/proof/ANALYSIS-V2-AFTER.md:17` | OK, already labelled "not a fair test". "Now" is the job 060 code; the app has changed since |
| 0 | An "age **13** or younger" choice | `lib/i18n/en.ts:62` | OK |
| 0 | **26** other cases: app **55 of 78**, AI **75** | `docs/proof/RESULTS.md:26`, `docs/proof/RESULTS.md:27` | OK |
| 18, 32, 34 | **5,272** minors in FY2025 | `_data/cosmo/data/raw/dol_chart_child_labor.csv:4`, `public/data/numbers.json:2`; https://www.dol.gov/agencies/whd/data/charts/child-labor (read again Dec 23) | OK. The tagline says "in one year"; the year is fiscal 2025. FY2023 was higher (5,792), so never say "record" or "highest" |
| 28 | Feb **2026**; Aurora; a **17**-year-old loaded a trash compactor; **14** workers, ages **14** and **15**; **$22,249** penalty; release dated **Feb 25 2026** | https://www.dol.gov/index.php/newsroom/releases/whd/whd20260225 (read Dec 23, all five on the page) | OK. No copy of the release is in the repo |
| 28 | A job the law bans for anyone **under 18** | `lib/rules/data/rules.federal.json:1541` | OK |
| 30 | "**17** years old" + "baler / compactor" says may break a rule | `lib/rules/data/rules.federal.json:1541`; checked by `tests/extension/extension.spec.ts:99` (16–17 age choice) | OK. The app's age choice is "16 or 17", not "17" |
| 32 | "Almost **four times** as many as in 2013" (5,272 / 1,393 = 3.78) | `public/data/numbers.json:4` (+278%) | OK |
| 32 | Check a schedule and paystub in **30 seconds** | no source | NOT MEASURED: it is a wish ("I wanted"), so keep it as a wish or time it |
| 34 | Up from **1,393** in **2013** | `_data/cosmo/data/raw/dol_chart_child_labor.csv:4`, `public/data/numbers.json:3` | OK |
| 36 | Try it in **60 seconds** | no source | NOT MEASURED: time the 5 steps on a phone |
| 39 | Maya is **15**; **2** may break, **3** look OK, **1** can't tell | `lib/sample/maya.ts:3`; `tests/rules/headline-090.test.ts:20` | WORDING: the app now says "2 shifts and this week's total hours may break a rule · 3 shifts look OK · 1 shift I can't tell" |
| 40 | **Tue, Jan 12** ends **11:30 PM**; latest allowed **7:00 PM** | `lib/sample/maya.ts:11`; `tests/e2e/app.spec.ts:67`; law: `lib/rules/data/rules.federal.json:364` | OK |
| 41 | May be owed **$25.38**; **3.5** missing hours | `tests/rules/maya.test.ts:33` (25.5 logged − 22 paid = 3.5; × $7.25 = $25.38) | OK |
| 44 | The extension takes "**one** more minute" | no source | NOT MEASURED |
| 58 | **Three** answers | `README.md:5` | OK |
| 59 | Made-up deli job open to **16**-year-olds: slicer and baler flagged | `tests/extension/extension.spec.ts:92`, `tests/listing/listing.test.ts:58` | OK |
| 66 | Alameda: **126** minors in **60** cases | `public/data/numbers.json:21`, `public/data/numbers.json:20`; shown from `public/data/near-me/by-state/CA.json:1` | OK. Cases since the file began, not one year |
| 71 | **371** rules = **66** federal + **305** from **20** states; **3** more = **374**; page lists **368**; **6** repeats | `tests/meta/doc-counts.test.ts:20`, `tests/meta/doc-counts.test.ts:21`, `tests/meta/doc-counts.test.ts:23`, `tests/meta/doc-counts.test.ts:22`; states: `lib/rules/data/rules.ts:27` | OK, counted again Dec 23. README leads with 368: use 368 here too, so judges see one number |
| 76 | **622** unit, **102** browser, **5** extension tests | `npx vitest run`, `npx playwright test`, `npm run e2e:ext` (run Dec 23, job 600: 632, 108 and 5) | OUT OF DATE: use 632, 108 and 5 |
| 83 | **62** cases, **60** + **2**, scored **once**, **56** with an age | `docs/proof/RESULTS-V2.md:5`, `_data/cosmo/data/proof/v2/PROOF-V2.md:14`, `docs/proof/RESULTS-V2.md:31` | OK |
| 89 | **58** (**44.3%**), **80.6%** | `docs/proof/RESULTS-V2.md:39` | OK |
| 91 | AI guessed a violation in **7 of 12** facts with no age | `docs/proof/RESULTS-V2.md:470` | OK |
| 99 | **40** made-up legal weeks: **0** false alarms for both | `docs/proof/RESULTS.md:30`, `docs/proof/RESULTS.md:31` | OK |
| 99 | **20** paystubs: all **10** that underpaid flagged, none of the **10** correct | `docs/proof/RESULTS.md:326`, `docs/proof/RESULTS.md:325` | OK. Only 6 of the 10 were named as a minimum-wage problem |
| 105 | **52%** worked in restaurants and snack or drink bars | `public/data/numbers.json:15`, `_data/cosmo/data/NUMBERS.md:12` | OK |
| 112 | Emailed **10** people; "as of December 23, **nobody** has replied yet" | `_coord/experts/LEDGER.md` (First Job Guard rows) | OUT OF DATE: more people were emailed in later rounds and one expert replied Dec 23. Rewrite before submit; no name without written permission |
| 116 | Model **claude-opus-5-5** | `lib/ai/read.ts:13` | OK |
| 123 | **20** states | `lib/rules/data/rules.ts:27` | OK |

## Fix before submit

1. **DEVPOST line 108 (experts) is out of date.** More people were emailed, and one expert replied on Dec 23. No name without written permission.
2. **DEVPOST line 76 (tests):** use 632 unit, 108 browser and 5 extension tests, or run them again and use that day's counts.
3. **DEVPOST line 71:** lead with 368 rules, the number the README and the app show. Then explain 371 + 3 - 6 once, or not at all.
4. **DEVPOST line 39:** copy the app's words: "2 shifts and this week's total hours may break a rule".
5. **Times nobody measured:** "about a minute" (README line 23), "60 seconds" and "one more minute" (DEVPOST lines 36 and 44). Time them on a real phone and computer, or cut them.
6. **DEVPOST line 32:** "in 30 seconds" reads like a promise. Time it, or say "before a problem" only. The same line is on the /about page.
7. **After the next fair test (v3)** both score tables and this file need the new numbers.
