# Mehmooda Aftab — Decisions Log

> Last updated: 2026-11-07 (Phase C newsletter subscription — code complete)  
> **Rule:** Never treat an unapproved proposal as an approved decision.  
> Separate sections: **Approved** vs **Pending / proposed**.

---

## Approved decisions (backed by code and/or explicit delivery)

### Brand and visual (current baseline)

- Brand name: **Mehmooda Aftab** — luxury fashion & home textiles.
- Primary UI typeface: **Montserrat** (`next/font/google`).
- Approved logo artwork under `public/brand/` must be preserved when redesigning (do not replace casually).

### UI/UX Roadmap Phase 1 — brand palette & tokens (implemented 2026-11-06)

Approved base palette (centralized in `src/app/globals.css`):

| Token              | Hex       | Role                                                     |
| ------------------ | --------- | -------------------------------------------------------- |
| Deep Espresso      | `#30251F` | Primary dark / foreground / admin sidebar                |
| Champagne Beige    | `#E8DCC9` | Secondary / muted surfaces / cards                       |
| Warm Ivory         | `#F7F3ED` | Main page background                                     |
| Muted Antique Gold | `#A58A62` | Restrained **accent only** — not default small body text |

Derived (not replacing the four base colours):

- Muted text `#5C4E44` (espresso-tinted) for small/secondary copy.
- Form border/input `#8A7A66` for ≥3:1 UI boundary contrast on ivory/champagne.
- Focus ring `#8F7350` (darkened gold derivative) for ≥3:1 non-text focus contrast.

Implementation rules confirmed:

- No global Tailwind `stone-*` scale remapping.
- Colour-only class/token swaps on intended surfaces; no layout/header/footer/hero/reels redesign.
- Hero and reels sections left with pre-existing hex classes until later phases (hero addressed in Phase 3).

### UI/UX Roadmap Phase 3 — homepage hero carousel (implemented 2026-11-06)

- Full-bleed **background** carousel (not a side card/gallery). Preserve hero copy + CTAs + text fade-in; champagne “Editorial” side panel removed for full-bleed photography.
- Static assets only under `public/hero/`. Slide catalog (`hero-slides.ts`) separated from presentation so Phase **3.1** can swap data without rewriting the carousel UI.
- Three stakeholder pairs (`slide-01`…`slide-03` desktop + mobile WebP). Actual pixels: desktop **4608×3072**, mobile **3072×4608** (ideal crop 2560×1100 / 1080×1350 not supplied — covered via `object-fit: cover` + per-slide object-position).
- Autoplay exactly **3s**; single managed timer; pause on hover/focus; no autoplay under `prefers-reduced-motion`.
- No Admin Hero Management UI in Phase 3 (see 3.1).

### UI/UX Roadmap Phase 3.1 — admin homepage hero (approved 2026-11-06; 3.1A code landed)

Approved decisions:

- Dedicated `HomepageHeroSlide` model; `DRAFT` / `PUBLISHED` + `isEnabled`.
- Max **12 MB** per desktop or mobile image; max **8** slides.
- Permission `admin.homepage.manage`; SUPER_ADMIN via permission-catalog seed only; STAFF no default grant.
- Independent desktop/mobile upload/replace; both required to publish; object-position editable.
- Disabled/unpublished slides must not be publicly served.
- Demo import via unique `legacyKey`; keep `public/hero/` backup one release.
- Preserve `HeroCarousel` presentation; static fallback until DB-managed rows exist.
- Resolver: schema missing or zero rows → static; **any** managed row → database mode only (empty list + solid hero when all disabled/unpublished — never resurrect static demos). Unexpected DB errors rethrown.
- Demo import: idempotent `legacyKey`; dry-run default; apply requires actor; `--repair` opt-in overwrite; publish only after both slots succeed.
- **DB migrate / permission seed / demo import `--apply` require separate operator activation approval** (3.1C tooling landing does not authorize writes).

### Catalog and product lifecycle

- Categories: Luxury Prèt, Formals, Bridals, Mini-Me, Home.
- Fabric codes are exact identities; **Noor ≠ Nur**.
- New products are created as **`DRAFT`**.
- Public storefront exposes **`PUBLISHED`** products in active categories only.
- Lifecycle includes publish / unpublish / archive / restore (domain service).
- Pricing: **`FIXED`** (positive integer paisa, PKR) vs **`QUOTATION`** (`pricePaisa` null).
- Availability is **editorial** (`AVAILABLE` / `MADE_TO_ORDER`) — not a stock ledger.

### Image media

- Max **12** images per product.
- Max **15 MB per image file** (individual, not collective).
- Allowlist: **JPEG, PNG, WebP**; reject HEIC/SVG; validate content, not extension alone.
- Preserve private originals; generate **WebP + AVIF** with Sharp on upload.
- Public serve: published variants only; originals private / admin-gated.
- One image per upload request; Server Actions body sized for images (~16 MB).

### Authentication and security

- Auth.js JWT sessions + server-side session control store.
- Staff require active profile + MFA path for admin catalog access.
- Permission **`admin.catalog.manage`** gates catalog admin operations.
- Super Admin only via **bootstrap CLI** with dedicated secret — never default-seeded.
- Timing-safe secret compares and secure OTP/token generation where applicable (`AGENTS.md`).
- Fail-closed when verification secrets/config missing.
- Do not weaken CORS to wildcard in production.
- Never read/print live `.env` secrets in agent sessions.

### Admin Dashboard Phase 1 (completed 2026-11-06)

- Product/category/fabric forms: `preventDefault` + sync `FormData` (no React form-action reset pattern).
- Product slug: kebab-case from name until manually edited; server slug validation remains source of truth.
- Admin Logout: reuse existing `SignOutButton` / `signOutAction` in desktop sidebar + mobile drawer.
- No toast library in that phase.

### Scope boundaries (standing)

- No unrelated refactors or drive-by module rewrites.
- No migrations, seeds, or bootstrap without **explicit** approval.
- No new dependencies without approval.
- Checkout, payment, inventory quantity systems are **out of scope** until explicitly approved.
- Stop after the approved phase.

### Engineering process

- Root **`AGENTS.md`** is mandatory and must not be weakened.
- Agents must inspect code before changing it; explain WHAT/WHY/WHERE/HOW; obtain confirmation for mutating work.
- Claims of “done” require evidence (code and preferably tests/gates actually run).

---

## Pending / proposed (NOT approved for implementation until explicitly green-lit)

### Product video upload (architecture proposal — 2026-11-06)

Proposed (awaiting decisions + approval):

- Separate `ProductVideo` model (not polymorphic `ProductMedia`).
- Streaming authenticated upload route (not Server Actions / full in-memory buffer).
- **100 MB per video** individual limit; suggested max **3** videos/product.
- MP4-only v1; no FFmpeg unless separately approved.
- Admin Videos panel sibling to Images; storefront strip/gallery TBD.
- Open choices: max count, featured flag, gallery vs strip UX.

Until approved: **do not** migrate schema, add routes, or install video tooling.

### UI/UX Roadmap Phase 2 — header chrome (implemented 2026-11-06)

- Authoritative logo source: repo-root `MA-logo.pdf`. Browser asset: transparent `public/brand/logo-lockup.png` (artwork-bounded export; wordmark included — no duplicate JSX wordmark).
- Placeholder `public/brand/logo.svg` is retired from live header/footer usage (kept as `logo.placeholder.svg`).
- Country list: comprehensive ISO 3166-1 alpha-2 via `Intl.DisplayNames`; default/fallback **Pakistan (`PK`)**.
- Automatic country detection only when `TRUSTED_PROXY_COUNTRY_MODE` is `cloudflare` or `vercel` and the matching edge header is present. Manual localStorage selection is never overwritten. Detection is **not simulated**.
- Account utility chrome: logged-out → `Login / Sign Up`; logged-in → `{displayName}` dropdown with Book Appointment, Track Order, My Account, Admin (server `showAdminLink` only), Sign Out via existing `SignOutButton`.
- Navbar category labels use moderately increased weight (`font-semibold`).
- Footer: logo lockup asset only in Phase 2; layout/social/credits completed in Phase 5.

### UI/UX Roadmap Phase 4 — homepage reels carousel (implemented 2026-11-07; superseded by Phase B)

- Static seven-clip carousel from `public/reels/reel-0N.mp4` only — **no** dashboard reel management in this phase.
- Original active-only + advance-on-`ended` policy replaced by **Phase B** (below). Assets and heading retained.

### UI/UX Roadmap Phase B — reels carousel redesign (implemented 2026-11-07)

- All seven clips: muted, `playsInline`, `loop`; play simultaneously when section eligible.
- Carousel motion: independent **5s** timer; pause on hover/focus/lightbox/reduced-motion/off-viewport/hidden tab/user Pause — **never** pause video on hover/focus alone.
- Lightbox: continuous playback-time sync (separate lightbox `<video>`; strip peers keep playing); accessible dialog (Escape, close, focus restore).
- Play/Pause controls entire showcase (eligible videos + motion).
- Visibility: IntersectionObserver + Page Visibility; reduced-motion disables autoplay/auto-advance.
- No new dependencies; no reel CMS; hero/newsletter/DB/auth untouched.

### UI/UX Roadmap Phase 5 — footer branding & social (implemented 2026-11-07)

- Keep original `logo-lockup.png` proportions; brand description unchanged in meaning.
- Explore / Client Care / Contact columns; Sign Out only when authenticated; no invented destinations.
- Social icons beside Instagram / Facebook / Pinterest using **already-present** generic URLs (do not invent brand profile URLs without approval).
- Bottom tagline + developer credit “Designed & Developed by Ahmed Raza”.
- Developer LinkedIn (approved): `https://www.linkedin.com/in/ahmedrazabaloch/` — name only is linked; new tab + `noopener noreferrer`.
- Contact email: **pending approved value** — do not invent.
- Out of scope: header, hero, reels, admin, auth, catalog, DB.

### UI/UX Roadmap Phase 6A — appointment request submission (implemented 2026-11-07; DB activation pending)

- Public customers submit **requests** only; status on create is always **`PENDING`**. Never auto-confirm.
- Visit purposes v1: **BRIDAL / FITTING / CUSTOM / GENERAL** only (no Formal Consultation without separate approval).
- Customer self-cancel is **not** in v1; cancellation is admin-only in Phase **6B**.
- Reuse existing identity Nodemailer transporter — no second email stack; no Google Calendar.
- Business notify recipient: optional `APPOINTMENT_NOTIFY_EMAIL`; if unset, fall back to `EMAIL_FROM` as recipient (sender remains `EMAIL_FROM`). Never hardcode addresses in source.
- Commit request to DB **before** SMTP attempts; SMTP failure must not delete/roll back the row; store safe delivery error codes only.
- Rate-limit + Zod validation + HTML escape + header sanitization + idempotency key for double-submit.
- Additive Prisma migration file may be committed; **operator migrate/deploy requires separate approval**.
- Out of scope for 6A: admin review UI (6B), Auth.js/MFA/RBAC changes, new dependencies.

### UI/UX Roadmap Phase 6B — appointment admin review (implemented 2026-11-07; DB + seed pending)

- Permission **`admin.appointments.manage`** — catalog entry; SUPER_ADMIN via existing seed; STAFF/CUSTOMER no automatic grant. Do not reuse `admin.catalog.manage`.
- Dedicated server authorize + page guard (staff session, active StaffProfile, MFA, permission).
- Transitions: PENDING→CONFIRMED | REJECTED | CANCELLED; CONFIRMED→CANCELLED; invalid/stale transitions rejected.
- Customer status email after successful DB update; SMTP failure preserves status and records safe delivery metadata + admin warning.
- Audits CONFIRMED/REJECTED/CANCELLED with server-derived actor; no public appointment APIs.
- Additive migration for status-notify email columns; **operator migrate + `db:seed-roles` require separate approval**.
- Out of scope: Phase 7, customer self-cancel, calendar, Auth.js foundation changes, new dependencies.

### Critical Fix A — deterministic country labels (implemented 2026-11-07)

- Country option labels come from a **checked-in English map**, not runtime `Intl.DisplayNames` (avoids Node vs browser ICU/CLDR hydration mismatches such as Falkland Islands).
- Preserve full ISO list, alphabetical sort, PK fallback, trusted-proxy detection, and manual localStorage selection (never overwrite manual choice on hydrate).

### Critical Fix B — Admin auth redirect loop (implemented 2026-11-07)

- JWT `kind: STAFF` alone is **not** sufficient for Admin routing; post-login Admin destinations require live `requireStaffPermission(..., "admin.access")`.
- On failure: non-looping recovery UI (`staff_access_denied`) with Sign out / storefront — never bounce login↔`/admin`.
- Admin shell/section guards redirect to that recovery URL (no `/admin` callback) when authz fails after a session exists.
- MFA-pending still routes to MFA; customers never to Admin; deep-link path preserved via `x-ma-pathname` middleware for MFA callbacks.

### UI/UX Roadmap Phase 7A+7B — product quotation inquiries (implemented 2026-11-07; DB + seed pending)

- Product-linked quotation only: published + `pricingKind === QUOTATION`; ignore client price/status; size must match product sizes (or omit when empty).
- Statuses: **PENDING / RESPONDED / ACCEPTED / REJECTED**; terminal ACCEPTED/REJECTED (no reopen in v1).
- Persist inquiry before SMTP; customer ack + business notify on create; customer status notify on admin transitions; SMTP failure never rolls back.
- Optional `QUOTE_NOTIFY_EMAIL` with `EMAIL_FROM` fallback (separate from appointments inbox).
- Permission **`admin.quotations.manage`** — dedicated; do not reuse catalog or appointments permissions.
- Route `/request-quote`; custom-order stays free-form stub except redirect when `ref` is published QUOTATION.
- Never creates Order/Payment rows; FIXED bag/checkout unchanged.
- Additive migration + seed catalog updates committed; **operator migrate + `db:seed-roles` require separate approval**.
- Out of scope: free-form bespoke persistence, Phase 8, checkout, calendar.

### UI/UX Roadmap Phase 8A — official favicon & app icons (implemented 2026-11-07)

- Authoritative source: **`MA-logo.pdf`** (floral DeviceCMYK image + vector MA paths from the PDF content stream). Wordmark text layer excluded from the favicon emblem.
- Deliverables: `public/brand/icon-512.png` (512 master), `src/app/icon.png` (48), `src/app/apple-icon.png` (180), `src/app/favicon.ico` (16/32/48). Deep Espresso (`#30251f`) fills former page-white exterior only.
- Do **not** modify `public/brand/logo-lockup.png`, header/footer logo usage, or `MA-logo.pdf`.
- App Router file conventions only — no duplicate `metadata.icons` declarations.
- Out of scope for 8A: sitemap/robots/structured data/GSC (later Phase 8 slices), new npm dependencies.

### UI/UX Roadmap Phase 8B — technical SEO / sitemap / structured data (implemented 2026-11-07)

- Canonical production origin (approved): **`https://mehmoodaaftab.com`** (apex, no `www`, no localhost canonicals). Constant in storefront SEO module + Next `metadataBase`.
- Page metadata: unique titles/descriptions, absolute canonicals via `metadataBase`, Open Graph + Twitter cards; default OG image = Phase 8A emblem; PDP uses published primary image when present.
- Indexing: homepage, collections, published products, about, atelier, book-appointment, custom-order → index; search / wishlist / bag / account / auth / track-order / request-quote / admin / demo-missing → noindex (meta). `robots.ts` does **not** blanket-block those noindex URLs (so crawlers can read meta); disallows `/admin` and `/api/admin` / `/api/auth` only. Public `/api/media` remains crawlable.
- Sitemap: static indexable paths + all storefront collections + published-only products (paginated); trustworthy `lastModified` from product `updatedAt`; DB failure fails closed (no silently incomplete product list).
- JSON-LD: Organization (verified address/phone; no invented email/hours/social), WebSite (no SearchAction), BreadcrumbList, Product (FIXED Offer from positive paisa→PKR decimal only; QUOTATION has no Offer; no reviews/availability/shipping inventions).
- Infra redirects (http/www → apex HTTPS) are **operator/edge** work — not modified in app code this phase.
- Out of scope: GSC/GA4 account creation, Phase 8C, favicon changes, pricing/checkout/auth/migrations, new dependencies.

### UI/UX Roadmap Phase C — newsletter subscription (implemented 2026-11-07; DB + privacy activation pending)

Approved decisions encoded in code:

- Popup delay **10s**; dismiss suppress **30 days** (`ma.newsletter.dismissedAt`); permanent suppress after subscribe (`ma.newsletter.subscribed`).
- Reuse existing hero photography (`/hero/slide-01-mobile.webp`); no new image pipeline.
- Statuses **ACTIVE / UNSUBSCRIBED**; unique normalized lowercase email; reactivation on valid re-subscribe and via admin.
- Duplicate ACTIVE → friendly soft-success (no second row).
- Welcome acknowledgement email via **existing Nodemailer only**; persist-first; SMTP failure never undoes subscription; **business notify OFF**.
- Not double-opt-in; no marketing ESP; no bulk campaign composer.
- Public unsubscribe: unguessable token, **hash-only storage**, no email/id in URL; **GET must not unsubscribe** — explicit confirm required.
- Admin permission **`admin.newsletter.manage`** — SUPER_ADMIN via seed; STAFF/CUSTOMER no auto-grant.
- CSV fields: `email,status,subscribedAt,unsubscribedAt,confirmationEmailStatus,source`.
- Public popup remains **disabled** until client-approved privacy/consent wording and Privacy Policy link are supplied (do not invent legal copy).
- Additive migration file may be committed; **operator migrate + `db:seed-roles` require separate approval**.
- Security remediation (2026-11-07): unsubscribe tokens are burned/rotated after successful use (no time-TTL claims); CSV formula neutralization; uniform public subscribe success (no id/outcome leakage) with rate limits before existence lookup; newsletter IP rate limits only when `TRUSTED_PROXY_COUNTRY_MODE` is `cloudflare`|`vercel` (otherwise email-only limits); unsubscribe page sends `Referrer-Policy: no-referrer` and `Cache-Control: no-store, private`.

### UI / UX redesign roadmap (later phases)

Phases **1–5**, **3.1A–3.1C (code/tooling)**, **6A**, **6B**, **7A+7B (code; DB/seed pending)**, **8A**, **8B**, and **Phase C (code; DB/seed/privacy pending)** are landed.  
Later Phase **8C+** polish still requires explicit approval.

Do not start Phase **8C** without a new approval.  
Hero resolver: static `HERO_SLIDES` when schema is missing or the hero table has zero rows; after any managed row exists, empty published lists stay empty.

### Admin Dashboard later phases

- Toast notifications / global toaster — historically Phase 2 of admin improvements — **not approved here**.
- Broader admin modules (orders, CMS, etc.) — not approved.

### Optional infrastructure

- Redis, Elasticsearch — placeholders only; adopting them needs explicit design + approval.

---

## Decision hygiene for future agents

1. If a stakeholder says “we discussed X,” verify whether it appears under **Approved** or **Pending**.
2. Moving an item from Pending → Approved requires an explicit user/operator statement in-session (or a dated update to this file after that approval).
3. Updating this file is documentation work — still follow the approval gate when the user did not ask for doc edits.
