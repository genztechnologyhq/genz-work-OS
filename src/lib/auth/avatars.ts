import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/lib/supabase/database.types';

export const AVATAR_SIGNED_URL_TTL_SECONDS = 300;
export const ALLOWED_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export async function createAvatarUrlMap(
  supabase: SupabaseClient<Database>,
  paths: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const uniquePaths = Array.from(new Set(paths.filter((p): p is string => Boolean(p))));
  const result = new Map<string, string>();
  if (uniquePaths.length === 0) return result;

  const { data } = await supabase.storage
    .from('avatars')
    .createSignedUrls(uniquePaths, AVATAR_SIGNED_URL_TTL_SECONDS);

  if (!data) return result;
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) {
      result.set(item.path, item.signedUrl);
    }
  }
  return result;
}
