import NextAuth from 'next-auth';
import { authOptions } from '../../../../lib/auth/authOptions';
import { rememberAppleDisplayName } from '../../../../lib/auth/appleDisplayName';

const handler = NextAuth(authOptions);

async function rememberAppleName(req) {
  if (req.method !== 'POST') return;
  const pathname = req.nextUrl?.pathname || '';
  if (!pathname.endsWith('/callback/apple')) return;

  try {
    const raw = await req.clone().text();
    const params = new URLSearchParams(raw);
    const userField = params.get('user');
    if (!userField) return;
    const parsed = JSON.parse(userField);
    const name = [parsed?.name?.firstName, parsed?.name?.lastName].filter(Boolean).join(' ').trim();
    rememberAppleDisplayName(parsed?.email, name);
  } catch (error) {
    console.error('apple name parse', error);
  }
}

async function auth(req, context) {
  await rememberAppleName(req);
  return handler(req, context);
}

export { auth as GET, auth as POST };
