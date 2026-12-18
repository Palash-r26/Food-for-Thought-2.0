# Coding Standards

## Naming
- Files: React components `PascalCase.tsx`; everything else `camelCase.ts`; folders `kebab-case` or feature names.
- Variables and functions `camelCase`; types and components `PascalCase`; constants `UPPER_SNAKE`.
- DB: Prisma models `PascalCase`, fields `camelCase`. Endpoints are plural nouns (`/group-carts`).
- Money variables end in `Paise` (`totalPaise`).

## Folder organization
Follow `MERGED_ARCHITECTURE.md`. Backend code is organized by domain module (`routes`, `controller`, `service`). Business rules live in `service` or pure functions, never in route handlers or React components.

## Error handling
- Throw `AppError(status, code, message)` in services; one error middleware formats the response (see `API_DOCUMENTATION.md`).
- Never return stack traces or raw DB errors to the client.
- The frontend shows toast messages from `error.message` and never swallows errors silently.

## Security
- Hash passwords with bcrypt; never return `passwordHash`. Never log secrets.
- JWT secret from env; short expiry; verify in `auth` middleware; check role and ownership on every protected route (a user can touch only their own carts and schedules).
- Validate every body, query and param with zod.
- `helmet`, a restricted CORS origin, and rate limiting on `/auth/*`.
- All money, split, cutoff and refund logic is **server-side**.
- No credentials in git. Repo A's committed database credentials are the example of what not to do.

## Reusable components
Build once, reuse everywhere: `Button`, `Card`, `Badge` (including TrustBadge), `Modal`, `Money`, `EmptyState`, `Shimmer`. Features compose these.

## Quality
TypeScript strict on new code, ESLint and Prettier, small PRs, and each rule-bearing function has a unit test (see `TESTING_AND_DEPLOYMENT.md`). Keep documents in sync when behavior changes.
