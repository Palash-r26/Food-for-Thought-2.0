# START HERE (added 18 Dec 2026)

This folder is the plan for the **Swiggy Food for Thought 2.0** prototype. The rest of this project (`apps/`, `packages/`, `scripts/`) is the
merged Swiggy clone built earlier. This page explains how the two fit together, and lists what was checked or corrected in the docs.

## 1. The one big decision: two architectures exist
| | Swiggy final (already in this zip) | The docs' plan |
|---|---|---|
| Backend | 7 NestJS microservices, TypeORM | **1 Express + TypeScript + Prisma service** |
| Frontend | React + Chakra/Tailwind (CRA) | **React + Vite + Tailwind + Redux Toolkit** (UI base = Parcel repo) |
| Login | Firebase (needs a Firebase project) | **JWT + bcrypt** (no external service) |
| Payments | Stripe | **Simulated** (the hackathon PDF asks for this) |
| Hosting | needs Docker, Postgres, RabbitMQ, 6 running services | **Neon + Render + Vercel free tiers** |

**Decision taken: follow the docs' plan for all new work.** Reasons: the PDF requires simulated payments; Firebase/Stripe need accounts and keys;
six NestJS services cannot be hosted sensibly on Render's free tier (each sleeps after 15 idle minutes); and there are only 4 days.
The NestJS code stays in the repo as **legacy reference** (do not run, extend or delete it). If you would rather extend the NestJS stack instead,
say so before building: the docs' API, schema and file layout would all need to be translated.

## 2. What to reuse from the Swiggy final
- `scripts/seed-data/dishes.json`: 83 real menu items (prices in rupees, convert to paise) as the source for `seed.ts`.
- `scripts/seed-restaurants.js`: shows how dishes were grouped into restaurants/cities.
- `ERRORS-AND-TODO.md`: the mistakes to avoid (trusting client prices or payment status, no ownership/role checks, secrets in git).
- The offline banner idea (already inside Parcel UI as `hooks/useOnlineStatus.js`).
Not reused: Chakra UI, Firebase, Stripe, RabbitMQ, TypeORM entities (field ideas only).

## 3. Repo naming differs between the docs and our earlier conversation
| Docs say | Our earlier name | What it is |
|---|---|---|
| Repo A | `Swiggy-Clone-main` | MERN app (landing/login/checkout visuals only) |
| Repo B | `swiggy-clone-full-stack-master` | NestJS monorepo (now `apps/`, `packages/`) |
| Repo C | `swiggy-clone-main` | Parcel + Tailwind UI (primary UI base) |
UI sources for A and C are in `reference/`.

## 4. Corrections and checks made to the docs
1. **`DATABASE_SCHEMA.md` was not valid Prisma.** One-line `generator`/`datasource`/`enum` blocks are illegal, and `GroupCartMember` lacked the opposite relation. Fixed and validated with the Prisma 6.19 validator; clean copy in `docs/schema.prisma`.
2. **Pin Prisma 6** (`prisma@6.19.3`, `@prisma/client@6.19.3`). Plain `npm i prisma` installs Prisma 7 today, which rejects `url = env(...)` in the schema.
3. **Demo trap in the 10-day rule (R2.3 / O6).** Orders created less than 10 days before the meal are locked from the start. A "5-day trip next week" demo would be uneditable. Seed and demo dates must be **at least 11 days ahead**, plus one meal inside the window to show the lock icon.
4. **Round 1 date needs confirming.** Docs say 22 Dec 2026 23:59 IST. One third-party listing said a 15 Dec submission date "subject to confirmation". Check the official page or your email.
5. **Swiggy MCP, checked against mcp.swiggy.com on 18 Dec:** OAuth 2.1 + PKCE, Streamable HTTP, servers `/food`, `/im`, `/dineout` (and a fourth, `/scenes`, the docs don't mention). Tool counts differ by page (14 vs 20 for Food), so always use `tools/list`. The "localhost works without approval" claim was **not** confirmed by what I could read; the builders' quickstart mentions an access request with use case and demo video. Check the "Authenticate" page before depending on it; the seeded fallback covers you either way.
6. Free-tier limits (Neon, Render, Vercel) were **not re-checked**; verify before deploying.
7. Submission terms: the entry form says all rights in a submitted idea vest with Swiggy, and entries must not be shared publicly without approval. Keep the repo private and the deployed URL unlisted (the docs already say this).

## 5. Reality check on scope
Code is 30% of the score; the **business case is 70%**. The roadmap needs: 30+ survey responses by 20 Dec, 3 interviews, a 5-slide deck, and a video, on top of four features.
If time runs short use the docs' cut order: Swiggy MCP live calls, then optional extras, then the admin-verification UI. Never cut R1 or R2.

## 6. How to start
Open this project in your AI coding tool (e.g. Claude Code) and paste **Prompt 1** from `KICKOFF_PROMPT.md`. Run the later prompts one at a time.
