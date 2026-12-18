# Tech Stack

Free-tier facts were checked on 18 Dec 2026. They change; re-check before deploying.

| Layer | Choice | Why |
|---|---|---|
| Frontend | React 18, Vite, TypeScript (gradual), Tailwind CSS | C is React and Tailwind already. Vite replaces Parcel and CRA. |
| UI kit | Tailwind plus headless pieces as needed; shadcn/ui only if a component is missing | Avoid mixing MUI, Chakra, semantic-ui and styled-components (the three repos use all of them). Pick one system. |
| State | Redux Toolkit | Already used by B and C. |
| Routing | react-router v6 | Already used. |
| Backend | Node 20, Express, TypeScript | Smallest path from repo A's route style. |
| Validation | zod | Single schema for body validation. |
| Auth | JWT (httpOnly cookie or bearer) plus bcrypt | Fixes A's plaintext and no-password login. |
| ORM and DB | Prisma and PostgreSQL | Relational data (carts, splits, schedules, ledgers). |
| DB host | **Neon free** | Free plan lists 100 projects, 1 GB storage per project, 100 CU-hours per project per month, scale-to-zero after 5 minutes of inactivity, no credit card. First query after idle is slower, so warm it before the demo. |
| Frontend host | Vercel (hobby) | Static SPA; `vercel.json` already exists in repo C. |
| Backend host | **Render free web service** | Spins down after 15 minutes idle and takes about a minute to wake, with 750 free instance hours per month. Warm it up before recording and judging. Do not use Render's free Postgres (1 GB cap and a 30-day expiry). |
| Images | Static assets in the repo or Cloudinary free | No file uploads to Render's disk; its filesystem is ephemeral. |
| QR | `qrcode` (generate) and `html5-qrcode` (scan) | Fully client and server side, no paid service. |
| Maps | Not required by the PDF | Skip. Add only if time remains. |
| Redis, queues, websockets | **Not used** | Not justified by the PDF. |
| Tests | Vitest and Supertest | Jest config from C can be reused for the frontend. |

## Swiggy MCP
- Servers: `mcp.swiggy.com/food`, `/im`, `/dineout`. Docs: https://mcp.swiggy.com/builders/docs/
- Uses OAuth 2.1 with PKCE and phone and OTP login. Clients register through Dynamic Client Registration. `http://localhost` redirects work **without approval** for development; production needs an application.
- The docs describe food ordering as COD only. Tool counts differ between doc pages (14 vs 20 for Food), so **list the tools at runtime** (`tools/list`) instead of hardcoding names.
- Use: restaurant search and menus for discovery. Ordering through MCP uses real Swiggy accounts and orders, so **don't place live orders in the demo**. The group-split and scheduling logic is ours.
- Because login is per real Swiggy user, run the demo from localhost with a team member's account and keep the seeded fallback.

## Rejected
- Next.js: no SEO or SSR need.
- Microservices, RabbitMQ, 4 databases (repo B): unjustified for this scope.
- MongoDB (repo A): the data is relational.
- Firebase and Stripe (repo B): need keys and billing; the PDF asks for simulated payment.
