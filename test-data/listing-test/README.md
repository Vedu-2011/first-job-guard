# 50 real job listings, labeled before the checker ran (G9.4)

Written Dec 23 2026, before any label and before the checker saw a listing. Nothing below changes after the run.

## What is here
- `sample.json`: the 50 listings: source site, kind, state, the pretend teen's age, and a SHA-256 of the saved text.
  No employer names, people, phone numbers, emails or links. The text itself is not in this repo, because it belongs to the employers.
- `labels.json`: the answer key. `labels-a.json`, `labels-b.json`: the two labelers' answers before they were compared.

## Where the listings came from
Read once, slowly, on Dec 23 2026. For each source I checked robots.txt and its public terms or docs first.
| Source | Why reading is allowed |
|---|---|
| Lever job postings | Its docs say published postings "are publicly viewable" and "may be scraped by third parties". robots.txt allows all pages |
| Greenhouse job boards | Public Job Board API: only sending an application needs a key. robots.txt blocks only `/embed/`. I found no rule against reading, and no sentence that grants it either |
| NYC Open Data, "Jobs NYC Postings" | A public city dataset made for reuse |

Skipped because their rules or pages said no, or I couldn't tell: USAJobs, SmartRecruiters, Snagajob, CoolWorks, Workable, governmentjobs.com.

## How the 50 were drawn
`scripts/listing-test/collect.mjs`, seed 20261223. Only the job title, place and employer decide who gets in, never the duties.
20 food, 12 store, 10 public places (pools, hotels, party rooms), 8 city jobs, with a limit per employer. US only.
Same employer and same title counts once. The pretend teen is 14–15 or 16–17 in turn, in the listing's state, with school in session.
These boards lean toward restaurants, hotels and clothing stores, so this is not a sample of all teen jobs.

## Labels
Two fresh Claude agents, who don't see the checker's code, its answers or each other's labels, read the saved text, the teen's age
and state, and the official limits (`rule-sheets.mjs`). A third fresh agent settles differences the same way. **AI wrote these labels, not a
labor lawyer.** The limits come from the app's own rule file, so this tests how the checker reads listings, not whether the law is right.
- `may_break`: the listing gives this job a duty the limits don't allow at that age, or hours past a limit. "Full-time" counts as 35 hours
  or more a week (the Bureau of Labor Statistics meaning).
- `ok`: it names duties and hours, and all of them fit.
- `cant_tell`: anything else (no hours given, the duty is allowed only in part, the listing asks for someone older, or the words are too vague).

## Scoring
| Key | Checker says the same | Checker says "can't tell" | Checker says the other |
|---|---|---|---|
| `may_break` or `ok` | right | can't tell | wrong |
| `cant_tell` | agrees nobody can tell (its own row, never counted as right) | (same) | wrong |

A right `may_break` must also share at least one reason with the key (the same duty, or hours). If not, it is counted as wrong.
Also reported: how many `may_break` listings it catches and how many of its flags are real, each with a Wilson 95% range. One run, no reruns.
