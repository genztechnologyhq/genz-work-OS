import type { AnnouncementPriority } from '@/features/announcements/schemas';
import { createAvatarUrlMap } from '@/lib/auth/avatars';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  targetDepartment: string | null;
  priority: AnnouncementPriority;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    name: string;
    avatarUrl: string | null;
  };
}

export async function listAnnouncements(
  orgId: string,
  limit = 50,
): Promise<AnnouncementItem[]> {
  const supabase = await createServerSupabaseClient();
  const { data: rows } = await supabase
    .from('team_announcements')
    .select('id, author_id, title, body, target_department, priority, is_pinned, created_at, updated_at')
    .eq('org_id', orgId)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (!rows || rows.length === 0) return [];

  const authorIds = Array.from(new Set(rows.map((r) => r.author_id)));
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, display_name, avatar_path')
    .in('id', authorIds);

  const profileMap = new Map(
    (profiles ?? []).map((p) => [
      p.id,
      {
        name: p.display_name?.trim() || p.full_name,
        avatarPath: p.avatar_path,
      },
    ]),
  );

  const avatarUrlByPath = await createAvatarUrlMap(
    supabase,
    (profiles ?? []).map((p) => p.avatar_path),
  );

  return rows.map((r) => {
    const author = profileMap.get(r.author_id);
    const priority = (
      r.priority === 'important' || r.priority === 'urgent' ? r.priority : 'normal'
    ) as AnnouncementPriority;

    return {
      id: r.id,
      title: r.title,
      body: r.body,
      targetDepartment: r.target_department,
      priority,
      isPinned: r.is_pinned,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      author: {
        id: r.author_id,
        name: author?.name ?? 'Admin',
        avatarUrl: author?.avatarPath ? (avatarUrlByPath.get(author.avatarPath) ?? null) : null,
      },
    };
  });
}

export async function listOrgDepartments(orgId: string): Promise<string[]> {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from('organization_members')
    .select('department')
    .eq('org_id', orgId)
    .eq('status', 'active')
    .not('department', 'is', null);

  const set = new Set<string>();
  for (const row of data ?? []) {
    const d = row.department?.trim();
    if (d) set.add(d);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}
