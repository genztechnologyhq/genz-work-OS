import { NextResponse } from 'next/server';

import { isSupabaseConfigured } from '@/lib/env';

export function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'genz-work-os',
    phase: 1,
    supabaseConfigured: isSupabaseConfigured(),
  });
}
