import 'server-only';

import { createClient } from '@supabase/supabase-js';

import { getServerEnv } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';

/**
 * Service-role Supabase client — bypasses RLS.
 * ONLY import inside server-side invitation, offboarding/ban, and bootstrap flows
 * after verifying the caller's role with `getCurrentMember()`.
 */
export function createAdminSupabaseClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getServerEnv();

  return createClient<Database>(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
