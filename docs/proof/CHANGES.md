# Engine changes made because of the dev run

None. On the 30 dev facts the app's engine gave the answer the rules text calls for every time it was asked a question it covers.
Its misses on dev are all things it does not cover or cannot be asked: sawmill (no matching task), a fryer (can't tell only),
ages under 14 (cannot be entered), age not stated (cannot run).

Mapping fixes (not engine bugs) are listed in `MAPPING.md`.

# Job 060 (Dec 20 2026): v2 is now an ANALYSIS set

v2 was scored once, for claims, in job 050 (`docs/proof/RESULTS-V2.md`, run `20261220T053354Z-v2`). Those are the only
held-out v2 numbers. In job 060 I read every one of the rule table's 59 v2 misses (`docs/proof/MISSES-V2.md`) and changed the
app and the proof's typing and scoring map because of them. So from now on **v2 is an analysis set**: any v2 number made after
job 050 (for example `docs/proof/ANALYSIS-V2-AFTER.md`) shows what the fixes changed, and is never called "held-out".
New claims need a fresh, frozen v3 scored once.
