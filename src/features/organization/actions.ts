'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { ALLOWED_AVATAR_MIME_TYPES, MAX_AVATAR_BYTES } from '@/lib/auth/avatars';
import {
  canEditMemberRoles,
  canManageInvitations,
  canManageMembers,
  canManageOrganization,
  canManageSkillsCatalog,
} from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import {
  generateInviteToken,
  getInviteExpiryDate,
  getResetLinkExpiryDate,
} from '@/lib/auth/tokens';
import { getPublicEnv, isAdminSupabaseConfigured } from '@/lib/env';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  adminRecoveryLinkSchema,
  adminSetPasswordSchema,
  createSkillSchema,
  inviteMemberSchema,
  revokeInvitationSchema,
  saveMemberSkillsSchema,
  updateMemberDetailsSchema,
  updateMemberRoleSchema,
  updateMemberStatusSchema,
  updateOrganizationSchema,
  updateProfileSchema,
  type CreateSkillInput,
  type InviteMemberInput,
  type SaveMemberSkillsInput,
  type UpdateOrganizationInput,
  type UpdateProfileInput,
} from '@/features/organization/schemas';

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

function matchesImageSignature(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === 'image/webp') {
    return (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export async function updateOwnProfileAction(
  input: UpdateProfileInput,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check your profile fields.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: parsed.data.fullName,
      display_name: parsed.data.displayName || null,
      bio: parsed.data.bio || null,
      location: parsed.data.location || null,
      timezone: parsed.data.timezone || null,
    })
    .eq('id', ctx.userId);

  if (error) return mapPostgresError(error);

  revalidatePath('/my/profile');
  revalidatePath('/team');
  revalidatePath(`/team/${ctx.userId}`);
  revalidatePath('/overview');
  return ok({ updated: true });
}

export async function uploadOwnAvatarAction(
  formData: FormData,
): Promise<ActionResult<{ avatarUrl: string | null }>> {
  const ctx = await requireActiveMember();
  const file = formData.get('avatar');

  if (!(file instanceof File)) {
    return fail('VALIDATION', 'Select an image file to upload.');
  }
  if (!(ALLOWED_AVATAR_MIME_TYPES as readonly string[]).includes(file.type)) {
    return fail('VALIDATION', 'Upload a PNG, JPEG, or WebP image.');
  }
  if (file.size === 0 || file.size > MAX_AVATAR_BYTES) {
    return fail('VALIDATION', 'Avatar image must be 5 MB or smaller.');
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  if (!matchesImageSignature(buffer, file.type)) {
    return fail('VALIDATION', 'File contents do not match a valid PNG, JPEG, or WebP image.');
  }

  const ext = MIME_TO_EXT[file.type] ?? 'png';
  const objectPath = `${ctx.userId}/${crypto.randomUUID()}.${ext}`;
  const previousPath = ctx.profile.avatar_path;

  const supabase = await createServerSupabaseClient();
  const { error: uploadError } = await supabase.storage.from('avatars').upload(objectPath, buffer, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  });

  if (uploadError) {
    return fail('INTERNAL', 'Could not upload avatar image. Please try again.');
  }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_path: objectPath })
    .eq('id', ctx.userId);

  if (profileError) {
    await supabase.storage.from('avatars').remove([objectPath]);
    return mapPostgresError(profileError);
  }

  if (previousPath && previousPath !== objectPath) {
    await supabase.storage.from('avatars').remove([previousPath]);
  }

  const { data: signed } = await supabase.storage.from('avatars').createSignedUrl(objectPath, 300);

  revalidatePath('/my/profile');
  revalidatePath('/team');
  revalidatePath(`/team/${ctx.userId}`);
  return ok({ avatarUrl: signed?.signedUrl ?? null });
}

export async function removeOwnAvatarAction(): Promise<ActionResult<{ removed: true }>> {
  const ctx = await requireActiveMember();
  const previousPath = ctx.profile.avatar_path;
  if (!previousPath) return ok({ removed: true });

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_path: null })
    .eq('id', ctx.userId);

  if (error) return mapPostgresError(error);

  await supabase.storage.from('avatars').remove([previousPath]);
  revalidatePath('/my/profile');
  revalidatePath('/team');
  revalidatePath(`/team/${ctx.userId}`);
  return ok({ removed: true });
}

export async function saveOwnSkillsAction(
  input: SaveMemberSkillsInput,
): Promise<ActionResult<{ count: number }>> {
  const ctx = await requireActiveMember();
  const parsed = saveMemberSkillsSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid skill selection.');
  }

  const supabase = await createServerSupabaseClient();
  const { error: deleteError } = await supabase
    .from('member_skills')
    .delete()
    .eq('org_id', ctx.organization.id)
    .eq('user_id', ctx.userId);

  if (deleteError) return mapPostgresError(deleteError);

  if (parsed.data.skills.length > 0) {
    const rows = parsed.data.skills.map((item) => ({
      org_id: ctx.organization.id,
      user_id: ctx.userId,
      skill_id: item.skillId,
      proficiency: item.proficiency,
      is_interest: item.isInterest,
    }));
    const { error: insertError } = await supabase.from('member_skills').insert(rows);
    if (insertError) return mapPostgresError(insertError);
  }

  revalidatePath('/my/profile');
  revalidatePath('/team');
  revalidatePath(`/team/${ctx.userId}`);
  return ok({ count: parsed.data.skills.length });
}

export async function createSkillAction(
  input: CreateSkillInput,
): Promise<ActionResult<{ id: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageSkillsCatalog(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins or Product Managers can add skills.');
  }

  const parsed = createSkillSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Check the skill name and category.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('skills')
    .insert({
      org_id: ctx.organization.id,
      name: parsed.data.name,
      category: parsed.data.category,
    })
    .select('id')
    .single();

  if (error || !data) return mapPostgresError(error);

  revalidatePath('/my/profile');
  revalidatePath('/settings/admin');
  return ok({ id: data.id });
}

export async function createInvitationAction(
  input: InviteMemberInput,
): Promise<ActionResult<{ id: string; inviteUrl: string; email: string; expiresAt: string }>> {
  const ctx = await requireActiveMember();
  if (!canManageInvitations(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can create invitations.');
  }

  const parsed = inviteMemberSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the invitation details.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  if (parsed.data.role === 'founder_admin' && !canEditMemberRoles(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can invite another Admin.');
  }

  const supabase = await createServerSupabaseClient();

  // Check if an existing profile with this email is already an active member
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .ilike('email', parsed.data.email)
    .maybeSingle();

  if (existingProfile) {
    const { data: existingMember } = await supabase
      .from('organization_members')
      .select('status')
      .eq('org_id', ctx.organization.id)
      .eq('user_id', existingProfile.id)
      .maybeSingle();
    if (existingMember?.status === 'active') {
      return fail('CONFLICT', 'This email already belongs to an active team member.');
    }
  }

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = getInviteExpiryDate().toISOString();

  const { data: inserted, error } = await supabase
    .from('organization_invitations')
    .insert({
      org_id: ctx.organization.id,
      email: parsed.data.email,
      role: parsed.data.role,
      department: parsed.data.department || null,
      job_title: parsed.data.jobTitle || null,
      token_hash: tokenHash,
      invited_by: ctx.userId,
      expires_at: expiresAt,
    })
    .select('id')
    .single();

  if (error || !inserted) {
    return error?.code === '23505'
      ? fail(
          'CONFLICT',
          'A pending invitation already exists for this email. Revoke it first to re-invite.',
        )
      : mapPostgresError(error);
  }

  if (isAdminSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    await admin.from('audit_logs').insert({
      org_id: ctx.organization.id,
      actor_id: ctx.userId,
      action: 'invite.created',
      target_type: 'organization_invitation',
      target_id: inserted.id,
      details: { email: parsed.data.email, role: parsed.data.role },
    });
  }

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const inviteUrl = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/invite/${rawToken}`;

  revalidatePath('/settings/admin');
  revalidatePath('/overview');
  return ok({ id: inserted.id, inviteUrl, email: parsed.data.email, expiresAt });
}

export async function revokeInvitationAction(input: {
  invitationId: string;
}): Promise<ActionResult<{ revoked: true }>> {
  const ctx = await requireActiveMember();
  if (!canManageInvitations(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can revoke invitations.');
  }

  const parsed = revokeInvitationSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid invitation ID.');
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase
    .from('organization_invitations')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', parsed.data.invitationId)
    .eq('org_id', ctx.organization.id)
    .is('accepted_at', null)
    .is('revoked_at', null)
    .select('id, email')
    .maybeSingle();

  if (error) return mapPostgresError(error);
  if (!data) return fail('NOT_FOUND', 'Pending invitation not found.');

  if (isAdminSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    await admin.from('audit_logs').insert({
      org_id: ctx.organization.id,
      actor_id: ctx.userId,
      action: 'invite.revoked',
      target_type: 'organization_invitation',
      target_id: data.id,
      details: { email: data.email },
    });
  }

  revalidatePath('/settings/admin');
  revalidatePath('/overview');
  return ok({ revoked: true });
}

export async function updateMemberRoleAction(input: {
  memberId: string;
  role: string;
}): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!canEditMemberRoles(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can change member roles.');
  }

  const parsed = updateMemberRoleSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid role update request.');
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('organization_members')
    .update({ role: parsed.data.role })
    .eq('id', parsed.data.memberId)
    .eq('org_id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  revalidatePath('/settings/admin');
  revalidatePath('/team');
  revalidatePath('/overview');
  return ok({ updated: true });
}

export async function updateMemberDetailsAction(input: {
  memberId: string;
  department?: string;
  jobTitle?: string;
  specialization?: string;
}): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!canManageMembers(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can edit team member details.');
  }

  const parsed = updateMemberDetailsSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid member details.');
  }

  const supabase = await createServerSupabaseClient();
  if (!canEditMemberRoles(ctx.membership)) {
    const { data: target } = await supabase
      .from('organization_members')
      .select('can_view_team_performance')
      .eq('id', parsed.data.memberId)
      .eq('org_id', ctx.organization.id)
      .maybeSingle();
    if (target?.can_view_team_performance) {
      return fail('FORBIDDEN', 'Delegated Admins cannot edit the primary Admin profile.');
    }
  }

  const { error } = await supabase
    .from('organization_members')
    .update({
      department: parsed.data.department || null,
      job_title: parsed.data.jobTitle || null,
      specialization: parsed.data.specialization || null,
    })
    .eq('id', parsed.data.memberId)
    .eq('org_id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  revalidatePath('/settings/admin');
  revalidatePath('/team');
  return ok({ updated: true });
}

export async function setMemberStatusAction(input: {
  memberId: string;
  status: 'active' | 'deactivated';
}): Promise<ActionResult<{ updated: true; warning?: string }>> {
  const ctx = await requireActiveMember();
  if (!canEditMemberRoles(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can deactivate or reactivate members.');
  }

  const parsed = updateMemberStatusSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid status change request.');
  }

  const supabase = await createServerSupabaseClient();
  // Update DB first so the last active founder_admin trigger enforces the lockout safeguard.
  const { data: updated, error } = await supabase
    .from('organization_members')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.memberId)
    .eq('org_id', ctx.organization.id)
    .select('user_id')
    .maybeSingle();

  if (error) return mapPostgresError(error);
  if (!updated) return fail('NOT_FOUND', 'Team member not found.');

  let warning: string | undefined;
  if (isAdminSupabaseConfigured()) {
    const admin = createAdminSupabaseClient();
    const { error: banError } = await admin.auth.admin.updateUserById(updated.user_id, {
      ban_duration: parsed.data.status === 'deactivated' ? '876000h' : 'none',
    });
    if (banError) {
      warning =
        'Membership status updated (RLS access revoked), but syncing Auth ban state failed.';
    }
  } else {
    warning =
      'Membership status updated (RLS access revoked). Configure SUPABASE_SERVICE_ROLE_KEY to also ban/unban Auth sessions.';
  }

  revalidatePath('/settings/admin');
  revalidatePath('/team');
  revalidatePath('/overview');
  return ok({ updated: true, warning });
}

export async function updateOrganizationSettingsAction(
  input: UpdateOrganizationInput,
): Promise<ActionResult<{ updated: true }>> {
  const ctx = await requireActiveMember();
  if (!canManageOrganization(ctx.membership)) {
    return fail('FORBIDDEN', 'Only Admins can update organization settings.');
  }

  const parsed = updateOrganizationSchema.safeParse(input);
  if (!parsed.success) {
    return fail(
      'VALIDATION',
      'Please check the organization settings.',
      z.flattenError(parsed.error).fieldErrors,
    );
  }

  const supabase = await createServerSupabaseClient();
  const { error } = await supabase
    .from('organizations')
    .update({
      name: parsed.data.name,
      tagline: parsed.data.tagline,
      timezone: parsed.data.timezone,
      week_start_day: parsed.data.weekStartDay,
      weekly_meeting_target: parsed.data.weeklyMeetingTarget,
      friday_session_default_time: parsed.data.fridaySessionDefaultTime || null,
    })
    .eq('id', ctx.organization.id);

  if (error) return mapPostgresError(error);

  revalidatePath('/settings/admin');
  revalidatePath('/overview');
  revalidatePath('/', 'layout');
  return ok({ updated: true });
}

export async function generateMemberRecoveryLinkAction(input: {
  memberId: string;
}): Promise<ActionResult<{ email: string; recoveryUrl: string }>> {
  const ctx = await requireActiveMember();
  if (!canEditMemberRoles(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can generate password reset links.');
  }
  if (!isAdminSupabaseConfigured()) {
    return fail(
      'CONFIG',
      'SUPABASE_SERVICE_ROLE_KEY must be configured on the server to reset passwords.',
    );
  }

  const parsed = adminRecoveryLinkSchema.safeParse(input);
  if (!parsed.success) {
    return fail('VALIDATION', 'Invalid member ID.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: member } = await supabase
    .from('organization_members')
    .select('id, user_id')
    .eq('id', parsed.data.memberId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!member) {
    return fail('NOT_FOUND', 'Team member not found.');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('email')
    .eq('id', member.user_id)
    .maybeSingle();

  if (!profile?.email) {
    return fail('NOT_FOUND', 'Member email address not found.');
  }

  const admin = createAdminSupabaseClient();
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const nowIso = new Date().toISOString();

  // Invalidate any prior unused reset links for this member so only the newest link works.
  await admin
    .from('password_reset_tokens')
    .update({ revoked_at: nowIso })
    .eq('org_id', ctx.organization.id)
    .eq('user_id', member.user_id)
    .is('used_at', null)
    .is('revoked_at', null);

  const { rawToken, tokenHash } = generateInviteToken();
  const expiresAt = getResetLinkExpiryDate().toISOString();

  const { data: inserted, error: insertError } = await admin
    .from('password_reset_tokens')
    .insert({
      org_id: ctx.organization.id,
      user_id: member.user_id,
      token_hash: tokenHash,
      created_by: ctx.userId,
      expires_at: expiresAt,
    })
    .select('id')
    .single();

  if (insertError || !inserted) {
    console.error('[admin] insert password_reset_tokens failed:', insertError?.message);
    if (insertError?.code === '42P01' || insertError?.code === 'PGRST205') {
      return fail(
        'CONFIG',
        'Run migration 202612210020_password_reset_tokens.sql in Supabase SQL Editor first.',
      );
    }
    return fail('INTERNAL', 'Could not generate a reset link. Please try again.');
  }

  const recoveryUrl = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/reset-link/${rawToken}`;

  await admin.from('audit_logs').insert({
    org_id: ctx.organization.id,
    actor_id: ctx.userId,
    action: 'member.password_reset_link_generated',
    target_type: 'organization_member',
    target_id: member.id,
    details: { target_user_id: member.user_id, email: profile.email, expires_at: expiresAt },
  });

  revalidatePath('/settings/admin');
  return ok({ email: profile.email, recoveryUrl });
}

export async function adminSetMemberPasswordAction(input: {
  memberId: string;
  password: string;
}): Promise<ActionResult<{ email: string }>> {
  const ctx = await requireActiveMember();
  if (!canEditMemberRoles(ctx.membership)) {
    return fail('FORBIDDEN', 'Only the primary Admin can set a temporary password.');
  }
  if (!isAdminSupabaseConfigured()) {
    return fail(
      'CONFIG',
      'SUPABASE_SERVICE_ROLE_KEY must be configured on the server to reset passwords.',
    );
  }

  const parsed = adminSetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    const firstErr =
      parsed.error.issues[0]?.message ?? 'Password does not meet security requirements.';
    return fail('VALIDATION', firstErr, z.flattenError(parsed.error).fieldErrors);
  }

  const supabase = await createServerSupabaseClient();
  const { data: member } = await supabase
    .from('organization_members')
    .select('id, user_id')
    .eq('id', parsed.data.memberId)
    .eq('org_id', ctx.organization.id)
    .maybeSingle();

  if (!member) {
    return fail('NOT_FOUND', 'Team member not found.');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('email')
    .eq('id', member.user_id)
    .maybeSingle();

  const admin = createAdminSupabaseClient();
  const { error: updateErr } = await admin.auth.admin.updateUserById(member.user_id, {
    password: parsed.data.password,
  });

  if (updateErr) {
    console.error('[admin] updateUserById password failed:', updateErr.message);
    return fail('INTERNAL', updateErr.message || 'Could not update member password.');
  }

  // Strictly metadata only — never log the password!
  await admin.from('audit_logs').insert({
    org_id: ctx.organization.id,
    actor_id: ctx.userId,
    action: 'member.password_reset_by_admin',
    target_type: 'organization_member',
    target_id: member.id,
    details: { target_user_id: member.user_id, email: profile?.email ?? null },
  });

  revalidatePath('/settings/admin');
  return ok({ email: profile?.email ?? 'member' });
}
