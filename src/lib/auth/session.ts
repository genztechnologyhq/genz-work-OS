import { cache } from 'react';
import { redirect } from 'next/navigation';

import { isSupabaseConfigured } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export type OrganizationRow = Database['public']['Tables']['organizations']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type MemberRow = Database['public']['Tables']['organization_members']['Row'];

export type ActiveSessionContext = {
  userId: string;
  email: string;
  profile: ProfileRow;
  membership: MemberRow;
  organization: OrganizationRow;
  avatarUrl: string | null;
};

export type SessionState =
  | { status: 'unconfigured' }
  | { status: 'unauthenticated' }
  | { status: 'inactive'; email: string }
  | { status: 'active'; context: ActiveSessionContext };

/**
 * Resolves the authenticated user and verifies an active GenZ organization membership.
 * Always calls `supabase.auth.getUser()` so the JWT is cryptographically validated.
 */
export const getSessionState = cache(async (): Promise<SessionState> => {
  if (!isSupabaseConfigured()) {
    return { status: 'unconfigured' };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return { status: 'unauthenticated' };
  }

  const { data: membership } = await supabase
    .from('organization_members')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (!membership) {
    return { status: 'inactive', email: user.email ?? '' };
  }

  const [{ data: profile }, { data: organization }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('organizations').select('*').eq('id', membership.org_id).maybeSingle(),
  ]);

  if (!profile || !organization) {
    return { status: 'inactive', email: user.email ?? '' };
  }

  let avatarUrl: string | null = null;
  if (profile.avatar_path) {
    const { data: signed } = await supabase.storage
      .from('avatars')
      .createSignedUrl(profile.avatar_path, 300);
    avatarUrl = signed?.signedUrl ?? null;
  }

  return {
    status: 'active',
    context: {
      userId: user.id,
      email: user.email ?? profile.email,
      profile,
      membership,
      organization,
      avatarUrl,
    },
  };
});

export async function requireActiveMember(): Promise<ActiveSessionContext> {
  const state = await getSessionState();

  if (state.status === 'unconfigured') {
    redirect('/login?reason=setup');
  }
  if (state.status === 'unauthenticated') {
    redirect('/login');
  }
  if (state.status === 'inactive') {
    redirect('/login?reason=inactive');
  }

  return state.context;
}

export async function getActiveMemberOrNull(): Promise<ActiveSessionContext | null> {
  const state = await getSessionState();
  return state.status === 'active' ? state.context : null;
}
