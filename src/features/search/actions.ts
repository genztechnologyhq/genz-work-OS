'use server';

import { requireActiveMember } from '@/lib/auth/session';
import { mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type WorkspaceSearchResult = {
  entityType: string;
  entityId: string;
  title: string;
  subtitle: string;
  href: string;
};

export async function searchWorkspaceAction(
  query: string,
): Promise<ActionResult<WorkspaceSearchResult[]>> {
  await requireActiveMember();
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return ok([]);
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.rpc('search_workspace', {
    p_query: trimmed.slice(0, 120),
    p_limit: 20,
  });

  if (error) return mapPostgresError(error);

  return ok(
    (data ?? []).map((row) => ({
      entityType: row.entity_type,
      entityId: row.entity_id,
      title: row.title,
      subtitle: row.subtitle,
      href: row.href,
    })),
  );
}
