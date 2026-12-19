# First Job Guard (Cosmo Hacks) — rules every jg job follows (planner, Dec 19 2026)
1. READ FIRST: ~/Hackathons/CLAUDE.md · "Cosmo Hacks"/docs/PLAN.md · this file · _coord/BOARD.md · _coord/CONTROL.md ·
   ~/Hackathons/_coord/winner-study/LEDGER.md ("Do this every build") + cosmohacks.md.
2. HEADLESS: nobody answers. Questions go on BOARD + your handoff; take the safest undoable choice. Never send email/messages, never
   submit a government form, never spend past CAP, never `rm` (move to _coord/_to_delete/), never pkill/killall (stop servers by port).
3. After EVERY numbered step: read CONTROL.md (PAUSE → commit, PROGRESS line, stop), commit + push if in a repo, add a line to
   ~/Hackathons/_coord/handoffs/<date>--cosmo--<lane>--<job>.PROGRESS.md ("step N done · <sha> · next: …").
4. Own only your folders: jg1 = "Cosmo Hacks" repo + _worktrees/cosmo--* + _data/cosmo/design/; jg2 = _data/cosmo/rules/;
   jg3 = _data/cosmo/data/; jg4 = _data/cosmo/story/. Read others, never write them.
5. LAW HONESTY: this is information, not legal advice. Every rule = official source URL (eCFR, dol.gov, state labor agency) + short quote
   + date read. Never invent a law, number, case or source; if you can't trace it to a page you opened, drop it. Unsure → "can't tell".
   Use "may break the rule", never "your boss broke the law". The person decides and sends everything themselves.
6. PRIVACY: photos are read and thrown away (never stored); profile + shifts stay on the device (localStorage/IndexedDB). Tests and demos
   use MADE-UP teens and made-up employers only. Public enforcement data names employers as DOL published them; no individuals.
7. UI: phone-first 375px, readable at 1440, plain 6th-grade words, English + Spanish, bold confident first screen, NO thin gray hairline
   borders, axe 0 serious/critical, keyboard works.
8. AI: Claude via ANTHROPIC_API_KEY in .env.local only (model per the claude-api skill; read it before writing AI code). AI only reads
   photos/text into a zod schema; code decides every verdict. Cache AI results in tests; live calls only in a smoke test with PAID-API LOCK.
9. Gate before merging a lane into `next`: typecheck → vitest → next build → Playwright + axe on your port → one fresh-subagent
   self-review of the diff → merge → push. next → main only by the planner or a job that says so.
10. NO VERCEL PRODUCTION DEPLOYS unless the job says so. Check with `next build && next start` on your port.
11. CODEX IS OFF. Claude Code only. Read only what you need, short outputs (| tail -40), full test suite once at the end.
12. Credit every dataset, library and AI tool in docs/CREDITS.md (jg1) or your folder's CREDITS.md. Handoff
    ~/Hackathons/_coord/handoffs/YYYY-MM-DD-HHMM--cosmo--<lane>--<job>.md with honest PASS/FAIL/NOT RUN; BOARD row → Done.
13. ORIGINALITY: Cosmo checks commit history. New repo, new code only; never copy code from his other hackathon repos.
