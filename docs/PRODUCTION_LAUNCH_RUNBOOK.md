# GenZ Work OS — Production Launch Runbook

This runbook walks through deploying **GenZ Work OS** safely to staging and production using **Supabase Cloud + Vercel** (matching `genztechnologyhq` CI/CD conventions).

---

## 1. Environments & Supabase Projects

Create two isolated Supabase Cloud projects:
1. `genz-work-os-staging` (Vercel Preview / pre-prod rehearsal)
2. `genz-work-os-prod` (Vercel Production — e.g., `work.genz.et`)

### Auth Settings (Both Environments)
- **Disable public signup** (`Enable Signups` = **OFF**).
- Configure **Site URL** to your deployed domain (`https://work.genz.et`).
- Add Redirect URL: `https://work.genz.et/auth/callback`.
- Enable **custom SMTP / Resend** before rolling out invitations and password resets externally. (Until configured, single-use invite links can be copied directly from `/settings/admin` → **Invitations**.)

### Backups (Production)
- Confirm **daily automated Postgres backups** are enabled in Supabase Project Settings → Database → Backups.

---

## 2. Database Migrations & Seed

Run all 17 timestamped migrations (`0001`–`0017`) in strict filename order on **staging first**, then **production**:

```bash
# Link to the target Supabase project (staging first!)
npx supabase link --project-ref <YOUR_PROJECT_REF>

# Push all migrations 202612190001..202612190017
npx supabase db push

# Apply idempotent production-safe seed (1 org, 8 performance dimensions, 18 starter skills, ZERO fake users)
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
```

### Verify Storage Buckets
Confirm all 3 buckets exist with `public = false`:
- `avatars`
- `workspace-files`
- `private-files`

### Optional: Verify Security Suite Against Staging
`supabase/tests/01..06*.sql` can be run against a local/disposable Postgres 17 instance (never run test fixtures on production).

---

## 3. Environment Variables (Vercel)

Set these in Vercel Project Settings (**Preview** → staging keys, **Production** → prod keys):

| Variable | Scope | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Project API URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Publishable anon key (safe for browser; guarded by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | **Never** prefix with `NEXT_PUBLIC_`. Used strictly for invite acceptance, offboarding, and founder bootstrap. |
| `NEXT_PUBLIC_APP_URL` | Public | Deployed origin, e.g. `https://work.genz.et` |

---

## 4. Bootstrap the First Founder / Admin Account

Run once from a trusted operator machine (pointing `.env.local` or shell env vars at production):

```bash
FOUNDER_EMAIL="founder@genz.et" \
FOUNDER_NAME="Founder Name" \
FOUNDER_PASSWORD="<strong-unique-password>" \
npm run bootstrap:founder
```

Immediately sign in at `/login`, confirm access to `/settings/admin`, and rotate/delete the temporary shell variable.

---

## 5. Team Onboarding Checklist (Initial 6-Person Team)

1. Open `/settings/admin` → **Organization** and confirm:
   - Timezone: `Africa/Addis_Ababa`
   - Weekly meeting target: `3`
   - Friday knowledge-sharing default time: `15:00`
2. Open `/settings/admin` → **Dimensions** to tailor any review rubric wording.
3. Open `/settings/admin` → **Invitations** and create single-use invitations for the 5 teammates:
   - Backend Developer (`developer`)
   - Backend / Flutter Developer (`developer`)
   - Two Frontend Developers (`developer`)
   - UI/UX Designer (`designer`)
4. Create the initial internal product project **AgriX** (`AGX`, visibility `org`) under `/projects`.
5. Schedule the first **Friday Knowledge-Sharing** session under `/sessions`.
6. Remind everyone of keyboard shortcuts:
   - `⌘K` / `Ctrl+K`: Global workspace search (RLS-safe)
   - `⌘J` / `Ctrl+J`: Quick Daily Work Journal entry (3–5 min habit)

---

## 6. Post-Launch Verification Checklist

- [ ] `/api/health` returns `200` and security headers (`CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) are present, with no `X-Powered-By`.
- [ ] Unauthenticated requests to `/overview`, `/projects`, `/my/notes`, `/performance`, `/settings/admin` redirect (`307`) to `/login`.
- [ ] Verify public signup is disabled in Supabase Auth.
- [ ] Upload & download a test file in `workspace-files` (task/session) and `private-files` (journal/note); confirm signed URLs expire promptly.
- [ ] Open two browser sessions: verify live **Activity Feed** Realtime `"N new updates"` pill and **Notifications Bell** badge update.
- [ ] Confirm a second user **cannot** see another member's `personal_notes` via UI or `Cmd+K` search.
- [ ] Confirm a `developer` **cannot** access `/settings/admin` or another member's `/performance/[reviewId]`.
- [ ] Enable **Gitleaks** and **Trivy** CI workflows (`genztechnologyhq/.github`) on the GitHub remote repository.
