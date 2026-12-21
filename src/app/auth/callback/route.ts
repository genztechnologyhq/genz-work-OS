import { createServerClient } from '@supabase/ssr';
import type { CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import {
  classifyCallbackFailure,
  isAllowedOtpType,
  type CallbackFailureDetail,
} from '@/lib/auth/otp';
import { getPublicEnv, isSupabaseConfigured } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';
import { safeInternalRedirect } from '@/lib/utils';

type PendingCookie = {
  name: string;
  value: string;
  options: CookieOptions;
};

function createRouteSupabaseClient(request: NextRequest) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();
  const pendingCookies: PendingCookie[] = [];

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value, options } of cookiesToSet) {
            request.cookies.set(name, value);
            pendingCookies.push({ name, value, options });
          }
        },
      },
    },
  );

  function applyCookies(response: NextResponse): NextResponse {
    for (const { name, value, options } of pendingCookies) {
      response.cookies.set(name, value, options);
    }
    return response;
  }

  return { supabase, applyCookies };
}

function redirectNoStore(url: string | URL, status: 303 | 307 = 307): NextResponse {
  const response = NextResponse.redirect(url, status);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');
  return response;
}

function callbackFailureRedirect(
  origin: string,
  detail: CallbackFailureDetail,
  status: 303 | 307 = 307,
): NextResponse {
  const target = new URL('/login', origin);
  target.searchParams.set('reason', 'callback');
  target.searchParams.set('detail', detail);
  return redirectNoStore(target, status);
}

// Respond cleanly to HEAD probes from email/chat link-preview scanners without consuming tokens.
export async function HEAD() {
  return new NextResponse(null, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const tokenHash = searchParams.get('token_hash');
  const typeParam = searchParams.get('type');
  const upstreamError = searchParams.get('error');
  const upstreamErrorCode = searchParams.get('error_code');
  const next = safeInternalRedirect(searchParams.get('next'), '/overview');

  if (!isSupabaseConfigured()) {
    return redirectNoStore(new URL('/login?reason=setup', origin));
  }

  // Never consume one-time token_hash links on GET so email/chat scanners cannot burn them.
  if (tokenHash && isAllowedOtpType(typeParam)) {
    const confirmUrl = new URL('/auth/confirm', origin);
    confirmUrl.searchParams.set('token_hash', tokenHash);
    confirmUrl.searchParams.set('type', typeParam);
    confirmUrl.searchParams.set('next', next);
    return redirectNoStore(confirmUrl);
  }

  // Standard PKCE code exchange (same-browser flow) — attach session cookies directly to redirect.
  if (code) {
    const { supabase, applyCookies } = createRouteSupabaseClient(request);
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return applyCookies(redirectNoStore(new URL(next, origin)));
    }
    console.error('[auth/callback] exchangeCodeForSession failed:', error.message);
    return callbackFailureRedirect(origin, classifyCallbackFailure(error.message));
  }

  if (upstreamError || upstreamErrorCode) {
    console.error('[auth/callback] upstream auth error:', {
      error: upstreamError,
      errorCode: upstreamErrorCode,
    });
    return callbackFailureRedirect(origin, 'expired_or_used');
  }

  console.error('[auth/callback] missing verification token and code');
  return callbackFailureRedirect(origin, 'missing_token');
}

export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;

  if (!isSupabaseConfigured()) {
    return redirectNoStore(new URL('/login?reason=setup', origin), 303);
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return callbackFailureRedirect(origin, 'missing_token', 303);
  }

  const tokenHashValue = formData.get('token_hash');
  const typeValue = formData.get('type');
  const nextValue = formData.get('next');

  const tokenHash = typeof tokenHashValue === 'string' ? tokenHashValue.trim() : '';
  const typeParam = typeof typeValue === 'string' ? typeValue.trim() : '';
  const next = safeInternalRedirect(typeof nextValue === 'string' ? nextValue : null, '/overview');

  if (!tokenHash || !isAllowedOtpType(typeParam)) {
    return callbackFailureRedirect(origin, 'missing_token', 303);
  }

  const { supabase, applyCookies } = createRouteSupabaseClient(request);
  const { error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: typeParam,
  });

  if (error) {
    console.error('[auth/callback] verifyOtp failed:', error.message);
    return callbackFailureRedirect(origin, 'expired_or_used', 303);
  }

  // Use 303 See Other so the browser follows up with GET /reset-password carrying session cookies.
  return applyCookies(redirectNoStore(new URL(next, origin), 303));
}
