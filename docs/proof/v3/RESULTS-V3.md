# v3 results: today's app, scored once (Dec 25, 2026)

Plan: `PRE-RUN.md` (committed before the run). One change to how it ran: `DEVIATIONS.md`. Numbers:
`runs/20261225T145422Z-v3/summary.json`. Why it missed: `errors.json`. This is information, not legal advice.

## Real cases (60 government cases, 99 facts, 68 with a stated age)

| | App (story mode, as shipped) | Same AI model, no rule checker |
|---|---|---|
| Found (of 84 labeled violations) | 37 (44.0%, range 34–55%) | 78 (92.9%, range 85–97%) |
| When it named a rule, it was right | 37 of 42 (88.1%, range 75–95%) | 78 of 106 (73.6%, range 64–81%) |
| Cases where it found everything (31) | 13 (41.9%, range 26–59%) | 28 (90.3%, range 75–97%) |
| Named no rule and said it could not tell (68 facts) | 37 (54.4%, range 43–66%) | 11 (16.2%, range 9–27%) |

- **No "beats" claim in either direction** under the plan's rule. The app found less than half as much; it was
  right more often when it did name a rule, mostly because of unlabeled facts (next section).
- On whole cases, the plain model got 15 that the app missed; the app got none that the plain model missed
  (exact McNemar p = 0.00006).
- Facts with no stated age (31): the app needs an age and did not run. Plain AI named a rule on 11.

## Read these with the table (worked out after the run, not in the plan)

- **23 of the 68 facts have no label**, so any code named on them counted as wrong: 15 of the plain model's 28 wrong
  flags and 1 of the app's 5. On the 45 labeled facts only, "right when it named a rule" is **app 37 of 41 (90.2%)**,
  **plain AI 78 of 91 (85.7%)**.
- "Could not tell" also leans on those facts: on labeled facts only it is app 15 of 45, plain AI 2 of 45.
- **The plain model was given a list** of the 25 violation codes with their meanings, ages and limits
  (`plain-ai-prompt.json`). It was not given the app's law pages or rule checker.

## Legal work weeks (56 made-up weeks, 13 states)

| Reading | False alarms | Said it could not tell |
|---|---|---|
| App, story mode | 0 of 56 (range 0–6%) | 17 (30%) |
| App, Shifts screen, no AI | 0 of 56 (range 0–6%) | 0 |
| Same AI model, no rule checker | 1 of 56 (1.8%, range 0.3–9%) | 0 |

**No "fewer false alarms" claim** (p = 1). The one plain-AI alarm: `legal-47` (Tennessee, age 16), answered
`STATE_OTHER` with no reason.

## Why the app missed 47 labeled violations

| What happened | Missed |
|---|---|
| The app said it could not find a work story in the words (26 of 79 reads) | 25 |
| It flagged a different rule, or only some of them | 16 |
| It found no time, hour count or task to check | 3 |
| It asked a question instead of deciding | 3 |

- The test gave the app each government fact as written: a short third-person summary, not a teen's own story.
  I do not know how it would do on the same events told by the teen. I did not rephrase and rerun: the test runs once.
- The app has to be told whether school is in session and was told yes. It never named the after-9-p.m. summer
  limit (0 of 9). Three of those stories were never read; in three others the app read a shift ending after 9 p.m. on
  a non-school day and still did not flag it.

## The app's 5 wrong flags, as counted by the frozen labels

See `errors.json`. Three say a worker was under the minimum age on facts labeled for something else (two about a
13-year-old; one about "children aged 13 to 17"). Labels were not changed.

## What is not shown by this test

Real cases are all violations. The case labels were written by an AI; a person's blind 40-label check is not done.
The legal weeks are made up from official pages, checked by code and one other AI agent. Press releases are picked,
not sampled, and the model may have seen some of them.

Cost: $4.89 of a $5 cap. Model: claude-opus-5-5. App code: `lib/` tree `df81125`.
