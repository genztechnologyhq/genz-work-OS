'use server';

import { revalidatePath } from 'next/cache';

import type { ReactionType } from '@/lib/auth/permissions';
import { requireActiveMember } from '@/lib/auth/session';
import { fail, mapPostgresError, ok, type ActionResult } from '@/lib/errors';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  listActivityFeed,
  type ActivityFeedPage,
  type ActivityFilterParams,
} from '@/features/activity/queries';

export async function loadMoreActivityAction(
  filters: ActivityFilterParams,
): Promise<ActionResult<ActivityFeedPage>> {
  const ctx = await requireActiveMember();
  const page = await listActivityFeed(ctx.organization.id, ctx.userId, filters);
  return ok(page);
}

export async function toggleReactionAction(input: {
  activityEventId: string;
  reaction: ReactionType;
}): Promise<ActionResult<{ active: boolean }>> {
  const ctx = await requireActiveMember();
  if (!/^[0-9a-f-]{36}$/i.test(input.activityEventId)) {
    return fail('VALIDATION', 'Invalid activity item.');
  }

  const supabase = await createServerSupabaseClient();
  const { data: existing } = await supabase
    .from('reactions')
    .select('id')
    .eq('entity_type', 'activity_event')
    .eq('entity_id', input.activityEventId)
    .eq('user_id', ctx.userId)
    .eq('reaction', input.reaction)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase.from('reactions').delete().eq('id', existing.id);
    if (error) return mapPostgresError(error);
    revalidatePath('/activity');
    return ok({ active: false });
  }

  const { error } = await supabase.from('reactions').insert({
    org_id: ctx.organization.id,
    entity_type: 'activity_event',
    entity_id: input.activityEventId,
    user_id: ctx.userId,
    reaction: input.reaction,
  });

  if (error) return mapPostgresError(error);
  revalidatePath('/activity');
  return ok({ active: true });
}
