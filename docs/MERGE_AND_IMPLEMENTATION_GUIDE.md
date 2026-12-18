# Merge and Implementation Guide

Target: your repo `Food-for-Thought-2.0` with `backend/`, `docs/`, `frontend/`. Extract each ZIP into its **own scratch folder outside the repo** and copy files in deliberately.

## Step 0. Before copying anything (30 minutes)
1. Run repo C (`npm i && npm start`) and repo A's client; screenshot every page. Confirm the UI choices in `REPOSITORY_ANALYSIS.md`.
2. **Do not use repo A's `db.js` or its Atlas cluster.** The credentials in it are public.
3. Check licences: C is ISC; A and B ship no LICENSE file. Prefer copying UI structure and re-writing logic, and credit the sources in the README.

## Step 1. Frontend skeleton (from C)
1. `npm create vite@latest frontend -- --template react-ts`, then add `tailwindcss`, `react-router-dom`, `@reduxjs/toolkit`, `react-redux`, `react-toastify`, `react-icons`.
2. Copy from C, **keep**: `components/*` (Header, Footer, ResCard, RestaurantCard, TopRest, OnlineRest, FilterRes, Banner, CategoryItems, ResCategory, FAQCard, EmptyCart, ToggleSwitch), `shimmers/*`, `pages/{Cart,CartPage,ResMenu,Search,Offers,Help,ThankYou,Offline,Error}.js`, `hooks/useOnlineStatus.js`, `store/cartSlice.js`, `tailwind.config.js`, `index.css`, `__tests__`.
3. **Do not copy:** `dist/`, `coverage/`, `.parcel*`, `sum.js`, MUI and semantic-ui packages (replace the few MUI icons with `react-icons`).
4. Convert `.js` to `.tsx` file by file as you touch it. Loose typing is fine at first.

## Step 2. Replace the data layer
- Delete `utils/constants.js` URLs that point to `swiggy.com/dapi`. Replace `useRestaurantsData`, `useResMenu`, `useRestaurantSearch` with calls to `api/client.ts` (`GET /vendors`, `GET /vendors/:id/menu`).
- Map our API fields to what the components expect (C reads Swiggy's nested `card.info` shape): write one adapter function `toCardInfo(vendor)` rather than editing every component.
- Replace the hardcoded `"Govind"` in `App.js` with the logged-in user from the auth slice.

## Step 3. Bring in A's screens
Port into Tailwind (rewrite the styled-components): `Landing/` (Jumbo, Restaurants, Footer), `Login.js`, `Signup.js`, and the `Checkout/*` layout (address, item cart, delivery summary). Wire them to `/auth/*` and the new checkout. Drop A's 14 Redux folders; use `authSlice`, `cartSlice` and RTK Query or thin fetch helpers.

## Step 4. Backend (new, `backend/`)
1. `npm init`, add `express cors helmet zod jsonwebtoken bcryptjs prisma @prisma/client`; dev: `typescript tsx vitest supertest`.
2. Paste the schema from `DATABASE_SCHEMA.md`; `npx prisma migrate dev`; write `seed.ts` (about 12 restaurants, 3 mess, 3 tiffin vendors, menus, 1 admin, 1 rider, demo students).
3. Use repo A's route layout as a pattern only; implement real `auth` middleware, validation and error handler.
4. Use B's entity files (`restaurant.entity.ts`, `restaurant.dish.entity.ts`, `user.address.entity.ts`) for field ideas only.

## Step 5. Implement the PDF features, in this order
1. **Group cart and split** (R1): pure function `computeShares(items, mode)` with unit tests first, then endpoints, then UI.
2. **Scheduler and cutoff** (R2): pure `canEditMeal(date, now)` and `cancelQuote(meal, now, policy)`; tests for day -11, -10, -9 and prep started.
3. **Partner dashboard** (R3): register, menu CRUD, orders, simulated rider assignment, admin verify and badge.
4. **Return and Earn** (R4): container QR issue, rider scan, one-time points award, reward redemption at checkout.
5. Swiggy MCP adapter (H1), then optional extras if time remains.

## Conflict resolution
- Three state-management styles: keep RTK only.
- Three UI kits: keep Tailwind only.
- Duplicate pages (A's Checkout vs C's CartPage): use C's cart page for editing, A's layout for the address and summary step.
- Environment: `VITE_API_URL` on the frontend; `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` on the backend. No keys in the repo.

## Definition of done per feature
Frontend screen, API endpoint, DB persistence, a test of the core rule, and a row ticked in `PROGRESS_TRACKER.md`.
