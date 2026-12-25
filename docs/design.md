# Design system

What the site looks like today and which rules hold it together. The code wins if the two disagree. The reasons behind each
rule are in `docs/aidlc/` (index: `00-overview.md`).

## Page
One light page in the macOS "Liquid Glass" manner, built on the Lumora template. Order: Home, About, create band, Services,
Experience, Skills, Statistics, Education, footer. Overlays: menu, contact dialog, tenure popovers. Lumora's project cards were
left out because the CV has no case studies to show.

Content comes from `public/assets/data/portfolio.json` and mirrors `docs/cv-modern-template.md`. Labels, colours and
thresholds come from `src/content/*.json`.

## Tokens
All of them are in the first `:root` of `styles.css`; the ones the first paint needs are repeated in `critical.css`.

| Group | Tokens | Rule |
|---|---|---|
| Colour | `--ink`, `--accent` (copper), `--primary` (azure), `--surface`, `--c-*` hues | `--tint` / `--tint-deep` change per section and per `[data-ci]` row. The nav lens and hero badge stay on `--accent` |
| Glass body | `--bar` (header, trays), `--pane` (cards), `--drop` (selected tab, glass button), `--frost-bg` (panels) | Denser as the surface grows |
| Glass edge | `--gleams`, `--rim-light` | One edge per element: never a border and an inset ring together |
| Shadow | `--glass-shadow*`, `--bar-float`, `--thumb` | Neutral layers, offset downwards |
| Corners | `--radius-card`, `--radius-card-sm`, `--radius-control`, `--radius-pill` | Inner corner = outer corner minus the gap. Card radii are squircles, 1.5 times larger where the browser draws them (`--smooth`) |
| Motion | `--ease-glass` (default), `--ease-smooth` (drawers), `--ease-liquid` (small overshoot on hover) | Opening and closing share one transition |
| Type | `--font-sans` Allo, `--font-title` Allo Title for h1, h2 and the menu, `--font-mono` Geist Mono on the outage page | Fallback faces are metric-matched, so nothing reflows |
| Space | `--sec-gap`, `--sec-title-gap`, `--sec-head-gap`, `--sec-bleed` | Change section rhythm only here (doc 56) |

## Glass rules
- `backdrop-filter` only on small or fixed surfaces: header, clock, Editorial tray and search, dialog. Cards and panels scroll with the page and use
  `--frost-bg` or `--pane`, because a live blur repaints on every scroll frame.
- The header blur is the same at rest and scrolled: `backdrop-filter` cannot animate, so a difference would pop.
- The bending lens (`lens.ts`) runs only in Chromium on a desktop. Other browsers get frosted glass and the light rim.
- `prefers-reduced-transparency` and `prefers-contrast: more` turn glass into solid white; the latter adds an outline.

## Components
| Component | Note |
|---|---|
| Tab lens (`tabLens.ts`) | One spring mover for the header nav and the Editorial filter. Each side of the lens is its own spring, so it stretches as it travels and can turn around half way |
| Icon tiles (`.icon-chip`, `.service-row__icon`, `.exp-row__icon`, `.point-chip`) | Tinted gradient with a diagonal gloss. The owner rejected neutral glass tiles |
| `.brand-pill` | Stack and AI tool tags; the label opens on hover |
| `.partner-orb` | Fixed size with a tooltip, so hovering one never moves the others |
| `.hero-card` | Folds to its badge on fine pointers and opens by `clip-path`; always open on touch. Its gotchas are in doc 23, revisions 6-9 |
| Outage page | One template for 404, 500, 502, 503 and offline, driven by `src/content/errors.json` |

## Motion rules
- Animate `transform` and `opacity`. Height animates only in one panel at a time.
- `.blur-reveal` cross-fades a blurred copy. Animating `filter` is slow in Safari (doc 37).
- `[data-reveal].is-visible` sets its own transition at (0,2,0); a component on the same element needs a stronger selector.
- `tilt()` writes `transform` inline. Drive any other state of that element through another property or a child.
- Hover effects sit behind `(hover: hover) and (pointer: fine)`; without hover the open state shows.
- Reduced motion keeps every end state and drops the movement.

## Checks
360, 768, 1024 and 1440 px, keyboard focus, reduced motion, no sideways scroll, no new network request.
