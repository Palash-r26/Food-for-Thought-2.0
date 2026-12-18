# Repository Analysis

Three repositories were supplied (a fourth was expected; only three exist). This is a **static source review**: files, dependencies, models and controllers were read. The apps were **not run or rendered**, so UI quality is judged from component structure and styling approach. A visual pass is the first task in `MERGE_AND_IMPLEMENTATION_GUIDE.md`.

## Repo A: `Swiggy-Clone-main_1` (MERN)
- **Stack:** Create React App (JS), Redux with thunk, styled-components, FontAwesome. Express and Mongoose (MongoDB), bcryptjs and jsonwebtoken installed.
- **Frontend:** `Pages/` (Home, Landing, ProductDetail, Checkout) and `components/` (Navbar, SideNav, Slider, TopPicks, Premium, Checkout/*, Landing/* including Login, Signup, Footer, Jumbo section). About 14 Redux slices.
- **Backend (about 250 lines):** models `register`, `login`, `product`, `cart`. Routes `/user`, `/login`, `/products`, `/cart`.
- **Strengths:** a complete landing, signup and login flow; a checkout page with address and cart items; a simple, readable API shape.
- **Problems found in the code:**
  - **Hardcoded MongoDB Atlas credentials** in `server/src/configs/db.js`. They are public; never reuse them and treat that cluster as compromised.
  - Passwords are stored in **plaintext** (`Register.create(req.body)`) even though bcryptjs is installed.
  - `/login` checks only the mobile number (no password or OTP) and returns the whole user document.
  - `GET /user/register` returns **every user** including passwords. No auth middleware, no JWT use, no validation.
  - The client calls a hosted `swiggy-server.onrender.com`, not a configurable base URL.
  - The cart is one global collection with a `user` string; no orders, payments or restaurants.
  - CRA is deprecated; the Redux layout is boilerplate-heavy.
- **Verdict:** reuse as UI reference for the landing and login screens and the checkout layout. **Do not reuse the backend.**

## Repo B: `swiggy-clone-full-stack-master` (Nx and pnpm monorepo)
- **Stack:** TypeScript. NestJS microservices (user, restaurant, cart, order, payment, delivery, event-listener), TypeORM with Postgres, RabbitMQ, Docker Compose (4 Postgres instances plus RabbitMQ plus an nginx proxy), commitlint/husky. Frontend `swiggy-app` is CRA with Chakra UI, Redux Toolkit, Stripe, Firebase and framer-motion.
- **Strengths:** the best **domain model**. There are entities for restaurant, dish, restaurant address, user address and preference, and an ERD in `diag/erd.png`. The frontend has typed components (cart, checkout with COD, UPI, wallet, card and OTP steps, dish card, restaurant card and list, auth) and an ERD and architecture diagram to learn from.
- **Problems:**
  - Far too heavy for a 4-day build: 7 services, a message queue, 4 databases.
  - README sections are "TBD". The service folders look like scaffolds of about 30 files each. Not verified end to end.
  - Needs Firebase and Stripe keys, so it cannot run for free as shipped.
  - No LICENSE file found.
- **Verdict:** mine it for **entity design and TypeScript component patterns**. **Do not adopt the microservice architecture.**

## Repo C: `swiggy-clone-main` (Parcel, Tailwind)
- **Stack:** React, Tailwind, MUI icons and components, Redux Toolkit, react-router (lazy routes), react-toastify, shimmer loaders, Jest tests. `package.json` license ISC. Vercel config present.
- **Frontend only** (about 1,600 lines across pages and components): Home (Banner, TopRest, OnlineRest, FilterRes, ResCard, ResCategory), ResMenu, Search, Offers, Help, Cart and CartPage, ThankYou, Offline and Error pages, shimmer placeholders for each list, hooks for data and online status.
- **Strengths:** the tidiest component split, a cart slice with add, remove, decrease and clear, Tailwind (easy to restyle consistently), good loading and offline states.
- **Problems:**
  - Data comes from **Swiggy's private web endpoints** (`swiggy.com/dapi/...`) called from the browser. These are undocumented, can block or break (CORS, rate limits, terms), and use hardcoded coordinates. Not suitable as a data source.
  - `SignIn` is fake (navigates home). The username is hardcoded ("Govind").
  - No backend. Committed `dist/` and `coverage/` folders should be deleted.
- **Verdict:** **primary UI base.** Keep its components, Tailwind and shimmers; replace the data layer with our API.

## Comparison
| Area | A | B | C | Choice |
|---|---|---|---|---|
| Home and discovery UI | basic | moderate | **best structure** | C |
| Restaurant menu page | product detail | moderate | **good** | C, extended |
| Cart | Redux and Mongo | **Redux, typed** | RTK slice | C slice plus B patterns |
| Checkout | **good layout** | payment-step components | basic | A layout plus B step components, simulated payment |
| Landing, login, signup | **complete** | Firebase OTP | fake | A visuals, new JWT auth |
| Domain and database model | weak | **best** | none | B ideas, rebuilt in Prisma |
| Backend | insecure | over-engineered | none | new single Express service |
| Tests | none | spec stubs | some Jest | C's Jest setup |

## Selected components and reasoning
- UI base is **C** because it already uses Tailwind, which gives one consistent design system and the easiest merge.
- Port **A's** landing, login, signup and checkout visuals into Tailwind.
- Take **B's** TypeScript types and entity relationships as the reference for the new schema.
- The backend is rewritten small: A's route style, a secure implementation, B's domain concepts.

## Known gaps in this analysis
- Not run: UI and runtime behaviour unverified.
- Not checked: dependency vulnerability audit, B's service internals beyond entities and file lists.
- A fourth repo was mentioned but never arrived.
