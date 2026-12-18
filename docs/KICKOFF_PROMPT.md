# Kickoff prompts

Paste **Prompt 1** first. When it reports "Phase 1 done", paste the next one. One prompt per session keeps the work reviewable.

---
## PROMPT 1: START (setup + browse/cart/login)

```
You are building the Round 1 prototype for Swiggy "Food for Thought 2.0" in this repository. Today is 18 Dec 2026; Round 1 closes 22 Dec 2026 23:59 IST (unconfirmed, so plan to finish early). Code is 30% of the score, so favor a working, demo-able core over breadth.

STEP 1: READ FIRST (before writing code), then reply with a summary of at most 15 lines:
docs/00_START_HERE.md, PROJECT_OVERVIEW.md, REQUIREMENTS.md, MERGED_ARCHITECTURE.md, TECH_STACK.md, MERGE_AND_IMPLEMENTATION_GUIDE.md, DATABASE_SCHEMA.md (+ docs/schema.prisma), API_DOCUMENTATION.md, CODING_STANDARDS.md, UI_UX_GUIDELINES.md, TESTING_AND_DEPLOYMENT.md, REQUIREMENT_IMPLEMENTATION_MAP.md, DEVELOPMENT_ROADMAP.md, PROGRESS_TRACKER.md.

DECISIONS ALREADY MADE (do not re-open them):
1. Architecture = docs/MERGED_ARCHITECTURE.md: create NEW `backend/` (Node 20, Express, TypeScript, Prisma, PostgreSQL, zod) and NEW `frontend/` (Vite, React 18, TypeScript, Tailwind, Redux Toolkit, react-router v6). The existing `apps/` and `packages/` (NestJS) are LEGACY reference: do not run, extend or delete them. No Firebase, Stripe, RabbitMQ, MongoDB.
2. Use docs/schema.prisma (already corrected). Pin prisma@6.19.3 and @prisma/client@6.19.3 (Prisma 7 rejects `url = env(...)`).
3. UI base = reference/swiggy-parcel-ui (ISC). Landing/login/signup/checkout visuals come from reference/swiggy-mern-client and must be REWRITTEN in Tailwind (no styled-components, no copied code). Follow MERGE_AND_IMPLEMENTATION_GUIDE Steps 1-3, including the `toCardInfo(vendor)` adapter, and replace the hardcoded user "Govind" with the logged-in user.
4. Open items O1-O6: use the defaults in REQUIREMENTS.md and record each as "assumed" in PROGRESS_TRACKER.md.
5. Money is integer paise everywhere (helper `formatRupees(paise)`). All rules (totals, splits, cutoffs, refunds) are server-side. Anything simulated is labelled "Simulated" in the UI.
6. Seed data: build backend/prisma/seed.ts from scripts/seed-data/dishes.json (83 dishes, prices in rupees: convert to paise): about 12 restaurants, 3 mess, 3 tiffin vendors (mark 2 of the 6 mess/tiffin as verified), 1 admin, 1 rider, 3 demo students. Any demo schedule dates must be >= 11 days in the future when the seed runs.
7. Never commit secrets. Commit `.env.example` only. Add .gitignore entries.

STEP 2: DO PHASE 0 AND PHASE 1 ONLY (do NOT start R1-R4):
a. backend: app.ts/server.ts, config/env.ts (zod), AppError + error middleware (format in API_DOCUMENTATION.md), validate middleware, helmet, restricted CORS, rate limit on /auth/*.
b. auth: POST /auth/register, POST /auth/login, GET /me. bcrypt, JWT with short expiry, roles CUSTOMER/PARTNER/RIDER/ADMIN (register may only create CUSTOMER or PARTNER), requireRole middleware. Never return passwordHash.
c. prisma migration + seed.ts; catalog: GET /vendors (type, q, verified filters) and GET /vendors/:id/menu.
d. frontend: scaffold, Tailwind with one `brand` color token, router, store (auth + cart slices), api/client.ts. Port from the Parcel UI: Home, restaurant menu, Search, Cart, shimmers, Offline and Error pages. Add login and signup pages. Vendor cards show a green trust badge when `verified`.
e. tests (Vitest + Supertest): password is stored hashed; wrong password gives 401; a CUSTOMER calling a PARTNER route gives 403; passwordHash never appears in any response.
f. deployment files: backend and frontend `.env.example`, `frontend/vercel.json` with an SPA rewrite, and the Render build/start commands in the README.
g. keep docs/PROGRESS_TRACKER.md and REQUIREMENT_IMPLEMENTATION_MAP.md updated as items change state.

VERIFICATION IS MANDATORY before you say "done": run `prisma validate`, `tsc --noEmit` in both apps, the tests, and `npm run build` in both; start the backend against a real Postgres (local or Docker) and call register, login, /me and /vendors with curl. Paste the actual results. List anything you could not verify. Do not claim something works unless you ran it.

WORKING RULES: small conventional commits; if blocked for more than 10 minutes, take the docs' default and note it; ask me only for things only I can provide (e.g. a Neon DATABASE_URL). Stop after Phase 1 with: what works, what does not, and the exact commands I should run.
```

---
## PROMPT 2: R1 Group cart and split
```
Read docs/REQUIREMENTS.md R1, API_DOCUMENTATION.md "R1 Group cart", DATABASE_SCHEMA.md "Split rounding rule", TESTING_AND_DEPLOYMENT.md unit tests. Implement R1 end to end, in this order:
1. Pure function computeShares(items, mode) in backend/src/lib or the group-cart module. WRITE THE TESTS FIRST: BY_ITEMS gives 5000/15000/10000 paise for the PDF example (50/150/100 rupees); EQUAL gives 10000 each for 30000 across 3; 100 paise across 3 gives 34/33/33 and sums exactly; a member who added nothing pays 0 in BY_ITEMS.
2. Endpoints exactly as in API_DOCUMENTATION.md: create (invite code), join by code, get (members, per-person subtotals, both split previews), add item (409 if the vendor differs; price snapshotted from MenuItem on the server, never from the client), delete item (only the person who added it), set address (host only), checkout (BY_ITEMS or EQUAL; creates Order, OrderItems and PaymentShares in ONE transaction; asserts sum(shares) == total - discount; only members may check out; a cart can be checked out once).
3. Frontend: group cart screen with member chips and subtotals, invite code with copy button, same-restaurant lock banner, address picker, two radio cards showing live per-person amounts, a clearly labelled "Simulated payment" confirm. Poll the cart every 4 seconds.
4. Supertest: cross-vendor item gives 409, non-member gets 403, double checkout gives 409.
Verify by running tests and a scripted 3-user flow with curl; report actual output. Update the tracker.
```

---
## PROMPT 3: R2 Meal scheduling
```
Read REQUIREMENTS.md R2 and Open items O1, O4, O6, API "R2 Scheduling", the CancellationPolicy model and the UI "Scheduler" and "Cancel dialog" patterns. Implement R2:
1. Pure functions first, with tests: canEditMeal(mealDate, now) (allowed on day -11 and -10, blocked on day -9; the reference point is the START of the meal's date, O4) and cancelQuote(meal, now, policyRows) returning {daysBefore, prepStatus, feePaise, refundPaise, policyRule}. Defaults (O1): cancel on or before the cutoff = 100% refund; after the cutoff while prep NOT_STARTED = 50%; prep STARTED or READY = 0%. Policy rows live in the CancellationPolicy table and are seeded.
2. Endpoints: create schedule, add meal (date must be in the future; unique per schedule+date+slot; meals created inside the 10-day window are locked from creation, O6), PATCH meal (409 CUTOFF_PASSED), GET cancel-quote, POST cancel (records a simulated refund, idempotent), partner GET /partner/schedule?from&to and PATCH prep status.
3. Frontend: date x Breakfast/Lunch/Dinner grid, menu picker per cell, lock icon with an explanation inside the window, cancel dialog that shows days before, prep state, fee and refund BEFORE confirming. Partner "Upcoming schedule" tab.
4. Tests for day -11, -10, -9, prep started, and double cancel. Verify and report actual output; update the tracker.
```

---
## PROMPT 4: R3 Partners + R4 Return and Earn
```
Read REQUIREMENTS.md R3 and R4, API "R3 Partners" and "R4 Packaging", UI "Partner dashboard" and "Return and Earn". Implement:
R3: partner registration (Vendor type MESS or TIFFIN + fssaiNo), menu CRUD (a partner can only touch their own vendor), partner orders list and status changes, simulated rider assignment (SimulatedDeliveryProvider behind a DeliveryProvider interface), admin verify endpoint (badge only if BOTH businessChecked and foodSafetyChecked are true), trust badge on cards, dashboard tabs Orders / Upcoming schedule / Menu / Containers.
R4: issue containers for an order (each gets a unique qrToken, rendered with `qrcode`), rider scans with `html5-qrcode` plus a manual-entry fallback (cameras are unreliable in demos), POST /container-returns/verify awards points ONCE per container (second scan gives 409 and awards nothing), RewardLedger balance, redeem points as a discount at checkout (O2: 10 points per container, 1 point = Rs 1; never let a discount exceed the total), container status flow SANITIZING -> REUSABLE or RECYCLED.
Tests: double scan awards once, customer cannot hit /partner/*, discount cannot exceed total, badge needs both checks. Verify and report real output; update the tracker.
```

---
## PROMPT 5: Swiggy MCP, polish, demo, deploy
```
1. Swiggy MCP adapter (H1): server-side module `swiggy-mcp`, enabled only when SWIGGY_MCP_ENABLED=true. Connect to https://mcp.swiggy.com/food over Streamable HTTP, OAuth 2.1 + PKCE with Dynamic Client Registration, run from localhost. Call tools/list at runtime (never hardcode tool names beyond what tools/list returns). GET /swiggy/restaurants?q= must fall back to the local catalog on ANY error, and the UI shows a "Discover via Swiggy" toggle. Do NOT place live orders. Before building, read https://mcp.swiggy.com/builders/docs/start/authenticate/ and tell me if access needs approval; if it does, build the adapter and the fallback and tell me it is untested live.
2. Responsive pass (phone first, 44px touch targets), accessibility basics, empty and error states, every simulated action labelled.
3. Write docs/DEMO_SCRIPT.md: a 3-minute click-by-click path (login -> group cart 3 users -> split -> schedule with locked cell -> cancel quote -> partner dashboard -> QR return -> points).
4. Deployment checklist for Neon + Render + Vercel from TESTING_AND_DEPLOYMENT.md, including warming both services before recording. Keep repo and URL private.
5. Final verification: all tests, both builds, and the demo path run end to end; report real results and anything unverified.
```
