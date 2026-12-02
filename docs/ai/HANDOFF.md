# Mehmooda Aftab — AI Handoff

> Last updated: 2026-11-07 (Phase C newsletter subscription — code complete)  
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

**Phase C — Newsletter Subscription** code complete (2026-11-07). **DB migrate + `db:seed-roles` + popup privacy copy not activated.**

### Last completed work

**Phase C newsletter** (2026-11-07):

- Additive `NewsletterSubscriber` model + migration **file only** (not applied).
- Public subscribe Server Action: Zod, rate limits, unique email, persist-first welcome email via existing Nodemailer.
- Secure public unsubscribe: hashed token, GET lookup + explicit confirm action; public re-subscribe reactivates.
- Admin `/admin/newsletter` + CSV export; permission `admin.newsletter.manage` (SUPER_ADMIN via seed when run).
- Storefront popup component + layout host present but **publicly disabled** until client-approved privacy consent copy + Privacy Policy href.

Prior: Phase B reels; Phase A cursor/hero overlay; Phase 8B SEO; …

---

## Current known issues

| Item                          | Notes                                                                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Apex / www / http redirects   | **Ops:** ensure production edge redirects to `https://mehmoodaaftab.com` (not implemented in app code)                                             |
| GSC / GA4 activation          | Operator steps after deploy — no verification codes or measurement IDs in repo                                                                     |
| Quotation migration pending   | Additive Phase 7 migration file present; **do not deploy** without explicit ops approval                                                           |
| Quotations permission seed    | Needs **`db:seed-roles`** on operator DB                                                                                                           |
| Appointment migration / seed  | Confirm before re-run                                                                                                                              |
| Newsletter migration / seed   | Phase C migration file present; **do not deploy / seed** without ops approval                                                                      |
| Newsletter popup privacy copy | Client-approved consent wording + Privacy Policy link **required** before public popup activation                                                  |
| Newsletter IP rate limits     | Apply only when `TRUSTED_PROXY_COUNTRY_MODE=cloudflare                                                                                             | vercel`; otherwise email-only buckets |
| Footer contact email          | Not in repo — awaiting approved address                                                                                                            |
| Bag / checkout                | Local-only                                                                                                                                         |
| Product video                 | Not implemented                                                                                                                                    |
| Migration status discrepancy  | AI docs mark 3.1 / 6 / 7 as DB-pending; some earlier chat claims mentioned local apply — **unverified** (no migrate status / DB writes this phase) |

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
| Phase **C** newsletter activate | Partial                  | Needs migrate + seed + privacy copy approval        |
| Phase **8C+** / polish          | Planned                  | **Do not start** without approval                   |
| GSC verify + sitemap submit     | Operator                 | After production deploy                             |
| GA4                             | Optional later           | No fabricated measurement IDs                       |
| Admin toasts                    | Deferred                 |                                                     |

---

## Next recommended task

**Ops (separate approvals):** apply pending additive migrations (hero / appointments / quotations / newsletter) as intentionally sequenced; run `db:seed-roles` for new permissions including `admin.newsletter.manage`.  
**Product:** supply approved newsletter privacy/consent copy + Privacy Policy href to enable the storefront popup.  
Or **Phase 8C** only after explicit approval.

Do **not** start Phase 8C without a new approval. Do **not** migrate/seed without explicit ops approval.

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
