# Saniyat Hossain — Portfolio

**Live site:** [https://saniyat.com](https://saniyat.com)

Portfolio of Mohammad Saniyat Hossain — Staff Software Engineer. A static **Astro 7 + TypeScript** site in a macOS Tahoe
"Liquid Glass" design, with a few **Preact islands**, served by a **Cloudflare Worker** that adds security headers, rate
limits, the contact API and structured security logging. Content comes from one JSON file.

## Tech stack

| Layer | Technology |
|-------|------------|
| Pages | Astro 7 (static output), TypeScript 6 (strict), Zod 4 |
| Islands | Preact 11 and nanostores (`src/islands`) |
| Browser code | TypeScript in `src/client`, bundled by esbuild |
| Styles | `styles.css` design system and precompiled Tailwind v4 utilities |
| Hosting | Cloudflare Workers and Static Assets |
| Checks | ESLint, Prettier, Vitest, puppeteer-core scripts, Lighthouse |

## Project structure

```
public/            static files: css, portfolio.json, fonts, images
src/
  pages/ components/ islands/   Astro pages and sections, Preact islands
  client/                       browser runtime (entries + lib/)
  content/ schemas/ enums/ types/   JSON data, Zod schemas, enums, DTOs
  lib/ repositories/ services/ bootstrap/   shared logic and the content service
  worker/                       request pipeline, controllers, security, logging, database
tests/             Vitest: unit and worker
scripts/           build steps and measurement tools
docs/              design.md (current design), aidlc/ (history, index in 00-overview.md)
```

## Getting started

```bash
nvm use            # Node 26.13.1
npm ci
npm run build      # legacy asset pipeline (Tailwind, fonts, images, head sync, minify) + astro build → dist/
npm run dev        # astro dev
npx wrangler dev   # run the real Worker locally (headers, API, rate limits) on :8787
```

### Checks

```bash
npm run lint && npm run typecheck && npm test
```

Parity / performance tools (run against a built `dist/` served by `node scripts/serve-static.ts dist 8803`):
`scripts/behavior-check.ts`, `scripts/dom-diff.ts`, `scripts/fouc-check.ts`, `scripts/measure-gaps.ts`,
`scripts/responsive-check.ts`, `scripts/lh-matrix.sh 3 prod=https://saniyat.com/ new=http://127.0.0.1:8803/`.

## Deploy

```bash
./deploy.sh        # npm run build → preflight-check → wrangler deploy
```

Attach `saniyat.com` and `www.saniyat.com` under Workers → Settings → Domains & Routes. Runbook:
`docs/aidlc/08-cloudflare-deploy.md`. Never deploy, push or merge without the owner's say-so (`docs/aidlc/48`).

## Editing content

Single source of truth: `public/assets/data/portfolio.json` (validated by `src/schemas/portfolioSchema.ts`). CV truth is
`docs/cv-modern-template.md` — do not invent employers, dates or titles. UI labels, brand/colour tables and error copy
live in `src/content/*.json`. After editing `site`/`profile`, run `node scripts/sync-head.ts` (it owns the content between
the `SYNC:HEAD` / `SYNC:H1` markers in `index.html`).

## Editing styles

| Task | File |
|------|------|
| Design tokens, components, motion | `public/assets/css/styles.css` (+ `critical.css` for first-paint tokens — keep `--sec-*` in sync) |
| Tailwind utilities | `tailwind.input.css` → `./build-css.sh` (generated `tailwind.css` is gitignored) |
| Section spacing | one rule: `--sec-gap`, `--sec-title-gap`, `--sec-head-gap`, `--sec-bleed` (doc 56) |

Rules: no inline `style=""`, light-only theme, every animation gated by `prefers-reduced-motion`, verify at 360 / 768 /
1024 / 1440.

## Request path

`src/index.ts` hands every request to `WorkerApplication`: request guard, maintenance gate, API (`/api/contact`, `/api/csp-report`,
`/api/vitals`), then static assets with security headers, cache rules and Early Hints. Every log line carries a request id.

## Security

Threat model, controls and the Cloudflare dashboard checklist: `docs/aidlc/57` and `58`. Script CSP is hash-based (`docs/aidlc/73`).
Limits and thresholds are in `src/content/security.json`. Renew `Expires` in `/.well-known/security.txt` every year.

Operations:

```bash
npx wrangler secret put ADMIN_TOKEN        # required to read submissions
npx wrangler secret put TURNSTILE_SECRET   # turns the CAPTCHA on
curl -H "Authorization: Bearer $ADMIN_TOKEN" https://saniyat.com/api/contact
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://saniyat.com/api/vitals?days=7"   # real-user Web Vitals summary (docs/aidlc/69)
npx wrangler tail --format json | grep '"channel":"security"'   # live security events
```

### Database
Storage goes through one ORM layer (Drizzle, SQLite dialect) behind repository interfaces: `src/worker/database` (connections, schema),
`src/worker/repositories` (contracts + `drizzle/` implementations). `src/content/database.json` lists connections; the `DB_CONNECTION` var picks one
(`d1`, or `null` to switch the database off). See `docs/aidlc/70-database-orm-repository-drivers.md`.

### Configuration (env vars)
Rate limits, request-size caps, retention, maintenance and logging are tunable without a code change. Copy `.dev.vars.example` to `.dev.vars`
for local work; in production set public values under `[vars]` in `wrangler.toml` (or the Dashboard) and secrets with `wrangler secret put`.
Every name, default and allowed range is listed in `docs/aidlc/66-env-configuration-and-worker-refactor.md` (names: `src/enums/EnvVar.ts`).
Invalid values are ignored and logged once as `invalid_env_config`.

## License

© Mohammad Saniyat Hossain. Proprietary, all rights reserved. The fonts keep their SIL Open Font License (`public/assets/fonts/OFL-*.txt`).
