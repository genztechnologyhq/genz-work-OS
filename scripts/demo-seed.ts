/**
 * Opt-in, 100% reversible DEMO seed script for GenZ Work OS.
 *
 * IMPORTANT:
 * - This script is NEVER called automatically and NEVER runs during migrations or builds.
 * - All demo accounts use `@demo.genz.et` emails and all demo projects use `demo-*` slugs
 *   so `scripts/demo-cleanup.ts` can wipe every single demo row cleanly without touching
 *   real users or real workspace data.
 * - Authenticates as EACH persona via Supabase Auth so real RLS policies and
 *   SECURITY DEFINER triggers fire with authentic actor IDs.
 *
 * Usage (only when you explicitly want to preview demo data):
 *   set -a && source .env.local && set +a
 *   npx tsx scripts/demo-seed.ts --confirm-demo-seed
 *
 * Clean up afterwards:
 *   set -a && source .env.local && set +a
 *   npx tsx scripts/demo-cleanup.ts --confirm-demo-cleanup
 */
import { randomBytes } from 'node:crypto';
import { addDays, format, startOfWeek, subDays } from 'date-fns';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/supabase/database.types';

type TypedClient = SupabaseClient<Database>;
type OrgRole = Database['public']['Enums']['org_role'];

interface DemoPersona {
  key: 'pm' | 'backend' | 'flutter' | 'frontend' | 'intern' | 'designer';
  email: string;
  fullName: string;
  displayName: string;
  role: OrgRole;
  department: string;
  jobTitle: string;
  specialization: string;
  location: string;
  bio: string;
  skills: Array<{
    name: string;
    proficiency: Database['public']['Enums']['skill_proficiency'];
    isInterest?: boolean;
  }>;
}

const DEMO_DOMAIN = '@demo.genz.et';

const DEMO_PERSONAS: readonly DemoPersona[] = [
  {
    key: 'pm',
    email: `selam.pm${DEMO_DOMAIN}`,
    fullName: 'Selamawit Bekele',
    displayName: 'Selam',
    role: 'product_manager',
    department: 'Product',
    jobTitle: 'Product Manager',
    specialization: 'Product Strategy & Delivery',
    location: 'Addis Ababa',
    bio: 'Aligns roadmaps, client delivery, and Friday team learning across GenZ products.',
    skills: [
      { name: 'Product Management', proficiency: 'strong' },
      { name: 'UI/UX Research', proficiency: 'proficient' },
      { name: 'System Design', proficiency: 'exploring', isInterest: true },
    ],
  },
  {
    key: 'backend',
    email: `abebe.backend${DEMO_DOMAIN}`,
    fullName: 'Abebe Tadesse',
    displayName: 'Abebe',
    role: 'project_lead',
    department: 'Engineering',
    jobTitle: 'Backend Developer & AgriX Lead',
    specialization: 'PostgreSQL, APIs & Auth',
    location: 'Addis Ababa',
    bio: 'Leads AgriX backend architecture, Row Level Security, and reliable data pipelines.',
    skills: [
      { name: 'Node.js', proficiency: 'strong' },
      { name: 'PostgreSQL', proficiency: 'strong' },
      { name: 'Supabase', proficiency: 'strong' },
      { name: 'Security', proficiency: 'proficient' },
    ],
  },
  {
    key: 'flutter',
    email: `yonas.flutter${DEMO_DOMAIN}`,
    fullName: 'Yonas Alemu',
    displayName: 'Yonas',
    role: 'developer',
    department: 'Engineering',
    jobTitle: 'Backend / Flutter Developer',
    specialization: 'Offline-first Mobile & Sync APIs',
    location: 'Addis Ababa',
    bio: 'Builds the AgriX field mobile app in Flutter with offline sync for low-connectivity regions.',
    skills: [
      { name: 'Flutter', proficiency: 'strong' },
      { name: 'Dart', proficiency: 'strong' },
      { name: 'REST APIs', proficiency: 'proficient' },
      { name: 'Testing & QA', proficiency: 'working', isInterest: true },
    ],
  },
  {
    key: 'frontend',
    email: `hana.frontend${DEMO_DOMAIN}`,
    fullName: 'Hana Girma',
    displayName: 'Hana',
    role: 'developer',
    department: 'Engineering',
    jobTitle: 'Frontend Developer',
    specialization: 'Next.js, Accessibility & Design Systems',
    location: 'Addis Ababa',
    bio: 'Focuses on crisp Next.js interfaces, reusable components, and mentoring interns.',
    skills: [
      { name: 'TypeScript', proficiency: 'strong' },
      { name: 'Next.js', proficiency: 'strong' },
      { name: 'React', proficiency: 'strong' },
      { name: 'Tailwind CSS', proficiency: 'proficient' },
    ],
  },
  {
    key: 'intern',
    email: `dawit.intern${DEMO_DOMAIN}`,
    fullName: 'Dawit Tesfaye',
    displayName: 'Dawit',
    role: 'intern',
    department: 'Engineering',
    jobTitle: 'Frontend Intern',
    specialization: 'React & UI Engineering',
    location: 'Addis Ababa',
    bio: 'Learning full-stack Next.js and contributing UI components across AgriX and internal tools.',
    skills: [
      { name: 'React', proficiency: 'working' },
      { name: 'TypeScript', proficiency: 'exploring', isInterest: true },
      { name: 'Tailwind CSS', proficiency: 'working' },
      { name: 'Git & CI/CD', proficiency: 'exploring', isInterest: true },
    ],
  },
  {
    key: 'designer',
    email: `mekdes.design${DEMO_DOMAIN}`,
    fullName: 'Mekdes Haile',
    displayName: 'Mekdes',
    role: 'designer',
    department: 'Design',
    jobTitle: 'UI/UX Designer',
    specialization: 'Product Design & Design Systems',
    location: 'Addis Ababa',
    bio: 'Shapes calm, accessible product flows and conducts field usability sessions with farmers.',
    skills: [
      { name: 'Figma', proficiency: 'strong' },
      { name: 'Design Systems', proficiency: 'strong' },
      { name: 'UI/UX Research', proficiency: 'strong' },
      { name: 'Tailwind CSS', proficiency: 'exploring', isInterest: true },
    ],
  },
];

function richText(paragraph: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: paragraph }] }],
  };
}

function isoDate(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

function assertOk<T>(
  result: { data: T; error: { message: string } | null },
  label: string,
): NonNullable<T> {
  if (result.error) {
    throw new Error(`[demo-seed] ${label}: ${result.error.message}`);
  }
  if (result.data === null || result.data === undefined) {
    throw new Error(`[demo-seed] ${label}: unexpected empty data`);
  }
  return result.data as NonNullable<T>;
}

function assertNoError(result: { error: { message: string } | null }, label: string): void {
  if (result.error) {
    throw new Error(`[demo-seed] ${label}: ${result.error.message}`);
  }
}

async function signInAs(
  supabaseUrl: string,
  anonKey: string,
  email: string,
  password: string,
): Promise<TypedClient> {
  const client = createClient<Database>(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`[demo-seed] sign-in failed for ${email}: ${error.message}`);
  return client;
}

async function main() {
  if (!process.argv.includes('--confirm-demo-seed')) {
    console.error(
      'Refusing to run without --confirm-demo-seed.\n' +
        'Run: npx tsx scripts/demo-seed.ts --confirm-demo-seed',
    );
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const demoPassword =
    process.env.DEMO_SEED_PASSWORD ?? `GenzDemo!${randomBytes(8).toString('hex')}`;

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY.',
    );
  }

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const org = assertOk(
    await admin.from('organizations').select('id, name').eq('slug', 'genz').single(),
    'fetch genz organization',
  );

  // Refuse duplicate seeding
  const existingDemo = await admin
    .from('projects')
    .select('id')
    .eq('org_id', org.id)
    .eq('slug', 'demo-agrix')
    .maybeSingle();
  if (existingDemo.data) {
    console.log(
      'Demo data already appears to be present (project slug "demo-agrix" exists).\n' +
        'Run demo-cleanup.ts first if you want to re-seed cleanly.',
    );
    return;
  }

  const today = new Date();
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });

  // 1. Provision demo personas (auth.users + profiles + organization_members)
  const userIds: Record<DemoPersona['key'], string> = {
    pm: '',
    backend: '',
    flutter: '',
    frontend: '',
    intern: '',
    designer: '',
  };
  const clients: Record<DemoPersona['key'], TypedClient> = {} as Record<
    DemoPersona['key'],
    TypedClient
  >;

  for (const p of DEMO_PERSONAS) {
    const created = await admin.auth.admin.createUser({
      email: p.email,
      password: demoPassword,
      email_confirm: true,
      user_metadata: { full_name: p.fullName, demo_seed: true },
    });
    if (created.error || !created.data.user) {
      throw new Error(`[demo-seed] createUser ${p.email}: ${created.error?.message ?? 'unknown'}`);
    }
    const uid = created.data.user.id;
    userIds[p.key] = uid;

    assertNoError(
      await admin.from('profiles').insert({
        id: uid,
        email: p.email,
        full_name: p.fullName,
        display_name: p.displayName,
        bio: p.bio,
        location: p.location,
        timezone: 'Africa/Addis_Ababa',
      }),
      `insert profile ${p.email}`,
    );

    assertNoError(
      await admin.from('organization_members').insert({
        org_id: org.id,
        user_id: uid,
        role: p.role,
        status: 'active',
        department: p.department,
        job_title: p.jobTitle,
        specialization: p.specialization,
      }),
      `insert membership ${p.email}`,
    );
  }

  // Wire reporting / mentorship links (Hana mentors Dawit; everyone reports to Selam)
  await admin
    .from('organization_members')
    .update({ reports_to: userIds.pm, mentor_id: userIds.frontend })
    .eq('org_id', org.id)
    .eq('user_id', userIds.intern);
  for (const key of ['backend', 'flutter', 'frontend', 'designer'] as const) {
    await admin
      .from('organization_members')
      .update({ reports_to: userIds.pm })
      .eq('org_id', org.id)
      .eq('user_id', userIds[key]);
  }

  // Assign starter skills from catalog
  const catalog = assertOk(
    await admin.from('skills').select('id, name').eq('org_id', org.id),
    'fetch skills catalog',
  );
  const skillByName = new Map(catalog.map((s) => [s.name, s.id]));

  for (const p of DEMO_PERSONAS) {
    const rows = p.skills
      .map((s) => {
        const skillId = skillByName.get(s.name);
        if (!skillId) return null;
        return {
          org_id: org.id,
          user_id: userIds[p.key],
          skill_id: skillId,
          proficiency: s.proficiency,
          is_interest: Boolean(s.isInterest),
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
    if (rows.length > 0) {
      assertNoError(await admin.from('member_skills').insert(rows), `insert skills ${p.key}`);
    }
  }

  // Sign in as each real demo user so RLS & Activity Feed triggers record true actor_ids
  for (const p of DEMO_PERSONAS) {
    clients[p.key] = await signInAs(supabaseUrl, anonKey, p.email, demoPassword);
  }

  // 2. Projects (created by PM Selam)
  const agrix = assertOk(
    await clients.pm
      .from('projects')
      .insert({
        org_id: org.id,
        name: 'AgriX Platform [DEMO]',
        slug: 'demo-agrix',
        code: 'DGX',
        project_type: 'internal_product',
        status: 'active',
        priority: 'high',
        visibility: 'org',
        project_manager_id: userIds.backend,
        created_by: userIds.pm,
        description: richText(
          'Core farmer onboarding, crop telemetry sync, and market advisory platform built for Ethiopian cooperatives.',
        ),
        search_text:
          'Core farmer onboarding, crop telemetry sync, and market advisory platform built for Ethiopian cooperatives.',
        start_date: isoDate(subDays(today, 28)),
        target_completion_date: isoDate(addDays(today, 35)),
      })
      .select('id')
      .single(),
    'create demo-agrix project',
  );

  const clientPortal = assertOk(
    await clients.pm
      .from('projects')
      .insert({
        org_id: org.id,
        name: 'Oromia Coop Portal [DEMO]',
        slug: 'demo-client-portal',
        code: 'DGL',
        project_type: 'client_project',
        status: 'active',
        priority: 'medium',
        visibility: 'org',
        project_manager_id: userIds.pm,
        created_by: userIds.pm,
        description: richText(
          'Client-facing web portal for cooperative managers to inspect harvest reports and dispatch schedules.',
        ),
        search_text:
          'Client-facing web portal for cooperative managers to inspect harvest reports and dispatch schedules.',
        start_date: isoDate(subDays(today, 14)),
        target_completion_date: isoDate(addDays(today, 45)),
      })
      .select('id')
      .single(),
    'create demo-client-portal project',
  );

  const research = assertOk(
    await clients.pm
      .from('projects')
      .insert({
        org_id: org.id,
        name: 'Offline Crop Triage R&D [DEMO]',
        slug: 'demo-crop-triage',
        code: 'DRN',
        project_type: 'research_initiative',
        status: 'planning',
        priority: 'low',
        visibility: 'org',
        project_manager_id: userIds.flutter,
        created_by: userIds.pm,
        description: richText(
          'Lightweight on-device image triage prototype evaluating latency and accuracy on entry-level Android phones.',
        ),
        search_text:
          'Lightweight on-device image triage prototype evaluating latency and accuracy on entry-level Android phones.',
        start_date: isoDate(today),
        target_completion_date: isoDate(addDays(today, 60)),
      })
      .select('id')
      .single(),
    'create demo-crop-triage project',
  );

  // Add project members (upsert ignores duplicates if DB trigger already added PM/lead)
  assertNoError(
    await clients.pm.from('project_members').upsert(
      [
        {
          project_id: agrix.id,
          user_id: userIds.pm,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: agrix.id,
          user_id: userIds.backend,
          org_id: org.id,
          project_role: 'lead',
          added_by: userIds.pm,
        },
        {
          project_id: agrix.id,
          user_id: userIds.flutter,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: agrix.id,
          user_id: userIds.frontend,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: agrix.id,
          user_id: userIds.intern,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: agrix.id,
          user_id: userIds.designer,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: clientPortal.id,
          user_id: userIds.frontend,
          org_id: org.id,
          project_role: 'lead',
          added_by: userIds.pm,
        },
        {
          project_id: clientPortal.id,
          user_id: userIds.designer,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: clientPortal.id,
          user_id: userIds.intern,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
        {
          project_id: research.id,
          user_id: userIds.flutter,
          org_id: org.id,
          project_role: 'lead',
          added_by: userIds.pm,
        },
        {
          project_id: research.id,
          user_id: userIds.backend,
          org_id: org.id,
          project_role: 'member',
          added_by: userIds.pm,
        },
      ],
      { onConflict: 'project_id,user_id', ignoreDuplicates: true },
    ),
    'add project members',
  );

  // 3. Milestones
  const m1 = assertOk(
    await clients.backend
      .from('project_milestones')
      .insert({
        org_id: org.id,
        project_id: agrix.id,
        title: 'Farmer Onboarding & Auth MVP',
        description: 'Phone OTP auth, RLS tenant isolation, and offline draft sync.',
        due_date: isoDate(subDays(today, 2)),
        status: 'completed',
        completion_note: 'All auth routes verified against staging SMS sandbox.',
        completed_at: new Date().toISOString(),
        owner_id: userIds.backend,
        position: 1000,
      })
      .select('id')
      .single(),
    'create milestone 1',
  );

  const m2 = assertOk(
    await clients.backend
      .from('project_milestones')
      .insert({
        org_id: org.id,
        project_id: agrix.id,
        title: 'Field Pilot with 25 Farmers',
        description: 'Deploy Android build, collect usability notes, resolve top 5 blockers.',
        due_date: isoDate(addDays(today, 18)),
        status: 'in_progress',
        owner_id: userIds.flutter,
        position: 2000,
      })
      .select('id')
      .single(),
    'create milestone 2',
  );

  // 4. Tasks across ALL 6 Kanban statuses (with real actor ownership & comments)
  const taskAuth = assertOk(
    await clients.backend
      .from('tasks')
      .insert({
        org_id: org.id,
        project_id: agrix.id,
        milestone_id: m1.id,
        title: 'Farmer Authentication API & RLS Policies',
        description: richText(
          'Implemented phone-based session exchange with strict coop isolation.',
        ),
        search_text: 'phone-based session exchange with strict coop isolation',
        status: 'completed',
        priority: 'high',
        owner_id: userIds.backend,
        created_by: userIds.pm,
        labels: ['backend', 'auth'],
        completion_summary: 'Merged PR #42; integration tests pass with 100% tenant isolation.',
        due_date: isoDate(subDays(today, 3)),
        position: 1000,
      })
      .select('id')
      .single(),
    'create completed task',
  );

  await clients.backend.from('task_evidence').insert({
    org_id: org.id,
    task_id: taskAuth.id,
    submitted_by: userIds.backend,
    summary: 'Verified staging OTP flow and RLS cross-coop denial tests.',
    evidence_url: 'https://github.com/genz-tech/agrix/pull/42',
  });

  const taskSync = assertOk(
    await clients.flutter
      .from('tasks')
      .insert({
        org_id: org.id,
        project_id: agrix.id,
        milestone_id: m2.id,
        title: 'Offline Harvest Draft Sync Queue',
        description: richText(
          'Persist farmer harvest drafts locally in SQLite and replay on reconnect.',
        ),
        search_text: 'persist farmer harvest drafts locally SQLite replay reconnect',
        status: 'in_progress',
        priority: 'urgent',
        owner_id: userIds.flutter,
        created_by: userIds.backend,
        labels: ['flutter', 'offline'],
        due_date: isoDate(addDays(today, 4)),
        position: 1000,
      })
      .select('id')
      .single(),
    'create in_progress flutter task',
  );

  await clients.designer.from('tasks').insert({
    org_id: org.id,
    project_id: agrix.id,
    milestone_id: m2.id,
    title: 'Farmer Onboarding Mobile Flows (Figma)',
    description: richText('High-contrast bilingual screens tested for outdoor readability.'),
    search_text: 'high-contrast bilingual screens outdoor readability',
    status: 'in_review',
    priority: 'high',
    owner_id: userIds.designer,
    created_by: userIds.pm,
    labels: ['design', 'mobile'],
    due_date: isoDate(addDays(today, 1)),
    position: 1000,
  });

  await clients.frontend.from('tasks').insert({
    org_id: org.id,
    project_id: clientPortal.id,
    title: 'Cooperative Dispatch Summary Table',
    description: richText('Responsive ledger showing pending deliveries and warehouse status.'),
    search_text: 'responsive ledger pending deliveries warehouse status',
    status: 'todo',
    priority: 'medium',
    owner_id: userIds.frontend,
    created_by: userIds.pm,
    labels: ['frontend', 'ui'],
    due_date: isoDate(addDays(today, 6)),
    position: 1000,
  });

  const taskBlocked = assertOk(
    await clients.intern
      .from('tasks')
      .insert({
        org_id: org.id,
        project_id: agrix.id,
        milestone_id: m2.id,
        title: 'CSV Export Confirmation Modal',
        description: richText('Allow cooperative admins to export filtered farmer rosters.'),
        search_text: 'export filtered farmer rosters CSV confirmation modal',
        status: 'blocked',
        priority: 'medium',
        owner_id: userIds.intern,
        created_by: userIds.frontend,
        labels: ['frontend', 'intern'],
        blocked_reason: 'Waiting for backend pagination cursor spec from Abebe.',
        due_date: isoDate(subDays(today, 1)), // intentionally overdue to showcase alerts
        position: 1000,
      })
      .select('id')
      .single(),
    'create blocked task',
  );

  await clients.flutter.from('tasks').insert({
    org_id: org.id,
    project_id: research.id,
    title: 'Benchmark TFLite Leaf Classifier on Android 11',
    description: richText('Compare quantized model inference time on 2GB RAM devices.'),
    search_text: 'benchmark TFLite leaf classifier Android 11',
    status: 'backlog',
    priority: 'low',
    owner_id: userIds.flutter,
    created_by: userIds.flutter,
    labels: ['research', 'ml'],
    position: 1000,
  });

  // Add realistic task comments
  await clients.backend.from('comments').insert({
    org_id: org.id,
    entity_type: 'task',
    entity_id: taskBlocked.id,
    author_id: userIds.backend,
    body: 'Cursor spec is pushed to the Knowledge Hub — ready to unblock you tomorrow morning.',
  });
  await clients.frontend.from('comments').insert({
    org_id: org.id,
    entity_type: 'task',
    entity_id: taskSync.id,
    author_id: userIds.frontend,
    body: 'Let us align the retry error copy with the web dashboard banner.',
  });

  // 5. Daily Work Journals (team-shared + managers-only)
  await clients.backend.from('work_journals').insert({
    org_id: org.id,
    user_id: userIds.backend,
    entry_date: isoDate(today),
    project_id: agrix.id,
    task_id: taskAuth.id,
    entry_type: 'task_work',
    worked_on: 'Reviewed farmer OTP rate-limiting and wrote the cursor pagination guide for Dawit.',
    accomplished: 'Closed PR #42 and documented staging test credentials in the Knowledge Hub.',
    remaining: 'Hook up webhook retry backoff for failed SMS callbacks.',
    learned: 'Using partial unique indexes eliminated duplicate pending OTP rows cleanly.',
    visibility: 'team',
    status: 'submitted',
  });

  await clients.flutter.from('work_journals').insert({
    org_id: org.id,
    user_id: userIds.flutter,
    entry_date: isoDate(today),
    project_id: agrix.id,
    task_id: taskSync.id,
    entry_type: 'debugging',
    worked_on: 'Reproduced offline sync conflict when farmers edit a harvest note on two phones.',
    accomplished:
      'Added deterministic updated_at + client mutation ID dedupe inside the SQLite queue.',
    blockers: 'Need a quick 15-min review with Abebe on conflict toast copy.',
    visibility: 'team',
    status: 'submitted',
  });

  await clients.designer.from('work_journals').insert({
    org_id: org.id,
    user_id: userIds.designer,
    entry_date: isoDate(today),
    project_id: agrix.id,
    entry_type: 'research',
    worked_on: 'Synthesized notes from 4 cooperative phone interviews on onboarding clarity.',
    accomplished: 'Simplified phone registration flow from 5 screens down to 2.',
    visibility: 'managers',
    status: 'submitted',
  });

  // 6. Strictly Private Personal Note (only Dawit can ever read this)
  await clients.intern.from('personal_notes').insert({
    org_id: org.id,
    author_id: userIds.intern,
    title: 'Notes on Cursor Pagination vs Offset',
    note_type: 'technical',
    content: richText(
      'Remember to ask Hana during pairing how to preserve filters in URL search params.',
    ),
    search_text: 'cursor pagination offset preserve filters URL search params',
    tags: ['nextjs', 'postgres'],
    is_pinned: true,
  });

  // 7. Published Knowledge Hub Article
  await clients.backend.from('knowledge_articles').insert({
    org_id: org.id,
    author_id: userIds.backend,
    updated_by: userIds.backend,
    project_id: agrix.id,
    title: 'AgriX Cursor Pagination Standard [DEMO]',
    slug: 'demo-agrix-cursor-pagination',
    category: 'adr',
    tags: ['postgres', 'api', 'agrix'],
    excerpt:
      'Why we use (created_at, id) keyset cursors instead of OFFSET across every list endpoint.',
    content: richText(
      'Use composite (created_at, id) cursors for all feeds and exports so new inserts never cause skipped rows or slow page scans.',
    ),
    search_text: 'composite created_at id cursors feeds exports skipped rows slow page scans',
    status: 'published',
  });

  // 8. Learning Goal, Learning Record, Weekly Reflection & Mentorship Record
  const goal = assertOk(
    await clients.intern
      .from('member_goals')
      .insert({
        org_id: org.id,
        user_id: userIds.intern,
        created_by: userIds.intern,
        goal_type: 'learning',
        title: 'Ship 3 accessible React dialogs independently',
        description:
          'Practice focus trapping, keyboard shortcuts, and server action error handling.',
        dimension_key: 'quality_of_work',
        target_date: isoDate(addDays(today, 21)),
        status: 'active',
        progress_note: 'Completed 1 of 3 (CSV export modal currently waiting on cursor spec).',
        is_visible_to_managers: true,
      })
      .select('id')
      .single(),
    'create intern learning goal',
  );

  await clients.intern.from('learning_records').insert({
    org_id: org.id,
    user_id: userIds.intern,
    title: 'PostgreSQL Row Level Security Pitfalls',
    record_type: 'article',
    summary: 'Learned why INSERT ... RETURNING requires SELECT policy access on inserted rows.',
    key_takeaways:
      'Avoid self-referencing SELECT subqueries inside policies for newly inserted rows.',
    project_id: agrix.id,
    goal_id: goal.id,
    skill_tags: ['postgres', 'rls', 'supabase'],
    is_shared: true,
    learned_on: isoDate(today),
  });

  await clients.intern.from('weekly_reflections').insert({
    org_id: org.id,
    user_id: userIds.intern,
    week_start_date: isoDate(weekStart),
    wins: 'Shipped responsive mobile spacing fixes across the Cooperative Portal table.',
    challenges: 'Debugging TypeScript generics with React Hook Form and Zod v4.',
    key_learnings: 'Using useWatch avoids stale closure bugs in controlled selects.',
    next_week_focus: 'Finish CSV export confirmation modal once API cursor is live.',
    visibility: 'managers',
  });

  await clients.frontend.from('mentorship_records').insert({
    org_id: org.id,
    mentor_id: userIds.frontend,
    mentee_id: userIds.intern,
    session_date: isoDate(subDays(today, 2)),
    topics: 'Code review feedback on modal state reset and keyboard Escape handling',
    feedback_summary: 'Clear progress breaking large components into focused client modules.',
    action_items: 'Add unit tests for CSV column escaping before opening next PR.',
    next_check_in: isoDate(addDays(today, 5)),
  });

  // 9. Team Meetings + Friday Knowledge-Sharing Session + Topic Suggestion
  const nextFriday = addDays(weekStart, 4);
  const fridaySession = assertOk(
    await clients.pm
      .from('team_sessions')
      .insert({
        org_id: org.id,
        title: 'Offline-First Sync Patterns in Flutter [DEMO]',
        session_kind: 'friday_sharing',
        status: 'scheduled',
        scheduled_at: new Date(`${isoDate(nextFriday)}T15:00:00+03:00`).toISOString(),
        duration_minutes: 60,
        location_or_link: 'Addis Office / Google Meet',
        project_id: agrix.id,
        presenter_id: userIds.flutter,
        host_id: userIds.pm,
        topic_summary:
          'Walking through SQLite draft queues, idempotency keys, and conflict recovery.',
        agenda: '1. Problem demo (10m)\n2. Queue design (25m)\n3. Live Q&A (25m)',
      })
      .select('id')
      .single(),
    'create Friday sharing session',
  );

  await clients.pm.from('session_attendees').insert(
    DEMO_PERSONAS.map((p) => ({
      session_id: fridaySession.id,
      user_id: userIds[p.key],
      org_id: org.id,
      attendance_status: p.key === 'flutter' || p.key === 'pm' ? 'attending' : 'invited',
    })),
  );

  await clients.designer.from('session_topic_suggestions').insert({
    org_id: org.id,
    suggested_by: userIds.designer,
    title: 'Field Usability Testing With Low-Literacy Users',
    description: 'Share lessons from running outdoor mobile prototypes with rural cooperatives.',
    suggestion_type: 'internal_topic',
    status: 'proposed',
  });

  // 10. Private Evidence-Based Performance Review (PM reviewing Intern — NEVER enters Activity Feed)
  const review = assertOk(
    await clients.pm
      .from('performance_reviews')
      .insert({
        org_id: org.id,
        member_id: userIds.intern,
        reviewer_id: userIds.pm,
        review_period_type: 'internship_checkpoint',
        period_start: isoDate(subDays(today, 30)),
        period_end: isoDate(today),
        status: 'shared',
        overall_summary:
          'Strong ramp-up over the first month. Consistently asks clear questions and applies code review feedback quickly.',
        strengths:
          'Thoughtful UI attention, proactive documentation in daily journals, eager to learn RLS.',
        growth_areas:
          'Flag API blockers a day earlier so backend can unblock before deadlines slip.',
        next_period_focus: 'Own the CSV export workflow end-to-end with unit tests.',
        intern_milestone_status: 'On track — Month 1 checkpoint passed',
      })
      .select('id')
      .single(),
    'create intern performance review',
  );

  await clients.pm.from('performance_review_scores').insert([
    {
      review_id: review.id,
      dimension_key: 'learning_improvement',
      rating: 'strong',
      evidence_notes:
        'Shared PostgreSQL RLS pitfalls learning record and applied feedback immediately.',
    },
    {
      review_id: review.id,
      dimension_key: 'communication',
      rating: 'meeting',
      evidence_notes:
        'Clear weekly reflection and mentorship check-in prep; continue escalating blockers early.',
    },
  ]);

  // React to a team activity event so feed engagement looks real
  const latestEvent = await clients.pm
    .from('activity_events')
    .select('id')
    .eq('org_id', org.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latestEvent.data) {
    await clients.frontend.from('reactions').insert({
      org_id: org.id,
      entity_type: 'activity_event',
      entity_id: latestEvent.data.id,
      user_id: userIds.frontend,
      reaction: 'celebrate',
    });
  }

  console.log('\nDemo team seeded cleanly!');
  console.log(`Org: ${org.name}`);
  console.log(`Demo accounts created (password: ${demoPassword}):`);
  for (const p of DEMO_PERSONAS) {
    console.log(`  - ${p.role.padEnd(16)} ${p.email}`);
  }
  console.log('\nTo remove ALL demo data later:');
  console.log('  npx tsx scripts/demo-cleanup.ts --confirm-demo-cleanup\n');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
