# 75 — Shared tab lens, one glass edge, concentric corners, fewer docs and comments

## Context
Owner's report: the Editorial tabs showed a double border and the lens felt stuck and slow. Also asked for fewer docs and
comments, less repeated code, and a pass over the glass and the corner radii.

## Changes
| Area | What | Where |
|---|---|---|
| Double border | The lens had a transparent border with a 1 px ring inside it; the tray, icons and counters had a border next to an inset highlight. Each now has one edge | `styles.css` |
| Lens motion | CSS transitions with separate timings for position and width restarted on every hover. One spring per side now moves the lens, keeps its speed when the target changes and never overshoots | `src/lib/browser/tabLens.ts`, used by the header nav and the Editorial tabs |
| Click delay | The tab waited 170 ms for the list to leave before it changed. It now reacts at once; the list leaves in 120 ms and enters sooner | `useEditorial.ts`, `ui.json` |
| Hover gaps | In the header, the lens returned to the active tab while the pointer crossed the gap between two tabs. It now returns only when the row is left | `tabLens.ts` |
| Corners | Inner corner = outer corner minus the gap (tray and tabs, stage and list, hero card). Every element on the card radii is a squircle | `styles.css`, `critical.css` |
| Accessibility | Solid surfaces for reduced transparency and more contrast; the later glass rules used to override them | `styles.css` |
| Repeated code | `onPortfolioReady`, `createSeenOnceObserver`, `openForLayout`; one open/close rule for the Experience panel | `src/client/lib/`, `scripts/lib/browser.ts` |
| Enums | `VitalRating`, `SwapDirection`, `AccordionAction` in place of string unions | `src/enums/` |
| CSS | The glass overrides of doc 74 folded into the base rules; dead rules removed | `styles.css`, `critical.css` |
| Comments and docs | Comments cut from about 2,790 lines to 1,330. README, `design.md`, the Cursor skill and rules rewritten short: they still described Alpine and `src/index.js`. Docs 00-73 left as history | |

No npm package was removed: each one is used.
