# Mehmooda Aftab Commerce

Luxury fashion and home-textile commerce platform foundation.

## Stack (Phase 1 scaffold)

- Runtime: **Node.js 24 LTS** (see `.nvmrc` / `.node-version` / `engines`)
- Next.js App Router + TypeScript (strict)
- Prisma ORM **7.10.1** + `@prisma/adapter-pg` + `pg`
- Tailwind CSS + shadcn/ui foundation
- Zod environment validation (`DATABASE_URL` optional for app boot)
- Vitest, ESLint, Prettier
- Package manager: pnpm (`packageManager` pinned)

## Scripts

```bash
pnpm dev
pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

Copy `.env.example` for local placeholders. Do not commit live environment files.
