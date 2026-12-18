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
- [ ] R3.3 Receive orders
- [ ] R3.4 Delivery-partner matching (simulated)
- [~] R3.5 Seeded vendor verification badges only; verification workflow is not implemented

## R4 Return and Earn
- [ ] R4.1 Container return at a later delivery
- [ ] R4.2 QR verification
- [ ] R4.3 Points or discount on next order
- [ ] R4.4 Sanitize or recycle status

## Hackathon deliverables
- [ ] H1 Swiggy MCP usage
- [ ] H3 Campus survey and interviews
- [ ] H2 Five-slide business case
- [ ] H2 Video walkthrough
- [ ] Submit by 22 Dec 2026, 23:59 IST (target the evening before the deadline)

## Optional extras
- [ ] X1 Monthly subscription
- [ ] X2 Meal reminders
- [ ] X3 Demand prediction
- [ ] X4 Food donation

## Verification notes
- R3.1/R3.2 focused API coverage added for role checks, profile ownership, validation, duplicate profile registration, menu ownership and updates.
- Backend and frontend test/build commands were attempted for R3.1/R3.2 but could not run because dependencies are absent and package installation stalled in this environment. Previous baseline: backend 18 tests, frontend 1 test; builds passed.
- Browser smoke check: vendor listing, vendor menu, add-to-cart and cart display passed.
- Group checkout, authenticated schedule/cancellation and partner dashboard still need a signed-in browser walkthrough.
- Render PostgreSQL has the initial schema and seeded catalog; the additive `MenuItem.imagePublicId` migration was applied successfully.
- Cloudinary ping and temporary photo upload -> PostgreSQL -> public menu round-trip passed previously; current partner CRUD change still needs full test/build verification.
- Redis ping and vendor-catalog cache round-trip passed. Add the configured provider variables to Render before deploying.
- Seed-image copy is pending: all 35 unique Swiggy source URLs currently return HTTP 404; the attempted sync left the database unchanged.
- Do not run `npm run seed` against the configured database. Render environment variable presence was not independently verified from this workspace; no values were printed.

## Open decisions (see REQUIREMENTS.md, Open items O1 to O6)
- [ ] Refund and fee percentages
- [ ] Reward amounts
- [ ] Cutoff reference point

## Added 18 Dec 2026 (project assembly)
- [x] Docs merged into the Swiggy final project (`docs/`)
- [x] Prisma schema validated and corrected (`docs/schema.prisma`; pin Prisma 6)
- [x] Reference UI sources added (`reference/`)
- [x] Legacy NestJS stack fixed and verified separately (see `ERRORS-AND-TODO.md`); now reference only
- [ ] Confirm Round 1 deadline on the official page/email (one third-party listing said 15 Dec, the docs say 22 Dec)
- [x] Decisions O1 to O6: using docs' proposed defaults, marked assumed
