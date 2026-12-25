---
name: portfolio
description: Extend, build, and deploy the Saniyat static portfolio (Astro, Preact islands, liquid glass, Cloudflare Workers). Use when editing sections, content, CSS, loader, pills/chips, or deployment.
---

# Portfolio site

`CLAUDE.md` holds the conventions, `docs/design.md` the design system, `docs/aidlc/00-overview.md` the history. Read the first two
before editing.

| To change | Edit |
|---|---|
| CV content | `public/assets/data/portfolio.json`; the truth is `docs/cv-modern-template.md`, never invent |
| Labels, brands, icons, limits | `src/content/*.json` with its schema in `src/schemas/` |
| A section | `src/components/sections/*.astro`, or its island in `src/islands/` |
| Browser effects | `src/client/` |
| Styles | `public/assets/css/styles.css`; repeat first-paint rules in `critical.css` |
| Worker | `src/worker/` |

After editing `site` or `profile`, run `node scripts/sync-head.ts`. Run `./build-css.sh` only for new Tailwind classes.

Before handing over: `npm run lint && npm run typecheck && npm test && npm run build`, then look at 360, 768, 1024 and 1440 px and
with reduced motion. Commit, push and deploy only when the owner says so.
