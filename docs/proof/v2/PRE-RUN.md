# v2 scoring — rules written BEFORE the run (job 050, lane jg1, Dec 19 2026)

Committed before any v2 call is made. Nothing here may change after the first v2 call; if it does, the change is a new, dated, clearly named run.

## Set and fingerprints
PROOF-V2.md (data repo commit `c42ea93`, "FREEZE v2"). Fingerprints checked by the script before every run:
`cases.json e10ba58ec67f3094` · `split.json 1fa8144dcb7ccdb8` · `baseline_prompt.json 94025c2b459c8a29`.
All 62 cases (107 facts) are scored in `scoring_order`. 100% held-out: no dev split, nothing tuned.

## The systems (same facts, same order)
1. **Plain AI model** — frozen prompt text (`09_baseline_prompt.py`), `claude-opus-5-5`, max_tokens 1000, no system prompt, no tools, temperature omitted (the API rejects `temperature: 0` for this model, see `docs/proof/temperature-probe.json`). One call per fact, answers cached in `docs/proof/v2/baseline-cache.json`.
2. **App strict** — the app's own `checkShifts` through the frozen dev-built mapping (`scripts/proof/mapping.mjs`, `appRun.mjs`). No AI. A code outside declared coverage is "not covered", never an error.
3. **App hybrid, as shipped** — the real /story path: `lib/ai/story.ts` request → Claude reads the fact text into facts + proposed rule ids → `lib/hybrid/verify.ts` runs the engine and decides. Input = the fact's own `what` text + the age band(s) from the fact's age + the case state, school in session (the same unit and the same text the baseline and the dev hybrid run saw). One story per (fact, age band). A fact whose age is not one number the app can take (not stated, under 14, an unparseable range) cannot enter the app, same as strict.
   - **Headline row = "verified"**: only findings the AI proposed and code verified (the 040 convention).
   - **Second row = "verified + also found by code"**: adds findings the engine itself raised on the AI's confirmed facts. Both ship in the UI; both are reported; the headline sentence uses the first.
   - Concurrency 1, own cache `docs/proof/v2/hybrid-cache.json`, cost guard on.
4. **PROOF-V2 "hybrid" (a separate row, named "table + plain AI on unmapped")** — PROOF-V2 section 3's own definition: the rule table first; then, only for a fact the table could not fully handle, the frozen baseline answer for that fact is added, each added code tagged LLM-sourced.
   - **Trigger rule (decided now, from the table's own output only, never from labels or v2 text):** a fact with a stated age triggers if `app.status != "ran"` (under 14, unusable age, phrase not mapped) **or** `app.not_covered` is not empty (the table has no rule for a claim in it).
   - On a triggered fact, every code in the baseline's answer that the table did not already name is added and tagged LLM. A fact that does not trigger gets only the table's codes.
   - Computed from the saved app output and the saved baseline answers: no extra calls.

## Scoring (PROOF.md sections 6, 7 and 9 unchanged)
Unit = one fact; strict and "inside declared coverage" views; per-code TP/FP/FN, precision, recall, F1, Wilson 95%; codes with fewer than 5 facts shown but never used for a claim; facts with no age scored apart; case-level "fully found" with an interval; labels never edited. Report v2 alone; never pool with v1.

## Claim rules (decided now)
- "App X beats the plain AI model": precision and recall both at least as high AND at least one of the two intervals does not overlap. "The plain AI model beats X" is the mirror rule. Otherwise the claim is not made.
- "Hybrid beats strict": hybrid micro recall >= strict micro recall AND hybrid micro precision is not lower than strict's by more than strict's interval half-width.
- No "more accurate" language anywhere unless one of those rules says so on v2's own numbers.
- Never run twice. If something fails midway, the run resumes from saved answers; nothing in lib/, mapping.mjs or appRun.mjs changes between systems.

## Money
Job cap $4. Baseline first (about $0.85), then hybrid with a guard that stops before the cap. A fact the guard stops is reported "not run", never silently dropped.
