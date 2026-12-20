# Hybrid mode: dev split + synthetic weeks (job 040)

> Hybrid mode lets the AI *propose* rule ids from a free-text story, plus the facts it relied on. Code then checks
> every proposal with the normal rule engine. Each proposal ends in one of four places:
> - **verified**: the engine says "may break" using only stated facts. You get a normal finding with the law link.
> - **checked, looks OK**: the stated times fully answer the rule and the engine found nothing.
> - **ask about this**: the facts can't decide. You get a question, never a verdict.
> - **dropped**: the id isn't in the rule table for this person.
>
> The AI can never create a finding.
>
> Scored ONLY on the dev split and on the made-up legal weeks. Held-out and heldout_ca were not opened (they are used up).

## How it was run

- Command: `node --env-file=.env.local scripts/score-proof.mjs --mode hybrid --split dev|synthetic`. Add `--cache-only` to re-score from saved answers for $0.
- The scorer sends the app's own request (`storyParams` in `lib/ai/story.ts`). It is Claude Opus 5.5 at effort low, using structured output against the `StoryAi` zod schema. Results go through the app's own verifier (`verifyStory` in `lib/hybrid/verify.ts`).
- Dev story:
  - The fact's text exactly as written in cases.json. Age band and state come from the profile (`parseAge`, `parseStates`), and school is assumed in session unless the story says otherwise.
  - A fact whose age covers two bands runs once per band. The predicted codes are the union of both runs, the same as the rules-only app.
- Synthetic story: each week written the way a teen might type it, with age, one line per shift (weekday, date, school day or not, start and end), and whether school is in session.
- Mapping findings to label codes:
  - Hour rules use `findingCode` from `scripts/proof/mapping.mjs`, which is frozen and unchanged.
  - A task finding maps to the task family whose rule pattern matches. If several match, the labelled one wins.
- Saved answers: `docs/proof/hybrid-cache.json`. Outputs: `docs/proof/hybrid/dev.json` and `docs/proof/hybrid/synthetic-weeks.json`.
- Cost: **$1.412** in total (27 dev reads + 26 week reads, about $0.02–0.03 each). The run stopped at a $1.80 guard, which reserves the worst case for each call so the job stays under its $2 cap.

## Dev split (13 cases, 30 facts; 25 facts had a usable age)

Covered view (only the codes the app says it checks, docs/proof/COVERAGE.md):

| System | Facts | Found | False alarms | Missed | Precision (95% CI) | Recall (95% CI) | F1 |
|---|---|---|---|---|---|---|---|
| Rules only (typed facts, frozen dev run) | 25 | 33 | 2 | 0 | 94% (81–98) | 100% (90–100) | 0.97 |
| **Hybrid: verified proposals** | 25 | 26 | 2 | 7 | 93% (77–98) | 79% (62–89) | 0.85 |
| Hybrid: verified + rules also flagged | 25 | 26 | 2 | 7 | 93% (77–98) | 79% (62–89) | 0.85 |
| Plain AI model (frozen dev run) | 25 | 33 | 2 | 0 | 94% (81–98) | 100% (90–100) | 0.97 |

Strict view (every fact with a stated age, all label codes): rules only 33 / 2 / 8; hybrid 26 / 2 / 15; plain AI model 41 / 3 / 0.

What the numbers mean:

- **Hybrid stays as precise as rules-only, but finds less.**
  - Its 2 false alarms:
    - `whd20211216-0#3` H_AFTER_7PM: "as late as 11 p.m., season not stated". The rules-only app makes the same one.
    - `whd20211201-0#1` T_BAKING_COOKING: the AI listed "baking" as a task for "operated a pizza dough mixer". That is a reading error by the AI on a fact, which code then trusted.
  - The 7 misses all became "Ask about this" cards. None became a wrong "looks OK".
    - `whd20211007#0` T_POWER_MACHINERY and `whd20230424#1` T_BAKING_COOKING: the AI proposed the rule but didn't put the task in the allowed list, so code couldn't prove it.
    - `whd20211007#1` H_DURING_SCHOOL: "worked while school was in session" gives no times.
    - `whd20211201-0#1` T_DOUGH_MIXER: the mixer was not listed as a task (the false alarm above).
    - `whd20211216-0#3` H_AFTER_9PM and `whd20240318#1` H_AFTER_7PM/H_AFTER_9PM: without a season, code proves only the stricter school-year window, or asks.
- **Why the rules-only numbers are higher:** that harness turns each fact into shifts with a hand-written mapping (frozen before held-out). Hybrid has to get there from the AI's reading of the words, and it refuses to fill in anything the story didn't say.
- 2 facts came back unreadable: `whd20230424#0` ("more hours than federal law allows, specific limits not stated") and `whd20231010#0` ("hazardous machinery, types not itemized"). Neither has a label. Unreadable means no finding, which is the right outcome.
- 60 proposals in total; 0 dropped (every id the AI used was in the rule table it was given).

## Synthetic legal weeks (every week is legal, so any alert is a false alarm)

| | Weeks run | Weeks with any "may break" | Upper bound if 0 (95% Wilson) |
|---|---|---|---|
| **Hybrid (verified + rules also flagged)** | 26 of 40 | **0 of 26** | < 12.9% |
| Rules only (typed shifts, frozen run) | 40 | 0 of 40 | < 8.8% |
| Plain AI model (frozen run) | 40 | 0 of 40 | < 8.8% |

- **Not run:** `syn-week-27` to `syn-week-40`, 14 weeks. The spend guard stopped there, and the job cap ruled out a second pass.
- The weeks that did run:
  - Weeks 01–26: ages 14–15, CA and federal-only. 13 of the 26 are at-limit weeks, which touch a limit exactly (for example a 3:00 school-day shift or a 7:00 p.m. finish).
  - Each one ended with 0 findings.
- **Ask cards on legal weeks:**
  - The AI made 164 proposals (0 dropped).
  - 122 ended as "checked, looks OK".
  - 42 ended as "Ask about this". 40 of them were weekly-hours rules: a story lists shifts but never says they were *all* the week's shifts, so code asks for the weekly total instead of assuming it. The other 2 were time rules on a shift whose time was only a bound ("after …"), which can never be cleared.
  - Re-scored from saved answers ($0) after the job-040 review fixes: a time that is only a bound ("after 6", "more than 2 hours") never clears a rule, a rule clears only if code really tested it on those days (no summer rule on a school-day story), a story age that doesn't fit the profile clears nothing, and the AI's "based on" words are shown only if they are really in the story. The dev scores did not change.

## Changes made during dev scoring (code only; no prompt change, no held-out data)

1. **Folded shifts are split** (`splitIfInconsistent`).
   - The AI folded "before 7 a.m., more than 3 hours, after 7 p.m. on school days" into one 07:00–19:00 shift. The engine then flagged "during school hours" on a span nobody described.
   - Now, when a shift's start, end and hours don't fit together, code splits it into one piece per fact.
2. **One rule can prove several things.**
   - The verifier kept one finding per rule id, so a state rule covering both clock hours and daily hours lost one of them. Proven findings are now kept per rule + kind + limit.
   - A federal proposal is also proven when the engine used a *stricter* rule of the same kind in its place (for example PA's limit). The finding shown is the engine's own, with its own law link. Tasks never stand in for each other.
3. **"Checked, looks OK"** is new (see the synthetic result). Before it, every proposal that was not "may break" became a question, about 6 cards per legal week.
   - A rule clears only when both ends of every shift are known, no time is "about", and the engine flagged nothing of that kind.
   - Weekly totals clear only when the story states the week's total.

Each change has a unit test with a cached AI answer in `tests/hybrid/verify.test.ts`.

## Limits

- The dev split is small (25 usable facts), and the confidence intervals are wide. These are dev numbers, used for tuning. Hybrid has **no held-out score**: the next one needs jg3's held-out v2.
- One run per story. Opus 5.5 can't be pinned to temperature 0, so a rerun could read a story differently. The saved answers are what was scored.
- The story text for dev is the Department of Labor's wording, not a teen's. The synthetic stories are written in a fixed format by code.
- A prompt change could fix the AI reading errors (the mixer listed as "baking", tasks left out of the allowed list). I did not make one: re-reading the dev split would cost about $0.55 more, past the cap. This is listed as a next step.
