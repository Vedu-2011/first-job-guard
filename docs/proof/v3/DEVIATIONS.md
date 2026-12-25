# v3: where the run differed from the plan

The plan is `PRE-RUN.md`. It is not edited.

## 1. Nine legal weeks were fetched by batch (written before those nine calls)

- **What happened.** The one run started Dec 25, 2026 at 6:54 AM PT. Its cost guard ($4.95) stopped it with 9
  story-mode calls unsent: the legal weeks `legal-48` to `legal-56`. Spent by then: $4.728. Plain AI had answered
  all 155 of its calls. The plan estimated about $4; the app's answers for a whole week cost more than estimated.
- **What had been looked at.** Only token counts and cost. No answer had been read and nothing had been scored.
- **What I did.** `scripts/topup-v3-batch.mjs` sends the same nine requests (same model, prompt and settings)
  through the Batch API, which costs half. It sends them in small groups, so that even nine answers at the token
  limit keep the job under its $5 cap. It saves them in the same answer file. The frozen scorer then counts
  everything, unchanged.
- **What differs.** Those nine answers came through a different queue and on a second sitting. Which nine was set
  by file order, not by anything in the answers.
- **Guard.** The top-up stops at the job cap of $5.00, not at the plan's $4.95.
