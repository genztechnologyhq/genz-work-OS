import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';

import { isSupabaseConfigured } from '@/lib/env';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { safeInternalRedirect } from '@/lib/utils';

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  'recovery',
  'email',
  'signup',
  'invite',
  'magiclink',
  'email_change',
]);

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const typeParam = searchParams.get('type') as EmailOtpType | null;
  const next = safeInternalRedirect(searchParams.get('next'), '/overview');

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/login?reason=setup`);
  }

  const supabase = await createServerSupabaseClient();

  // Supports cross-device email links (e.g. request on laptop, open on phone)
  if (tokenHash && typeParam && ALLOWED_OTP_TYPES.has(typeParam)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: typeParam,
    });
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    console.error('[auth/callback] verifyOtp failed:', error.message);
    return NextResponse.redirect(`${origin}/login?reason=callback`);
  }

  // Standard PKCE code exchange (same-browser flow)
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    console.error('[auth/callback] exchangeCodeForSession failed:', error.message);
  }

  return NextResponse.redirect(`${origin}/login?reason=callback`);
}
