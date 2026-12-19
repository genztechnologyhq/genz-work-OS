/**
 * Reverses `scripts/demo-seed.ts` completely without touching real users or real data.
 *
 * Deletes ONLY records owned by `@demo.genz.et` accounts and projects with `demo-*` slugs
 * in strict foreign-key dependency order.
 *
 * Usage:
 *   set -a && source .env.local && set +a
 *   npx tsx scripts/demo-cleanup.ts --confirm-demo-cleanup
 */
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/supabase/database.types';

const DEMO_DOMAIN = '@demo.genz.et';
const DEMO_PROJECT_SLUGS = ['demo-agrix', 'demo-client-portal', 'demo-crop-triage'];
const DEMO_ARTICLE_SLUGS = ['demo-agrix-cursor-pagination'];

async function main() {
  if (!process.argv.includes('--confirm-demo-cleanup')) {
    console.error(
      'Refusing to delete without --confirm-demo-cleanup.\n' +
        'Run: npx tsx scripts/demo-cleanup.ts --confirm-demo-cleanup',
    );
    process.exit(1);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: demoProfiles, error: profErr } = await admin
    .from('profiles')
    .select('id, email')
    .ilike('email', `%${DEMO_DOMAIN}`);
  if (profErr) throw new Error(`Failed to fetch demo profiles: ${profErr.message}`);

  const demoUserIds = (demoProfiles ?? []).map((p) => p.id);

  const { data: demoProjects, error: projErr } = await admin
    .from('projects')
    .select('id, slug')
    .in('slug', DEMO_PROJECT_SLUGS);
  if (projErr) throw new Error(`Failed to fetch demo projects: ${projErr.message}`);

  const demoProjectIds = (demoProjects ?? []).map((p) => p.id);

  const { data: demoArticles } = await admin
    .from('knowledge_articles')
    .select('id')
    .in('slug', DEMO_ARTICLE_SLUGS);
  const demoArticleIds = (demoArticles ?? []).map((a) => a.id);

  if (demoUserIds.length === 0 && demoProjectIds.length === 0 && demoArticleIds.length === 0) {
    console.log('No demo records found. Database is already clean.');
    return;
  }

  console.log(
    `Cleaning ${demoUserIds.length} demo user(s), ${demoProjectIds.length} demo project(s)...`,
  );

  // 1. Notifications, audit logs & activity events linked to demo actors or projects
  if (demoUserIds.length > 0) {
    await admin.from('notifications').delete().in('recipient_id', demoUserIds);
    await admin.from('notifications').delete().in('actor_id', demoUserIds);
    await admin.from('audit_logs').delete().in('actor_id', demoUserIds);
    await admin.from('reactions').delete().in('user_id', demoUserIds);
    await admin.from('comments').delete().in('author_id', demoUserIds);
    await admin.from('activity_events').delete().in('actor_id', demoUserIds);
  }
  if (demoProjectIds.length > 0) {
    await admin.from('activity_events').delete().in('project_id', demoProjectIds);
  }

  // 2. Performance reviews, goals, learning, reflections, mentorship, sessions
  if (demoUserIds.length > 0) {
    const { data: reviews } = await admin
      .from('performance_reviews')
      .select('id')
      .or(`member_id.in.(${demoUserIds.join(',')}),reviewer_id.in.(${demoUserIds.join(',')})`);
    const reviewIds = (reviews ?? []).map((r) => r.id);
    if (reviewIds.length > 0) {
      await admin.from('member_goals').update({ review_id: null }).in('review_id', reviewIds);
      await admin.from('performance_review_evidence').delete().in('review_id', reviewIds);
      await admin.from('performance_review_scores').delete().in('review_id', reviewIds);
      await admin.from('performance_reviews').delete().in('id', reviewIds);
    }

    await admin.from('learning_records').delete().in('user_id', demoUserIds);
    await admin.from('weekly_reflections').delete().in('user_id', demoUserIds);
    await admin
      .from('mentorship_records')
      .delete()
      .or(`mentor_id.in.(${demoUserIds.join(',')}),mentee_id.in.(${demoUserIds.join(',')})`);
    await admin.from('member_goals').delete().in('user_id', demoUserIds);
    await admin.from('session_attendees').delete().in('user_id', demoUserIds);
    await admin.from('session_topic_suggestions').delete().in('suggested_by', demoUserIds);
    await admin.from('team_sessions').delete().in('host_id', demoUserIds);
    await admin.from('team_sessions').delete().in('presenter_id', demoUserIds);
  }

  // 3. Documentation: work journals, knowledge articles, personal notes, evidence, attachments
  if (demoArticleIds.length > 0) {
    await admin.from('knowledge_articles').delete().in('id', demoArticleIds);
  }
  if (demoUserIds.length > 0) {
    await admin.from('knowledge_articles').delete().in('author_id', demoUserIds);
    await admin.from('work_journals').delete().in('user_id', demoUserIds);
    await admin.from('personal_notes').delete().in('author_id', demoUserIds);
    await admin.from('task_evidence').delete().in('submitted_by', demoUserIds);
    await admin.from('attachments').delete().in('uploaded_by', demoUserIds);
  }

  // 4. Tasks, milestones, memberships & demo projects
  if (demoProjectIds.length > 0) {
    const { data: demoTasks } = await admin
      .from('tasks')
      .select('id')
      .in('project_id', demoProjectIds);
    const demoTaskIds = (demoTasks ?? []).map((t) => t.id);
    if (demoTaskIds.length > 0) {
      await admin.from('task_evidence').delete().in('task_id', demoTaskIds);
      await admin.from('comments').delete().in('entity_id', demoTaskIds);
      await admin.from('task_collaborators').delete().in('task_id', demoTaskIds);
      await admin.from('task_dependencies').delete().in('blocker_task_id', demoTaskIds);
      await admin.from('task_dependencies').delete().in('blocked_task_id', demoTaskIds);
      await admin.from('tasks').delete().in('id', demoTaskIds);
    }
    await admin.from('project_milestones').delete().in('project_id', demoProjectIds);
    await admin.from('project_members').delete().in('project_id', demoProjectIds);
    await admin.from('projects').delete().in('id', demoProjectIds);
  }

  // 5. Demo user skills, invitations, memberships, profiles & auth.users
  if (demoUserIds.length > 0) {
    await admin.from('member_skills').delete().in('user_id', demoUserIds);
    await admin.from('organization_invitations').delete().in('invited_by', demoUserIds);
    await admin.from('project_members').delete().in('user_id', demoUserIds);
    await admin.from('organization_members').delete().in('user_id', demoUserIds);
    await admin.from('profiles').delete().in('id', demoUserIds);

    for (const uid of demoUserIds) {
      const { error } = await admin.auth.admin.deleteUser(uid);
      if (error) console.warn(`Warning: failed to delete auth user ${uid}: ${error.message}`);
    }
  }

  console.log('All @demo.genz.et accounts and demo-* records have been removed.');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
