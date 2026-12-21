import { isAdminSupabaseConfigured } from '@/lib/env';
import type { OrgRole } from '@/lib/auth/permissions';
import { hashInviteToken } from '@/lib/auth/tokens';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';

export type InvitationPreview =
  | { status: 'unconfigured' }
  | { status: 'not_found' }
  | { status: 'revoked' }
  | { status: 'used' }
  | { status: 'expired'; orgName: string }
  | {
      status: 'valid';
      orgName: string;
      email: string;
      role: OrgRole;
      department: string | null;
      jobTitle: string | null;
      expiresAt: string;
    };

export async function getInvitationPreview(rawToken: string): Promise<InvitationPreview> {
  if (!isAdminSupabaseConfigured()) {
    return { status: 'unconfigured' };
  }
  if (!rawToken || rawToken.length < 20) {
    return { status: 'not_found' };
  }

  const admin = createAdminSupabaseClient();
  const tokenHash = hashInviteToken(rawToken);

  const { data: invite } = await admin
    .from('organization_invitations')
    .select(
      'email, role, department, job_title, expires_at, accepted_at, revoked_at, organizations(name)',
    )
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (!invite) {
    return { status: 'not_found' };
  }
  if (invite.revoked_at) {
    return { status: 'revoked' };
  }
  if (invite.accepted_at) {
    return { status: 'used' };
  }

  const orgName =
    invite.organizations && !Array.isArray(invite.organizations)
      ? invite.organizations.name
      : 'GenZ Technology';

  if (new Date(invite.expires_at).getTime() <= Date.now()) {
    return { status: 'expired', orgName };
  }

  return {
    status: 'valid',
    orgName,
    email: invite.email,
    role: invite.role,
    department: invite.department,
    jobTitle: invite.job_title,
    expiresAt: invite.expires_at,
  };
}

export type PasswordResetTokenPreview =
  | { status: 'unconfigured' }
  | { status: 'not_found' }
  | { status: 'revoked' }
  | { status: 'used' }
  | { status: 'expired' }
  | {
      status: 'valid';
      email: string;
      fullName: string;
      expiresAt: string;
    };

export async function getPasswordResetTokenPreview(
  rawToken: string,
): Promise<PasswordResetTokenPreview> {
  if (!isAdminSupabaseConfigured()) {
    return { status: 'unconfigured' };
  }
  if (!rawToken || rawToken.length < 20) {
    return { status: 'not_found' };
  }

  const admin = createAdminSupabaseClient();
  const tokenHash = hashInviteToken(rawToken);

  const { data: resetRow, error } = await admin
    .from('password_reset_tokens')
    .select('user_id, expires_at, used_at, revoked_at')
    .eq('token_hash', tokenHash)
    .maybeSingle();

  if (error || !resetRow) {
    return { status: 'not_found' };
  }
  if (resetRow.revoked_at) {
    return { status: 'revoked' };
  }
  if (resetRow.used_at) {
    return { status: 'used' };
  }
  if (new Date(resetRow.expires_at).getTime() <= Date.now()) {
    return { status: 'expired' };
  }

  const { data: profile } = await admin
    .from('profiles')
    .select('email, full_name')
    .eq('id', resetRow.user_id)
    .maybeSingle();

  if (!profile?.email) {
    return { status: 'not_found' };
  }

  return {
    status: 'valid',
    email: profile.email,
    fullName: profile.full_name,
    expiresAt: resetRow.expires_at,
  };
}
