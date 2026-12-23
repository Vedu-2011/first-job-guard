# Saved job listings for the extension tests

Five listing pages saved as plain HTML so the Chrome extension can be tested offline with Playwright.
The page layouts copy the shape of real listing sites (an Indeed-style job page, a Snagajob-style job page and an
employer's own careers page). **Employer names, addresses and contacts are made up** (project rule: tests use made-up
employers only). The duties and hours are typical of real teen job ads.

| File | What it should show for the test teen |
| --- | --- |
| `fine-cashier.html` | 15, California, school in session: **Looks OK** (cashier, stocking, cleaning; 4–7 PM weekdays, 9 AM–3 PM Saturdays, up to 15 h a week) |
| `hazard-deli.html` | 16, Texas: **May break a rule** (power meat slicer and cardboard baler are on the federal list of jobs under-18s can't do) |
| `vague-team.html` | 16, Texas: **Can't tell** (no tasks or shift times named) |
| `apply-form.html` | 15, California, school in session: **Looks OK**. The apply form under the listing says "Google Drive", "delivery driver" and "forklift"; none of that is the job |
| `page-in-form.html` | 16, Texas: **May break a rule**. The whole page sits inside one `<form>`, so the listing must still be read (meat slicer) |
| `form-with-duties.html` | 16, Texas: **May break a rule**. Duties and applicant fields share one `<form>`: the meat slicer is read, the forklift question is left out |
