# v3 plan: one fresh score for the app people use today

Written Fri Dec 25, 2026, committed before any model call or app run on this set. Code: `scripts/score-v3.mjs`,
`scripts/proof/v3.mjs`, `scripts/proof/render_prompts_v3.py`. The run happens once.

## 1. The two sets

| Set | What | Frozen |
|---|---|---|
| Real cases | 60 government cases, 99 facts (68 with a stated age, 31 without) | data commit `e0db1e4`, `cases.json` `923b9ce62e2cdc9e`, `split.json` `a5f2ba2a16d1daf1`. Never scored before. Not changed by this job. |
| Legal work weeks | 56 synthetic weeks built to be legal, from official DOL and state pages, 13 states, ages 14 to 17, 31 sitting exactly at a limit | data commit `491cfac`, `legal_weeks.json` `445401eec80daea5`. Built and checked before any run. |

## 2. What is compared

1. **The app people use today (story mode, as shipped).** The app's own request (`lib/ai/story.ts`), one AI read,
   then code decides (`lib/hybrid/verify.ts`). "May break" is exactly what the screen shows: checked findings plus
   findings code found itself. A question card ("worth asking") is never counted as "may break".
2. **Plain AI.** The same model (`claude-opus-5-5`) with one frozen prompt, no system prompt, max 1000 tokens,
   temperature not set (the model rejects it). Facts use the v1/v2 prompt unchanged.

No rule-table-only row and no old-engine row: this page gives one score for today's app, next to plain AI.

## 3. Real cases: what is counted

- One story per fact: the fact's own words, the case's state, school in session. A fact whose age covers two app
  bands ("under 18", "12 and 15") is asked once per band and the answers are joined. "children" and "minors" name no
  age, so those facts are in the age-not-stated group.
- App findings are turned into label codes by the frozen v2 mapping (`scripts/proof/mapping2.mjs`). A "may break"
  with no matching code (for example a state clock limit that has no label) finds nothing and is listed. It does not
  count as a false alarm, because there is no code for it to be wrong about. The list is published.
- When one task finding fits more than one task code, the labelled one is taken (the v2 rule). This favors the app's
  precision.
- The app has to be told whether school is in session, and it is told yes. The frozen plain-AI prompt does not say.
  This can change which school-day and school-week limits each system applies.
- **Found** = labelled codes the system named ÷ all labelled codes, over facts with a stated age.
- **Precision** = named codes that were labelled ÷ all codes named.
- **Can't tell** = share of stated-age facts where the system named no "may break" and said it could not tell, asked
  a question, or gave no answer (app: unreadable or "nothing to check"; plain AI: no readable list of codes).
- **Fully found cases** = cases where every labelled code was named.
- Facts with no stated age are reported apart. The app needs an age, so it does not run on them; plain AI's guesses
  on them are counted.

## 4. Legal weeks: what is counted

Every week is legal as far as my reading of the official pages goes, so any "may break" is a false alarm.

| Reading | Input | False alarm | Can't tell |
|---|---|---|---|
| App, story mode | the week typed as sentences, one line per stretch of work, with the tasks, the stated facts, the school hours and "a gap is unpaid" | any "may break" shown | none shown, but a can't-tell finding, a question card, or no answer |
| App, Shifts screen (no AI) | one typed entry per day, the unpaid gap as the break, the tasks ticked | the screen marks anything "may break" | the screen's verdict is "can't tell" |
| Plain AI | the frozen week prompt, changed in three places (below) | any code named | answers `CANT_TELL`, or gives no readable answer |

The frozen week prompt only knows California state law, so for these weeks: (a) "California if the state is
California" becomes "the state named below" and the real state is named, (b) one code is added, `STATE_OTHER`, for
any other state hours, break or days rule, (c) the job line also carries the tasks, the work permit and the stated
facts, so both systems get the same facts.

The story and the plain-AI prompt for the legal weeks are written by one script, so neither is hand-tuned. The
prompts' fingerprint is saved with the run.

## 5. Ranges and when I claim a difference

- Every share is shown with its count and a **Wilson 95% range**. Facts from one case are not independent, so the
  true ranges are a bit wider than shown.
- Real cases: I write "A beats B" only if A's precision and found are both at least as high **and** at least one of
  those two ranges does not overlap B's. Otherwise: "no clear difference".
- Legal weeks: I write "fewer false alarms" only if the exact paired (McNemar) test on the same weeks gives p < 0.05.
- A code with fewer than 5 labelled facts gets no claim of its own.

## 6. Rules of the run

- Run once. A finished run folder (`DONE`) blocks a second run. A stopped run resumes from saved answers
  (`baseline-cache.json`, `story-cache.json`); a call that got no answer is not saved and is tried again. A resume is refused if the app code, the scoring code, this file or the prompts changed. If any call is still
  unanswered, no result is written.
- Each call reserves its worst-case price first, and spending cannot pass $4.95 (job cap $5). Estimate: 155 plain-AI
  calls and 136 story calls, about $4.
- A paid story answer that does not parse is saved and counted as no answer. It is not asked again, the same as
  plain AI.
- The app code (`lib/`) does not change after this commit for this score. The run records the commit, the `lib/`,
  rules and checker tree hashes and the fingerprint of this file.
- Labels are not edited after seeing answers. Misses and false alarms are published.

## 7. Limits, decided before seeing any result

- Every real case is a violation, so real cases cannot show false alarms. The legal weeks are for that.
- One AI wrote the case labels. A second blind AI pass agreed on 9 of 10 (PROOF-V3 section 6). A person's blind
  40-label sheet is separate and not done when this runs.
- Press releases are summaries, not timesheets. Cases were picked, not sampled at random. Few facts cover tasks.
- Plain AI may have seen some releases in training.
- The legal weeks are synthetic, written by an AI from official pages and checked by code and one other AI agent. The
  check found three New York weeks that were not legal; they were fixed before the freeze. A wrong "legal" week would
  show up as a false alarm for whoever caught it, so each alarm is read and listed.
- This is information, not legal advice.
