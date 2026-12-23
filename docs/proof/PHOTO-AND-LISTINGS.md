# Two tests: reading photos, and checking real job listings

Run once each on Dec 23 2026. The answer keys and scoring rules were saved in git before each run.
All ranges are Wilson 95% ranges. "Can't tell" means the app said it wasn't sure and asked the person to check.

| Test | Right | Wrong | Can't tell |
|---|---|---|---|
| **Photos:** 209 printed values on 20 made-up pictures | 200 (95.7%, 92.0–97.7) | 0 (0%, 0–1.8) | 9 (4.3%, 2.3–8.0) |
| **Listings:** 23 real job ads with a clear answer | 7 (30.4%, 15.6–50.9) | 3 (13.0%, 4.5–32.1) | 13 (56.5%, 36.8–74.4) |
| **Listings:** 27 real job ads where nobody could tell | not counted as right | 12 (44.4%, 27.6–62.7) | 15 (55.6%, 37.3–72.4) |

**In short:** the photo reader did well on clean, computer-drawn pictures. The listing checker did badly on real pages. Only 7 of its
22 "may break a rule" flags were real. One bug caused most of the false ones, and it is named below.

---

## 1. Photos (G9.3)

20 pictures drawn by code to look like phone photos: 10 schedules, 10 paystubs. Every teen, shop and dollar is made up.
The app's own reader read each one once (`lib/ai/read.ts`, model `claude-opus-5-5`). Cost: $0.38.

| What was scored | Right | Wrong | Can't tell |
|---|---|---|---|
| Schedule values (105) | 96 (91.4%, 84.5–95.4) | 0 (0–3.5) | 9 (8.6%, 4.6–15.5) |
| Paystub values (104) | 104 (100%, 96.4–100) | 0 (0–3.6) | 0 (0–3.6) |
| Duties, one per shift (24) | 22 (91.7%, 74.2–97.7) | 2 (8.3%, 2.3–25.8) | 0 (0–13.8) |
| Values hidden by a stain or thumb (8): left empty, not guessed | 8 (100%, 67.6–100) | 0 (0–32.4) | |
| Whole pictures with everything right (20) | 16 (80.0%, 58.4–91.9) | | |

**What went wrong**
- All 9 "can't tell" are dates on the 3 pictures that print no year ("Mon 1/11"). The reader drops the whole date, so the month and day are lost too.
- Both wrong duties are "Hand wash" at a car wash. The key says cleaning; the reader said "other". You could argue either way. I kept it as wrong.

**What this does not show**
- These are not camera photos. 10 more pages are ready to print and photograph (`test-data/photo/PRINT-LIST.md`). **They are not scored yet.**
- Values on one picture go together, so the ranges are a little too narrow. The whole-picture row is the safer one to quote.

## 2. Real job listings (G9.4)

50 real ads, drawn with a fixed seed. Each was checked for a pretend teen aged 14–15 or 16–17, in the ad's state, with school in session.
The extension's own code read the page and checked it. No AI, no cost.

**Where they came from.** I checked robots.txt and the public terms or docs first.

| Source | Ads | May I read it? |
|---|---|---|
| Lever job postings | 22 | Yes. Its docs say postings "may be scraped by third parties". robots.txt allows all pages |
| Greenhouse job boards | 20 | Public job board API; robots.txt blocks only `/embed/`. I found no rule against reading, and no sentence that grants it |
| NYC Open Data, "Jobs NYC Postings" | 8 | Yes. A public city dataset |

Skipped because the rules said no or weren't clear: USAJobs, SmartRecruiters, Snagajob, CoolWorks, Workable, governmentjobs.com.
No employer names, people, phone numbers, emails or ad texts are saved in this repo.

**Results by answer**

| Key says | Ads | Right | Wrong | Can't tell |
|---|---|---|---|---|
| May break a rule | 14 | 7 (50.0%, 26.8–73.2) | 0 (0–21.5) | 7 (50.0%, 26.8–73.2) |
| Looks OK | 9 | 0 (0–29.9) | 3 (33.3%, 12.1–64.6) | 6 (66.7%, 35.4–87.9) |
| Can't tell | 27 | not counted | 12 (44.4%, 27.6–62.7) | 15 agree (55.6%, 37.3–72.4) |

- **It caught 7 of the 14 ads that may break a rule** (50.0%, 26.8–73.2).
- **7 of its 22 flags were real** (31.8%, 16.4–52.7). 15 were false alarms.
- **It never said "Looks OK", on any of the 50.** So it gave no false comfort, but it also never cleared a job that was fine.

**What went wrong**
1. **The "Google Drive" bug: 11 of the 15 false alarms.** Greenhouse pages end with an apply form that has an "attach from Google Drive"
   button. The checker reads "Drive" as a driving duty. It did this on all 20 Greenhouse pages, including some it got right for another reason.
2. **4 other false alarms:** "what drives you", "driving profitability", "baked goods" in a line about the restaurant, and an
   engineering job that reviews plans for cranes and demolition.
3. **All 13 "can't tell" on clear ads are "full-time" or "late nights".** 11 say full-time. The checker is built to say "ask for the exact hours" there.
   The key counts full-time as 35 hours or more, which is past the 18-hour school-week limit at 14–15.

**After the run, not the score.** I ran the same checker again with only the words "Google Drive" taken out (`what-if.json`).
Real flags would be 7 of 11 (63.6%, 35.4–84.8) instead of 7 of 22. Clear ads: 9 right, 1 wrong, 13 can't tell. No-answer ads: 24 of 27 agree.
I found this fix by looking at these same 50 ads, so it needs new ads to prove it.

**What this does not show**
- **AI wrote the answer key, not a labor lawyer.** Two Claude agents labeled the ads without seeing the checker or each other's answers. They agreed on
  all 50 verdicts and on every detail of 49. A third settled the last one. The same model can make the same mistake twice.
- The limits came from the app's own rule file. This tests how it reads ads, not whether the law is right.
- 50 ads from three sources, mostly restaurants, hotels and clothing stores. It is not a sample of all teen jobs. Many of these jobs would not hire a 14-year-old.
- The 8 city ads came from the dataset as text, not from a web page.
- The 20 Greenhouse pages share one layout, so one bug hit them all. Those errors aren't independent and the ranges are too narrow.

## Check it yourself (free)

```
node scripts/photo-test/run.mjs --score
node scripts/listing-test/run.mjs --score
```

Scoring rules: `test-data/photo/README.md` and `test-data/listing-test/README.md`. Saved answers are next to them.
Running the listing checker again needs the ad texts, which stay out of the repo because they belong to the employers.

Information, not legal advice.
