# 76 — Stale-page recovery, 5W log lines, plain copy, security fixes

## Context
Owner's report: Experience rows did not open, with 404s on `/_astro/*.js` in the console. The tab held HTML from an older
build, and the new build had deleted the chunks it asked for. Any visitor with the page open during a deploy hits the same.
Also asked for a check of logs, copy, security, browser support and PageSpeed.

## Changes
| Area | Before | Now |
|---|---|---|
| Experience rows | A Preact island that only attached listeners; dead when its chunk was gone | Plain module started by `shell-effects.ts` (stable file name); buttons have `aria-controls` |
| Other islands | Stayed dead on a stale page | `islandRecovery.ts`: on `astro:hydration-error`, if the chunk answers 404, reload once per chunk. Offline: no reload |
| `boot.ts` | One missing bundle stopped the rest | Each group fails on its own and writes one line |
| Log format | JSON only | `LOG_FORMAT=json` (production, indexed by Workers Logs) or `pretty`: `[when] LEVEL who=… what=… where=… why=… ref=…`. The browser console uses the same `formatLogLine` |
| Contact form | Answered `ok` when neither KV nor mail took the message | 503 `undelivered` and an error log; the form shows the email address |
| Admin lockout | Failures counted in the rate-limit binding, but the lockout read KV or memory, so it never held | A refusal is written where `peek()` reads |
| Asset caching | A 404 under `/assets/` was cached for a year; `/_astro/` had no policy | 404 is `no-store`; `/_astro/` is immutable for a year |
| Message list | KV lists oldest first, so more than `limit` messages returned the oldest | Walks the pages and keeps the newest |
| Asset version | A change to `boot.ts` alone kept the old `?v=` | The boot source is part of the hash |
| Service worker | `/_astro/` not cached; a failed script got the home page's HTML | Precaches what the home page names; the HTML fallback is for navigations only; registers after `load` |
| PWA | Black theme colour and white status-bar text on a white page; portrait lock on tablets | White theme colour, default status bar, no lock |
| Hero below 1024px | A canvas sample turned the small text white on a light photo; the name stayed black | Copy is always dark and carries its own light pool. `heroContrast.ts` removed |
| Experience on phones | Justified text in a narrow column, a repeated icon per row | Left-aligned, full width |
| Touch | Controls of 20 to 41px; iOS zoomed on the search field | 44px targets on coarse pointers, 16px field |
| Section jumps | Landed past the heading on a phone: skipped sections have an estimated height | `settleOn` corrects the position once the page stops, unless the visitor scrolls |
| Safari | Bottom blur band ended in a hard line above the floating toolbar; Safari 17 and older could scroll sideways | Band for mouse only; `main` clips sideways |
| First paint | Header 7px taller until the full stylesheet came | Logo and tooltip rules added to `critical.css` |
| Highlighter | Marked "monolith" inside "monolithic" | Whole words only |
| Copy | Slogans, "we" next to "I", "led" where the CV says "contributed" | Facts from the CV in the first person, no slogans |

## Checks
`BASE=http://127.0.0.1:8787/ node scripts/resilience-check.ts`: rows open, a phone jump lands on its section, a page with a
missing chunk recovers, an offline reload works.

2026-12-25, local Worker:
- 163 tests, typecheck and lint clean. Resilience, behaviour, preflight, critical parity and flash checks pass. No sideways
  scroll from 320 to 2560px.
- Lighthouse 13.9.1: 100/100/100/100 in 3 mobile, 1 tablet and 2 desktop runs. LCP 1.2 to 1.3 s on mobile, 0.6 s on desktop.
  Measure with the machine idle: at load 30 to 80 the same page scored 70.
- iOS 27 Safari in the simulator: hero, `#experience` link, opening a row.
- Not checked: Firefox, a physical Android phone, an installed copy on iOS, and the live site (nothing is deployed).
