import { describe, expect, it } from 'vitest';

import { classifyCallbackFailure, isAllowedOtpType } from '@/lib/auth/otp';
import {
  canAccessManagementOverview,
  canEditMemberRoles,
  canManageInvitations,
  canManageMembers,
  canManageOrganization,
  canManageSkillsCatalog,
  canViewAuditLogs,
  canViewTeamPerformance,
  isAssignableRole,
} from '@/lib/auth/permissions';
import {
  generateInviteToken,
  getResetLinkExpiryDate,
  hashInviteToken,
  RESET_LINK_TTL_HOURS,
} from '@/lib/auth/tokens';
import { parsePublicEnv, parseServerEnv } from '@/lib/env';
import { getInitials, safeInternalRedirect } from '@/lib/utils';
import {
  acceptInviteSchema,
  loginSchema,
  resetPasswordWithTokenSchema,
} from '@/features/auth/schemas';
import { inviteMemberSchema, updateOrganizationSchema } from '@/features/organization/schemas';

describe('RBAC permission predicates', () => {
  it('separates primary owner performance/role rights from delegated Admin', () => {
    const owner = {
      role: 'founder_admin' as const,
      status: 'active' as const,
      can_view_team_performance: true,
    };
    const delegatedAdmin = {
      role: 'founder_admin' as const,
      status: 'active' as const,
      can_view_team_performance: false,
    };
    const deactivatedOwner = {
      role: 'founder_admin' as const,
      status: 'deactivated' as const,
      can_view_team_performance: true,
    };
    const pm = { role: 'product_manager' as const, status: 'active' as const };
    const dev = { role: 'developer' as const, status: 'active' as const };

    expect(canManageOrganization(owner)).toBe(true);
    expect(canViewTeamPerformance(owner)).toBe(true);
    expect(canEditMemberRoles(owner)).toBe(true);

    expect(canManageOrganization(delegatedAdmin)).toBe(true);
    expect(canManageInvitations(delegatedAdmin)).toBe(true);
    expect(canManageMembers(delegatedAdmin)).toBe(true);
    expect(canViewAuditLogs(delegatedAdmin)).toBe(true);
    expect(canViewTeamPerformance(delegatedAdmin)).toBe(false);
    expect(canEditMemberRoles(delegatedAdmin)).toBe(false);

    expect(canManageOrganization(deactivatedOwner)).toBe(false);
    expect(canViewTeamPerformance(deactivatedOwner)).toBe(false);
    expect(canEditMemberRoles(deactivatedOwner)).toBe(false);

    expect(canManageOrganization(pm)).toBe(false);
    expect(canManageInvitations(pm)).toBe(false);
    expect(canManageSkillsCatalog(pm)).toBe(true);
    expect(canAccessManagementOverview(pm)).toBe(true);
    expect(canViewTeamPerformance(pm)).toBe(false);

    expect(canManageSkillsCatalog(dev)).toBe(false);
    expect(canAccessManagementOverview(dev)).toBe(false);
    expect(canManageOrganization(null)).toBe(false);
  });

  it('validates assignable roles', () => {
    expect(isAssignableRole('developer')).toBe(true);
    expect(isAssignableRole('intern')).toBe(true);
    expect(isAssignableRole('superadmin')).toBe(false);
  });
});

describe('Invitation token crypto', () => {
  it('generates distinct URL-safe tokens with 64-char SHA-256 hex digests', () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a.rawToken).not.toBe(b.rawToken);
    expect(a.tokenHash).not.toBe(b.tokenHash);
    expect(a.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashInviteToken(a.rawToken)).toBe(a.tokenHash);
    expect(a.tokenHash).not.toContain(a.rawToken);
  });
});

describe('Environment validation', () => {
  it('accepts valid public and server env values', () => {
    const pub = parsePublicEnv({
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(32),
    });
    expect(pub.NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321');

    const srv = parseServerEnv({
      NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(32),
      SUPABASE_SERVICE_ROLE_KEY: 'b'.repeat(32),
    });
    expect(srv.SUPABASE_SERVICE_ROLE_KEY.length).toBe(32);
  });

  it('rejects missing or malformed URLs and short keys', () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'not-a-url',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'short',
      }),
    ).toThrow();
    expect(() =>
      parseServerEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'a'.repeat(32),
      }),
    ).toThrow();
  });
});

describe('Utility & schema guards', () => {
  it('blocks open redirects in safeInternalRedirect', () => {
    expect(safeInternalRedirect('/team')).toBe('/team');
    expect(safeInternalRedirect('//evil.com')).toBe('/overview');
    expect(safeInternalRedirect('https://evil.com')).toBe('/overview');
    expect(safeInternalRedirect('/\\evil.com')).toBe('/overview');
    expect(safeInternalRedirect(null)).toBe('/overview');
  });

  it('computes initials cleanly', () => {
    expect(getInitials('Abebe Kebede')).toBe('AK');
    expect(getInitials('Sara')).toBe('SA');
    expect(getInitials('')).toBe('GZ');
  });

  it('validates login, invite, and organization schemas', () => {
    expect(loginSchema.safeParse({ email: ' USER@GENZ.ET ', password: 'pw' }).success).toBe(true);
    expect(
      acceptInviteSchema.safeParse({
        token: 'x'.repeat(24),
        fullName: 'Dev User',
        password: 'StrongPassword1',
        confirmPassword: 'DifferentPassword1',
      }).success,
    ).toBe(false);
    expect(inviteMemberSchema.safeParse({ email: 'dev@genz.et', role: 'developer' }).success).toBe(
      true,
    );
    expect(
      updateOrganizationSchema.safeParse({
        name: 'GenZ Technology',
        tagline: 'Work. Document. Learn. Grow.',
        timezone: 'Africa/Addis_Ababa',
        weekStartDay: 1,
        weeklyMeetingTarget: 3,
        fridaySessionDefaultTime: '15:00',
      }).success,
    ).toBe(true);
  });

  it('validates OTP types and classifies auth callback failures', () => {
    expect(isAllowedOtpType('recovery')).toBe(true);
    expect(isAllowedOtpType('invite')).toBe(true);
    expect(isAllowedOtpType('unknown')).toBe(false);
    expect(isAllowedOtpType(null)).toBe(false);

    expect(
      classifyCallbackFailure(
        'invalid request: both auth code and code verifier should be non-empty',
      ),
    ).toBe('pkce_mismatch');
    expect(classifyCallbackFailure('Flow state not found')).toBe('pkce_mismatch');
    expect(classifyCallbackFailure('Token has expired or is invalid')).toBe('expired_or_used');
    expect(classifyCallbackFailure(undefined)).toBe('expired_or_used');
  });

  it('validates app-managed password reset tokens and 24h expiry', () => {
    const expiryMs = getResetLinkExpiryDate().getTime() - Date.now();
    expect(expiryMs).toBeGreaterThan((RESET_LINK_TTL_HOURS - 0.1) * 3600 * 1000);
    expect(expiryMs).toBeLessThanOrEqual((RESET_LINK_TTL_HOURS + 0.1) * 3600 * 1000);

    expect(
      resetPasswordWithTokenSchema.safeParse({
        token: 'x'.repeat(32),
        password: 'StrongPassword1',
        confirmPassword: 'StrongPassword1',
      }).success,
    ).toBe(true);
    expect(
      resetPasswordWithTokenSchema.safeParse({
        token: 'short',
        password: 'StrongPassword1',
        confirmPassword: 'StrongPassword1',
      }).success,
    ).toBe(false);
    expect(
      resetPasswordWithTokenSchema.safeParse({
        token: 'x'.repeat(32),
        password: 'StrongPassword1',
        confirmPassword: 'DifferentPassword1',
      }).success,
    ).toBe(false);
  });
});
