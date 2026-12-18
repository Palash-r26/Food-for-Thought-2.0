# Progress Tracker

Legend: [ ] pending, [~] in progress, [x] completed, [T] tested. Update this file whenever a feature changes state.

## Setup
- [x] Repo analysis (3 repos, static review)
- [x] Architecture and stack decided
- [x] Requirements extracted from the PDF
- [x] Documentation written
- [ ] Visual check of repos A and C (run and screenshot)
- [x] Frontend scaffold (Vite, Tailwind, RTK)
- [x] Backend scaffold (Express, Prisma)
- [T] Render PostgreSQL migration and demo seed
- [T] Phase 1 account flows and vendor/menu browsing
- [ ] Deploy skeleton (Vercel and Render)

## R1 Group ordering
- [T] R1.1 Shared cart, members add own dishes
- [T] R1.2 Same-vendor rule
- [T] R1.3 One common address
- [T] R1.4a Pay what you ordered
- [T] R1.4b Split equally

## R2 Meal scheduling
- [T] R2.1 Schedule meals for future dates and meal slots
- [x] R2.2 Partner upcoming-schedule view and prep status
- [T] R2.3 10-day menu-change cutoff
- [T] R2.4 Cancellation quote, fee/refund, and idempotent cancellation

## R3 Mess and tiffin
- [x] R3.1 Authenticated partner registers one owned mess/tiffin vendor profile
- [x] R3.2 Partner-owned menu item listing, creation, editing, removal and Cloudinary photo upload
- [x] R3.3 Partner order listing and status changes with payment, ownership, and transition checks
- [x] R3.4 Simulated rider assignment and assigned-rider delivery status flow
- [~] R3.5 Partner FSSAI/document submission, admin-reviewed business and food-safety checks, and gated trust badge (implemented locally; migration and API integration verification pending)

## R4 Return and Earn
- [x] R4.1 Issue return-eligible packaging and return it during a later delivery
- [x] R4.2 Customer QR display and assigned-rider verification; repeat scans rejected
- [x] R4.3 Configurable points ledger and rupee-equivalent reward balance
- [x] R4.4 Reusable sanitation and recyclable status transitions; admin-managed authorized recycling-partner registry and partner assignment

## Deferred scope
- Per owner direction, do not pursue campus survey/interviews, business-case slides, video deliverables, deadline work, or the Swiggy MCP deliverable unless requested.

## Optional extras
- [ ] X1 Monthly subscription
- [ ] X2 Meal reminders
- [ ] X3 Demand prediction
- [ ] X4 Food donation

## Verification notes
- R3.1/R3.2 focused API coverage added for role checks, profile ownership, validation, duplicate profile registration, menu ownership and updates.
- R3.3/R3.4 and R4 handlers, pages, state-transition rules, authorized-recycler registry, and focused API tests are implemented.
- Earlier R3/R4 baseline: all 28 backend API tests and 4 frontend tests passed; do not treat that run as verification of R3.5.
- Current worktree: Prisma schema validation and backend build passed; 17 backend non-database tests passed; all 8 frontend tests and the frontend production build passed; frontend `npm audit` reports zero vulnerabilities; `git diff --check` passed.
- Local audit fixes: QR payloads are included in the authenticated eligible-container list (API assertion added; integration suite still needs staging); malformed successful API JSON now returns an explicit error; below-the-fold images use lazy loading; Lenis respects reduced-motion settings.
- The fulfillment/returns migration was applied to the configured Render PostgreSQL database with approval. The additive partner-verification-document migration is pending; do not apply it to Render without approval. No seed was run.
- Browser smoke check: vendor listing, vendor menu, add-to-cart and cart display passed.
- Authenticated walkthroughs for partner signup/menu management, orders/delivery assignment, and the R4 return/reward journey are still pending. The frontend `.env` targets localhost while the backend `.env` targets the configured Render database; use an isolated staging database and test accounts before exercising the UI.
- Render PostgreSQL has the initial schema and seeded catalog; the additive `MenuItem.imagePublicId` migration was applied successfully.
- Cloudinary ping and temporary photo upload -> PostgreSQL -> public menu round-trip passed previously.
- Redis ping and vendor-catalog cache round-trip passed. Add the configured provider variables to Render before deploying.
- Seed-image copy is pending: all 35 unique Swiggy source URLs currently return HTTP 404; the attempted sync left the database unchanged.
- Do not run `npm run seed` against the configured database. Local environment variable names/presence were checked without printing values; Render's environment settings and Vercel connection still need independent verification because both dashboards require sign-in.
- Campus survey/interviews, business-case slides, video deliverables, deadlines, and the Swiggy MCP deliverable are deferred per the owner's instruction.

## Open decisions (see REQUIREMENTS.md, Open items O1 to O6)
- [x] O1 cancellation/refund policy: assumed configured defaults (100% before cutoff, 50% after cutoff before prep, 0% after prep starts)
- [x] O2 return reward: assumed configurable 10 points per verified container, 1 point = Rs 1
- [x] O3 group-cart access: invite code
- [x] O4 cutoff reference: start of the scheduled meal date
- [x] O5 partner trust checks: admin-reviewed business/FSSAI checklist and food-safety document reference (demo text field)
- [x] O6 meals scheduled inside 10 days: locked from creation

## Added 18 Dec 2026 (project assembly)
- [x] Docs merged into the Swiggy final project (`docs/`)
- [x] Prisma schema validated and corrected (`docs/schema.prisma`; pin Prisma 6)
- [x] Reference UI sources added (`reference/`)
- [x] Legacy NestJS stack fixed and verified separately (see `ERRORS-AND-TODO.md`); now reference only
