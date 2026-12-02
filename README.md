# LEVAKANT RESIDENCE — website

Production site for the LEVAKANT RESIDENCE residential building (Levakant, Tajikistan): one page at night. The
first screen is the house at dusk, and the house is the menu — a floor, an apartment on it, its furnished model, its
rooms, with the camera moving by itself; below it, one thought per screen.

**Stack:** Next.js 16 (App Router, Turbopack, Cache Components) · React 19 · TypeScript (strict) ·
next-intl (`/ru`, `/tg`, `/en`) · zustand · zod · Vitest · Playwright + axe-core.

## Run

```bash
pnpm install
cp .env.example .env.local   # fill in only what the owner has confirmed
pnpm dev                     # http://localhost:3000 → /ru
pnpm build && pnpm start
```

## Check

```bash
pnpm check          # lint + typecheck + unit tests (prices, sun, translations, leads API, the tours' files,
                    # link-preview cards and the sun in the apartments up to date)
pnpm test:e2e       # Playwright at 1440 / 834 / 390: the page, languages, axe WCAG A/AA, content rules, the way
                    # into the house, layouts and price, the enquiry; nothing sideways at 360 / 768 / 1024 / 1280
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

## The page

The first screen is the house, and the house is the menu; below it the page goes on in eight sections, each with one
thing to say (`src/components/page`, styles in `src/styles/site.css`, class names prefixed `nx-`): four figures,
the layouts, the price, the house in pictures, who builds it and on what papers, the place, the retail levels, the
enquiry. The page is night — the colour of the evening sky behind the house, warm light for the words, one accent of
gold. Its logic — prices, the calculator, the pick, the enquiry — is in `src/lib` and has no markup in it.

- **The pick for a family** (`NxFit.tsx`, logic in `src/lib/fit.ts`): three answers — who will live there, the
  monthly payment, what matters most — leave two or three of the eighteen layouts, each with its reasons taken from
  the data (its bedroom, its payment, its sun as counted on the model). It is a pick among layouts, not among free
  apartments, and says so. `?fit=kid.12000.sun` carries the answers, so a shortlist can be sent to the family; the
  payments offered follow the price list.
- **Motion.** Everything eases the same way (`--ez`); sections come up into view where the browser can tie that to
  the scroll itself (`animation-timeline: view()`), and simply stand there where it cannot. In-page links to a
  near section scroll, to a far one dissolve (`AnchorGlide.tsx`).
- **Top bar.** Over the first screen it is only words on the picture; further down — a strip of the page's night
  that leaves on the way down and returns at the first move up.
- **Phone.** Rows of plans and pictures are pulled sideways; the page itself never scrolls sideways (a test holds
  that).

## The way into the house

Made after the owner's reference: the camera moves, the visitor only chooses; nothing is turned by hand.

| Step | On screen | From |
|---|---|---|
| The house | The evening front of the house fills the screen. A floor lights up under the pointer and shows what stands on it: how many apartments, their areas, the price "from" | The project's own front render, widened with sky and town; the numbers are the project data |
| A floor | Its plan in light ink on night; every apartment carries its area and is chosen on the plan | The floor's drawing and the apartment zones |
| An apartment | Its furnished cutaway model, and a panel: area, floors, side, the price on this floor, instalments, the rooms | A visualisation made from the layout's own plan |
| A room | A film of the camera flying from the model into the room, then the room full screen, with the other rooms a tab away | Visualisations made from the model and the plan |

- **All eighteen layouts** have a model and two to four rooms (`TOURS` in `src/lib/tour.ts`, files in
  `public/tour/<layout>/`, 40 MB in all). Two pairs of layouts are drawn alike and share their pictures. Every
  layout has one film, into its first room; the other rooms open with a zoom toward their mark on the model.
- **What is real and what is an example.** Walls, doors and windows are the plan's; furniture, finishes and the
  view from the windows are an example, and the apartment and room screens say so («Визуализация. Мебель и отделка
  показаны как пример»). In a one-room apartment the plan furnishes the room as a bedroom; it keeps the name the
  data gives it.
- **The place is the address:** `?f=5&z=8&r=1` (floor, apartment on its plan, room) opens it directly; whatever
  else the address carries stays. Esc is one step back.
- **The stage and the page.** On the house the page scrolls on as usual. Deeper in, the stage is the whole screen
  and the page stands still behind it; a link to a section (the menu, "Получить расчёт") leaves the house and goes
  there. "Получить расчёт" puts the apartment into the enquiry and into the calculator at the price of the floor
  it was looked at on. From the catalogue, "Заглянуть внутрь" opens a layout in the house.
- **Without a pointer:** the first tap shows a floor's card (or names an apartment), its button opens; on a tall
  screen the floor's plan stands on end. **Without motion** (`prefers-reduced-motion`) scenes change at once;
  with Save-Data too, no film is fetched.
- Code: `src/components/tour/Tour.tsx`, `src/lib/tour.ts` (floors, prices, geometry — from the project data),
  `src/styles/tour.css`.

**The pictures.** Each layout's model was generated from its cleaned plan, each room from the model and the plan,
each film from the model to the room (Higgsfield; the ids of the generations are in `tools/tour-sources.json`).
`node tools/tour-assets.mjs <dir with the originals>` builds what the site serves — AVIF in two widths and a WebP
fallback for a picture, a 1600×900 H.264 without sound for a film — and prints where each model stands on its
picture (`fit` in `TOURS`: the model, not the night around it, is set to fill the view). A new tour is an entry
in `TOURS` plus its files; a unit test checks that every layout has one and that the files are there.

## The sun in the apartments

The pick for a family gives a layout its hours of sun. They are counted, not estimated: `pnpm sunrooms`
(`tools/sun-apartments.mjs`, ray casting in `tools/sun-cast.mjs`) reads the building's model
(`tools/model/levakant-model.src.glb`, the Archicad export) and, for every apartment position on the typical floor,
the 9th floor and the mansard, follows three dates in ten-minute steps: a point of a room's floor is lit when a ray
toward the sun meets nothing of the building. The result is `src/content/apt-sun.json` (a separate chunk, fetched
when the pick is opened); a unit test fails while that file is older than the model or the plan zones. The tool
needs nothing but Node: it reads the model file directly.

## Performance notes

The first paint is the picture of the house (AVIF, preloaded by the page with the same candidates as its
`<picture>`; 97 KB at 1600 px). A model and its rooms are fetched when their apartment is opened; a film — while
the visitor looks at the model (about 1 MB each), and it is played only if it is already buffered. Photos go
through `next/image`; plans are plain images at full resolution. Two stylesheets: the page's, about 26 KB
(5.3 KB gzip) with the fonts' declarations — Cormorant Garamond and Manrope only, both hold the Tajik letters — and
the stage's, 13 KB (3.4 KB gzip).

The project data and the UI strings travel inside every page, so both hold only what the page reads: about 20 KB
of data (`pnpm data:build` leaves the rest in the source file) and 285 strings per language. The page itself is
about 111 KB of HTML (24 KB gzip).
Production should sit behind an HTTP/2 + brotli edge (Caddy).

## Layout

| Path | What |
|---|---|
| `src/app/[locale]/` | root layout (fonts, CSS, metadata) and the one-page site; `src/app/api/leads` |
| `src/components/page/` | the sections of the page (`Nx…`) |
| `src/components/tour/` | the first screen and the way into the house |
| `src/lib/` | page logic (`store`, `pricing`, `fit`, `tour`, `aptSun`, `sun`, …), `building` (floor levels, plan registration), `config` (owner data), lead schema/delivery |
| `src/styles/` | `00-fonts.css`, `site.css` (the page) and `tour.css` (the stage) — the whole look of the site |
| `docs/` | audit (`audit-2026-11-28.md`), launch checklist of owner data, glossary and proofreading sheet for TJ / EN |
| `src/content/` | project data (`levakant-data.json`, the full source → `data.{ru,tg,en}.json`, what the site reads), the sun table, pricing, image sizes |
| `messages/` | UI strings (ICU); `tools/i18n/` — dictionary, `pnpm data:build`, `pnpm i18n:fill` |
| `tools/images.mjs` | derived images: the site's link preview (from `tools/images/hero_photo.webp`) and the size manifest (`pnpm images`) |
| `tools/tour-assets.mjs`, `tools/tour-sources.json` | pictures and films of the apartment tours from their originals; where the originals came from |
| `tools/og.mjs` | link-preview cards of the layouts (`pnpm og`) |
| `tools/sun-apartments.mjs`, `tools/sun-cast.mjs`, `tools/model/` | direct sun on the floor of every apartment, ray-cast on the building's model (`pnpm sunrooms` → `src/content/apt-sun.json`; `--debug <dir>` draws a map per apartment) |

TJ and EN texts are drafts and need proofreading by native speakers.
