# Design direction — First Job Guard (redesign-ui, Dec 19 2026)

Follows `~/Hackathons/_coord/design/DESIGN-GUIDE.md` section 6 row "First Job Guard (Cosmo Hacks)":
artifact = the punch card / paystub · keep hi-vis yellow · add timecard stamp marks · fewer rounded cards · Archivo Black + Archivo.
This is a REFINE, not a restart: same words, numbers, sources, routes and Spanish.

## The artifact
The **punch-clock time card** a teen at a burger place or grocery store actually touches: a stiff off-white card with
a printed grid (DAY · IN · OUT · HOURS), times punched in condensed figures, and a rubber stamp when something is wrong.
The second artifact is the **paystub** (the pay table already follows the stub layout; it gets the same card stock).

## Palette (CSS variables in `app/globals.css`)
| Token | Hex | Its one job |
|---|---|---|
| `--vest` | `#FFD43B` | The brand field. Hi-vis vest yellow = "this is First Job Guard". Header band + hero + primary press color. |
| `--ink` | `#15130F` | Text and the solid buttons. |
| `--stock` | `#FBFAF4` | Time card / paystub card stock. Only the real documents (time card, shift slips, pay table, forms) sit on it. |
| `--page` | `#ECEAE3` | Page background: break-room concrete, a cool gray instead of the old cream. |
| `--flag` | `#B42318` | The rubber stamp: "May break a rule". The only red on the site. |
| `--ok` | `#0E6B34` | "Looks OK" stamp only. |
| `--unsure` | `#3B4B66` | "Can't tell" stamp only (always with the hatch pattern, so it never relies on color). |
| `--focus` | `#1D4ED8` | Keyboard focus ring only. |
The three verdict colors are status roles (each one always comes with an icon + a word + a shape), so the
"1 dominant + 1 accent" rule reads as: yellow dominant, stamp red accent, green/slate only inside a verdict stamp.

## Type
- Display: **Archivo Black** (`next/font/google`, `--font-display`). Headlines, the brand, big numbers.
- Text: **Archivo** variable with the width axis (`--font-body`, `wdth` 62–125). Body at 100% width;
  punched times and table figures at `font-stretch: 75%` + `tabular-nums`, like a time clock prints them.
- Scale (desktop): hero 120px Archivo Black → body 19px Archivo 400 (over 6x). Labels 13px condensed caps 700.
- Neither face is on the ban list or in any other project's row of the guide (the old pair Bricolage Grotesque +
  Atkinson Hyperlegible is replaced; Atkinson is assigned to Fair Notice in the guide, so dropping it also fixes a clash).

## Signature move
**The rubber stamp on a time card.** Verdicts are stamped, not pilled: square-cornered, uppercase condensed,
thick ink edge in the verdict color, rotated a few degrees, slightly uneven ink (a mask). On the home hero, Maya's real
week (`lib/sample/maya.ts`, checked live by `checkShifts`) is printed as a time card and the shifts the rules engine flags
get a red **MAY BREAK A RULE** stamp; the weekly total row gets stamped too. The same stamp is the verdict chip on every
page, so the shifts page, paystub and act page all carry it. Gallery cards and the video can reuse it.

## What I REMOVE from today's home page
1. The rounded yellow hero box → a full-bleed yellow field the header sits on (no rounded container).
2. The tilted phone mock-up with a nested card inside → replaced by the real time card (the product working).
3. The 6-link top nav + extra "Check a paystub" top button → 4 links (Shifts, Paystub, Near me, How it works) + ES.
   Research and About stay in the footer and on /more.
4. Two equal hero buttons → one primary button ("Check my shifts"); paystub becomes a plain text link beside it.
5. The "FOR TEENS WITH A FIRST JOB" all-caps eyebrow above the headline (moved into the sub line's meaning; string kept for Spanish parity in i18n).
6. The rounded black stat card → a flat ink band, same number and source.
7. The "How it works 1-2-3" card row (a listed AI tell) → removed from home; /method already explains the steps.
8. The tinted "Your stuff stays yours" box and the black "Parents" box → plain two-column text, no boxes.
9. Rounded 24–28px corners and soft shadows on every block → 4px corners, cards only for documents and clickable things.

## Slop check (DESIGN-GUIDE section 5) — run Dec 19 2026 on the after shots
| Check | Result | Notes / fix |
|---|---|---|
| Squint test | PASS | Blurred: a hi-vis yellow field with a black slab headline and a white time card with red marks. Reads as "work schedule", not "cream page with a number". |
| Swap test | PASS | The hero is a punch-clock time card with stamped late punches; it only fits a job / hours app. "By the Book" or "Owed" on it would not make sense. |
| Zero section-2 items | PASS (after fixes) | Diff grep for `indigo|violet|purple|Inter|border-gray-200|hairline`: one hit, the CSS comment "No hairline borders". Removed: 6-link nav (now 4 + ES), eyebrow above the headline, phone mock-up, rounded hero box, rounded stat card, 1-2-3 "How it works" card row, tinted/black boxes for privacy + parents, colored left stripe on shift cards, pill-shaped chips (now stamps). Cards are left only on documents (time card, shift slips, pay table) and clickable buttons/forms. |
| Hero shows real data + one action | PASS | Maya's week from `lib/sample/maya.ts`, checked live by `checkShifts` (the same engine as /shifts). One button: "Check my shifts". The paystub path is a plain text link beside it. |
| Under 25 words of small text on first screen | PASS | Small text: trust line (6 words) + time-card labels and the summary line (about 15). The sub line is body size. The long DOL source line sits in the ink band below the fold. |
| Before/after shots 375 + 1440 | PASS | `_coord/design/after/first-job-guard-{375,1440}.jpg` |
| Tests, typecheck, lint, Playwright + axe | PASS | see handoff for the real output lines |

Fix made during the check: the first load animation faded rows in with opacity, and axe caught a row mid-fade (color-contrast).
Every keyframe now uses transform/clip-path only, so text is never semi-transparent. The 375 time card wrapped "4:00 / PM"; fixed with nowrap + tighter cells.

---

# Round 2 — house style (VEDHANTH-TASTE.md, juanmora.co feel), ui6 job 020, Dec 19 2026

Same data, numbers, sources, routes and Spanish as round 1. This round changes the look, motion and words per screen only.
Inspiration only from juanmora.co: no code, images, video, fonts (Goga) or text copied.

## Packages added (step 1)
| Package | Version | Why |
|---|---|---|
| gsap | ^3.15.1 | ScrollTrigger, SplitText, CustomEase for the hero reveal, count-up and the pinned "how it works" |
| lenis | ^1.3.32 | smooth scroll, synced to ScrollTrigger |
| three, @react-three/fiber, @react-three/drei (+ @types/three dev) | ^0.187 / ^9.8 / ^10.7 | the 3D signature object (punch card dropping into a time clock) |

**GSAP license note (read Dec 19 2026 in node_modules/gsap/README.md and package.json):** "GSAP is now 100% FREE including ALL of the
bonus plugins like SplitText, MorphSVG … even for commercial use" (thanks to Webflow). package.json license field:
"Standard 'no charge' license: https://gsap.com/standard-license". The only limit in that license is not using GSAP to build a
tool that competes with Webflow's visual animation builders, which this app is not. So SplitText / ScrollTrigger / CustomEase are fine here.
