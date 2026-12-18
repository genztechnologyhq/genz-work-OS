# GenZ Work OS

> **Work. Document. Learn. Grow.**  
> Private internal operating platform for **GenZ Technology** (`genztechnologyhq` · [genz.et](https://genz.et)).

**Current status:** Phase 1 — Foundation implemented. Phases 2–6 are planned (see [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md)).

## What Is Built in Phase 1

- **Next.js 16 (App Router) + React 19 + TypeScript strict + Tailwind CSS 4 + shadcn/ui**
- **Closed, invitation-only authentication** (`enable_signup = false`, hashed single-use `/invite/[token]` links expiring in 7 days, password reset, `src/proxy.ts` route protection, JWT validation via `supabase.auth.getUser()`)
- **PostgreSQL foundation (8 tables) with `ENABLE` + `FORCE ROW LEVEL SECURITY`:**
  - `organizations`, `profiles`, `organization_members`, `organization_invitations`, `audit_logs`, `performance_dimensions`, `skills`, `member_skills`
  - Last active `founder_admin` lockout safeguard & automatic audit logging triggers
  - Private `avatars` Storage bucket (PNG/JPEG/WebP, max 5 MB, signature check, signed URLs)
- **Live Phase 1 UI:**
  - Responsive app shell (collapsible desktop sidebar, mobile drawer, header user menu, org context, loading/empty/error states)
  - `/login`, `/forgot-password`, `/reset-password`, `/invite/[token]`
  - `/overview` (Phase 1 foundation dashboard)
  - `/team` & `/team/[userId]` (searchable team directory by role & skill)
  - `/my/profile` (profile editor, private avatar upload, skills & learning interests)
  - `/settings` & `/settings/admin` (Founder/Admin invitations, member roles/deactivation, org cadence settings, audit log)
  - Clean phase-gated placeholders for Projects, My Tasks, Activity Feed, Work Journal, Knowledge Hub, Learning & Dev, Meetings & Sessions, Performance, My Goals, and My Private Notes

## Documentation

- [`docs/PRODUCT_REQUIREMENTS.md`](./docs/PRODUCT_REQUIREMENTS.md)
- [`docs/TECHNICAL_ARCHITECTURE.md`](./docs/TECHNICAL_ARCHITECTURE.md)
- [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md)
- [`docs/USER_ROLES_AND_PERMISSIONS.md`](./docs/USER_ROLES_AND_PERMISSIONS.md)
- [`docs/USER_FLOWS.md`](./docs/USER_FLOWS.md)
- [`docs/IMPLEMENTATION_PLAN.md`](./docs/IMPLEMENTATION_PLAN.md)

## Quick Start (Local)

1. **Install dependencies** (Node.js 22+, `npm`):
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` (never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`).

3. **Start local Supabase & apply migrations + seed** (requires Docker):
   ```bash
   npx supabase start
   npx supabase db reset
   ```
   (On hosted Supabase staging/prod, link the project and run `npx supabase db push`, then apply `supabase/seed.sql` once, and set `enable_signup = false` in Auth settings.)

4. **Bootstrap the initial Founder / Admin account:**
   ```bash
   export NEXT_PUBLIC_SUPABASE_URL=...
   export SUPABASE_SERVICE_ROLE_KEY=...
   FOUNDER_EMAIL="founder@genz.et" \
   FOUNDER_NAME="Your Name" \
   FOUNDER_PASSWORD="StrongPassword123!" \
   npm run bootstrap:founder
   ```

5. **Run the dev server:**
   ```bash
   npm run dev
   ```

## Scripts

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint check |
| `npm run format:check` | Prettier check |
| `npm test` | Vitest unit tests |
| `npm run db:test` | Run `supabase/tests/*.sql` pgTAP RLS suite against local Supabase |
| `npm run db:types` | Regenerate `src/lib/supabase/database.types.ts` from local Supabase |
| `npm run bootstrap:founder` | One-time CLI script to create the first active `founder_admin` |
