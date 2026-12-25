# AIDLC — Portfolio Rebuild Overview

This project rebuilds Saniyat Hossain's portfolio using the **Lumora** design template filled with **portfolio-v2**
content, deployed on **Cloudflare Workers** at **https://saniyat.com**.

Current stack and layout: `README.md`. Current design: `docs/design.md`. This folder is the history.

## Doc index (recent)
| Doc | Topic |
|-----|--------|
| 11 | Loader restore, watermark, subtitles, point chips |
| 12 | Hero eyebrow + partner strip (evolved → doc 15) |
| 14 | Partner tiles experiment, loader blur, beam CTA |
| **15** | **Agent context, gitignore, partner-pill revert** |
| **17** | **Aurora canvas + CSS fallback, layered parallax, Lumora hover-fill** (Lenis explored then removed — wheel-freeze; native scroll) |
| **18** | **Signature uplift: whisper aurora + sun-glare, faux-frost sweep, awe-motion, PageSpeed 100** |
| 24 | CV/data reconciliation, dependency + code-quality pass |
| 39 | Feature flags, maintenance mode, opt-in analytics |
| 43 | PageSpeed at the Cloudflare edge (`run_worker_first`, Early Hints, cache headers) |
| 48 | Code conventions: template literals, early returns, no nested loops |
| 50 | PageSpeed both ends, responsive, motion polish (plan; Alpine-specific parts superseded by 52 if migration proceeds) |
| **51** | **CV v9 sync, stack-focused copy (no years/figures), icon-only pills, local dev on :8787** |
| **52** | **Stack direction: package.json + TS now → Astro + React islands + shadcn (plan, free-tier fit)** |
| **53** | **Astro + TS + React islands port plan: exact parity, GA section tracking, sections registry, JSON vs SQLite verdict** |
| **54** | **Engineering standards: strict TS, DTOs/enums, Laravel-style structure, DRY/SOLID, security, 5W logging, lint, PWA/compat** |
| **55** | **Phase 4: React islands replace Alpine — plan, slice order, progress** |
| **56** | **Liquid layer v2 (press swell, modal backdrop), tighter section rhythm, onemorethink.dev review** |
| **57** | **Security hardening (request guard, rate limits, honeypot, origin check, header-injection fix, CSP reports, forensic security log) and Preact islands** |
| **58** | **Client profile forensics (browser/OS/device/hints/TLS in the security log), Laravel-style services + DTOs, Cloudflare production-readiness review** |
| **59** | **Unused-files audit: tier-1 removals, tier-2/3 plan** |
| **60** | **Browser runtime ported to TypeScript (`src/client`, esbuild bundles, sw.ts, boot.ts); build order and stamping changes** |
| **61** | **Phase 4 complete: Alpine removed, 8 Preact islands + delegated actions, `unsafe-eval` dropped from the CSP** |
| 62 | Code audit: package replacement, DRY, structure |
| 63 | Progressive edge blur, squircle corners, modal liquid glass |
| 64 | Bottom-sheet modal, conic rim, outage status well, CSS only in `.css` files |
| 65 | Data source comparison: JSON vs YAML vs SQLite (D1) |
| 66 | Environment configuration and Worker refactor |
| 67 | Cleanup: dead code, dead data, duplicates, stale files |
| 68 | Analytics / email / Turnstile configuration, PageSpeed findings, build hygiene |
| 69 | Real-user Web Vitals (RUM) |
| 70 | Database layer: ORM, repositories, connection drivers |
| 71 | Document compression regression and real CSS minification |
| 72 | Island chunk chain: why it is late and what changed |
| 73 | Strict hash-based CSP and the PageSpeed Insights triage |
| 74 | Allo font, current brand icons, liquid lens, stable packages |
| 75 | Shared tab lens, one glass edge, concentric corners, fewer docs and comments |
| 76 | Stale-page recovery, 5W log lines, plain copy, security fixes |
| 77 | Configurable limits, temporary bans, static files outside the Worker, cleanup |

## Conventions for new docs
- File name `NN-kebab-title.md`, H1 `# NN — Title`; next number = **78**. (20 and 21 are each used twice and 44 is
  unused — historical, leave as is; don't reuse numbers.)
- Sections: **Context** (why, what was measured) → **Decisions/Changes** (tables welcome) → **Verification** →
  open questions. Plans say so in the title (`…-plan.md`) and record status.
- **Hard rule (doc 48 rule 4):** no AI co-author trailer in commits/PRs; agents never commit without the owner's
  go-ahead and never push/merge/deploy unasked.
- Never fabricate CV content; cite file paths (`file:line`) for code claims.
