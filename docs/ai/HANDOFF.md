# Mehmooda Aftab — AI Handoff

> Last updated: 2026-11-07 (Phase 8B technical SEO / sitemap / structured data)  
> **Update this file whenever a phase completes.**  
> Mandatory read order: `AGENTS.md` → this file → `PROJECT_CONTEXT.md` → `IMPLEMENTATION_STATUS.md` → `DECISIONS.md` → then inspect code for the task.

---

## Agent operating rules (summary — full text in `AGENTS.md`)

1. Inspect existing code before planning changes.
2. Explain WHAT / WHY / WHERE / HOW; get explicit approval before mutating.
3. Narrow scope only; no drive-by refactors.
4. Never read/expose `.env` or production secrets.
5. Never migrate / seed / bootstrap without explicit approval.
6. Preserve Auth.js, MFA, RBAC, DRAFT-on-create, published-only public media/catalog.
7. Do not remove animations/functionality while fixing unrelated issues.
8. Run relevant tests/gates; report **actual** results.
9. Never claim implemented without evidence.
10. Stop after the approved phase.

---

## Current milestone

**Phase 8B** complete (technical SEO, metadata, sitemap, structured data). Canonical production origin: **`https://mehmoodaaftab.com`**. Phase 8A favicon preserved.

### Last completed work

**Phase 8B** (2026-11-07):

- `metadataBase` + page metadata (titles, descriptions, canonicals, OG, Twitter, robots) for storefront routes.
- `robots.ts` + dynamic `sitemap.ts` (published products only; DB failures fail closed).
- JSON-LD: Organization, WebSite, BreadcrumbList (collections/PDP), Product (Offer only for FIXED with positive PKR from paisa).
- Noindex: search, bag, wishlist, account, auth, track-order, request-quote, admin, demo/missing products.
- Indexable sitemap: `/`, about, atelier, book-appointment, custom-order, collections, published products.

**Infrastructure note (not changed in-repo):** operators should redirect `http://` and `www.` hosts to `https://mehmoodaaftab.com` at Nginx/Cloudflare/VPS. Not configured in this codebase.

Prior: Phase 8A favicon; Phase 7A+7B quotations (DB/seed pending); …

---

## Current known issues

| Item                         | Notes                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------ |
| Apex / www / http redirects  | **Ops:** ensure production edge redirects to `https://mehmoodaaftab.com` (not implemented in app code) |
| GSC / GA4 activation         | Operator steps after deploy — no verification codes or measurement IDs in repo                         |
| Quotation migration pending  | Additive Phase 7 migration file present; **do not deploy** without explicit ops approval               |
| Quotations permission seed   | Needs **`db:seed-roles`** on operator DB                                                               |
| Appointment migration / seed | Confirm before re-run                                                                                  |
| Footer contact email         | Not in repo — awaiting approved address                                                                |
| Bag / checkout               | Local-only                                                                                             |
| Product video                | Not implemented                                                                                        |

---

## Pending browser QA

- [ ] View-source: canonicals and OG use `https://mehmoodaaftab.com`.
- [ ] `/sitemap.xml` lists published products only; `/robots.txt` allows `/api/media`.
- [ ] Hard-refresh favicon (8A) still correct.
- [ ] Quotation / appointments flows after migrate+seed.
- [ ] Admin access-denied recovery (Fix B).

---

## Pending technical proposals

| Proposal                        | Status                   | Notes                                               |
| ------------------------------- | ------------------------ | --------------------------------------------------- |
| Product video upload            | Awaiting approval        |                                                     |
| UI/UX Phase **3.1** activation  | Partial on operator env  | Confirm migrate/seed/import `--apply` before re-run |
| Appointment **6A/6B** DB + seed | Partial                  |                                                     |
| Quotation **7A/7B** DB + seed   | **Pending ops approval** |                                                     |
| Footer contact email            | **Needed**               |                                                     |
| Phase **8C+** / polish          | Planned                  | **Do not start** without approval                   |
| GSC verify + sitemap submit     | Operator                 | After production deploy                             |
| GA4                             | Optional later           | No fabricated measurement IDs                       |
| Admin toasts                    | Deferred                 |                                                     |

---

## Next recommended task

**Ops:** confirm apex HTTPS redirects; optionally migrate/seed Phase 7; after deploy, verify GSC property for `https://mehmoodaaftab.com` and submit `/sitemap.xml`.  
Or **Phase 8C** only after explicit approval.

Do **not** start Phase 8C without a new approval.

---

## Exact verification commands

```bash
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

Approval-gated DB ops: migrate / seed / bootstrap / hero import `--apply` — do not run unless asked.
