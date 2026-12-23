# 30 made-up schedules and paystubs with known answers (G9.3)

Written Dec 23 2026, before the photo reader saw any of them. Every teen, shop, shift and dollar is invented.

- `digital/`: 20 pictures (10 schedules, 10 paystubs) drawn by code to look like phone photos: tilt, shadow, blur, stains, a thumb in the way.
- `print/`: 10 clean pages (5 and 5) for real phone photos later. See PRINT-LIST.md. **Not scored yet.**
- `answer-key.json`: the right answers, made by the same code that draws the pictures (`scripts/photo-test/docs.mjs`, `render.mjs`).
- `answers-digital.json`: what the app's photo reader answered, saved as it came. `results-digital.json`: the score.

## Scoring, fixed before the run
Each value printed on the page (date, start, end, break, pay period, rate, hours, overtime hours, gross, net, shop name, each deduction) is:
- **right**: same value. Amounts to the cent, times to the minute.
- **can't tell**: left empty, or a different value that the reader marked "unsure". The app asks the person to check those.
- **wrong**: a different value, not marked unsure.

Kept apart, so they can't pad the score:
- **Covered values** (stain or thumb): right only if left empty. A guess marked unsure is its own column. A guess not marked is wrong.
- **Duties**: right only if the exact set of duties matches.
- **Extras**: a shift, deduction or value that isn't on the page is wrong.
- Four pictures print no year. The year can be worked out from the weekday. Right = the full right date. Empty or marked unsure = can't tell.
- One paystub (P07) has pay that doesn't match hours × rate on purpose. Right = what is printed.

One call per picture, the app's own model, prompt and settings, no reruns of an answer that came back.
Values on one picture aren't independent, so the ranges are a little too narrow. That is why the count of pictures with everything right is reported too.
