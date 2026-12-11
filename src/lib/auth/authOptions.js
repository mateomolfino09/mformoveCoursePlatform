import GoogleProvider from 'next-auth/providers/google';
import AppleProvider from 'next-auth/providers/apple';
import { headers } from 'next/headers';
import { resolveCountryFromHeaders } from '../resolveRequestCountry';
import { getAppleClientSecret, isAppleConfigured, isGoogleConfigured } from './appleClientSecret';
import { takeAppleDisplayName } from './appleDisplayName';
import { provisionOAuthPlatformUser } from './provisionOAuthUser';

function countryFromRequest() {
  try {
    const detected = resolveCountryFromHeaders({ headers: headers() });
    return detected.countryLabel || 'Uruguay';
  } catch {
    return 'Uruguay';
  }
}

function providerName(user, profile) {
  const fromProfile =
    typeof profile?.name === 'string'
      ? profile.name
      : [profile?.name?.firstName, profile?.name?.lastName].filter(Boolean).join(' ');
  return user?.name || fromProfile || '';
}

function appleCookieOptions() {
  const secure = String(process.env.NEXTAUTH_URL || '').startsWith('https://');
  const prefix = secure ? '__Secure-' : '';
  const options = {
    httpOnly: true,
    sameSite: 'none',
    path: '/',
    secure: true,
  };
  return {
    pkceCodeVerifier: {
      name: `${prefix}next-auth.pkce.code_verifier`,
      options,
    },
    state: {
      name: `${prefix}next-auth.state`,
      options,
    },
    nonce: {
      name: `${prefix}next-auth.nonce`,
      options,
    },
  };
}

function buildProviders() {
  const providers = [];

  if (isGoogleConfigured()) {
    providers.push(
      GoogleProvider({
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        authorization: {
          params: {
            prompt: 'select_account',
            scope: 'openid email profile',
          },
        },
      })
    );
  }

  if (isAppleConfigured()) {
    providers.push(
      AppleProvider({
        clientId: process.env.APPLE_ID,
        clientSecret: getAppleClientSecret(),
      })
    );
  }

  return providers;
}

const providers = buildProviders();

export const authOptions = {
  secret: process.env.NEXTAUTH_SECRET,
  session: {
    strategy: 'jwt',
    maxAge: 60 * 15,
  },
  providers,
  ...(providers.some((provider) => provider.id === 'apple') &&
  String(process.env.NEXTAUTH_URL || '').startsWith('https://')
    ? { cookies: appleCookieOptions() }
    : {}),
  pages: {
    signIn: '/iniciar-sesion',
    error: '/iniciar-sesion',
  },
  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        if (!account?.provider || (account.provider !== 'google' && account.provider !== 'apple')) {
          return '/iniciar-sesion?error=Configuration';
        }

        const verifiedClaim = profile?.email_verified;
        const emailVerified = verifiedClaim === true || verifiedClaim === 'true';

        const email = user?.email || profile?.email;
        const result = await provisionOAuthPlatformUser({
          email,
          name: providerName(user, profile) || takeAppleDisplayName(email),
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          emailVerified,
          country: countryFromRequest(),
        });

        if (!result.ok) {
          return `/iniciar-sesion?error=${encodeURIComponent(result.code || 'OAuthCallback')}`;
        }

        user.platformUserId = result.userId;
        user.isNewUser = result.isNew;
        user.email = result.email;
        return true;
      } catch (error) {
        console.error('oauth signIn', error);
        return '/iniciar-sesion?error=OAuthCallback';
      }
    },
    async jwt({ token, user }) {
      if (user?.platformUserId) {
        token.platformUserId = user.platformUserId;
        token.isNewUser = Boolean(user.isNewUser);
        token.email = user.email || token.email;
      }
      return token;
    },
    async session({ session, token }) {
      session.user = session.user || {};
      session.user.platformUserId = token.platformUserId;
      session.user.isNewUser = Boolean(token.isNewUser);
      if (token.email) session.user.email = token.email;
      return session;
    },
  },
};
