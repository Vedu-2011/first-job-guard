# First Job Guard — Cosmo Hacks 2026 plan (planner, locked Sat Dec 19 2026 11:53 AM PT by Vedhanth's card)
Working name: First Job Guard (name check owed: jg4). Division: Middle/High School. Solo (Vedhanth). Write "I", never "we".

## Event facts (read live Dec 19 on cosmohacks.devpost.com + cosmohacks.com/judging.html)
- Build window Sat Dec 19 2026 10:00 AM CST (8 AM PT) → Mon Jan 18 2027 4:00 PM CST (2 PM PT). Our submit target: Fri Jan 15 2027.
- Theme "Tech for Student & Community Life": one clear problem for students, schools or local communities.
- Score: Creativity, Functionality, Technical implementation, Impact & theme fit, Presentation (20 each). Ties: impact/theme → functionality → technical.
  Extra awards: Most Creative, Best Technical Build, Most Useful for Students, Best Community Impact. +3 per live workshop (Vedhanth attends himself).
- MUST: PUBLIC GitHub repo (commit history is reviewed: all work dated inside the window), 2–3 min demo video that says
  "Middle/High School division" in the first seconds, Devpost text covering problem / what it does / tech / team / how AI was used.
- Reused or substantially identical earlier projects are ineligible. This is a NEW app; reuse no code from his other repos.

## The problem (only cited numbers)
- US DOL Wage and Hour Division: minors employed in violation of child labor law = 5,272 in FY2025 (976 cases), up from 1,393 in FY2013
  (https://www.dol.gov/agencies/whd/data/charts/child-labor, read Dec 19 2026).
- Teens rarely know the hour limits (e.g. federal limits for 14–15-year-olds in 29 CFR 570.35), can't read a paystub, and won't
  confront a manager. Nothing on Devpost does this (searched Dec 19: "teen worker rights", "wage theft", "minor labor law hours").

## What it does (the app DOES the task, per winner-study LEDGER gap #2)
1. Profile in 20 seconds: age band (14–15 / 16–17 / adult), state (+ city for local minimum wage), school in session or not. Stored on device only.
2. Shift check: type shifts or SNAP A PHOTO of the schedule → AI reads it → person confirms → CODE checks every federal + state rule
   (daily/weekly hours on school days vs not, start/end times, breaks, meal periods) and the job's tasks against hazardous-work rules.
   Each flag: plain sentence + the law + its official link. Unsure → "can't tell" and why.
3. Paystub check: SNAP A PHOTO of the paystub → AI extracts fields → CODE recomputes: minimum wage (state/local), overtime, hours paid vs hours
   logged, suspicious deductions. Works for adults too (a judge can check their own stub tonight — LEDGER gap #5).
4. Act: one tap drafts (a) a calm message to the manager, (b) the state labor office claim / DOL WHD complaint with the facts filled in,
   (c) a note for the school's work-permit office. The person sends it themselves. English + Spanish.
5. Community + research: from DOL WHD public enforcement data, "teen labor violations near you" by county/industry, and an open dataset +
   method page (research path; income path = schools' work-permit offices and youth job programs).
6. Proof: a held-out test set of real violation cases (DOL press releases / case summaries with stated facts) → the rule engine's flags vs
   the official findings, compared with a plain-LLM baseline. Headline number goes first in Devpost (winners lead with a number).

## Shape
- Phone-first installable PWA (offline shift log, home-screen icon), live link + v1.0 release tag. Next.js 16 + TS strict + Tailwind + zod +
  vitest + Playwright + axe. AI reads (vision), code decides, a validator proves, "can't tell" is honest.
- Bold first screen with a real person (Vedhanth's own reason; ask him), 10–15 labeled gallery images, judge's map section, awards line if any.

## Lanes (Claude Code only, vedhanth account, shared cap in _coord/max-running.txt)
- jg1 LEAD: repo + app (home folder "Cosmo Hacks", port 3070) — owns all shared files.
- jg2 RULES: ~/Hackathons/_data/cosmo/rules/ (law tables as JSON with citations + fixtures) → copied into lib/rules by jg1.
- jg3 DATA: ~/Hackathons/_data/cosmo/data/ (DOL WHD enforcement data, held-out case set, numbers).
- jg4 STORY: ~/Hackathons/_data/cosmo/story/ (name check, experts + email drafts, judges sheet, Devpost skeleton, video script).
- Design direction: ~/Hackathons/_data/cosmo/design/ (jg1 job 005, before the app build).
