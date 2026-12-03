# Build-a-Board

A PCPartPicker-style builder for custom mechanical keyboards. **The full plan is in `docs/PLAN.md`. Read it before starting any phase.**

## Strategy (don't drift from this)
- **The compatibility engine is the product.** Competitors (KeebFinder, Mechalick, KeebRadar, Curatle) have catalog breadth and price tracking, but none checks compatibility for real.
- **Launch narrow:** 60% / 65% / 75% / TKL, ANSI only, MX-style switches only (3/5-pin, hot-swap or solder), about 10–20 popular parts per category.
- **Breadth follows proven compatibility.** A new part or layout ships only after it passes the expansion gates in `docs/PLAN.md` (complete specs, fit records, tests, sweep).
- **The engine never returns `compatible` on missing data.** The verdicts are `compatible | incompatible | unknown`, and each one cites its basis (`rule:` / `fit:` / `community:`).
- **No AI in verdicts.** `src/lib/compat` never calls a model. AI (in `src/server/ai/`, Phase 9+) only *suggests* specs and fit records for admin review. See "AI Assistance" in `docs/PLAN.md`.

## Stack
Next.js 15 (App Router, Turbopack) · TypeScript · Tailwind 4 + shadcn/ui (Radix, Nova) · Drizzle ORM + Neon Postgres · Auth.js v5 (Discord, Google) · Zod · Vitest · Playwright · hosted on Vercel.

## Conventions
- **Use npm, not pnpm.** pnpm isn't installed.
- `src/lib/compat` must stay **pure**: no DB, network or React imports. It runs on both client and server and is unit-tested heavily.
- DB access goes through `getDb()` from `src/db/index.ts`. The connection is lazy so `next build` works without `DATABASE_URL`. Never connect at module load.
- Auth.js uses a lazy config (`NextAuth(() => ({...}))`) for the same reason.
- Per-category spec schemas live in `src/lib/specs/`. Mark fields that drive compatibility as `compatCritical`.
- Secrets go in `.env.local` / `.env` (gitignored). `.env.example` lists every variable.

## Commands
```
npm run dev          # dev server
npm test             # vitest (unit + compat engine)
npm run typecheck    # tsc --noEmit
npm run lint
npm run build
npm run e2e          # playwright (first run: npx playwright install chromium)
npm run db:generate  # drizzle-kit migrations
npm run db:migrate
```
`npm run compat:sweep` is planned for Phase 3/4.

## Status
- ✅ **Phase 1: scaffold.** shadcn, Drizzle + Neon client, Auth.js with auth tables, Vitest/Playwright configs.
- ⏭️ **Next: Phase 2.** Layout key-unit data (`src/lib/layouts/`) with layout options, and Zod spec schemas per category.
- Then **Phase 3:** compatibility engine + golden-build tests, which must be green before any UI work.
- No Neon database or OAuth credentials are configured yet.

Update this Status section when a phase completes.
