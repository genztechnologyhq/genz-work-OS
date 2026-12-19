# GenZ Work OS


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
