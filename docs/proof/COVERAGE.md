# Declared coverage — written BEFORE any scoring (PROOF.md step 0b)

App rule-file git sha at declaration: `9e1ced02c4e2b166d1dfaa5df832ff8b296527eb` (rules tree `git rev-parse HEAD:lib/rules` is recorded in every run's `meta.json`).

Codes the app **claims to check** (inside coverage):

| Group | Codes |
|---|---|
| Hours (federal 14–15) | H_BEFORE_7AM, H_AFTER_7PM, H_AFTER_9PM, H_DURING_SCHOOL, H_GT3_SCHOOL_DAY, H_GT18_SCHOOL_WEEK, H_GT8_NONSCHOOL_DAY, H_GT40_NONSCHOOL_WEEK |
| Tasks | T_BAKING_COOKING, T_MEAT_SLICER, T_DOUGH_MIXER (14–15 only), T_TRASH_COMPACTOR, T_BALER, T_DRIVING, T_FORKLIFT, T_POWER_MACHINERY, T_FREEZER_COOLER (14–15 only) |
| California | CA_H_NIGHT |

**Not covered** (the app has no way to check these; shown as "not covered", still counted as misses in the strict view):
AGE_UNDER_14 (the app only takes ages 14 and up), T_ROOFING, T_SAWMILL_WOOD, T_MEAT_POULTRY, CA_NO_PERMIT (the app's permit rule only says it cannot check), CA_HAZ_JOB.

**Can't-tell only:** T_FRYER. The app says "can't tell" for a fryer/grill/rotisserie for 14–15; it never says "may break". It is treated as not covered in the "inside coverage" view and a miss in the strict view.
