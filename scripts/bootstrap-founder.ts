/**
 * One-time CLI script to bootstrap the initial Founder / Admin account.
 *
 * Usage (requires .env.local or exported env vars + migrated database with seed.sql):
 *   FOUNDER_EMAIL="founder@genz.et" \
 *   FOUNDER_NAME="Founder Name" \
 *   FOUNDER_PASSWORD="StrongPassword123!" \
 *   npm run bootstrap:founder
 *
 * Safe to re-run: refuses to overwrite an existing founder_admin.
 */
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/supabase/database.types';

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = process.env.FOUNDER_EMAIL?.trim().toLowerCase();
  const fullName = process.env.FOUNDER_NAME?.trim();
  const password = process.env.FOUNDER_PASSWORD;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }
  if (!email || !fullName || !password || password.length < 10) {
    throw new Error(
      'Set FOUNDER_EMAIL, FOUNDER_NAME, and FOUNDER_PASSWORD (minimum 10 characters).',
    );
  }

  const admin = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: org, error: orgError } = await admin
    .from('organizations')
    .select('id, name')
    .eq('slug', 'genz')
    .single();

  if (orgError || !org) {
    throw new Error('GenZ organization not found. Run supabase migrations and seed.sql first.');
  }

  const { data: existingFounder } = await admin
    .from('organization_members')
    .select('id')
    .eq('org_id', org.id)
    .eq('role', 'founder_admin')
    .eq('status', 'active')
    .maybeSingle();

  if (existingFounder) {
    console.log(`An active founder_admin already exists for ${org.name}. Nothing to do.`);
    return;
  }

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (createError || !created.user) {
    throw new Error(`Failed to create auth user: ${createError?.message ?? 'unknown error'}`);
  }

  const userId = created.user.id;

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    email,
    full_name: fullName,
    display_name: fullName.split(' ')[0] ?? fullName,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    throw new Error(`Failed to insert profile: ${profileError.message}`);
  }

  const { error: memberError } = await admin.from('organization_members').insert({
    org_id: org.id,
    user_id: userId,
    role: 'founder_admin',
    status: 'active',
    can_view_team_performance: true,
    department: 'Leadership',
    job_title: 'Admin',
  });

  if (memberError) {
    await admin.from('profiles').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId);
    throw new Error(`Failed to create founder membership: ${memberError.message}`);
  }

  await admin.from('audit_logs').insert({
    org_id: org.id,
    actor_id: userId,
    action: 'member.bootstrapped',
    target_type: 'organization_member',
    details: { email, role: 'founder_admin' },
  });

  console.log(`Bootstrapped founder_admin "${fullName}" <${email}> for ${org.name}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
