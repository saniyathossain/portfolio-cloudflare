# 74 — Allo font, current brand icons, liquid lens, stable packages

## Context
Owner asked for: stable package updates; the font and liquid glass of the `lnd-gh-actions-checker` app across this whole site;
brand icons that match today's logos (Docker had changed); the global skills imported; git and docker ignore files in order.

## Changes
| Area | What | Where |
|---|---|---|
| Packages | Latest stable of everything. TypeScript stays on 6.0.3: `typescript-eslint` and `@astrojs/check` do not accept 7 yet | `package.json` |
| Font | Inter and Geist replaced by **Allo** (text, variable 400-700, 38 KB) and **Allo Title** (600, 13 KB) for h1, h2 and the menu overlay. Geist Mono stays for the outage page's console lines. All SIL OFL 1.1, licence files beside the fonts | `styles.css`, `critical.css`, `error-page.css`, `earlyHints.ts`, `setup-fonts.sh` |
| Icons | Docker, Express, Kibana, MySQL, SQL Server, Vue, webpack, Firebase, Jira | `public/assets/img/brands/`, Docker colour in `brands.json` |
| Lens | Below | `src/client/lib/motion/lens.ts`, "Liquid lens" in `styles.css` |
| Bug fix | `body.scroll-lock` was one screen tall, so a dialog opened further down hid the page behind it | `styles.css` |
| Skills | 40 global skills with a GitHub source pinned; existing pins untouched | `skills-lock.json` |
| Ignore files | `.dockerignore` added; skill output folders ignored | `.dockerignore`, `.gitignore` |

## The lens
- An SVG displacement map used as a `backdrop-filter` bends what lies behind the rim and splits its colours slightly.
  Surfaces: the header tab lens, the Editorial tab lens, the contact dialog. The tab lens now floats above the icons.
- Not on the header bar or on scrolling cards: they would be bent again on every frame of a scroll.
- Only Chromium on a desktop with 4+ cores gets it (`html.lens`). Safari, Firefox and phones keep the frosted glass plus the
  new light rim. Off for reduced transparency and for more contrast.
- The WebGL lens kit of the other app was not taken: about 340 KB of React source, against this site's PageSpeed rule.
- Inside the translucent header a lens sees only the header's own pixels, so the filter works on a solid base colour.
  Without it the lens turned grey and icons showed twice.

## The glass material
Second pass for a more refined glass. The tokens and what uses them are in `docs/design.md`.

**Header blur fixed.** `headerIn` ran with `both`, and the kept opacity animation made the header its own backdrop, so its
glass never blurred the page: icons showed sharp under the menu. It now uses `backwards`. The blur the header was designed
with is therefore really painted during a scroll.

## Font requests
Two preloaded files (51 KB) replace one (48 KB). This is one more same-origin request, a deliberate exception to "no new
network requests": the title cut carries the rounded look of the headings.

## Verification
- Typecheck, lint, 154 tests and the production build pass.
- Viewed in the browser pane at 1211 and 390 px; no sideways overflow at 360, 768 and 1440 px; no console errors.
- Not run: Lighthouse, Safari and Firefox, and the old-against-new behaviour comparison.

## Open
- Gemini, OpenAI and Elasticsearch keep their marks: no newer free-licence version was found in the sets checked.
- Skills without a GitHub source (the security-testing set, `graphify`, `nudge`) cannot be pinned and stay global only.
