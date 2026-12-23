# CLAUDE.md — Cosmo Hacks 2026 (First Job Guard)

The rules in ~/Hackathons/CLAUDE.md apply here too. This file adds what's specific to this event.
**Every job also follows prompts/jg-rules.md (read it first).**

## The event
- Link: https://cosmohacks.devpost.com · judging: cosmohacks.com/judging.html
- Build window: Sat Dec 19 2026 8 AM PT → deadline **Mon Jan 18 2027, 2 PM PT**. Our submit target: **Fri Jan 15 2027**.
- Division: Middle/High School. Solo (Vedhanth) — write "I", never "we".
- Theme: Tech for Student & Community Life. Score: Creativity, Functionality, Technical, Impact & theme fit, Presentation (20 each).
- Must: PUBLIC GitHub repo (history reviewed, all commits inside the window), 2–3 min video saying "Middle/High School division" early,
  Devpost text (problem / what it does / tech / team / how AI was used). New code only.

## The project — First Job Guard (working name)
A phone-first app for teens with a first job. Snap or type your shifts or paystub; code checks them against federal + state
child-labor and wage rules for your age, and says "Looks OK", "May break a rule" or "Can't tell" with the official law link.
Then it drafts a calm message you can send yourself. Information, not legal advice.
- Plan: docs/PLAN.md · Architecture + folder owners: docs/ARCHITECTURE.md · Lanes/ports: docs/SETUP.md
- Design: ~/Hackathons/_data/cosmo/design/ (DESIGN.md, WIREFRAMES.md, mocks)
- AI reads photos into a zod schema; code decides every verdict. Photos never stored. Profile + shifts stay on the device.
- Rules: always live (`npm run sync:rules`). Say 943 rules in public (50 states and Washington, D.C.; Mississippi in part); docs/ARCHITECTURE.md explains 946 and 949. Maya is the only sample data.
