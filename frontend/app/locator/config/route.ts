import { NextResponse } from 'next/server';
import { decryptLocatorPayload } from '../payload';

export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store', 'CDN-Cache-Control': 'no-store' };

// Compose can check the actual configuration without a user token or any content.
export function HEAD() {
  return new Response(null, { status: decryptLocatorPayload() ? 204 : 503, headers });
}

export async function GET(request: Request) {
  const authorization = request.headers.get('authorization');
  const accountId = new URL(request.url).searchParams.get('accountId');
  const error = (status: number) => NextResponse.json({ code: status }, { status, headers });
  if (!authorization?.startsWith('Bearer ')) return error(401);
  if (!accountId || !/^[\da-f]{24}$/i.test(accountId)) return error(400);

  // Keep the page's existing session check, using a trusted upstream, never the request Host.
  const configuredApi = process.env.NEXT_PUBLIC_API_URL || '';
  const api = process.env.MTV2_API_URL || (/^https?:\/\//.test(configuredApi) && configuredApi)
    || (process.env.NODE_ENV === 'development'
      ? `http://127.0.0.1:${process.env.PORT || 3000}/api`
      : 'http://127.0.0.1:18080/api');
  try {
    const response = await fetch(`${api}/user_detail/account_points?accountId=${accountId}`, {
      headers: { authorization }, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401) return error(401);
    if (!response.ok || (await response.json()).code !== 0) return error(502);
  } catch {
    return error(502);
  }

  return NextResponse.json({ code: 0, data: decryptLocatorPayload() }, { headers });
}
