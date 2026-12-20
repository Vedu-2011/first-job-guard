# Design critique — First Job Guard home, round 3 (job 030, lane ui6)

## Round 0 — the starting point (Dec 19 2026, 11:45 PM PT)
Frames: `~/Hackathons/_coord/design/after/first-job-guard-r3-start/`. These are the round-2 recording of build f24b0ee.
HEAD 45e5f3d only adds a bigger stat band in CSS. I couldn't make a fresh build because the disk had 5–7 GB free and builds need 8 GB.
Benchmarks: `~/Hackathons/_coord/design/benchmarks/` → juanmora (Vedhanth's reference), sotd-baseline (baseline.agency) and
sotd-dwell (dwell.au). Both were Awwwards Sites of the Day on Dec 19 2026, recorded with study.mjs plus a load-frame script.

### Fresh-subagent scores (it saw only the frames, no code or context)
| Criterion | Score | Why (its words, shortened) |
|---|---|---|
| First-5-seconds motion | 4 | Line reveal, count-up and stamp are stock moves. There's no preloader or cut to a full-bleed moment. |
| Scroll motion | 3 | One pinned card swap; the rest is stacked blocks, and the page ends after 5 screens. |
| Type | 5 | The hero is confident; after that every heading is the same heavy grotesk. |
| Color / glow | 3 | Flat yellow, black and beige; the edge glow reads as a muddy brown burn in the corners. |
| 3D object | 4 | The clock is decent, but the floating capsule, sphere and cube are filler, and the shadow plane is clipped. |
| Looks dated (lower is better) | 6 | Chunky shadowed buttons, a rubber stamp and numbered steps look like a 2021–22 SaaS page. |
| Looks AI-made (lower is better) | 7 | Floating primitives, a highlight bar, "Three steps", a stats band and a privacy/parents block. |

### All findings
Subagent (S), impeccable critique (I), taste skill (T), craft floor (C), and my own review of the motion code (M).
1. S1: floating capsule, sphere and cube around the 3D clock are an AI-made 3D trope → remove; only story props stay (the punch card).
2. S2: the clock canvas or shadow plane is clipped with a hard edge under the clock → let the shadow fade out, never show a canvas edge.
3. S3: the black highlight bar behind "rules too." is a stock move → get contrast from the letters (two tones, no box).
4. S4 / bar: the tilted "MAY BREAK A RULE" rubber stamp reads as a sticker; stamp boxes are on the "2015" list → a modern verdict chip.
5. S5: logo, capsule nav and ES are three separate dark blobs → one capsule that holds the logo, links and ES.
6. S6: content runs under the transparent nav while scrolling → the capsule gets a solid glass background.
7. S7: the yellow-to-beige seam is a dead cut → a scroll-driven color change into the dark scenes.
8. S8 / C / T: numbered step boxes 1/2/3 and a left bar on the active step (a one-side bar is on the craft-floor refuse list) → no numbers, no bar.
9. S9 / bar: tilted beige "document" cards with drop shadows look like a paper template; the left column stays frozen → modern app panels; each scene changes its own words and the 3D object.
10. S10: the "SAMPLE — MADE-UP TEEN" badge shows 4+ times → once per screen, small.
11. S11: the 5,272 band is short and reads as a stats band → a full screen to itself, with the line revealed after.
12. S12: brown vignette corners → a real amber light (lighter, warmer, and on the dark scenes a glow, not a burn).
13. S13 / T: "Your stuff stays yours" and "Parents" as two text columns with empty space → split into their own sections with big type.
14. S14: the footer text doesn't line up with the page edge → same wrap as the page.
15. S15 / C: hard offset "press lip" shadows on buttons (`0 4px 0`) → flat buttons with a soft shadow and a scale on press.
16. S16 / T: the page is short with no full-bleed moment; the taste skill wants 8+ sections → hero, 3 scenes, stat, privacy, parents, adults line.
17. S17: on phones the 3D clock is a thumbnail beside the number → the clock goes under the number, bigger.
18. S18: no real-world material. I'm not adding photos: I have no licensed teen photo, and a made-up one breaks the "never invent" rule. The 3D clock stands in.
19. I (heuristics): the "How it works" kicker above the heading is an eyebrow (banned by the craft floor) → delete.
20. C: claim tracking is -0.055em, below the -0.04em floor → -0.04em.
21. M: there's no preloader and the 3D clock just appears; the intro is three separate tweens, not one timeline → one GSAP timeline: preloader wipe → lines → clock → count-up → motif → verdict, done by 2.4 s.
22. M: the 3D clock stays in the hero → it moves and rotates with scroll and carries over into the scenes (the bridge).
23. M: there's no scrubbed text fill, no parallax and no hover tilt → add all three (off with reduced motion).
24. T: "glow" is on the taste skill's skip list, but Vedhanth's brief asks for an edge glow, and the brief wins. Same with grain (craft floor says no feTurbulence grain; the job asks for subtle grain, so it stays subtle: 4–5% opacity).
25. Detector: `impeccable detect --json` on HomePage, TimeCard, ShiftCard and Shell returned [] (no mechanical findings).

## Round 3 loops 1–3 — blind re-scores (Dec 20 2026, 12:00–12:20 AM PT)

Each loop got a new subagent that saw only frames: 9 load frames (0.3–4 s), 10 scroll frames, 375 + 1440 shots, plus the
SOTD benchmark captures. It did not see code or the earlier scores. Frames: `_coord/design/after/first-job-guard-r3-loop{1,2,3}/`.

| Criterion | Round 0 | Loop 1 (84ea3e5) | Loop 2 (92adf66) | Loop 3 (b9f919d) |
|---|---|---|---|---|
| First-5-seconds motion | 4 | 5 | 4 | 5 |
| Scroll motion | 3 | 4 | 5 | 4 |
| Type | 5 | 6 | 6 | 6 |
| Color / glow / depth | 3 | 5 | 5 | 5 |
| 3D object | 4 | 5 | 4 | 5 |
| Looks dated (lower is better) | 6 | 4 | 4 | 4 |
| Looks AI-made (lower is better) | 7 | 6 | 6 | 6 |

**Result: the target (every score 8+, dated/AI-made ≤3) was NOT reached after the 3 allowed loops.** Dated and AI-made
moved down from round 0, and the craft scores moved up 1–2 points, but none reached 8.

What each loop fixed (from the findings before it):
- Loop 1 → 2: the old cached still clock with floaters (Next's image cache served the old file, so I gave it a new path); the
  clock bridge now arrives full size (it used to shrink to a thumbnail); the first panel no longer shows as a stray chip; the
  preloader closes to a slot instead of leaving a black bar; the closing screens fill the width; a final "Check my shifts"
  button; the capsule turns light and the edge glow goes off over dark scenes.
- Loop 2 → 3: the clock vanished from 1.8 s to 2.5 s (`clearProps: "all"` also cleared the intro's `visibility`), now fixed;
  the blur-to-sharp lines are no longer cut by a line mask; only one light source in the dark scene; the "+" is small;
  the 5,272 grows on scroll and the privacy screen rises over it with a rounded top.
- After loop 3 (not re-scored): the hero counter starts the moment it appears, so there is no "0.0+ h" frame.

Findings still open after loop 3 (most important first; these are the next round's work list):
1. The clock should stay through the pinned scene (for example, print the time card that becomes the first panel)
   instead of handing over and disappearing. Its canvas still cuts the contact shadow at the bottom right.
2. The intro blur lasts too long (still heavy at 1.2 s), and the sub line is still masking in after the CTA and stat are done.
   Shorten the blur to about 0.4 s and reveal in strict order: headline, sub, CTA, stat.
3. Hard flat cuts between the stat, privacy, Parents and footer screens. Use one scroll-tied transition everywhere
   (the dark window wipe is the model).
4. "Parents" as one huge word reads like a leftover label (the copy is fixed; a layout or type change is needed). The
   cream break in the palette reads washed out.
5. The 5,272 screen has an empty right half. A FY2013 → FY2025 bar that draws on scroll would show "almost 4×"
   (both numbers are already on the page, from the DOL chart).
6. Template signals: sticky-left / swap-right steps, pill nav, a repeated "SAMPLE" chip on every card, a soft halo behind the
   cards. Give the step titles a moving progress mark.
