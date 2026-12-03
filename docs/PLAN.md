# Build-a-Board — Custom Keyboard Builder with Guaranteed Compatibility

## Context
A PCPartPicker-style site for custom mechanical keyboards. Market research (Dec 2026) found:
- Competitors already cover catalog breadth and price tracking: KeebFinder (8,500+ parts), Mechalick (20 shops, switch-pack math), KeebRadar (16 vendors).
- **None of them checks compatibility.** KeebFinder only says "always verify compatibility". Curatle has compatibility "planned".
- Compatibility mismatches are the top cause of first-build pain: PCB doesn't fit case, keycaps don't cover the layout, wrong stabilizers, ANSI/ISO mixups.

**Strategy:** launch with a narrow catalog of the most popular layouts and parts. Every part in it is fully specced, so the engine can make **trustworthy compatibility verdicts**. The catalog grows only when a new part or layout passes the engine's completeness and test gates. Breadth follows proven compatibility, never the reverse.

**Unchanged decisions:**
- Stack: Next.js on Vercel.
- Data: hand-curated seed data plus an admin panel.
- MVP: builder with compatibility checks, accounts with saved builds, group buy / interest check tracker.
- npm, not pnpm (pnpm isn't installed).

## Tech Stack
| Concern | Choice |
|---|---|
| Framework | Next.js 15 (App Router, TypeScript, Server Components + Server Actions) |
| Hosting | Vercel (preview deploys, Vercel Cron) |
| DB | Postgres on Neon (Vercel Marketplace), `@neondatabase/serverless` |
| ORM | Drizzle ORM + drizzle-kit |
| Auth | Auth.js v5: Discord, Google, email magic link |
| UI | Tailwind + shadcn/ui, lucide icons |
| Validation | Zod: one spec schema per category, shared by the engine, admin forms and the seed loader |
| Testing | Vitest (engine is the most-tested code), Playwright (e2e) |

## Launch Scope: Popular Layouts & Parts Only

### Supported layouts (v1)
| Layout | Keys (approx.) | Why | PCB/case standard? |
|---|---|---|---|
| **60%** | 61 | Classic, largest aftermarket | ✅ GH60 / Tofu60 mounting standard, so rule-based checks work |
| **65%** | 67–68 | Most popular custom layout | ⚠️ Semi-standard (KBD67-compatible family), otherwise model-specific |
| **75%** | 82–84 | Very popular (GMMK Pro, Q1, Zoom75) | ❌ Mostly proprietary, so explicit fit declarations are needed |
| **TKL** | 87 | Popular enthusiast layout | ❌ Mostly proprietary, so explicit fit declarations are needed |

- **Standard:** ANSI only at launch.
- **Bottom row:** both 6.25u and 7u (WKL/Tsangan) are supported, because this is a common keycap and stabilizer trap.
- **Deferred:** ISO, split spacebar, Alice, 40%, 1800/96%, full-size, split/ergo. They come in expansion waves (see "Expansion Gates").

### Supported technology (v1)
- **Switches:** MX-style only (3-pin and 5-pin), so Choc/low-profile, Alps, Topre/EC and magnetic Hall effect are out at launch.
- **PCBs:** hot-swap (Kailh MX sockets) and solder, with firmware QMK/VIA/VIAL.
- **Connectivity:** wired, plus tri-mode where the kit includes it.

### Essential parts (builder steps): ~10–20 popular products each
1. **Case / barebones kit**: Tofu60 2.0, Bakeneko60, KBD67 Lite, Tofu65, QK65, NK65, Zoom65, Mode Sonnet/Envoy, Keychron Q1/Q2/Q3 barebones, GMMK Pro, Zoom75, Zoom TKL, Mode Eighty, Owlab/Rama-style TKLs. A barebones kit counts as case + PCB + plate, and those builder steps are auto-filled.
2. **PCB**: matched to the cases above (DZ60RGB, KBD67 Lite PCB, Tofu65 PCB, etc.).
3. **Plate**: aluminum, brass, FR4, POM and PC for each supported case.
4. **Switches**: Gateron Oil King / Milky Yellow / Ink, Cherry MX2A, Akko CS, Durock POM/T1, HMX, JWK/Boba U4T, Kailh Box Jade, Holy Panda-style tactiles, TTC.
5. **Stabilizers**: Durock V2 (screw-in), TX AP (screw-in), Cherry clip-in, Owlab, EQZ, plus plate-mount Cherry/GOAT. Each has a size kit list.
6. **Keycaps**: profiles Cherry, OEM, SA, MT3, KAT/KAM, XDA. Brands GMK, ePBT, PBTfans, Drop MT3, Akko, Keychron OSA/KSA. Each kit lists the exact key sizes it includes.
7. **Cable**: USB-C to A/C, coiled or straight, aviator.

### Add-ons (v1: only those with a compatibility angle, plus basic tools)
- **Case-specific:** case foam, PCB foam, plate foam, switch pads. Foam is shaped per case, so it can mismatch.
- **Switch mods:** films, springs, lube.
- **Tools:** switch puller (hot-swap), soldering kit (solder PCB), keycap puller.
- **Deferred:** wrist rests, desk mats, artisans, OLEDs/knobs. These are compatibility-trivial or niche, and come later as plain catalog items.

## Compatibility Engine (core of the product)

### Design principles
1. **Three verdicts, never a false "compatible":**
   - `compatible`: proven by a rule or by an explicit fit record.
   - `incompatible`: explains why and suggests a fix.
   - `unknown`: shown to the user honestly.
   
   Missing data never counts as a pass.
2. **Every verdict cites its basis:**
   - `rule:<id>`: derived from standardized specs.
   - `fit:<id>`: an explicit vendor- or admin-verified fit record.
   - `community:<id>`: reported by users and confirmed by an admin.
3. **Completeness gate:** a product appears in the builder only if every compatibility-relevant spec field for its category is filled and passes Zod validation. Incomplete products stay in the admin draft state.
4. **Pure and deterministic:** `src/lib/compat` has no I/O and is shared by client and server. The same input always produces the same verdict, which makes it unit-testable.

### Hybrid model: rules + explicit fits
Custom keyboards are only partly standardized. For example, a 60% PCB fits most GH60 cases, but a 75% PCB usually only fits its own case. The engine therefore uses two layers:
- **Rules** for standardized interfaces. Each rule is used only when **both** parts declare a standard:
  - Switches ↔ PCB socket.
  - Stabilizer type ↔ PCB/plate.
  - Keycap key-size coverage ↔ layout.
  - Plate ↔ PCB layout.
  - 60% GH60 mounting.
  - Cable ↔ port.
- **Fit records** (`compat_fits` table) for proprietary pairings, such as case ↔ PCB, case ↔ plate and case ↔ foam. For example, "Zoom75 case fits Zoom75 PCB (wired + tri-mode)", with its source (vendor page URL), verifier and date.

The case ↔ PCB/plate/foam pair is the main one that needs fit records, unless both parts share a declared mounting standard such as `gh60` or `kbd67`.

### Layout model
`src/lib/layouts/`: each layout is a set of key units in a KLE-derived format: `{ id, size (1u, 1.25u, 1.5u, 1.75u, 2u, 2.25u, 2.75u, 6.25u, 7u), row (R1–R5 sculpt row), stabilized }`.

Each layout also has **layout options**, such as bottom row 6.25u vs 7u WKL, or a 2.75u vs 1.75u+1u right shift on 65%. Each PCB and plate declares which options it supports, and a build picks one variant. From the chosen layout variant the engine derives:
- the key count, which sets the switch quantity;
- the stabilizer sizes needed;
- the keycap list (size × row profile).

### Rules (v1)
| ID | Parts | Check | Severity |
|---|---|---|---|
| `layout.match` | case/PCB/plate | Same layout family, and the chosen layout variant is supported by both PCB and plate | error |
| `mount.case_pcb` | case ↔ PCB | Shared mounting standard (gh60/kbd67), or a fit record exists; otherwise `unknown` | error/unknown |
| `mount.case_plate` | case ↔ plate | Same as above | error/unknown |
| `mount.style` | case ↔ PCB/plate | Gasket/top/tray mount support (e.g. a plate without gasket tabs in a gasket case) | warning |
| `switch.socket` | switch ↔ PCB | MX stem family matches the socket type | error |
| `switch.pins` | switch ↔ PCB | 5-pin switch + 3-pin-only PCB → "clip the legs" fix | warning |
| `switch.qty` | switch ↔ layout | Packs needed = ceil(keys / pack size), with the cheapest pack combination | info |
| `switch.ledclearance` | switch ↔ PCB LEDs | North-facing LEDs + Cherry-profile keycaps → interference warning | warning |
| `stab.type` | stab ↔ PCB/plate | Screw-in/clip-in needs PCB stab holes; plate-mount needs a plate with stab cutouts | error |
| `stab.sizes` | stab ↔ layout variant | The stab kit includes every required size (2u ×N, 6.25u or 7u) | error |
| `keycap.coverage` | keycaps ↔ layout variant | Every required key size + row is covered by the selected base kit + add-on kits. Lists the missing keys | error |
| `keycap.profile_rows` | keycaps ↔ layout | Sculpted profiles: the 1.75u right shift must be the right row (common 65% gotcha) | warning |
| `foam.fit` | foam ↔ case | A fit record exists | error/unknown |
| `cable.port` | cable ↔ PCB | Connector type matches | error |
| `tools.suggest` | PCB | Hot-swap → switch puller; solder → soldering kit | info |

### Engine API
```ts
evaluate(build: BuildSelection, ctx: { layouts, fits }) => {
  verdict: 'compatible' | 'incompatible' | 'unknown',   // worst-of
  checks: Check[],              // { ruleId, parts, verdict, severity, message, basis, fix? }
  derived: { layoutVariant, keyCount, stabsNeeded, keycapRequirements, switchPacks },
  totals: { priceMin, priceMax }
}
filterCandidates(build, category, products) => Product & { verdict, reasons }[]
```
`filterCandidates` powers the part picker. Each row shows ✅/❌/❓ against the current build, and the picker can sort or filter to compatible parts only.

### Engine test strategy
- **Rule unit tests:** each rule gets passing, failing and unknown fixtures.
- **Golden builds:** `src/lib/compat/__fixtures__/golden/*.json`. These are about 20 known-good real builds (e.g. Tofu60 + DZ60RGB + Gateron Oil Kings + Durock V2 + GMK base kit) and about 20 known-bad ones (Zoom75 PCB in a QK65 case; a 7u-bottom-row board + keycaps with no 7u spacebar). They must produce the expected verdicts.
- **Catalog-wide sweep test:** `npm run compat:sweep` evaluates every pairwise combination in the seeded catalog. It fails on any exception, and it reports pairs that come out `unknown` so admins know where fit records are missing.

## AI Assistance (outside the verdict path)
**Principle: AI suggests, rules and verified data decide.** The engine in `src/lib/compat` never calls a model. Verdicts must be deterministic, testable, citable, instant in the browser, and never falsely `compatible`. AI is used only around the engine, and a person signs off before anything AI-produced affects a verdict.

| Use | When | Human gate |
|---|---|---|
| **Spec extraction**: an admin pastes a vendor product URL, and AI pre-fills the category spec form (socket, stab mount, LED facing, keycap kit key lists, etc.) with source quotes per field | MVP (Phase 9) | An admin reviews and edits each field. The product still has to pass the Zod completeness gate before it becomes `ready` |
| **Fit-record suggestions**: AI reads vendor pages and proposes `compat_fits` rows (e.g. "Tofu65 case supports KBD67 Lite PCB", with the source URL) | MVP (Phase 9) | Stored as `pending`. One-click admin confirm sets `basis=vendor`, `verified_by` |
| **Report triage**: AI groups duplicate "didn't fit" reports, pulls out the parts involved, and points to the likely rule or missing fit record | Post-MVP | An admin confirms before any fit record is created |
| **Plain-language explanations**: AI rewrites engine check results for beginners | Post-MVP | Never changes the verdict. The structured verdict is always shown alongside |
| **Build assistant**: turns a request like "quiet thocky 65% under $250" into a starter build, calling `evaluate()` as a tool on every suggestion | Post-MVP | Can only recommend combinations the engine rates ✅ |

Implementation notes:
- Model calls live in `src/server/ai/`, server-only.
- Outputs are validated against the same Zod spec schemas the admin forms use.
- AI suggestions are stored in an `ai_suggestions` table (target entity, proposed payload, source URLs, status pending | accepted | rejected, reviewer) so every AI contribution is auditable.
- Env var: `ANTHROPIC_API_KEY`. Use a current Claude model, checked against the docs when Phase 9 starts.

## Expansion Gates (how the catalog grows)
- **A new product** is publishable only when:
  1. its category spec schema validates;
  2. every proprietary pairing has fit records (or a declared standard);
  3. the sweep passes with no new exceptions.
  
  The admin UI shows a "compat readiness" checklist per product.
- **A new layout or technology** (ISO, Alice, 1800, Choc, Hall effect) is added only with:
  1. a layout definition and its options;
  2. any new rules, with unit tests;
  3. at least 5 golden builds;
  4. the spec schema fields it needs.
  
  This ships behind a feature flag until it passes.
- **Community "didn't fit" reports** on builds create review tasks. An admin can confirm a report, which makes it a fit record (fits or does-not-fit).

## Data Model (Drizzle, `src/db/schema.ts`)
- `brands`, `retailers` (with `affiliate_template`), `categories` (tree; `is_essential`, `builder_step_order`)
- `products`: specs JSONB, validated per category. `status` (in_stock | group_buy | ic | discontinued). `compat_status` (draft | ready). `mount_standard` (nullable, e.g. `gh60`, `kbd67`).
- `product_variants`: colorway, pack size, spring weight; `specs_override`.
- `listings` (variant ↔ retailer, url, price, stock), `price_history`
- `layouts` (id, family, standard) and `layout_options`. Seeded from `src/lib/layouts` and mirrored in TypeScript for the engine.
- **`compat_fits`**: (product_a_id, product_b_id, relation [fits | does_not_fit], notes, source_url, basis [vendor | admin | community], verified_by, verified_at)
- **`compat_reports`**: user-submitted fit/misfit reports with a build reference and status.
- **`ai_suggestions`**: AI-proposed specs and fit records awaiting review (target, payload, source_urls, status, reviewed_by). Added in Phase 9.
- `users` / `accounts` / `sessions` (Auth.js adapter, plus `role`)
- `builds` (+ `layout_variant`), `build_items`, `build_likes`
- `group_buys`, `group_buy_follows`

Spec schemas live in `src/lib/specs/{case,pcb,plate,switch,stabilizer,keycaps,cable,foam}.ts`. Fields marked `compatCritical` drive the completeness gate. Examples:
- PCB: `layoutFamily`, `supportedOptions[]`, `socket`, `pinSupport`, `stabMount`, `ledFacing`, `port`, `mountStandard`.
- Keycaps: `profile`, `kits[]: { name, keys: { size, row, count }[] }`.

## Routes (`src/app`)
- `/` home: "Start a build" plus a pitch: *the builder that tells you if your parts actually fit*.
- `/builder`:
  - Starts by choosing a layout and layout variant (bottom row, right shift).
  - Then steps through the essentials.
  - A sidebar shows the price total and a live compatibility report with ✅/❌/❓ per check and its basis.
  - Uses a Zustand store, persisted to localStorage when the user is logged out.
- `/builder/[category]`: part picker. Spec facet filters, a "compatible only" toggle (default on), lowest price, and the verdict with reasons on each row.
- `/parts/[category]/[slug]`: specs, a **"Fits with" list** (verified pairings), retailer price comparison, and `/go/[listingId]` outbound links.
- `/go/[listingId]`: click logging + affiliate redirect.
- `/builds`, `/builds/[slug]`: gallery + share page with the compatibility report and a "report a fit issue" button.
- `/me/builds`: saved builds.
- `/group-buys`, `/group-buys/[id]`: IC/GB tracker (stages, dates, regional vendors, follow + notifications, a vendor delay-history note).
- `/guides`: MDX explainers on layouts, mount styles, keycap coverage and stabilizers, linked from the engine's error messages.
- `/admin`:
  - CRUD for all entities.
  - A per-product compat readiness checklist.
  - A fit-record editor (pick two products and record fits/doesn't fit with a source).
  - A compat-report review queue.
  - Sweep results, showing the gaps where pairs are still unknown.
  - "Import from URL": AI pre-fills specs, plus a pending AI-suggested fit-record queue.

## Project Structure
```
src/
  app/                 routes above
  components/          ui/, builder/, parts/, group-buys/, admin/
  db/                  schema.ts, index.ts, seed/ (JSON per category + fits.json)
  lib/
    compat/            rules/*.ts, evaluate.ts, filterCandidates.ts, __fixtures__/golden/, *.test.ts
    layouts/           60.ts, 65.ts, 75.ts, tkl.ts (+ options)
    specs/             Zod schema per category (compatCritical fields)
    affiliate.ts
  server/              server actions (builds, admin, fits, reports, follows)
    ai/                server-only model calls (spec extraction, fit suggestions); never imported by lib/compat
scripts/compat-sweep.ts
drizzle/
```

## Implementation Phases
1. **Scaffold**: create-next-app (npm), shadcn, Drizzle + Neon, Auth.js, Vitest/Playwright.
2. **Layouts + spec schemas**: define the 4 layouts with their options as key-unit data, and the per-category Zod schemas with `compatCritical` fields.
3. **Compatibility engine**: rules, `evaluate`, `filterCandidates`, golden fixtures, unit tests. **Must be fully green before any UI work.**
4. **Schema + curated seed**: about 10–20 products per essential category for the 4 layouts, plus fit records for all proprietary case pairings. `compat:sweep` must report zero unknowns between case and PCB/plate within each kit family.
5. **Builder UI**: layout/variant picker, steps, part picker with verdicts, live compatibility sidebar.
6. **Product pages + outbound links**: "Fits with" list, retailer table, `/go` redirect.
7. **Accounts + saved builds**: save/share, gallery, fit-issue reports.
8. **Group buy tracker**: pages, follows, stage cron, Resend email.
9. **Admin**: CRUD, readiness checklist, fit editor, report queue, sweep dashboard, and **AI-assisted data entry** (import specs from a vendor URL, AI-suggested fit records), all behind admin review.
10. **Polish & deploy**: SEO/OG images, guides, Vercel production.

**Post-MVP expansion waves**, each going through the Expansion Gates:
- ISO + split spacebar
- 1800/96% + full-size
- Alice/ergo
- Choc low-profile
- Hall effect
- non-compat accessories (desk mats, wrist rests, artisans)
- affiliate feed ingestion + price scraping
- search
- AI: report triage, plain-language verdict explanations, build assistant (engine as a tool)

## Vercel Specifics
- Neon provides `DATABASE_URL` through the Marketplace integration.
- Cron: daily `/api/cron/group-buy-stages`, protected by `CRON_SECRET`.
- `revalidateTag` runs on admin edits to products, fits and group buys.
- Env vars: `DATABASE_URL`, `AUTH_SECRET`, `AUTH_DISCORD_ID/SECRET`, `AUTH_GOOGLE_ID/SECRET`, `RESEND_API_KEY`, `BLOB_READ_WRITE_TOKEN`, `CRON_SECRET`, `ANTHROPIC_API_KEY` (Phase 9).

## Verification
- `npm test`: every rule's pass/fail/unknown fixtures, plus all golden builds producing their expected verdicts.
- `npm run compat:sweep` on seeded data: no exceptions; the unknown-pair report is reviewed (and empty for case ↔ PCB/plate within kit families).
- Completeness gate: an e2e/admin test confirms that a product missing a `compatCritical` field cannot be published and does not appear in the builder.
- Manual `npm run dev` pass:
  - Build a Tofu60 board end to end and see all ✅.
  - Swap in a 7u-bottom-row PCB and see the keycap and stabilizer errors with the missing sizes listed.
  - Pick a 75% PCB for a 65% case and get an error.
  - Pick a case with no fit record and get ❓ unknown, not ✅.
- Playwright: builder happy path, an incompatible flow, saved-build persistence, admin gating.
- Vercel preview: env vars, cron auth, `/go` redirects.
