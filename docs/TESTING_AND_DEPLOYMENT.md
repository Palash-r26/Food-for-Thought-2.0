# Testing and Deployment

## Testing strategy
Test the rules the judges will probe, not everything.
- **Unit (Vitest):**
  - `computeShares`: BY_ITEMS matches the PDF example (50, 150, 100); EQUAL gives 100 each for 300 across 3; rounding sums exactly (for example 100 paise across 3).
  - `canEditMeal`: allowed on day -11 and -10 (boundary per Open item O4), blocked on day -9.
  - `cancelQuote`: early before prep, late before prep, prep started.
  - Container return: a second scan of the same QR awards nothing.
- **API (Supertest):** auth required, role checks (a customer cannot hit `/partner/*`), cross-vendor item rejected, cutoff returns 409.
- **Frontend:** a few React Testing Library tests (cart totals, checkout radio switches the amounts). Reuse repo C's Jest setup or switch to Vitest.
- **Manual script:** run the demo path end to end on the deployed URL before recording.

## Environment variables
Backend: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `PORT`, `SWIGGY_MCP_ENABLED` (optional), `CONTAINER_RETURN_POINTS` (optional; defaults to 10), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` for menu-photo uploads. `REDIS_URL` independently enables Redis catalog caching and is optional. Frontend: `VITE_API_URL`. Keep `.env` out of git; commit `.env.example`.

Cloudinary is the media store: create API credentials in its dashboard, add all three `CLOUDINARY_*` variables to the backend environment, and deploy. The server validates image contents and enforces a 5 MB size limit. Redis is a separate cache: create a Redis instance, add its TLS connection URL as `REDIS_URL`, and deploy. Catalog requests continue against PostgreSQL if Redis is not configured or is temporarily unavailable.

To copy the authorized seeded menu images from the source Cloudinary account into your own account without deleting or reseeding database records, run `cd backend && npm run seed:images`. The sync only accepts HTTPS URLs under `res.cloudinary.com/swiggy/image/upload/`, deduplicates identical source URLs, updates matching menu rows in place, and can be rerun to retry failures. The current seed URLs were checked on 18 Dec 2026 and all 35 unique images returned HTTP 404, so replacements or restored source files are needed before this migration can succeed. The full `npm run seed` script is destructive and deletes existing records; do not run it against a database whose data must be preserved.

## Local development
```
cd backend && npm i && npx prisma migrate dev && npx prisma db seed && npm run dev
cd frontend && npm i && npm run dev
```

## Production deployment (free tiers, checked 18 Dec 2026)
1. **Neon**: create a project, copy the pooled connection string into `DATABASE_URL`. Free plan: 1 GB per project; compute suspends after 5 minutes idle.
2. **Render** (Web Service, Free): root `backend`, build `npm i && npx prisma generate && npx prisma migrate deploy && npm run build`, start `node dist/server.js`. Add `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, the three Cloudinary variables, and (if using Redis) `REDIS_URL` in the Render environment settings. Free services sleep after 15 minutes idle and take about a minute to wake. **Open the app a few minutes before the demo or recording**, and set up an uptime ping if you want it always warm.
3. **Vercel**: root `frontend`, framework Vite, set `VITE_API_URL` to the Render URL. Add an SPA rewrite to `index.html`.
4. Set `CORS_ORIGIN` on Render to the Vercel URL.

## Swiggy MCP notes
Works on `http://localhost` without approval; production access requires applying. So demo MCP from a local run, and keep the deployed site on the seeded fallback.

## Confidentiality
The hackathon rules forbid publishing prototype material publicly without Swiggy's approval. Keep the GitHub repo and the deployed URL private or unlisted until approved, and don't post the demo video.
