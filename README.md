# First Job Guard

A phone-first app for teens with a first job. Snap or type your shifts or paystub; code checks them against federal and
state child-labor and wage rules for your age and says "Looks OK", "May break a rule" or "Can't tell", with the official
law link. Then it drafts a calm message you can send yourself. Information, not legal advice.

**Live (preview, Dec 19 2026):** https://first-job-guard.vercel.app

- Photos are read by Claude into fields, then thrown away. Code (not AI) decides every verdict. Shifts and profile stay on your device.
- Rules: 206 rules from jg2 (federal + CA, TX, FL, NY, PA, IL, OH, GA, NC, MI), refreshed with `npm run sync:rules`.
- Near me: U.S. Department of Labor child-labor cases by state/county; `npm run build:data` copies the data into `public/data`.
- Run: `npm run dev -- -p 3070` · checks: `npx tsc --noEmit && npx vitest run && npm run build && npx playwright test`.
- Credits: docs/CREDITS.md · Plan: docs/PLAN.md · Architecture: docs/ARCHITECTURE.md.
