import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import { NextResponse } from 'next/server';

export function unauthorizedResponse() {
  return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
}

function tokenFromCookieHeader(header: string | null) {
  if (!header) return '';
  const match = header.match(/(?:^|;\s*)userToken=([^;]*)/);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function tokenFromRequest(req?: Request) {
  const fromHeader = tokenFromCookieHeader(req?.headers.get('cookie') || null);
  if (fromHeader) return fromHeader;
  try {
    return cookies().get('userToken')?.value || '';
  } catch {
    return '';
  }
}

export function userIdFromToken(token: string) {
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
      id?: string;
    };
    return decoded?.userId || decoded?._id || decoded?.id || null;
  } catch {
    return null;
  }
}

export function requireUser(req?: Request) {
  const userId = userIdFromToken(tokenFromRequest(req));
  if (!userId) return { ok: false as const, response: unauthorizedResponse() };
  return { ok: true as const, userId: String(userId) };
}
