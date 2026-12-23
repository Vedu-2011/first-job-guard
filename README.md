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
- **Paystub:** checks minimum wage and overtime for your state.
- **Story:** describe what happened in your own words. AI pulls out the facts, you confirm them, and code checks each one.
- **Near me:** U.S. Department of Labor child-labor cases by state and county.
- **Chrome extension:** open a job listing, click the icon, and see "Looks OK / May break a rule / Can't tell" for your age and state.
  If the listing leaves hours, days or tasks unclear, it says "Can't tell", never "Looks OK".
- **Spanish:** every page and the extension, in English and Spanish.

## Install the Chrome extension (about a minute)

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
- **371 rules** (federal + CA, TX, FL, NY, PA, IL, OH, GA, NC, MI, NJ, VA, WA, AZ, TN, MA, IN, MD, MO, WI). Each one has an official source link, a short quote and the date it was read.
  They come from the rules lane's files: `npm run sync:rules` copies them in.
- **Private by design:** photos are read and thrown away. Your profile and shifts stay on your device (localStorage / IndexedDB).
- **Made-up examples only:** "Maya, 15" and "Burger Place" are made up.
- **Honest results:** in `docs/proof/RESULTS-V2.md` I scored the app against a plain AI model on real Department of Labor cases.
  The plain model found more violations (98.5% recall); the app's rule table found fewer but with higher precision, and cites a law for every call.
  The app does **not** claim to be "more accurate" than plain AI.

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

The tests include 85 saved fixtures of real rule cases, Playwright + axe accessibility checks at 375 and 1440 px, and the extension e2e.

## AI use (how AI was used)

- **In the app:** Claude (Anthropic), model `claude-opus-5-5`, reads photos of schedules and paystubs, and the story text, into fields.
  It does not decide any verdict. Code does. AI results are cached in tests, so tests make no paid calls.
- **To build it:** Claude Code (Anthropic) wrote code under my direction. I planned the idea, the design and the checks, and I test every feature before it ships.
- Everything else (law sources, data, fonts, libraries) is credited in `docs/CREDITS.md`.

More: plan `docs/PLAN.md` · architecture `docs/ARCHITECTURE.md` · credits `docs/CREDITS.md` · proof `docs/proof/`.
