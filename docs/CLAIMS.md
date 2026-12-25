# Claims: every number and where it comes from

Made Dec 23 2026 (job 600) for two texts: this repo's `README.md` and the Devpost draft (`_data/cosmo/story/DEVPOST-v2.md`, not in this repo).
Each row has the line where the number is said, and the file and line that proves it. A path that starts with `_data/` or `_coord/` is a
planning folder on my computer, not in this repo. Line numbers move when a file changes, so if a line looks wrong, search the file for the number.
`tests/meta/doc-counts.test.ts` fails if the README's rule counts, fixture count or test scores stop matching the data.

"Estimate, not timed" means nobody has measured it yet.

## README.md

| Line | Number | Source | Status |
|---|---|---|---|
| 57 | The plain AI model got a list of **25** kinds of violation | `docs/proof/v3/plain-ai-prompt.json` | OK |
| 72 | **23** of **68** facts have no label; on labeled facts only, app **90.2%** (37 of 41), plain AI **85.7%** (78 of 91) | `lib/proofResultsV3.json` (`labelledOnly`), made by `scripts/proof/v3_page.mjs` | OK, worked out after the run, not in the plan |
| 55 | The app on Dec 25, before the job 580 fixes: **60** new cases, run once Dec 25 2026; **68** facts with an age, **84** labelled violations | `docs/proof/v3/runs/20261225T145422Z-v3/summary.json`, `tests/proof/research-v3.test.tsx` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 62 | App **37 of 84** = **44.0%** (33.9–54.7); plain AI **78 of 84** = **92.9%** (85.3–96.7) | `docs/proof/v3/runs/20261225T145422Z-v3/summary.json` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 63 | App **37 of 42** = **88.1%** (75.0–94.8); plain AI **78 of 106** = **73.6%** (64.5–81.0) | `docs/proof/v3/runs/20261225T145422Z-v3/summary.json` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 64 | App **37 of 68** = **54.4%** (42.7–65.7); plain AI **11 of 68** = **16.2%** (9.3–26.7) | `docs/proof/v3/runs/20261225T145422Z-v3/summary.json` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 68 | No work story found on **26 of 79** tries; **25** of **47** misses | `docs/proof/v3/errors.json`, made by `scripts/proof/v3_errors.mjs` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 70 | **56** legal weeks; app flagged **0**, plain AI **1** | `docs/proof/v3/runs/20261225T145422Z-v3/summary.json` | OK. See `docs/proof/v3/RESULTS-V3.md` for limits |
| 11 | Cosmo Hacks **2026** | https://cosmohacks.com/rules.html section 2 (Dec 19, 2026 to Jan 18, 2027) | OK |
| 21 | Wrongly flagged **12 of 27** unclear ads | `docs/proof/PHOTO-AND-LISTINGS.md:11` | OK |
| 41 | **949** rules, federal + **50** states and Washington, D.C. | `tests/meta/doc-counts.test.ts:24` counts the data; states: `lib/rules/data/rules.ts:58` | OK |
| 43 | **949** on the method page, **955** entries | `tests/meta/doc-counts.test.ts:24`, `tests/meta/doc-counts.test.ts:22` | OK |
| 43 | **952** in `lib/rules/data`, **3** in `lib/rules/extra` | `tests/meta/doc-counts.test.ts:21`; the 3: `lib/rules/extra/rules.federal.extra.json:39` | OK |
| 43 | **6** only repeat another rule | `tests/meta/doc-counts.test.ts:23` | OK |
| 44–45 | `npm run sync:rules` copies in **952** | `tests/meta/doc-counts.test.ts:21` | OK |
| 47 | Maya is **15** (made up) | `lib/sample/maya.ts:3` | OK |
| 80 | **62** real cases | `docs/proof/RESULTS-V2.md:5` | OK |
| 80 | **60** from the U.S. Department of Labor, **2** from Minnesota | `_data/cosmo/data/proof/v2/PROOF-V2.md:14` | OK |
| 81 | **56** cases with an age | `docs/proof/RESULTS-V2.md:31` | OK |
| 81 | **131** labelled violations; "each system was scored **once**"; **95%** ranges | `docs/proof/RESULTS-V2.md:37`; `docs/proof/RESULTS-V2.md:1`; `docs/proof/RESULTS-V2.md:35` | OK |
| 85 | Plain AI: **129** = **98.5%** (94.6–99.6); **129 of 157** = **82.2%** (75.4–87.4) | `docs/proof/RESULTS-V2.md:37` | OK |
| 86 | Rule checker: **72** = **55.0%** (46.4–63.2); **72 of 74** = **97.3%** (90.7–99.3) | `docs/proof/RESULTS-V2.md:38` | OK |
| 87 | Hybrid: **58** = **44.3%** (36.1–52.8); **58 of 72** = **80.6%** (70.0–88.0) | `docs/proof/RESULTS-V2.md:39` | OK |
| 89 | "Missed **almost half**" (59 of 131 = 45.0%) | `docs/proof/RESULTS-V2.md:38` | OK |
| 91 | First test: **26** cases; app precision **93.2%**, plain AI **92.6%** | `docs/proof/RESULTS.md:26`, `docs/proof/RESULTS.md:27` | OK |
| 92 | First test, found: plain AI **96.2%**, app **70.5%** | `docs/proof/RESULTS.md:27`, `docs/proof/RESULTS.md:26` | OK |
| 95 | Without the biggest release: rule checker **53.3%**, plain AI **98.4%** | `docs/proof/LEAVE-ONE-OUT.md:12`, `docs/proof/LEAVE-ONE-OUT.md:11`; made by `scripts/proof/leave-one-out.mjs` | OK |
| 96 | Without Florida: **55.0%** and **98.2%** | `docs/proof/LEAVE-ONE-OUT.md:12`, `docs/proof/LEAVE-ONE-OUT.md:11` | OK |
| 98 | "Got **three** more mapping fixes" | `docs/proof/ANALYSIS-V2-AFTER.md:72` | OK |
| 99 | After the fixes: **128 of 131** = **97.7%** (93.5–99.2); precision **88.9%** (82.7–93.0) | `docs/proof/ANALYSIS-V2-AFTER.md:18` | OK, must stay labelled "not a fair test" |
| 108 | Photos: **20** made-up pictures; **200 of 209** = **95.7%** (92.0–97.7); **0** wrong; **9** can't tell | `docs/proof/PHOTO-AND-LISTINGS.md:8` | OK, must say "drawn by code" and that the reader changed after the test |
| 109 | Duties: **22 of 24** (91.7%, 74.2–97.7); **2** wrong | `docs/proof/PHOTO-AND-LISTINGS.md:9` | OK |
| 109 | All **9** "can't tell" were dates with no year | `docs/proof/PHOTO-AND-LISTINGS.md:40` | OK |
| 111 | Listings: **50** real ads; **7 of 22** flags real = **31.8%** (16.4–52.7) | `docs/proof/PHOTO-AND-LISTINGS.md:73` | OK, from before the fixes; no new score yet |
| 112 | Caught **7 of 14** = **50.0%** (26.8–73.2); never said "Looks OK" | `docs/proof/PHOTO-AND-LISTINGS.md:72`, `docs/proof/PHOTO-AND-LISTINGS.md:75` | OK, from before the fixes |
| 145 | Port **3070** (2 mentions) | `docs/SETUP.md:11` | OK |
| 159 | **333** saved fixtures | `tests/meta/doc-counts.test.ts:25` counts `tests/fixtures/rules/fx*.json` | OK |
| 159 | Checks at **375** and **1440** px | `playwright.config.ts:12`, `playwright.config.ts:13` | OK |
| 117 | Fix my week: **300** made-up weeks, scored once Dec 25 2026; **15**-minute steps, **2**-second limit | `docs/proof/fixweek/RESULTS.md`, `docs/proof/fixweek/FROZEN.json`, `lib/fixweek/` | OK, made-up weeks |
| 126 | Second checker: solver **293** = **97.7%** (95.3–98.9), trimming rule **293**, plain AI **295** = **98.3%** (96.2–99.3) | `docs/proof/fixweek/RESULTS.md` | OK. Plain AI is about as good. Never say the solver is more accurate |
| 127 | App's own checker: **300**, **300** and **298** = **99.3%** (97.6–99.8) | `docs/proof/fixweek/RESULTS.md` | OK. 100% is expected: it is the solver's own judge |
| 128 | As small as the solver's: trimming rule **256** = **85.3%** (80.9–88.9), plain AI **280** = **93.3%** (89.9–95.6) | `docs/proof/fixweek/RESULTS.md` | OK |
| 134 | In all **7** weeks where the second checker disagreed, the app shows "I can't tell" | `docs/proof/fixweek/RESULTS.md` | OK |
| 135 | Every possible answer tried on **60** smaller weeks: same smallest change **60 of 60** | `docs/proof/fixweek/SMALLEST.json` | OK |
| 136 | A tap took **181 ms** (median), **342 ms** (95th percentile), processor slowed **4** times, **30** practice weeks | `docs/proof/fixweek/BROWSER-TIME.json` | OK, a slowed-down laptop, not a phone |
| 160 | **1646** unit, **187** browser, **8** extension tests | `npx vitest run`, `npx playwright test`, `npm run e2e:ext` | Run Dec 25 (job 690): all passed; 1 more browser test skips itself at 375 px (desktop only) |
| 164 | Model **claude-opus-5-5** | `lib/ai/read.ts:13` | OK |

## DEVPOST-v2.md (below its paste line)

| Line | Number | Source | Status |
|---|---|---|---|
| 18, 32, 34 | **5,272** minors in FY2025 | `_data/cosmo/data/raw/dol_chart_child_labor.csv:4`, `public/data/numbers.json:2`; https://www.dol.gov/agencies/whd/data/charts/child-labor (read again Dec 23) | OK. "One year" is fiscal 2025. It was not the highest year: FY2023 had 5,792 |
| 28 | Feb **2026**; Aurora; a **17**-year-old loaded a trash compactor; **14** workers, ages **14** and **15**; **$22,249** penalty; release dated **Feb 25 2026** | https://www.dol.gov/index.php/newsroom/releases/whd/whd20260225 (read Dec 23, all five on the page) | OK. No copy of the release is in the repo |
| 28 | A job the law bans for anyone **under 18** | `lib/rules/data/rules.federal.json:1541` | OK |
| 30 | "**17** years old" + "baler / compactor" says may break a rule | `lib/rules/data/rules.federal.json:1541`; checked by `tests/extension/extension.spec.ts:99` (16–17 age choice) | OK. The app's age choice is "16 or 17", not "17" |
| 32 | "Almost **four times** as many as in 2013" (5,272 / 1,393 = 3.78) | `public/data/numbers.json:4` (+278%) | OK |
| 32 | Check a schedule and paystub in **30 seconds** | no source | A goal, not a measured time |
| 34 | Up from **1,393** in **2013** | `_data/cosmo/data/raw/dol_chart_child_labor.csv:4`, `public/data/numbers.json:3` | OK |
| 36 | Try it in **60 seconds** | no source | Estimate, not timed |
| 39 | Maya is **15**; **2** may break, **3** look OK, **1** can't tell | `lib/sample/maya.ts:3`; `tests/rules/headline-090.test.ts:20` | OK. The app says "2 shifts and this week's total hours may break a rule" |
| 40 | **Tue, Jan 12** ends **11:30 PM**; latest allowed **7:00 PM** | `lib/sample/maya.ts:11`; `tests/e2e/app.spec.ts:67`; law: `lib/rules/data/rules.federal.json:364` | OK |
| 41 | May be owed **$25.38**; **3.5** missing hours | `tests/rules/maya.test.ts:33` (25.5 logged − 22 paid = 3.5; × $7.25 = $25.38) | OK |
| 44 | The extension takes "**one** more minute" | no source | Estimate, not timed |
| 58 | **Three** answers | `README.md:5` | OK |
| 59 | Made-up deli job open to **16**-year-olds: slicer and baler flagged | `tests/extension/extension.spec.ts:92`, `tests/listing/listing.test.ts:58` | OK |
| 66 | Alameda: **126** minors in **60** cases | `public/data/numbers.json:21`, `public/data/numbers.json:20`; shown from `public/data/near-me/by-state/CA.json:1` | OK. Cases since the file began, not one year |
| 71 | **371** rules = **66** federal + **305** from **20** states; **3** more = **374**; page lists **368**; **6** repeats | `tests/meta/doc-counts.test.ts:21`, `tests/meta/doc-counts.test.ts:22`, `tests/meta/doc-counts.test.ts:24`, `tests/meta/doc-counts.test.ts:23`; states: `lib/rules/data/rules.ts:58` | Out of date in the Devpost draft. Now 946 = 66 federal + 880 from 50 states and Washington, D.C.; 3 more = 949; page lists 943; 6 repeats |
| 76 | **622** unit, **102** browser, **5** extension tests | `npx vitest run`, `npx playwright test`, `npm run e2e:ext` | Out of date in the Devpost draft. Latest run, Dec 25 (job 690): 1646, 187 and 8, all passing |
| 83 | **62** cases, **60** + **2**, scored **once**, **56** with an age | `docs/proof/RESULTS-V2.md:5`, `_data/cosmo/data/proof/v2/PROOF-V2.md:14`, `docs/proof/RESULTS-V2.md:31` | OK |
| 83 | **56** cases, **131** violations | `docs/proof/RESULTS-V2.md:31`, `docs/proof/RESULTS-V2.md:37` | OK |
| 87 | **72 of 131** = **55.0%** (46.4–63.2); **72 of 74** = **97.3%** (90.7–99.3) | `docs/proof/RESULTS-V2.md:38` | OK |
| 88 | **129 of 131** = **98.5%** (94.6–99.6); **129 of 157** = **82.2%** (75.4–87.4) | `docs/proof/RESULTS-V2.md:37` | OK |
| 89 | **58 of 131** = **44.3%** (36.1–52.8); **58 of 72** = **80.6%** (70.0–88.0) | `docs/proof/RESULTS-V2.md:39` | OK |
| 91 | AI guessed a violation in **7 of 12** facts with no age | `docs/proof/RESULTS-V2.md:470` | OK |
| 93 | **128 of 131** = **97.7%** (93.5–99.2); **128 of 144** = **88.9%** (82.7–93.0) | `docs/proof/ANALYSIS-V2-AFTER.md:18` | OK, labelled "not a fair test" |
| 93 | **Three** more wording fixes | `docs/proof/ANALYSIS-V2-AFTER.md:72` | OK |
| 93 | An "age **13** or younger" choice | `lib/i18n/en.ts:59` | OK |
| 97 | **26** other cases: AI **75 of 78**, app **55**; precision **92.6%** and **93.2%** | `docs/proof/RESULTS.md:27`, `docs/proof/RESULTS.md:26` | OK |
| 97 | **8** California cases: AI **15 of 15**, app **6** | `docs/proof/RESULTS.md:29`, `docs/proof/RESULTS.md:28` | OK |
| 99 | **40** made-up legal weeks: **0** false alarms for both | `docs/proof/RESULTS.md:30`, `docs/proof/RESULTS.md:31` | OK |
| 99 | **20** paystubs: all **10** that underpaid flagged, none of the **10** correct | `docs/proof/RESULTS.md:326`, `docs/proof/RESULTS.md:325` | OK |
| 99 | Named the minimum-wage problem: AI **all 10**, app **6** | `docs/proof/RESULTS.md:327` | OK |
| 105 | **52%** worked in restaurants and snack or drink bars | `public/data/numbers.json:15`, `_data/cosmo/data/NUMBERS.md:12` | OK |
| 112 | Emailed **10** people; no replies as of December 23 | my sent email and expert log, kept private | To be updated: more people were written to since |
| 116 | Model **claude-opus-5-5** | `lib/ai/read.ts:13` | OK |
| 123 | **20** states | `lib/rules/data/rules.ts:27` | OK |
