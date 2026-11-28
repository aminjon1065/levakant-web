# LEVAKANT RESIDENCE — website

Production site for the LEVAKANT RESIDENCE residential building (Levakant, Tajikistan),
ported from the approved design mockup and prepared for launch.

**Stack:** Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript (strict) ·
next-intl (`/ru`, `/tg`, `/en`) · zustand · three.js · zod · Vitest · Playwright + axe-core.

## Run

```bash
pnpm install
cp .env.example .env.local   # fill in only what the owner has confirmed
pnpm dev                     # http://localhost:3000 → /ru
pnpm build && pnpm start
```

## Check

```bash
pnpm check          # lint + typecheck + unit tests (prices, filters, sun, translations, leads API,
                    # 3D model budget, link-preview cards and the sun in the apartments up to date)
pnpm test:e2e       # Playwright at 1440 / 834 / 390: scenarios, 3D, languages, axe WCAG A/AA, content rules;
                    # no sideways overflow or errors at 360 / 768 / 1024 / 1280
```

Visual parity with the approved mockup (every section, 3D canvases masked; photos compared with a softer threshold
because the site serves resized AVIF/WebP; sections changed on purpose are listed in `tests/visual/parity.spec.ts`
with the height change each may have):

```bash
(cd ../levakant-export/levakant-site && python3 -m http.server 4173) &
MOCKUP_URL=http://127.0.0.1:4173/ pnpm test:visual
```

Reuse an installed Chromium: `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chrome`; test a running server: `BASE_URL=…`.
CI (`.github/workflows/ci.yml`) runs `check`, `build` and the e2e suite.

## Owner data and content rules

Nothing is invented. Everything the owner must confirm comes from environment variables (`.env.example`):

| What | Variables | Not set → |
|---|---|---|
| Phone, WhatsApp, Telegram, e-mail, socials, office, hours | `CONTACT_*` | the line / button is not shown |
| Map links (2GIS, Google) | `MAP_2GIS_URL`, `MAP_GOOGLE_URL` | links hidden (plot coordinates not confirmed) |
| Documents (PDF) | `DOC_*_URL` | status «Ожидается» instead of «PDF» |
| Privacy policy | `PRIVACY_POLICY_URL` | consent text without a link; the form does not accept enquiries |
| Developer's address to buyers | `DEVELOPER_QUOTE_APPROVED=1` | hidden (draft) |
| Developer's legal entity (name, registration) | `DEVELOPER_LEGAL_{RU,TG,EN}` | line hidden |
| Construction photo channel | `CONSTRUCTION_CHANNEL_URL` | line hidden |
| Indexing | `SITE_INDEXABLE=1` (the build fails unless `NEXT_PUBLIC_SITE_URL` is a real https domain) | `noindex` + `robots.txt` disallow |
| Analytics | `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_YM_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | no tracker loaded; `track()` calls are no-ops |

Public values are applied at **build** time (pages are prerendered) — rebuild after changing them.

Prices, payment terms and dates (`src/content/pricing.ts`) are the mockup's figures, confirmed by the owner as the real
offer, so `isDemo` is `false`. Setting it back to `true` restores the designers' «ДЕМО» marks and the demo disclaimers.

## Enquiries

`POST /api/leads` (`src/app/api/leads/route.ts`): same-origin check, zod validation, honeypot, 5 requests / 10 min per
IP (the address the edge appends — the rightmost `X-Forwarded-For` entry) and 60 / 10 min in total, delivery to a
Telegram chat (`LEADS_TELEGRAM_BOT_TOKEN`, `LEADS_TELEGRAM_CHAT_ID`) and/or a webhook (`LEADS_WEBHOOK_URL`,
`LEADS_WEBHOOK_SECRET`). These are read at request time. The form shows success **only** after a channel confirms
delivery; without a channel and a privacy policy it says it is not connected and keeps what was typed. No personal
data is logged.

Security headers (`next.config.ts`): CSP in production (`'self'` plus the configured analytics hosts), `nosniff`,
`Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, HSTS on an https site URL. The rate limiter is in memory:
one Node process; behind several instances move it to Redis or the edge.

## Shareable state

`/<locale>/a/<layout id>` is the share page of a layout — the link the "Поделиться" button gives. It carries its own
preview: title and description in that language and a picture, `public/og/<locale>/apt-<id>.jpg`, that says the
same on a card — layout, area, floors, price, monthly payment, the plan. The cards are drawn in the site's fonts by
`pnpm og` (Playwright's Chromium); a unit test fails when a price, a plan or the wording changed and they were not
redrawn. The page takes the visitor to `?apt=<layout id>#apartments`, which opens the catalogue on that
layout. The share pages are `noindex` with the canonical on the main page.

Favourites, the calculation, the calculator settings and the typed enquiry form are kept in `sessionStorage`
(`lv-state`, this tab only; the contact fields are cleared once an enquiry is delivered), so a reload and the language
switch — a full page load — lose nothing; the switch also keeps the selected layout and the reading position.

## Page behaviour

- **Phones and tablets:** the top bar leaves on the way down the page and returns on the first scroll up; the bottom
  bar («Цены · Заявка») leaves while a 3D stage, a plan or the enquiry form holds the middle of the screen
  (`QuietChrome.tsx`). Keyboard focus brings either back.
- **In-page links:** a section close by is reached with a smooth scroll, one across the page with a short dissolve
  (View Transitions; `AnchorGlide.tsx`). The navigation stays the browser's own; reduced motion gets the plain jump.
- **Method notes** (where the model comes from, how the sun is calculated, what the 3D apartment leaves out) are one
  quiet line until opened (`Method.tsx`).

## 3D

The engine (`src/engine/`) and the GLB model load only when a 3D section is ~1.5 screens away (separate ~170 KB gzip
chunk + the model: 1.07 MB on disk, about 0.45 MB in transit). The model is packed with `EXT_meshopt_compression` by
`pnpm model` from `tools/model/levakant-model.src.glb` (3.1 MB); names, materials and geometry are unchanged, and a
unit test keeps the size budget. It is decoded in plain JavaScript, in short slices (`src/engine/meshopt.ts`): the
usual WebAssembly decoder would need `'wasm-unsafe-eval'` in the CSP — see `src/engine/vendor/README.md`.

The model is shown as an architect's maquette: the building keeps the façade colours of the design, the site and the
surroundings are a quiet table — dark for the explorer, paper-light for the sun study (`THEMES` in `engine.ts`). On
the paper table a surface keeps its own tone at any hour and the sun's shadow is laid over it, the way a sun diagram
is drawn; the page colour behind the table is exact (the tone curve is inverted for it). The still frames shown
without live 3D (`public/assets/sun_*.webp`) are taken from the same scene by `pnpm stills`. A status chip tells the truth: loading, failed (static scheme
shown), or off — no WebGL2, `prefers-reduced-motion`, ≤2 GB memory or Save-Data — with an opt-in button. Modest
devices and software WebGL get a lighter render (no bloom, lower resolution and shadow map); the full render is
multisampled. `?3d=1` / `?3d=0` force either mode. State changes reach the engine
right after the next paint, so the clicked control responds first. Keyboard: focus the model (Tab) and use the arrow keys
to rotate / tilt — the live 3D building, the CSS models and the sun scene; `+` / `−` zoom the building. Touch: one
finger turns the model, two tilt and zoom it (a one-finger vertical swipe scrolls the page). The floor rail is also a
slider — hold the mouse button and run along it.

**A day in the apartment.** With a floor opened and an apartment chosen, “Один день в квартире” brings the camera
down to its cutaway and hands the light to a date and a time slider (`rigDay` in `engine.ts`, `src/lib/day.ts`).
The floors above — lifted out of the picture — return to where they really stand for the shadow pass only, the
window glass stops throwing a shadow, and the shadow map closes in on the one floor: the patches on the apartment's
floor are what the real sun sends through the window openings of the model. Everything else dissolves into the page.
The hours and square metres next to the picture are not read off the screen: `pnpm sunrooms`
(`tools/sun-apartments.mjs`) casts rays on the same model for every apartment position, three dates, every ten
minutes, and writes `src/content/apt-sun.json` (a separate chunk, fetched when the first cutaway opens). It counts the
floor of the rooms only — not the balcony — and says what it leaves out (furniture, curtains, neighbours) in the note
next to the numbers. A unit test fails while that file is older than the model or the plan zones. The layout card
links straight into this mode (“Один день в этой квартире”) when live 3D is available.

## Performance notes

Hero render: AVIF/WebP variants (`pnpm images` → `public/assets/r/`) with a matching preload; photos through
`next/image`; technical plans lazy at full resolution with intrinsic sizes (they zoom to 220 %); sections below the
hero use `content-visibility: auto`; decorative backgrounds of far sections wait for `near`; the 3D chunk is lazy.
Production should sit behind an HTTP/2 + brotli edge (Caddy) — measured LCP is ~0.6 s better than plain `next start`.

## Layout

| Path | What |
|---|---|
| `src/app/[locale]/` | root layout (fonts, CSS, metadata) and the one-page site; `src/app/api/leads` |
| `src/components/sections/` | one component per mockup section |
| `src/lib/` | page logic (`store`, `pricing`, `catalog`, `explorer`, `day`, `sun`, …), `building` (floor levels, plan registration), `config` (owner data), lead schema/delivery |
| `src/engine/` | 3D engine, lazy mount, capability check, model decoder (`vendor/` — third-party code as published) |
| `src/styles/` | mockup CSS verbatim in layer order (`main → v4 … v8`) + `70-launch.css` (launch additions) + `80-refine.css` (post-audit changes that alter the mockup's look on purpose) |
| `docs/` | audit (`audit-2026-11-28.md`), launch checklist of owner data, glossary and proofreading sheet for TJ / EN |
| `src/content/` | project data (`levakant-data.json` → `data.{ru,tg,en}.json`), pricing, image sizes |
| `messages/` | UI strings (ICU); `tools/i18n/` — dictionary, `pnpm data:build`, `pnpm i18n:fill` |
| `tools/images.mjs` | derived images (hero variants, social preview, size manifest) |
| `tools/og.mjs`, `tools/model.mjs`, `tools/sun-stills.mjs` | link-preview cards, the packed 3D model, still frames of the sun study (`pnpm og` / `model` / `stills`) |
| `tools/sun-apartments.mjs`, `tools/sun-cast.mjs` | direct sun on the floor of every apartment, ray-cast on the model (`pnpm sunrooms` → `src/content/apt-sun.json`; `--debug <dir>` draws a map per apartment) |

TJ and EN texts are drafts and need proofreading by native speakers.
