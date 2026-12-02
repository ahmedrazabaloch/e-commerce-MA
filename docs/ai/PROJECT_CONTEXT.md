# Mehmooda Aftab — Project Context

> Last updated: 2026-11-06  
> Audience: AI coding agents and engineers continuing this repository.  
> **Before any work:** read root `AGENTS.md`, then `docs/ai/HANDOFF.md`, `IMPLEMENTATION_STATUS.md`, and `DECISIONS.md`.

---

## Brand and business

Mehmooda Aftab is a **luxury fashion and home-textile** brand (Karachi atelier positioning). The commerce platform sells prêt, formals, bridals, mini-me, and home textiles, plus atelier / custom-order journeys.

### Categories (taxonomy)

Seeded / navigated as five storefront collections (see `src/modules/catalog/seed/taxonomy-catalog.ts`, `src/modules/storefront/navigation.ts`):

| Name        | Notes                                     |
| ----------- | ----------------------------------------- |
| Luxury Prèt | Storefront nav label uses “Prèt”          |
| Formals     |                                           |
| Bridals     |                                           |
| Mini-Me     |                                           |
| Home        | Home textiles — **not** the site homepage |

### Fabric codes

Fabric codes are distinct string identities. **Noor and Nur are different codes** (enforced in seed tests and called out in admin UI copy). Seed defines ~22 codes including both.

---

## Technology stack (verified from `package.json`)

| Layer           | Choice                | Version / note                          |
| --------------- | --------------------- | --------------------------------------- |
| Runtime         | Node.js               | `^24.22.2` (`.nvmrc` / `.node-version`) |
| Package manager | pnpm                  | `10.18.2`                               |
| Framework       | Next.js App Router    | `15.5.29`                               |
| UI              | React                 | `19.1.0`                                |
| Language        | TypeScript            | strict (`tsc --noEmit`)                 |
| ORM             | Prisma                | `7.10.1` + `@prisma/adapter-pg` + `pg`  |
| Auth            | Auth.js (`next-auth`) | `5.0.0-beta.32` — JWT strategy          |
| Validation      | Zod                   | `^4.6.7`                                |
| Images          | Sharp                 | `^0.35.5`                               |
| CSS             | Tailwind CSS 4        | + Montserrat via `next/font/google`     |
| Tests           | Vitest                | `^5.1.0` (+ jsdom)                      |
| Lint / format   | ESLint + Prettier     | project scripts                         |

Optional env placeholders exist for Redis / Elasticsearch; **not implemented as live integrations**.

---

## Application architecture

```
src/
  app/                  Next.js routes (storefront, admin, auth, API)
  components/           UI (storefront + admin + auth)
  modules/              Domain logic (identity, catalog, storefront)
  lib/                  Shared infra (db, env)
  generated/prisma/     Prisma client output (generated)
prisma/                 Schema + migrations + seeds
  scripts/                Bootstrap, media reconcile, hero demo import, prisma helpers
docs/ai/                This AI handoff set
```

**Conventions**

- Domain logic lives in `src/modules/*`; route files stay thin.
- Admin catalog mutations primarily use **Server Actions** returning `CatalogAdminResult`.
- Public media and some admin previews use **Route Handlers**.
- Monetary amounts: **integer paisa** (`BigInt`), currency PKR.
- Fail-closed authz; no client-only security boundaries.
- Do not invent parallel helpers — search existing modules first (`AGENTS.md`).

---

## Database architecture

- PostgreSQL via Prisma 7 driver adapter.
- Migrations (additive history):
  - `20261104180000_identity_baseline`
  - `20261104200000_auth_security_additive`
  - `20261105030000_catalog_foundation_additive`
  - `20261106200000_homepage_hero_slides_additive` (**pending** operator deploy)
- Core catalog models: `Category`, `FabricCode`, `Product`, `ProductRelation`, `ProductImage`.
- Homepage CMS: `HomepageHeroSlide` (+ status enum; audit event values).
- Identity: `User`, Auth.js tables, `StaffProfile`, `StaffMfa`, roles/permissions, `AuthSessionControl`, audit events.
- **No `ProductVideo` model** (video upload not implemented).
- Seeds / import CLIs (separate, approval-gated):
  - `pnpm db:seed-roles` — RBAC roles/permissions only
  - `pnpm db:seed-catalog-taxonomy` — categories + fabric codes only (no products)
  - `pnpm homepage:hero:import-demo` — demo hero import (dry-run default; `--apply` gated)

---

## Authentication and authorization

- **Customers:** Magic Link email and optional Google OAuth (when configured).
- **Staff:** Active `StaffProfile`, MFA enrollment/challenge, role permissions.
- Catalog admin permission key: **`admin.catalog.manage`**.
- Homepage hero admin permission key: **`admin.homepage.manage`** (SUPER_ADMIN via seed; STAFF no default grant).
- Super Admin: **bootstrap CLI only** (`pnpm bootstrap:super-admin`) — never seeded by default.
- Session: Auth.js JWT + server-side `AuthSessionControl` for expiry/revocation.
- Sign-out: shared `SignOutButton` → `signOutAction` → Auth.js `signOut({ redirectTo: "/" })`.
- Do not casually change Auth.js callbacks, MFA crypto, bootstrap, or RBAC without explicit approval.

---

## Storefront structure

Route group: `src/app/(storefront)/`

Notable routes: home, collections, product detail, search, wishlist, bag, account, atelier, about, book-appointment, custom-order, track-order.

- Catalog reads go through **published-only** accessors (`published-catalog`, storefront mappers).
- Wishlist: client storage + batch resolve API for live published products.
- Bag: **local device storage**; checkout/payment **not enabled**.
- Typography: Montserrat. Cream / stone editorial visual language currently in use.

---

## Admin dashboard structure

Route group: `src/app/(admin)/admin/`

- Shell: dark sidebar + cream content (`AdminShell`), desktop + mobile nav, **Logout** via existing `SignOutButton`.
- Modules today: dashboard metrics, products (CRUD + lifecycle + images), categories, fabric codes, homepage hero slides.
- Product create/edit forms: client `onSubmit` + `preventDefault` (Phase 1 reliability fix); slug auto-from-name until manual edit.
- New products created as **`DRAFT`** in `createProduct` domain service.

---

## Media / image pipeline

Module: `src/modules/catalog/media/`

| Rule                 | Value                                                               |
| -------------------- | ------------------------------------------------------------------- |
| Max images / product | 12                                                                  |
| Max bytes / image    | 15 MB **per file** (not combined)                                   |
| Formats              | JPEG, PNG, WebP (magic-byte detect; HEIC/SVG rejected)              |
| Originals            | Preserved privately under `MEDIA_ROOT`                              |
| Variants             | Sharp → WebP + AVIF on upload                                       |
| Public access        | WebP/AVIF for **PUBLISHED** products only; originals never public   |
| Server Actions body  | `experimental.serverActions.bodySizeLimit` ≈ 16 MB (image-oriented) |

Storage: `MEDIA_ROOT` (relative OK in dev; absolute required in production). Reconcile: `pnpm media:reconcile`.

**Video:** not implemented (no schema, API, or UI). Separate architecture proposal exists; awaiting approval.

---

## Deployment architecture (from code / `.env.example` comments only)

- Intended single-VPS style deploy with persistent volume for `MEDIA_ROOT`.
- Do not expose `MEDIA_ROOT` as a static nginx alias — serve via app routes.
- PM2 / process manager implied by operator comments; Redis/ES optional future.
- **Do not invent** hosting provider details beyond what is documented in-repo.

---

## Development and test commands

```bash
pnpm dev
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build

pnpm db:generate
pnpm db:validate
pnpm db:migrate:status
# migrate/seed/bootstrap: explicit operator approval required
pnpm media:reconcile
```

Integration tests require dedicated `*_test` databases (see `.env.example` comments). Never point test fixtures at the development database.

---

## Important implementation conventions

1. Follow `AGENTS.md` approval gate (WHAT / WHY / WHERE / HOW → confirm).
2. Never read or expose live `.env*` secrets.
3. Prefer smallest scoped change; no drive-by refactors.
4. Preserve published-only storefront and DRAFT-on-create rules.
5. Preserve image limits and Sharp pipeline; do not add a second image converter.
6. Stop after the approved phase — do not silently start the next one.
7. Claim “implemented” only with code + preferably tests as evidence.
