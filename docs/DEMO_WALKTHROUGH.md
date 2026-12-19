# GenZ Work OS — Team Demo Walkthrough & Reversible Seed Pack

> **Nothing has been inserted into your database.**
> The scripts in `scripts/demo-seed.ts` and `scripts/demo-cleanup.ts` are **opt-in only** and require explicit confirmation flags (`--confirm-demo-seed` / `--confirm-demo-cleanup`). Every demo account uses `@demo.genz.et` and every demo project uses a `demo-*` slug so cleanup leaves your real Founder account and data untouched.

---

## 1. Cast of Demo Personas (Mirrors the Real GenZ Team)

| Role in App | Name | Email | Daily Focus |
| :--- | :--- | :--- | :--- |
| `product_manager` | **Selamawit Bekele** (`Selam`) | `selam.pm@demo.genz.et` | Sets up projects, schedules Friday sharing, runs private monthly/intern reviews |
| `project_lead` | **Abebe Tadesse** (`Abebe`) | `abebe.backend@demo.genz.et` | Leads **AgriX Platform**, ships auth/RLS, records completion evidence & ADRs |
| `developer` | **Yonas Alemu** (`Yonas`) | `yonas.flutter@demo.genz.et` | Builds offline-first Flutter sync queue, logs debugging notes, presents Friday sharing |
| `developer` | **Hana Girma** (`Hana`) | `hana.frontend@demo.genz.et` | Owns Cooperative Portal UI, mentors Dawit, reviews team PRs & reacts on feed |
| `intern` | **Dawit Tesfaye** (`Dawit`) | `dawit.intern@demo.genz.et` | Ships UI components, hits a real blocker, keeps private notes & learning goals |
| `designer` | **Mekdes Haile** (`Mekdes`) | `mekdes.design@demo.genz.et` | Moves Figma flows to `In Review`, logs research interviews for leadership, suggests session topics |

---

## 2. How Each Team Member Uses the App (Day-in-the-Life Flow)

### A. Morning — **Founder / Product Manager** (`Selam` or your real `founder_admin` account)
1. Opens **Home** (`/overview`).
2. Glances at the 1-line pulse bar (`3 active projects · 6 team · 2 updates today · 1 blocked · 1 overdue`).
3. Sees **Needs attention** right in the rail (`DGX` CSV Export modal is blocked waiting on cursor spec & overdue by 1 day).
4. Scans **Team activity** — sees real stories triggered automatically:
   - *Abebe completed Farmer Authentication API & RLS Policies in AgriX Platform.*
   - *Abebe shared a work journal entry for AgriX Platform.*
   - *Dawit shared a learning record: "PostgreSQL Row Level Security Pitfalls".*
   - *Abebe published "AgriX Cursor Pagination Standard" in the Knowledge Hub.*
5. Opens **Performance** (`/performance`) to inspect the private Month 1 checkpoint review for Dawit (never visible in the public feed!).

### B. During Build — **Backend Lead** (`Abebe`)
1. Moves **Farmer Authentication API** to `Completed` and attaches PR #42 as **completion evidence** → DB trigger automatically posts to Activity Feed.
2. Publishes **"AgriX Cursor Pagination Standard"** in **Knowledge Hub** (`/knowledge`) to unblock Dawit & future hires.
3. Replies inline on Dawit's blocked task so everyone sees it's unblocked.
4. Posts a **30-second Quick Update** from Home (`visibility: Team`) summarizing today's work.

### C. Deep Work — **Backend / Flutter Dev** (`Yonas`)
1. Works on **Offline Harvest Draft Sync Queue** (`In Progress`).
2. Hits a two-device conflict bug, logs a `debugging` entry in his **Work Journal** directly from Home.
3. Confirmed as presenter for Friday's **"Offline-First Sync Patterns in Flutter"** session under **Knowledge → Sessions** (`/sessions`).

### D. Collaboration & Mentorship — **Frontend Dev** (`Hana`) & **Intern** (`Dawit`)
1. **Hana** logs mentorship check-in notes with **Dawit** (visible only to Hana, Dawit, and Founder).
2. **Dawit** keeps personal rough notes inside **Knowledge → Private Notes** (`/my/notes`) — strictly owner-only (even Founder/Admin cannot read them via RLS!).
3. **Dawit** shares a **Learning Record** (*"PostgreSQL Row Level Security Pitfalls"*) tied to his active **Goal** (*"Ship 3 accessible React dialogs independently"*).
4. **Hana** reacts (`celebrate`) to team activity updates.

### E. Design & Research — **UI/UX Designer** (`Mekdes`)
1. Moves **Farmer Onboarding Mobile Flows (Figma)** to `In Review`.
2. Logs farmer interview synthesis as a **Managers-only** journal entry (stays out of the public feed, visible to Founder/PM).
3. Proposes a future Friday session topic: **"Field Usability Testing With Low-Literacy Users"**.

---

## 3. Running & Deleting the Demo Dataset (Optional, Manual Only)

> Run these ONLY if you want to preview the populated UI in your Supabase project, then delete it right after.

**Seed demo team & activity (fires real RLS & triggers):**
```bash
set -a && source .env.local && set +a
npx tsx scripts/demo-seed.ts --confirm-demo-seed
```
*(Optional: add `DEMO_SEED_PASSWORD="YourTempPassword123!"` before running if you want to sign in as any `@demo.genz.et` persona directly. Otherwise the script prints the generated throwaway password once.)*

**Delete 100% of demo data cleanly afterwards:**
```bash
set -a && source .env.local && set +a
npx tsx scripts/demo-cleanup.ts --confirm-demo-cleanup
```
This removes only `@demo.genz.et` users, `demo-*` projects, and their linked rows — leaving your real `founder_admin` account and non-demo data intact.
