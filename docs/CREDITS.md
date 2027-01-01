# Credits

Everything the app uses that I didn't write. Not endorsed by the U.S. Department of Labor or any state agency.

## Law and official sources (read Dec 19, 2026)
| What | Who | Link | Used for |
|---|---|---|---|
| 29 CFR Part 570 (child labor regulations), incl. §570.33, §570.35, §570.58, §570.61, §570.63 | U.S. government (eCFR) | https://www.ecfr.gov/current/title-29/section-570.35 (and sibling sections) | hours, time windows, banned tasks |
| FLSA §206 (minimum wage) and §207 (overtime), 29 U.S.C. | U.S. government (govinfo) | https://www.govinfo.gov/content/pkg/USCODE-2023-title29/html/USCODE-2023-title29-chap8-sec206.htm · …sec207.htm | pay checks |
| California minors summary charts | CA Labor Commissioner (DLSE) | https://www.dir.ca.gov/dlse/MinorsSummaryCharts.pdf | sample California rows (ages 16–17 hours) |
| How to File a Complaint | U.S. DOL Wage and Hour Division | https://www.dol.gov/agencies/whd/contact/complaints | "Ask an office" links |
| State Labor Offices | U.S. DOL Wage and Hour Division | https://www.dol.gov/agencies/whd/state/contacts | "Ask an office" links |
| Fact Sheet #43 (teen hours), #22 (hours worked) and #77A (no punishing workers who complain); Breaks and Meal Periods page (read Dec 25, 2026) | U.S. DOL Wage and Hour Division | https://www.dol.gov/agencies/whd/fact-sheets/43-child-labor-non-agriculture · …/22-flsa-hours-worked · …/77a-flsa-prohibiting-retaliation · https://www.dol.gov/agencies/whd/retaliation · https://www.dol.gov/general/topic/workhours/breaks | the "Someone's pushing me to work more" page |

## Research
The "Before your shift" and "For parents" safety cards are based on research by Rabbani et al. (2025). General workplace safety information.

## Data
| What | Who | Link | Used for |
|---|---|---|---|
| WHD Enforcement data (dataset 10362) | U.S. DOL Wage and Hour Division | https://data.dol.gov/datasets/10362 | Near me (cases by county), industries |
| Child Labor chart data (FY2013–FY2025) | U.S. DOL Wage and Hour Division | https://www.dol.gov/agencies/whd/data/charts/child-labor | headline stats |
| ZCTA → county relationship file and county codes (2020) | U.S. Census Bureau | https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/ | county names |

| State child-labor and wage rules (949 rules with source links, read Dec 19, 20 and 23, 2026) | Official state labor departments and U.S. DOL, collected by my rules lane | each rule's own link in the app | every verdict |

Full data notes: `~/Hackathons/_data/cosmo/data/CREDITS.md` and `DATA.md` (lane jg3).

## Code libraries (open source)
Next.js 16.5 · React 19.3 · TypeScript · Tailwind CSS 4.3 · zod 4.6 · Anthropic TypeScript SDK 1.23 · vitest 5.1 ·
Playwright 1.66 · axe-core / @axe-core/playwright 4.14 · ESLint · Vite 8 (builds the Chrome extension). Licenses are in each package in `node_modules`.
The Chrome extension uses the Chrome Extensions API (Manifest V3: activeTab, scripting, storage); no other code.

## Motion and 3D
GSAP 3.15 with ScrollTrigger and SplitText (GreenSock, free "no charge" GSAP license) · Lenis 1.3 smooth scroll (MIT,
darkroom.engineering) · three.js 0.187 (MIT) · React Three Fiber 9 and drei 10 (MIT, Poimandres). The 3D time clock is
built in code from simple shapes in `components/three/ClockScene.tsx`; its still image is a render of that same scene.
Its studio lighting uses drei's `Environment`, `Lightformer` and `ContactShadows`. CustomEase (GSAP) makes the three house eases.

## Videos on the home page
The short clips in `public/clips/` are my own screen recordings of this app showing Maya's made-up week and story, plus the public labor data page. They are
recorded frame by frame with Playwright (`scripts/record-clips.mjs`) and encoded with ffmpeg (LGPL/GPL tool, not shipped).
No outside footage, images or music. The reference site I studied for motion ideas (juanmora.co) was inspiration only:
none of its code, images, videos, fonts or text is used.

## Fonts
Archivo Black and Archivo (SIL Open Font License, Omnibus-Type), both loaded through `next/font/google`.

## AI tools
- **In the app:** Claude (Anthropic), model `claude-opus-5-5`, reads photos of schedules and paystubs into fields.
  It does not decide any verdict; code does.
- **Building it:** Claude Code (Anthropic) wrote code under my direction, in several lanes (app, rule tables, data, story).
  I planned the idea, the design and the checks, and I test every feature before it ships.

## Made-up examples
"Maya, 15" and "Burger Place" are made up. No real teen, worker or employer appears in the app's sample data.

### Before-you-send notice (job 700, January 1, 2027)
Codex (OpenAI) wrote this part: the shared notice and draft-choice integration, local read marker, save-only facts, and related tests. No AI is called by this flow. Legal-source checks and sentence-level evidence are in [BEFORE-YOU-SEND-700.md](BEFORE-YOU-SEND-700.md). The prior `/pushed` protection and limits are reused verbatim.
