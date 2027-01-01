import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = getSessionFromRequest();
  return NextResponse.json({
    ok: true,
    authenticated: Boolean(session),
    user: session,
  });
}
