import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { isSupabaseConfigured, getPublicEnv } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';

const PUBLIC_PATHS = [
  '/login',
  '/forgot-password',
  '/reset-password',
  '/auth/callback',
  '/auth/confirm',
  '/api/health',
];

function isPublicPath(pathname: string): boolean {
  if (pathname.startsWith('/invite/') || pathname.startsWith('/reset-link/')) return true;
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured()) {
    // Allow unconfigured setup notice to render cleanly on /login and public routes.
    if (pathname === '/' || !isPublicPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = '?reason=setup';
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = getPublicEnv();

  const supabase = createServerClient<Database>(
    NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
        },
      },
    },
  );

  // IMPORTANT: Validate JWT via getUser() rather than trusting unverified cookie session data.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && pathname === '/') {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    return NextResponse.redirect(loginUrl);
  }

  if (!user && !isPublicPath(pathname)) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && (pathname === '/' || pathname === '/login')) {
    const reason = request.nextUrl.searchParams.get('reason');
    // Do not bounce deactivated users in a redirect loop between /login?reason=inactive and /overview.
    if (pathname === '/login' && (reason === 'inactive' || reason === 'setup')) {
      return response;
    }
    const overviewUrl = request.nextUrl.clone();
    overviewUrl.pathname = '/overview';
    overviewUrl.search = '';
    return NextResponse.redirect(overviewUrl);
  }

  return response;
}
