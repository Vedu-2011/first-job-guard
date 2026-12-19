# SETUP — Cosmo Hacks 2026 (First Job Guard)
Filled by jg1 (Dec 19 2026). WINS over the "Three lanes" section in ~/Hackathons/CLAUDE.md.

## Lanes
- jg1 = LEAD (Claude Code), works in the home folder ~/Hackathons/Cosmo Hacks, owns all shared files.
- jg2 = rules (scratch: ~/Hackathons/_data/cosmo/rules/) · jg3 = data (scratch: _data/cosmo/data/) · jg4 = story (_data/cosmo/story/).
- Code lanes later use `bash ~/Hackathons/_coord/new-lane.sh "Cosmo Hacks" <lane> <branch>` with ports 3071–3073.
- Codex is OFF. Claude Code only.

## Ports
- claude: 3070
- jg2: 3071
- jg3: 3072
- jg4: 3073

## Agent team
- Off by default (lead may use max 3 Sonnet teammates on separate folders, no dev servers, no shared files).

## Stack
- Next.js 16 (App Router) + TypeScript strict + Tailwind v4 + zod + vitest + Playwright + @axe-core/playwright.
- PWA (manifest + service worker). Claude vision via ANTHROPIC_API_KEY in .env.local only.
- Branches: main (planner merges) · next (integration). No Vercel production deploys unless a job says so.

## Plugins / skills / MCPs for this folder
- Turn ON: (none extra) · Turn OFF: (none)

## Special rules
- prompts/jg-rules.md (law honesty, privacy, made-up teens only, no "your boss broke the law", EN + ES).

## Merge gate changes
- typecheck → vitest → next build → Playwright + axe on your port → fresh-subagent self-review → merge into next → push.
  next → main only by the planner. No codex.
