'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';

import { hashInviteToken } from '@/lib/auth/tokens';
import { isAdminSupabaseConfigured, isSupabaseConfigured, getPublicEnv } from '@/lib/env';
import { fail, ok, type ActionResult } from '@/lib/errors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { safeInternalRedirect } from '@/lib/utils';
import {
  acceptInviteSchema,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  resetPasswordWithTokenSchema,
  type AcceptInviteInput,
  type ForgotPasswordInput,
  type LoginInput,
  type ResetPasswordInput,
  type ResetPasswordWithTokenInput,
} from '@/features/auth/schemas';

export async function signInAction(
  input: LoginInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return fail('CONFIG', 'Supabase environment variables are not configured yet.');
  }

  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check your email and password.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return fail('UNAUTHORIZED', 'Invalid email or password.');
  }

  const { data: membership } = await supabase
    .from('organization_members')
    .select('status')
    .eq('user_id', data.user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (!membership) {
    await supabase.auth.signOut();
    return fail('FORBIDDEN', 'Your account is not active in GenZ Work OS. Contact an Admin.');
  }

  return ok({ redirectTo: safeInternalRedirect(parsed.data.next, '/overview') });
}

export async function signOutAction(): Promise<never> {
  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabaseClient();
    await supabase.auth.signOut();
  }
  redirect('/login');
}

export async function requestPasswordResetAction(
  input: ForgotPasswordInput,
): Promise<ActionResult<{ message: string }>> {
  if (!isSupabaseConfigured()) {
    return fail('CONFIG', 'Supabase environment variables are not configured yet.');
  }

  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Enter a valid email address.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const redirectTo = new URL('/auth/callback?next=/reset-password', NEXT_PUBLIC_APP_URL).toString();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
  });

  if (error) {
    // Log server-side only (keep neutral response to prevent account enumeration).
    console.error('[auth] resetPasswordForEmail failed:', error.message);
  }

  // Always return neutral confirmation to prevent account enumeration.
  return ok({
    message: 'If an active account matches that email, a password reset link has been sent.',
  });
}

export async function resetPasswordAction(
  input: ResetPasswordInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isSupabaseConfigured()) {
    return fail('CONFIG', 'Supabase environment variables are not configured yet.');
  }

  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please satisfy the password requirements.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return fail('UNAUTHORIZED', 'Your reset link is invalid or expired. Request a new one.');
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return fail('VALIDATION', error.message || 'Unable to update password.');
  }

  return ok({ redirectTo: '/overview' });
}

export async function completePasswordResetTokenAction(
  input: ResetPasswordWithTokenInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isAdminSupabaseConfigured()) {
    return fail('CONFIG', 'Server Supabase credentials are not configured yet.');
  }

  const parsed = resetPasswordWithTokenSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please satisfy the password requirements.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const admin = createAdminSupabaseClient();
  const tokenHash = hashInviteToken(parsed.data.token);
  const nowIso = new Date().toISOString();

  // Atomically claim the single-use token to prevent concurrent replay races.
  const { data: claimed, error: claimError } = await admin
    .from('password_reset_tokens')
    .update({ used_at: nowIso })
    .eq('token_hash', tokenHash)
    .is('used_at', null)
    .is('revoked_at', null)
    .gt('expires_at', nowIso)
    .select('id, org_id, user_id')
    .maybeSingle();

  if (claimError || !claimed) {
    return fail(
      'CONFLICT',
      'This password reset link is invalid, expired, replaced, or already used. Ask an Admin for a new one.',
    );
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(claimed.user_id, {
    password: parsed.data.password,
  });

  if (updateError) {
    // Release claim if Supabase Auth update failed so the user is not locked out.
    await admin.from('password_reset_tokens').update({ used_at: null }).eq('id', claimed.id);
    console.error('[auth] completePasswordResetToken updateUserById failed:', updateError.message);
    return fail('VALIDATION', updateError.message || 'Could not update your password.');
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('email')
    .eq('id', claimed.user_id)
    .maybeSingle();

  // Metadata only — never store or log the password.
  await admin.from('audit_logs').insert({
    org_id: claimed.org_id,
    actor_id: claimed.user_id,
    action: 'member.password_reset_link_used',
    target_type: 'password_reset_token',
    target_id: claimed.id,
    details: { email: profile?.email ?? null },
  });

  if (profile?.email) {
    const supabase = await createServerSupabaseClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: parsed.data.password,
    });
    if (!signInError) {
      return ok({ redirectTo: '/overview' });
    }
  }

  return ok({ redirectTo: '/login?reset=1' });
}

export async function acceptInvitationAction(
  input: AcceptInviteInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  if (!isAdminSupabaseConfigured()) {
    return fail('CONFIG', 'Server Supabase credentials are not configured yet.');
  }

  const parsed = acceptInviteSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please fix the highlighted fields.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const admin = createAdminSupabaseClient();
  const tokenHash = hashInviteToken(parsed.data.token);
  const nowIso = new Date().toISOString();

  // Atomically validate invitation existence and eligibility before creating Auth user
  const { data: invite } = await admin
    .from('organization_invitations')
    .select('*')
    .eq('token_hash', tokenHash)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', nowIso)
    .maybeSingle();

  if (!invite) {
    return fail('CONFLICT', 'This invitation link is invalid, expired, revoked, or already used.');
  }

  const normalizedEmail = invite.email.trim().toLowerCase();

  // Atomically claim the invite first to prevent concurrent double-acceptance race conditions.
  const { data: claimed } = await admin
    .from('organization_invitations')
    .update({ accepted_at: nowIso })
    .eq('id', invite.id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .gt('expires_at', nowIso)
    .select('id')
    .maybeSingle();

  if (!claimed) {
    return fail('CONFLICT', 'This invitation has already been used or revoked.');
  }

  const { data: createdUser, error: authError } = await admin.auth.admin.createUser({
    email: normalizedEmail,
    password: parsed.data.password,
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (authError || !createdUser.user) {
    // Release claim if Auth user creation failed so user isn't permanently locked out.
    await admin.from('organization_invitations').update({ accepted_at: null }).eq('id', invite.id);
    return fail(
      'CONFLICT',
      authError?.message?.toLowerCase().includes('already')
        ? 'An account with this email already exists. Sign in or ask an Admin for help.'
        : 'Could not create your account. Please contact an Admin.',
    );
  }

  const userId = createdUser.user.id;

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    email: normalizedEmail,
    full_name: parsed.data.fullName,
    display_name: parsed.data.displayName?.trim() || parsed.data.fullName.split(' ')[0] || null,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(userId);
    await admin.from('organization_invitations').update({ accepted_at: null }).eq('id', invite.id);
    return fail('INTERNAL', 'Failed to initialize your profile. Please try again.');
  }

  const { error: memberError } = await admin.from('organization_members').insert({
    org_id: invite.org_id,
    user_id: userId,
    role: invite.role,
    status: 'active',
    department: invite.department,
    job_title: invite.job_title,
  });

  if (memberError) {
    await admin.from('profiles').delete().eq('id', userId);
    await admin.auth.admin.deleteUser(userId);
    await admin.from('organization_invitations').update({ accepted_at: null }).eq('id', invite.id);
    return fail('INTERNAL', 'Failed to create your organization membership. Please try again.');
  }

  await admin.from('audit_logs').insert({
    org_id: invite.org_id,
    actor_id: userId,
    action: 'invite.accepted',
    target_type: 'organization_invitation',
    target_id: invite.id,
    details: { email: normalizedEmail, role: invite.role },
  });

  const supabase = await createServerSupabaseClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password,
  });

  if (signInError) {
    return ok({ redirectTo: '/login?joined=1' });
  }

  return ok({ redirectTo: '/my/profile?welcome=1' });
}
