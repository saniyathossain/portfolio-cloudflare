# 77 — Configurable limits, temporary bans, cleanup

## Context
Owner asked for stronger, configurable rate limiting and DDoS protection, and for plain names, early returns and no
duplicated code in the Worker and the browser code. Gaps found by reading the code:

| Gap | Effect |
|---|---|
| Only the API had limits; every asset request ran the Worker (`run_worker_first = true`) | A flood of image requests could use up the free plan's 100,000 Worker requests a day and take the site down |
| IPv6 clients were counted by full address | One subscriber owns a /64, so changing the last groups avoided every limit |
| `/api/vitals` and `/api/csp-report` counted in KV | 1,000 cheap requests used up the daily KV writes and broke contact storage |
| `RATE_LIMITER`, when bound, replaced the JSON rule | The contact rule (3 per 10 min) got looser |
| `?preview=` in maintenance mode was not logged or limited | The admin token could be guessed there |
| Every refusal was logged | A flood also flooded the logs |

## Layers
1. **Cloudflare edge** (dashboard, checklist in doc 57). The only layer that stops a large flood before it costs quota.
2. **Static files without the Worker.** `run_worker_first` excludes `/_astro/`, `/assets/{css,fonts,img,js}/`. Those requests
   are free and unlimited. Headers come from `public/_headers`; `assetHeaders.test.ts` keeps it equal to `headers.ts`.
3. **`TrafficGate`**, first in `WorkerApplication`: banned client or more than `rateLimits.site` / `rateLimits.api` gives a bare
   429 with `Retry-After`. Logged once per window.
4. **`AbuseShield`**: security events add strikes (`abuseProtection.strikes`); `strikeLimit` strikes within the window ban the
   client. Each further ban is twice as long, up to `maxBanSeconds`. Logged once as `client_banned`.
5. **Per-endpoint rules** as before (contact, admin login, CSP reports, vitals).

`csp_violation` has no weight on purpose: browser extensions cause it for normal visitors.

## Settings
Defaults in `src/content/security.json`. Worker variables override them without a code change:

| Variable | Default | Meaning |
|---|---|---|
| `RATE_LIMIT_SITE_LIMIT` / `_WINDOW_SECONDS` | 300 / 60 | Pages and data, per client |
| `RATE_LIMIT_API_LIMIT` / `_WINDOW_SECONDS` | 60 / 60 | All of `/api/*`, on top of the endpoint rules |
| `ABUSE_PROTECTION` | on | Temporary bans on or off |
| `ABUSE_STRIKE_LIMIT` / `ABUSE_STRIKE_WINDOW_SECONDS` | 10 / 300 | Strikes that cause a ban |
| `ABUSE_BAN_SECONDS` / `ABUSE_MAX_BAN_SECONDS` | 900 / 86400 | First and longest ban |

Each rule has a `store`: `memory` (this isolate, free) or `shared` (also KV and `RATE_LIMITER`; contact and admin login only).
A shared counter stops writing to KV once the client is over the limit.

## Limits of this design
- Site, API and ban counters live in isolate memory. Cloudflare runs many isolates and restarts them, so a distributed
  attack is counted in parts and a ban can end early. KV would fix that but has too few free writes.
- A 429 from the Worker still counts as a Worker request. Layer 1 has to stop large floods.
- Visitors behind one shared IPv4 address (office, mobile carrier) share a counter; hence 300 page requests a minute.

## Remembered 404
`_headers` also applies to 404 answers, so a missing chunk is cached for a year by that browser. File names carry a hash or
`?v=`, so this only matters around a deploy. `islandRecovery.ts` now replaces the remembered answer before it reloads the page.
Tested with a proxy that answered one chunk with a cached 404: one reload, the island started.

## Cleanup
- Split: `HeroCards`, `SkillsFlat`, `ContactModal` into hooks and views; `aurora.ts` and `liquid-hero.ts` into classes.
- One spring (`src/lib/browser/spring.ts`), one `IconSlot`, one `classNames`, one `environmentText`.
- Lint holds the line: names of 3+ characters (`id`, `ip`, `os`, `to`, `on` allowed), nesting depth 2, no `else` after `return`,
  functions up to 80 lines.
- Types: `SecurityEventName` enum for every security record, and the strike table accepts only those names (a misspelt one used
  to mean "no strikes" without a warning). Contact payload errors moved into `ApiErrorCode`, alert steps into `FadePhase`. Lint
  requires generics named `TValue`, not `T`.
- `KvContactSubmissionRepository` checks a stored entry before trusting it: one that held `null` made the owner's list fail.
- Preact, its hooks and the shared island parts travel in one chunk: 13 preloaded modules, before 15.
- Medium posts show a read time: the feed has none, so `fetch-articles.ts` counts the words of the full text it carries
  (265 a minute, `scripts/lib/read-time.ts`).

**YAML instead of JSON: no.** The JSON is read at build time and bundled, so the format does not affect page speed. YAML would
add a parser dependency and lose the native import.
