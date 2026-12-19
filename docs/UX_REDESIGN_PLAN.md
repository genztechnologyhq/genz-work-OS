# GenZ Work OS — UX Simplification & Redesign Plan

> **Mission:** Less Administration. More Building.  
> **Scope:** Complete UX/UI & information-architecture simplification preserving 100% of existing Supabase tables, RLS policies, auth, Server Actions, URLs, and historical data.

---

## 1. Audit of Current Friction

| Area | Current Friction | Target State |
| :--- | :--- | :--- |
| **Sidebar navigation** | 14 flat links across 2 groups + footer (`Overview`, `Projects`, `My Tasks`, `Activity Feed`, `Work Journal`, `Knowledge Hub`, `Learning & Dev`, `Meetings & Sessions`, `Team`, `Performance`, `My Profile`, `My Goals`, `My Private Notes`, `Settings`, `Admin`). | **6 primary items**: **Home**, **Activity**, **Projects**, **My Work**, **Knowledge**, **My Profile** — plus a quiet role-aware **Manage** section (`Team`, `Performance`, `Admin`, `Settings`). |
| **Daily work logging** | Requires opening a modal (`⌘J`) or visiting `/journal`; previously threw 11 visible inputs/cards at the user. | **Always-visible inline quick-entry bar directly on Home** (`What did you work on?` → optional Project/Task → `Save` in 15–30 seconds). Advanced fields (`done`, `blockers`, `learned`, `remaining`, `next steps`, `files`) expand only when clicked. |
| **Home (`/overview`)** | Heavy 6-KPI grid + 7 stacked right-column cards pushing Activity Feed and daily priorities down; tasks require navigating away to change status. | **Calm 2-column command center**: Welcome + **Inline Quick Work Logger** front-and-center, **My Current Work** with 1-click inline status switching, **Team Activity** preview, and **Upcoming** (Friday session, deadlines, meetings). Management sees a quiet collapsible/clean **Team Pulse** bar (blocked, overdue, project progress, journal check-ins) with zero card clutter. |
| **Fragmented personal workflow** | `My Tasks`, `Work Journal`, and `My Goals` live in 3 disconnected nav items. | Unified **`My Work`** hub (`/my-tasks`, `/journal`, `/my/goals`) linked by a crisp shared route-backed tab bar. |
| **Fragmented knowledge workflow** | `Knowledge Hub`, `Learning & Dev`, `Meetings & Sessions`, and `My Private Notes` live in 4 disconnected nav items. | Unified **`Knowledge`** hub (`/knowledge`, `/learning`, `/sessions`, `/my/notes`) linked by a crisp shared route-backed tab bar. |
| **New article / task / project / session modals** | Too many upfront fields. | Progressive disclosure everywhere: essential 1–3 fields first, everything else tucked inside `More options`. |
| **My Profile** | Only photo/bio/skills; users have to hunt in the sidebar for goals or review history. | Adds clean **Development & Goals** shortcuts linking directly to My Goals and My Growth/Reviews. |

---

## 2. Incremental Implementation Phases

- **Phase A — Design System & Navigation:**
  - Simplify `nav-config.ts` to 6 primary items + contextual `Manage` group (for `founder_admin`/`product_manager`) + quiet footer links (`Team`, `Settings`).
  - Update `AppShell` active-route matching so `/journal` and `/my/goals` highlight **My Work**, and `/learning`, `/sessions`, `/my/notes` highlight **Knowledge**.
  - Add reusable `SectionTabs` route-backed pill switcher (`src/components/shared/section-tabs.tsx`).
- **Phase B — Home & Inline Quick Work Logging:**
  - Build `InlineQuickLog` (`src/features/journal/components/inline-quick-log.tsx`): single calm input right at the top of Home (`What did you work on?`), autosaves locally, optional compact `Project` / `Task` / `Visibility` (`Managers` / `Team`) pills, expandable `Add details` (`Done`, `Blockers`, `Learned`, `Remaining`, `Next steps`), 1-click `Save` / `Share`!
  - Build `HomeTaskList` (`src/features/dashboard/components/home-task-list.tsx`): compact assigned task rows with **1-click inline status selector** calling `moveTaskAction` (with optimistic UI + version check + error rollback!).
  - Redesign `/overview` into a calm, spacious workspace for **both** Team Members and Founders/PMs (compact pulse bar for mgmt, zero chart/card overload!).
- **Phase C — Activity Feed:**
  - Give Activity Feed clean calm scanning: compact filter row, crisp single-column timeline hierarchy, instant navigation to project/task/doc/session.
- **Phase D — Projects & My Work Hub:**
  - Add `<SectionTabs />` (`Tasks` · `Journal` · `Goals`) to `/my-tasks`, `/journal`, and `/my/goals`.
  - Clean up `ProjectsClient` filters and `ProjectDetailClient` tab labeling (`Overview`, `Tasks`, `Milestones`, `Files`, `Activity`, `Settings`).
- **Phase E — Knowledge & Personal Workspace:**
  - Add `<SectionTabs />` (`Docs` · `Learning` · `Sessions` · `Private Notes`) to `/knowledge`, `/learning`, `/sessions`, and `/my/notes`.
  - Simplify `KnowledgeClient` **New article** modal using progressive disclosure (`Title` + `Category` + content, extras under `More options`).
  - Add clean **Growth & Development** link card to `/my/profile` pointing directly to `/performance` and `/my/goals`.
- **Phase F — Management Experience & Final Verification:**
  - Keep management controls crisp & contextual (`Team Pulse` strip on Home + `Manage` sidebar group).
  - Run `format:check`, `typecheck`, `lint`, `test` (Vitest), and `next build`.
