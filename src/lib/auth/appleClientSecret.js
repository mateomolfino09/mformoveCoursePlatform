import jwt from 'jsonwebtoken';

let cached = { token: '', exp: 0 };

function normalizePrivateKey(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  if (value.includes('BEGIN')) return value.replace(/\\n/g, '\n');
  try {
    const decoded = Buffer.from(value, 'base64').toString('utf8');
    if (decoded.includes('BEGIN')) return decoded.replace(/\\n/g, '\n');
  } catch {
    return '';
  }
  return '';
}

/** JWT de cliente de Apple (máximo 6 meses). Se cachea en el proceso. */
export function getAppleClientSecret() {
  if (process.env.APPLE_SECRET) return process.env.APPLE_SECRET;

  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const clientId = process.env.APPLE_ID;
  const privateKey = normalizePrivateKey(process.env.APPLE_PRIVATE_KEY);
  if (!teamId || !keyId || !clientId || !privateKey) return null;

  const now = Math.floor(Date.now() / 1000);
  if (cached.token && cached.exp - 120 > now) return cached.token;

  const exp = now + 60 * 60 * 24 * 150;
  try {
    const token = jwt.sign(
      {
        iss: teamId,
        iat: now,
        exp,
        aud: 'https://appleid.apple.com',
        sub: clientId,
      },
      privateKey,
      { algorithm: 'ES256', keyid: keyId }
    );
    cached = { token, exp };
    return token;
  } catch (error) {
    console.error('apple client secret', error);
    return null;
  }
}

export function isAppleConfigured() {
  return Boolean(getAppleClientSecret() && process.env.APPLE_ID);
}

export function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}
