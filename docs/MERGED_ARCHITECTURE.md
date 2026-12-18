# Merged Architecture

## Principle
A **modular monolith**: one React SPA, one Node/Express API, one Postgres database. Microservices (repo B) are rejected: a 4-day build gains nothing from them.

```
React SPA (Vite, Tailwind, RTK)  --REST/JSON-->  Express API (TypeScript)  --Prisma-->  Postgres (Neon)
                                                   |-- Swiggy MCP adapter (optional, server-side) --> mcp.swiggy.com
                                                   |-- Simulated payment and delivery providers (swappable interfaces)
```

## Responsibilities
**Frontend (`frontend/`)**
- Routing, UI, client state (cart UI state, auth token), calling the API.
- No business rules: split math, refund calculation and cutoff checks are computed and enforced on the server. The client displays server results.

**Backend (`backend/`)**
- Auth (JWT, bcrypt), role-based access (CUSTOMER, PARTNER, ADMIN).
- Domain modules: catalog, group-cart, orders and payments (simulated), scheduling, partners (mess/tiffin), packaging (return and earn), delivery matching (simulated), swiggy-mcp.
- Validation (zod), centralized error handling, request logging.

**Database:** the single source of truth. See `DATABASE_SCHEMA.md`.

## Module communication
Modules are folders with `routes`, `controller`, `service`. Services call other services in-process (for example orders calls payments and delivery provider interfaces). Payment and delivery sit behind interfaces (`PaymentProvider`, `DeliveryProvider`) with a `Simulated*` implementation. This is how the PDF's "simulated payments and delivery assignments" stays honest: real flow, replaceable provider.

## Folder structure
```
Food-for-Thought-2.0/
  README.md
  docs/                      <- these files
  backend/
    prisma/ schema.prisma, migrations/, seed.ts
    src/
      app.ts, server.ts, config/env.ts
      middleware/ auth.ts, error.ts, validate.ts
      modules/
        auth/ users/ catalog/ group-cart/ orders/ payments/
        scheduling/ partners/ packaging/ delivery/ swiggy-mcp/
      lib/ prisma.ts, money.ts, dates.ts, qr.ts
    tests/
  frontend/
    src/
      app/ (router, store, providers)
      components/ (ui/, layout/, restaurant/, cart/, checkout/)
      features/ (auth, catalog, groupCart, scheduling, partner, packaging)
      pages/
      api/ (client.ts and per-feature calls)
      lib/ hooks/ styles/
```

## Key design decisions
1. **Vite SPA instead of Next.js.** There is no SEO need, and C is already a client-routed React app, so a Vite port is the least migration.
2. **Express and Prisma instead of Nest and TypeORM.** Less boilerplate, faster to ship, and the schema is readable.
3. **Redux Toolkit kept.** Repos B and C already use it, so we do not migrate to Zustand just to migrate.
4. **Polling, not websockets.** The PDF doesn't require real-time. Group cart refreshes by polling every few seconds.
5. **Data comes from our database**, not Swiggy's private web endpoints (see `REPOSITORY_ANALYSIS.md`).
6. **Swiggy MCP is an adapter**, used where it adds real value (restaurant discovery), with the seeded database as the fallback so the demo never depends on a third party being up.
