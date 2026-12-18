import { redirect } from 'next/navigation';

import { getSessionState } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const state = await getSessionState();
  if (state.status === 'active') {
    redirect('/overview');
  }
  if (state.status === 'unconfigured') {
    redirect('/login?reason=setup');
  }
  redirect('/login');
}
