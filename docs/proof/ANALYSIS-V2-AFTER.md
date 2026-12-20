# v2 after job 060 — ANALYSIS, not a held-out result

**Read this first.** I read every v2 miss (docs/proof/MISSES-V2.md) and then changed the app and the proof's typing map to
fix them. So these v2 numbers show whether the fixes worked. They do **not** show how the app does on cases it has never
seen. The held-out claim is still the one in docs/proof/RESULTS-V2.md. A fresh v3 set is needed for any new claim.

- Saved run used: `docs/proof/v2/runs/20261220T053354Z-v2` (107 facts, 95 with an age stated, 131 labelled violations).
- Script: `node scripts/proof/analysis/rerun_v2.mjs > docs/proof/v2/analysis-060.json` (raw numbers, every miss and false alarm).
- **Cost: $0.** The plain AI model's answers come from the saved run. The rule table runs locally. Hybrid re-checks the
  **saved** AI story reads with today's code (no new API call).

## Before and after (strict view: every fact with an age stated)

| System | Found | Missed | False alarms | Recall (95% CI) | Precision (95% CI) |
|---|---|---|---|---|---|
| Plain AI model (saved, unchanged) | 129 | 2 | 28 | 98.5% (94.6–99.6) | 82.2% (75.4–87.4) |
| Rule table, before (job 050 code + typing map v1) | 72 | 59 | 2 | 55.0% (46.4–63.2) | 97.3% (90.7–99.3) |
| **Rule table, after (job 060 code + typing map v2)** | **128** | **3** | **16** | **97.7% (93.5–99.2)** | **88.9% (82.7–93.0)** |
| Hybrid verified, before | 58 | 73 | 14 | 44.3% (36.1–52.8) | 80.6% (70.0–88.0) |
| Hybrid verified, after (same saved reads, today's code) | 81 | 50 | 13 | 61.8% (53.3–69.7) | 86.2% (77.8–91.7) |

"Found" = a labelled violation the system said "may break a rule". The intervals are Wilson 95% intervals.

### "Worth asking about" (step 3) — counted on its own, never as "may break"

Across the 91 saved story reads re-checked with today's code: 118 "may break" findings, 68 "worth asking about" cards
(103 before), 0 "looks OK". Fewer asks means more of the AI's suggestions can now be checked by code. An ask is never
counted as a found violation in the table above.

## What still misses (rule table, 3)

- whd20190924-0 #1 (age 13, fryer-oil cleaning) and whd20230502-0~bauer #2 (age 10, deep fryer): labelled T_FRYER. For a
  child under 14 the app flags the minimum-age rule, not the 14-15 fryer rule (MISSES-V2 bucket c). That's on purpose.
- whd20230502-0~bauer #1 (age 10, "as late as 2 a.m."): labelled H_AFTER_9PM. Same reason: the 14-15 hours rules are not
  stretched to a 10-year-old. The minimum-age rule is flagged instead.

## The 16 false alarms in total (rule table; 14 more than before) — and why

Most are true rule breaks that the label just didn't list:
- **AGE_UNDER_14 on 7 facts with a worker under 14** (ages 10, 13, "13-15", "13-14"). The case's minimum-age label sits on a
  different fact of the same case. The app flags the age rule on every fact for a child under 14. That follows from the facts.
- **H_AFTER_7PM on 6 late-night facts** (after midnight, 10:15 p.m., 10 p.m.–7 a.m., beyond 9 p.m.). On a school day, a shift
  after 9 p.m. is also after 7 p.m. The label lists only the 9 p.m. rule. Follows from the facts.
- **H_AFTER_9PM on 2 facts**: "overnight shifts" with forklifts (the label lists only the forklift), and "as late as 10:30 p.m."
  on school days (labelled after 7 p.m. only). Both follow from the facts.
- **T_POWER_MACHINERY for "gas-powered pressure washers"** (under 16). 29 CFR 570.33(e) bars 14-15-year-olds from power-driven
  machinery other than office machines, so this is arguably right. The label didn't list it.

So precision drops from 97.3% to 88.9%. I think most of that drop is a gap in the labels, not wrong findings. That's my
reading, though, not a re-labelling: the labels were not changed.

Hybrid false alarms after the change (13) are listed in analysis-060.json. One is new and real: "power-driven dough mixer"
was also coded as T_BAKING_COOKING.

## Everything I changed (full disclosure)

App (ships to users):
1. 13 new tasks (fryer lowered by hand, dough mixer, meat grinder, power saw, woodworking machine, metal press, crane/hoist,
   roofing, demolition, excavation, logging/sawmill, mining, brick/tile), each mapped to jg2's existing rules.
2. New age choice "13 or younger": the app says the job may break the federal minimum age (29 CFR 570.2) and lists the
   exceptions. Hazardous Orders also apply under 14.
3. 3 Hazardous Orders jg2 didn't have yet (HO3, HO9, HO13), each with an eCFR link, a quote and a read date (lib/rules/extra/).
   They caused no v2 miss. I added them so the list of orders is complete.
4. A word list (lib/rules/taskWords.ts) so typed or photo-read words ("chop saw", "fryolator", "drove") pick the right task.
   It's used in hybrid mode on the AI's "other tasks".
5. Bound-only times ("after 9 PM") were already handled in hybrid mode (a one-minute nudge, jg2's counting rule).

Proof tooling (not the app):
6. Typing map v2 (scripts/proof/mapping2.mjs) reads "a day / per workweek / daily", "after midnight", "as late as 1 a.m.",
   "under 18", "15+", ages under 14 and the new task words. mapping.mjs (v1) is unchanged, so the old held-out numbers still
   reproduce.
7. After the first rerun I made three more typing-map fixes, all **after seeing v2 false alarms**: (a) a late shift is entered
   as 2 hours, not from 8 p.m., so it doesn't also read as "more than 3 hours"; (b) "power-driven meat slicer" no longer
   also counts as a meat mixer; (c) "bread slicer" no longer counts as a meat slicer. First rerun: 128 found / 23 false alarms.
   After these fixes: 128 / 16.
8. The scoring map (findingCode2) now counts a stricter state limit when the federal number is broken too (before, a 15-hour
   Florida school-week limit hid an 18.5-hour week). It also counts the under-14 note.
9. Hybrid "after" keeps the saved AI reads fixed and swaps in today's verifier and the v2 scoring map. A fresh read would send
   a longer rule list (more rules now) and cost money. I didn't spend that money, so the AI's own reads are unchanged.
   Under-14 stories were never read by the AI in v2, so hybrid can't show the under-14 gain.
