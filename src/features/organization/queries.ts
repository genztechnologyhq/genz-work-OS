import { createAvatarUrlMap } from '@/lib/auth/avatars';
import type { MemberStatus, OrgRole, SkillProficiency } from '@/lib/auth/permissions';
import type { Database, Json } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type SkillRow = Database['public']['Tables']['skills']['Row'];
export type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];
export type InvitationRow = Database['public']['Tables']['organization_invitations']['Row'];

export type MemberSkillItem = {
  skillId: string;
  name: string;
  category: string;
  proficiency: SkillProficiency;
  isInterest: boolean;
};

export type TeamMemberRecord = {
  memberId: string;
  userId: string;
  orgId: string;
  role: OrgRole;
  status: MemberStatus;
  canViewTeamPerformance: boolean;
  department: string | null;
  jobTitle: string | null;
  specialization: string | null;
  reportsTo: string | null;
  mentorId: string | null;
  joinedAt: string;
  deactivatedAt: string | null;
  fullName: string;
  displayName: string | null;
  email: string;
  bio: string | null;
  location: string | null;
  timezone: string | null;
  avatarPath: string | null;
  avatarUrl: string | null;
  skills: MemberSkillItem[];
};

export type InvitationListItem = {
  id: string;
  email: string;
  role: OrgRole;
  department: string | null;
  jobTitle: string | null;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  invitedByName: string;
  derivedStatus: 'pending' | 'accepted' | 'revoked' | 'expired';
};

export type AuditLogListItem = {
  id: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Json;
  createdAt: string;
  actorName: string;
};

export async function listTeamMembers(orgId: string): Promise<TeamMemberRecord[]> {
  const supabase = await createServerSupabaseClient();

  const [{ data: members }, { data: profiles }, { data: memberSkills }, { data: skills }] =
    await Promise.all([
      supabase
        .from('organization_members')
        .select('*')
        .eq('org_id', orgId)
        .order('joined_at', { ascending: true }),
      supabase.from('profiles').select('*'),
      supabase.from('member_skills').select('*').eq('org_id', orgId),
      supabase.from('skills').select('*').eq('org_id', orgId).order('name', { ascending: true }),
    ]);

  if (!members || members.length === 0) return [];

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const skillMap = new Map((skills ?? []).map((s) => [s.id, s]));
  const avatarMap = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );

  const skillsByUser = new Map<string, MemberSkillItem[]>();
  for (const ms of memberSkills ?? []) {
    const skill = skillMap.get(ms.skill_id);
    if (!skill) continue;
    const list = skillsByUser.get(ms.user_id) ?? [];
    list.push({
      skillId: skill.id,
      name: skill.name,
      category: skill.category,
      proficiency: ms.proficiency,
      isInterest: ms.is_interest,
    });
    skillsByUser.set(ms.user_id, list);
  }

  const records: TeamMemberRecord[] = [];
  for (const m of members) {
    const p = profileMap.get(m.user_id);
    if (!p) continue;
    const memberSkillList = (skillsByUser.get(m.user_id) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    records.push({
      memberId: m.id,
      userId: m.user_id,
      orgId: m.org_id,
      role: m.role,
      status: m.status,
      canViewTeamPerformance: m.can_view_team_performance,
      department: m.department,
      jobTitle: m.job_title,
      specialization: m.specialization,
      reportsTo: m.reports_to,
      mentorId: m.mentor_id,
      joinedAt: m.joined_at,
      deactivatedAt: m.deactivated_at,
      fullName: p.full_name,
      displayName: p.display_name,
      email: p.email,
      bio: p.bio,
      location: p.location,
      timezone: p.timezone,
      avatarPath: p.avatar_path,
      avatarUrl: p.avatar_path ? (avatarMap.get(p.avatar_path) ?? null) : null,
      skills: memberSkillList,
    });
  }

  return records.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return a.fullName.localeCompare(b.fullName);
  });
}

export async function getTeamMemberById(
  orgId: string,
  userId: string,
): Promise<{
  member: TeamMemberRecord;
  managerName: string | null;
  mentorName: string | null;
} | null> {
  const all = await listTeamMembers(orgId);
  const member = all.find((m) => m.userId === userId);
  if (!member) return null;

  const byUser = new Map(all.map((m) => [m.userId, m.fullName]));
  return {
    member,
    managerName: member.reportsTo ? (byUser.get(member.reportsTo) ?? null) : null,
    mentorName: member.mentorId ? (byUser.get(member.mentorId) ?? null) : null,
  };
}

export async function listSkillsCatalog(orgId: string): Promise<SkillRow[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('skills')
    .select('*')
    .eq('org_id', orgId)
    .order('category', { ascending: true })
    .order('name', { ascending: true });
  return data ?? [];
}

export async function listMemberSkills(orgId: string, userId: string) {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('member_skills')
    .select('skill_id, proficiency, is_interest')
    .eq('org_id', orgId)
    .eq('user_id', userId);
  return data ?? [];
}

export async function listInvitations(orgId: string): Promise<InvitationListItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: invites }, { data: profiles }] = await Promise.all([
    supabase
      .from('organization_invitations')
      .select(
        'id, email, role, department, job_title, expires_at, accepted_at, revoked_at, created_at, invited_by',
      )
      .eq('org_id', orgId)
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('id, full_name'),
  ]);

  if (!invites) return [];
  const profileNames = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const nowMs = Date.now();

  return invites.map((inv) => {
    let derivedStatus: InvitationListItem['derivedStatus'] = 'pending';
    if (inv.accepted_at) derivedStatus = 'accepted';
    else if (inv.revoked_at) derivedStatus = 'revoked';
    else if (new Date(inv.expires_at).getTime() <= nowMs) derivedStatus = 'expired';

    return {
      id: inv.id,
      email: inv.email,
      role: inv.role,
      department: inv.department,
      jobTitle: inv.job_title,
      expiresAt: inv.expires_at,
      acceptedAt: inv.accepted_at,
      revokedAt: inv.revoked_at,
      createdAt: inv.created_at,
      invitedByName: profileNames.get(inv.invited_by) ?? 'Admin',
      derivedStatus,
    };
  });
}

export async function listAuditLogs(orgId: string, limit = 50): Promise<AuditLogListItem[]> {
  const supabase = await createServerSupabaseClient();
  const [{ data: logs }, { data: profiles }] = await Promise.all([
    supabase
      .from('audit_logs')
      .select('id, action, target_type, target_id, details, created_at, actor_id')
      .eq('org_id', orgId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit),
    supabase.from('profiles').select('id, full_name'),
  ]);

  if (!logs) return [];
  const profileNames = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));

  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    targetType: log.target_type,
    targetId: log.target_id,
    details: log.details,
    createdAt: log.created_at,
    actorName: log.actor_id ? (profileNames.get(log.actor_id) ?? 'Unknown user') : 'System',
  }));
}

export async function getOrgFoundationStats(orgId: string, isAdmin: boolean) {
  const supabase = await createServerSupabaseClient();
  const [{ count: activeMembersCount }, { count: skillsCount }] = await Promise.all([
    supabase
      .from('organization_members')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .eq('status', 'active'),
    supabase.from('skills').select('*', { count: 'exact', head: true }).eq('org_id', orgId),
  ]);

  let pendingInvitesCount = 0;
  if (isAdmin) {
    const { count } = await supabase
      .from('organization_invitations')
      .select('*', { count: 'exact', head: true })
      .eq('org_id', orgId)
      .is('accepted_at', null)
      .is('revoked_at', null)
      .gt('expires_at', new Date().toISOString());
    pendingInvitesCount = count ?? 0;
  }

  return {
    activeMembersCount: activeMembersCount ?? 0,
    skillsCount: skillsCount ?? 0,
    pendingInvitesCount,
  };
}
