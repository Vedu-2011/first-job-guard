# First Job Guard

A phone-first app for teens with a first job. Snap or type your shifts or paystub, or open a job listing. Code checks it
against federal and state child-labor and wage rules for your age and says **"Looks OK"**, **"May break a rule"** or
**"Can't tell"**, with the official law link. Then it drafts a calm message you can send yourself.
Information, not legal advice.

**Live:** https://first-job-guard.vercel.app (English) · https://first-job-guard.vercel.app/es (Español)
**Chrome extension:** https://first-job-guard.vercel.app/extension

Built for Cosmo Hacks 2026 (Middle/High School division, theme: Tech for Student & Community Life). Solo project.

## What it does

- **Shifts:** type or photograph your schedule. It checks daily and weekly hours, how late you can work, school-day limits and breaks.
- **Fix my week:** when the hours may break a rule, one tap finds the smallest change that passes every hour rule the app checks, and drafts the message to send.
- **Paystub:** checks minimum wage and overtime for your state.
- **Story:** describe what happened in your own words. AI pulls out the facts, you confirm them, and code checks each one.
- **Near me:** U.S. Department of Labor child-labor cases by state and county.
- **Chrome extension:** open a job listing, click the icon, and see "Looks OK / May break a rule / Can't tell" for your age and state.
  If the listing leaves hours, days or tasks unclear, it should say "Can't tell", never "Looks OK". In its first test it wrongly flagged 12 of 27 unclear ads.
- **Spanish:** every page and the extension, in English and Spanish.

## Install the Chrome extension

It is not on the Chrome Web Store, so you load it yourself:

1. Go to https://first-job-guard.vercel.app/extension and press **Download**. You get `first-job-guard-extension.zip`.
2. Unzip it. You get a folder.
3. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
4. Press **Load unpacked** and pick the unzipped folder.
5. Open a job listing, click the First Job Guard icon, pick your age and state, and read the result.
   "Draft my questions for the employer" opens a page on the site with polite questions you can send yourself.

The extension only asks for `activeTab`, `scripting` and `storage`. It has no background worker, makes no network calls,
and never sends the listing, job title or employer anywhere. The draft link carries the facts after a `#`, which browsers don't send to a server.

## How it works

- **Code decides every verdict.** AI only reads a photo or a story into fields (validated with zod). The rule engine (`lib/rules`) makes the call.
- **949 rules** (federal + all 50 states and Washington, D.C.; Mississippi only in part, and the app says so). Each one has an official source link, a short quote and the date it was read.
  Some are reminders, like work permits and complaint offices, that the app can list but can't test.
  The method page lists the same 949. **Why you may see other numbers in the code:** the data files hold 955 entries (952 in `lib/rules/data`,
  3 in `lib/rules/extra`), but 6 only repeat a rule from a second official page, so the app counts those once. `npm run sync:rules`
  copies in the 952 from the rules lane's files.
- **Private by design:** I don't save your photos. Your shifts stay on this phone. No account. Anthropic, the AI company that reads the photos, [usually deletes them within 30 days](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data).
- **Made-up examples only:** "Maya, 15" and "Burger Place" are made up.
- **Honest results:** plain AI found far more violations than my app. See the next section.

## Does it work? One fresh test, run on Dec 25, 2026

The 37 of 84 result is from before these fixes; I haven't scored the fixed version on new cases yet. "These fixes" are three gaps the
test helped me find: a day's hours with no day given, a shift that both starts too early and ends too late, and a job at 13 or younger with no hours given.

60 new real cases from the U.S. Department of Labor and state agencies were frozen before any scoring, then run once
on Dec 25, 2026, on the story page as it was that day. 68 of their facts give an age; those hold 84 labelled violations.
The comparison is the same AI model without the app's rule checker, given a list of the 25 kinds of violation to pick from
(`docs/proof/v3/plain-ai-prompt.json`). The ranges are 95% ranges.

| What was counted | The app on Dec 25 | Same AI model, no rule checker |
|---|---|---|
| Violations found | 37 of 84 = **44.0%** (33.9–54.7%) | 78 of 84 = **92.9%** (85.3–96.7%) |
| Flags that matched a label | 37 of 42 = **88.1%** (75.0–94.8%) | 78 of 106 = **73.6%** (64.5–81.0%) |
| No rule named, could not tell | 37 of 68 = **54.4%** (42.7–65.7%) | 11 of 68 = **16.2%** (9.3–26.7%) |

- **The app found less than half as much as plain AI.** If it flags nothing, that does not mean nothing is wrong. I do
  **not** claim it is more accurate.
- The biggest reason: on 26 of 79 tries it said it could not find a work story. The test gave it the government's short
  summary, not a teen's own words. That caused 25 of its 47 misses.
- On 56 made-up legal work weeks, the app flagged 0 (on the story page and on the Shifts page, which uses no AI) and
  plain AI flagged 1. With counts this small that could be chance.
- 23 of the 68 facts have no label, so any violation named on them counted as wrong. On labeled facts only (worked out
  after the run), flags that matched were 90.2% for the app and 85.7% for plain AI.
- An AI wrote the case labels and made the legal weeks. No person has checked them yet.

Full numbers, the plan written before the run, and what this does not show: `docs/proof/v3/RESULTS-V3.md`.

### Earlier tests, on older versions of the app

62 real child-labor cases (60 from the U.S. Department of Labor, 2 from Minnesota) were frozen before any scoring, then each system was
scored once. The table uses the 56 cases that gave an age; they hold 131 labelled violations. The ranges are 95% ranges.

| System | Found (of 131 violations) | Precision (its flags that matched a label) |
|---|---|---|
| Plain AI model, no rules | 129 = **98.5%** (94.6–99.6%) | 129 of 157 = **82.2%** (75.4–87.4%) |
| App: rule checker, no AI | 72 = **55.0%** (46.4–63.2%) | 72 of 74 = **97.3%** (90.7–99.3%) |
| App: hybrid (AI reads the story, code checks it) | 58 = **44.3%** (36.1–52.8%) | 58 of 72 = **80.6%** (70.0–88.0%) |

- The rule checker missed almost half. When it did flag something, it was right more often than plain AI, and every flag links to a law.
- Hybrid found the least, and its precision was about the same as plain AI's. I do **not** claim the app is "more accurate" than plain AI.
- An earlier, smaller fair test (26 cases) had the two about even on precision: 93.2% for the app and 92.6% for plain AI. Plain AI found more
  there too: 96.2% against 70.5% (`docs/proof/RESULTS.md`).
- Every real case is a violation, so this test can't show how often the app would wrongly flag a legal job. An AI labelled the cases, and no person
  has checked the labels yet. Facts from one case are related, so the true ranges are wider.
- **In the fair test, no single release or state makes the result.** Without the release that has the most violations, the rule checker finds 53.3% and plain AI 98.4%.
  Without the state that has the most (Florida), they find 55.0% and 98.2% (`docs/proof/LEAVE-ONE-OUT.md`).
- **Cases already seen, not a fair test:** after the fair test, Claude Code read the misses and changed the app and the test's fact mapping to
  fix them. The rule checker ran on the same cases again, got three more mapping fixes for its false alarms, and ran once more. It found
  128 of 131 = 97.7% (93.5–99.2%), and its precision fell to 88.9% (82.7–93.0%). The app has changed more since then. The newest score is
  the fresh test above.

Full numbers: `docs/proof/RESULTS-V2.md` (fair test) · `docs/proof/ANALYSIS-V2-AFTER.md` (after the fixes).

### Two smaller tests: photos and job listings

Each was run once, on Dec 23, 2026. The ranges are 95% ranges.

- **Photo reader:** on 20 made-up pictures it read 200 of 209 printed values right = 95.7% (92.0–97.7%), 0 wrong, and said "can't tell" on 9.
  It also read 22 of 24 job duties right (91.7%, 74.2–97.7%) and got 2 wrong. All 9 "can't tell" answers were dates with no year. I changed how the reader
  handles those after this test, and I have not scored the new version. The pictures were drawn by code. Real camera photos are not scored yet.
- **Job listings (the Chrome extension):** it did badly. On 50 real job ads, 7 of its 22 "may break a rule" flags were real = 31.8% (16.4–52.7%), and it caught
  7 of the 14 ads that may break a rule = 50.0% (26.8–73.2%). It never said "Looks OK". Most false alarms came from reading a "Google Drive" button as a driving job.
  I fixed the false alarms I found, but I haven't tested the fixes on new ads, so there is no new score.

What went wrong, and what these tests don't show: `docs/proof/PHOTO-AND-LISTINGS.md`.

### Fix my week: 300 made-up weeks

When a week may break a rule on hours, one tap finds new hours: shorter, moved on the same day, or skipped, never longer. It tries times in 15-minute steps
and looks for the fewest minutes changed. If it can't finish the search in 2 seconds, it says it found one option, not the smallest.
It runs in the browser with no AI, and nothing is sent. I froze the plan, 300 made-up weeks and the AI's prompt before the first score, then scored once
on Dec 25, 2026. The ranges are 95% ranges.

| 300 made-up weeks with a problem | Solver (the app) | Simple trimming rule | Plain AI, one prompt |
|---|---|---|---|
| Passes a second checker | 293 = **97.7%** (95.3–98.9%) | 293 = **97.7%** (95.3–98.9%) | 295 = **98.3%** (96.2–99.3%) |
| Passes the app's own rule checker | 300 = **100%** (98.7–100%) | 300 = **100%** (98.7–100%) | 298 = **99.3%** (97.6–99.8%) |
| Change is as small as the solver's | - | 256 = **85.3%** (80.9–88.9%) | 280 = **93.3%** (89.9–95.6%) |

- **Plain AI was about as good at making a week that passes.** The solver's edge is a smaller change, no internet, no cost, and a law shown for each shift it changed.
  Nobody found a smaller change than the solver's in any of the 300 weeks.
- The 100% is expected: the solver uses the app's own rule checker as its judge. The second checker is the fairer test. A separate AI wrote it from the rule
  quotes without seeing my code. No lawyer has checked it.
- In all 7 weeks where the second checker disagreed with the solver, the app shows "I can't tell" about that same rule.
- On 60 smaller weeks, trying every possible answer gave the same smallest change 60 of 60 times.
- **Speed:** with the processor slowed 4 times (a slowed-down laptop, not a phone), a tap took 181 ms (median) and 342 ms (95th percentile) on 30 practice weeks.
- It covers hours only, not meal breaks or job tasks, and passing does not mean a week is legal. The weeks are made up, so this says nothing about real schedules.

Everything that went wrong, and every week: `docs/proof/fixweek/RESULTS.md`.

## How to run it

```bash
npm install
npm run dev -- -p 3070          # http://localhost:3070
```

- Photo and story reading need `ANTHROPIC_API_KEY` in `.env.local`. Without a key the app uses a free demo reader and everything else still works.
- Data for "Near me": `npm run build:data` copies it into `public/data`.
- Extension: `npm run build:ext` builds it and writes `public/extension/first-job-guard-extension.zip`.

Checks:

```bash
npx tsc --noEmit && npx eslint && npx vitest run && npm run build && npx playwright test
npm run e2e:ext                 # loads the real extension in Playwright's Chromium
```

The tests include 333 saved fixtures (made-up work weeks and pay stubs, each with its expected answer), Playwright + axe accessibility checks at 375 and 1440 px, and the extension e2e.
Last full run, Dec 25, 2026: 1646 unit tests, 187 browser tests and 8 extension tests, all passing.

## AI use (how AI was used)

- **In the app:** Claude (Anthropic), model `claude-opus-5-5`, reads photos of schedules and paystubs, and the story text, into fields.
  It does not decide any verdict. Code does. AI results are cached in tests, so tests make no paid calls.
- **To build it:** Claude Code (Anthropic) wrote code under my direction. I planned the idea, the design and the checks, and I test every feature before it ships.
- Everything else (law sources, data, fonts, libraries) is credited in `docs/CREDITS.md`.

More: every number and its source `docs/CLAIMS.md` · plan `docs/PLAN.md` · architecture `docs/ARCHITECTURE.md` · credits `docs/CREDITS.md` · proof `docs/proof/`.
