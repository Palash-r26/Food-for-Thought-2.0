# Frontend/backend audit and remediation plan

## Scope and confidence

This is a static review of the active Express/TypeScript/Prisma backend and React/Vite frontend, plus the local checks recorded below. It does not certify the deployed Render or Vercel configuration. No database seed or deployment was run for this review.

## Current verification

- Backend Prisma schema validation and TypeScript build pass.
- Backend non-database tests pass: 17 tests across domain rules and seed-image URL validation.
- Frontend tests pass: 8 tests; the production build passes.
- Frontend dependency audit reports zero vulnerabilities after updating Vite, Vitest, and PostCSS.
- Local browser check confirmed Lenis enables smooth scrolling, scrolling to the vendor section works, and Lenis turns off when reduced motion is enabled. The backend was not running, so vendor API calls failed; this was a UI smoke check, not an API connection test.
- `git diff --check` passes (Git reports existing LF/CRLF normalization warnings for two docs).
- The returnable-container API now includes the QR payload for each eligible container, and an API assertion covers it. The API integration suite has not been run because no isolated staging database is configured.
- These checks do not replace the API integration suite. The current R3.5 migration has not been applied, and its API integration test has not been run against an isolated database.
- A prior baseline run passed 28 backend API tests and 4 frontend tests before the current R3.5 changes; treat that as historical evidence, not verification of the current worktree.

## Findings

| Priority | Finding | Evidence/status | Remediation |
|---|---|---|---|
| Release blocker | R3.5 is implemented locally but not integration-verified or deployed. | The additive migration adds `Vendor.verificationDocumentRef`; current schema validation, backend build, frontend tests, and frontend build pass. | Apply the migration to an approved isolated staging database, run the focused R3.5 API test and full API suite there, then perform the authenticated partner/admin walkthrough. Do not apply it to production without explicit approval. |
| Release blocker | Render/Vercel connectivity and deployed environment settings are unverified. | The local frontend defaults to `http://localhost:4000/api/v1` when `VITE_API_URL` is unset. Provider dashboards and an authenticated deployed walkthrough were not available during this review. | Check only variable names/presence in provider settings (never print values); verify Vercel's API URL, Render's CORS allowlist and required backend settings, health endpoint, cookies/CORS, and browser network responses against staging. |
| High | Return QR loading used one API request per eligible container. | Fixed locally: `/containers/returnable` now returns the QR payload alongside each container after filtering by the authenticated customer and delivered order. An integration assertion was added but has not run yet. | Run the API suite on isolated staging and confirm owner/eligibility behavior; keep the individual QR endpoint's authorization checks for compatibility. |
| High | Not all displayed photos are delivered through Cloudinary, and some historical seed image sources are broken. | `HomePage` hardcodes Unsplash URLs; partner-uploaded menu images use Cloudinary. The existing tracker records 35 unique historical seed URLs returning 404. | Replace broken seed assets with reviewed/licensed sources and migrate menu image URLs to Cloudinary. Decide whether homepage art must also be hosted there; do not copy unlicensed images. Add a visible fallback for failed image loads. |
| Medium | Image loading was not consistently optimized. | Fixed locally for below-the-fold images on `HomePage`, `VendorPage`, and `PartnerMenuPage` with lazy loading and async decoding. Homepage hero images remain eager. Historical/broken image sources and Cloudinary migration remain open. | Replace broken seed assets with reviewed/licensed sources and Cloudinary-hosted assets. Add a visible fallback for failures and reserve image dimensions to avoid layout shift. |
| Medium | Smooth scrolling did not use Lenis and route lazy loading is partial. | Lenis is now installed and enabled except when reduced motion is requested; the local browser check verified the preference toggles. Some core pages remain eager. | Measure route bundle/navigation performance before changing route boundaries; retain reduced-motion and keyboard behavior. |
| Medium | API client hid malformed successful JSON responses. | Fixed locally: malformed successful JSON now throws `ApiError` with `INVALID_RESPONSE`; focused client tests cover successful JSON, malformed success, and structured API errors. | Keep the explicit `204` handling and run the complete frontend suite in CI. |
| Medium | Redis is optional and currently caches only catalog data. | Vendor/menu results use Redis with a 60-second TTL; cache failures fall back to PostgreSQL. Catalog invalidation scans `catalog:*` keys. Auth, order, delivery, and reward responses are not cached, which avoids sharing user-specific results. | Keep authorization-sensitive data uncached. Measure catalog hit rate and invalidation cost; if key volume grows, replace full key scans with a version/tag invalidation scheme. Verify Redis TLS and availability in production without disclosing credentials. |
| Security check | Frontend tooling had known advisories. | Vite, Vitest, and PostCSS were updated to patched releases; `npm audit` now reports zero vulnerabilities. | Keep the audit in routine checks and upgrade deliberately when new advisories are reported. |
| Needs measurement | Database query/index performance is not established by builds or unit tests. | Services generally use selected fields, but no staging query-plan or representative-load review was part of this pass. | Review Prisma query logs/metrics and `EXPLAIN ANALYZE` on staging with representative data. Add indexes only for observed slow/filter/order patterns, and verify pagination/limits for growing lists. Never run query-plan experiments against production data without approval. |
| Needs walkthrough | Inner-page visual consistency and full user journeys have not been rechecked in an authenticated browser. | Compilation and unit tests do not verify layout, empty/error states, responsive behavior, or complete flows. | Use the staging walkthrough below to check partner setup, menu/photo upload, orders and simulated delivery, return QR/rewards, and sanitation/recycling. Record concrete page/viewport issues before changing shared styles. |
| Security check | No local scan proves deployed secrets are safe. | Backend configuration reads secrets from server environment; frontend API URL is configuration, not a secret. Current high-confidence pattern scans found no matches in `frontend/src`, `backend/src`, or `frontend/dist`; provider settings still need verification. | Inspect provider variable names/presence without exposing values. Keep Cloudinary credentials, JWT secret, and database/Redis URLs server-side. Rotate any credential if exposure is discovered. |

## Remediation sequence

1. **Establish a safe staging target.** Confirm an isolated database and test accounts. Do not seed the configured production database.
2. **Finish R3.5 verification.** Apply its additive migration to staging only, run the R3.5 authorization/ownership/badge tests and the complete API test suite, then verify partner submission and admin review in the browser.
3. **Verify API connections.** Exercise each active API area—auth, vendors/menu, group carts, scheduling, partner menu/profile, partner orders/delivery, containers/rewards/recycling, and admin verification. Check browser network responses, CORS, cookies, error states, and database side effects. Keep tests repeatable and isolated; do not repeatedly mutate production data.
4. **Verify the QR optimization.** Run the API integration assertions on staging to confirm payloads are only returned for the signed-in customer's delivered packaging.
5. **Repair image delivery.** Replace broken seed-image mappings with licensed assets, upload approved menu photos to Cloudinary, and validate rendered URLs and transformations. Do not retry the known broken seed sources.
6. **Apply measured performance improvements.** Assess remaining route chunking and use staging query/cache metrics before changing indexes or cache policy. Do not cache personalized order/reward responses in shared Redis keys.
7. **Resolve the UI audit.** Walk the relevant routes at desktop and mobile widths; fix observed spacing, typography, overflow, loading/empty/error states, and image fallbacks using existing shared components. Lazy image loading and reduced-motion-aware Lenis are implemented locally.
8. **Verify deployment last.** Confirm provider setting names/presence without exposing values, deploy only after migration and tests are approved, then check health, browser console/network, CORS/cookie behavior, and the same authenticated journeys on the deployed URL.

## Acceptance checklist

- [ ] R3.5 migration and API suite pass on isolated staging; no seed is run.
- [ ] All frontend API call groups have an authenticated or public end-to-end check appropriate to their access level.
- [ ] QR authorization, eligibility, one-time redemption, and reward accounting tests pass.
- [ ] No server credentials appear in frontend source or built assets; deployed configuration is verified without revealing values.
- [ ] Broken image URLs are replaced with approved assets; Cloudinary delivery and responsive transformations are verified.
- [ ] Lazy loading, route loading, and query/cache changes are supported by measurements and regression tests.
- [ ] Partner, delivery, and return/reward journeys pass on mobile and desktop in staging and, after approval, deployment.

Out of scope per owner instruction: campus survey/interviews, business-case slides, video deliverables, and deadline work.
