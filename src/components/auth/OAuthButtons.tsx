'use client';

import { signIn } from 'next-auth/react';
import React, { useEffect, useState } from 'react';

type OAuthProvider = { id: string; name: string };

type Props = {
  variant?: 'dark' | 'light';
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3.1 0 5.8 1.2 8 3.1l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 10-2 13.6-5.2l-6.3-5.3C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.7 7.1l6.3 5.3C37.4 38.4 44 34 44 24c0-1.2-.1-2.3-.4-3.5z" />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden fill="currentColor">
      <path d="M13.2 9.5c0-2.2 1.8-3.3 1.9-3.4-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.6.8-3.3.8s-1.7-.8-2.9-.8c-1.5 0-2.8.9-3.6 2.2-1.5 2.7-.4 6.6 1.1 8.8.7 1.1 1.6 2.3 2.7 2.2 1.1 0 1.5-.7 2.8-.7s1.7.7 2.9.7 1.9-1.1 2.6-2.1c.8-1.2 1.1-2.3 1.2-2.4-.1 0-2.2-.8-2.2-3.6zM11 3.2c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.6.6-1.1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" />
    </svg>
  );
}

export default function OAuthButtons({ variant = 'dark' }: Props) {
  const [providers, setProviders] = useState<OAuthProvider[]>([]);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/providers')
      .then((response) => (response.ok ? response.json() : {}))
      .then((data) => {
        if (cancelled) return;
        const list = Object.values(data || {}) as OAuthProvider[];
        setProviders(list.filter((provider) => provider.id === 'google' || provider.id === 'apple'));
      })
      .catch(() => {
        if (!cancelled) setProviders([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!providers.length) return null;

  const start = (providerId: string) => {
    const current = new URL(window.location.href);
    current.searchParams.delete('error');
    current.searchParams.set('oauth', '1');
    setPending(providerId);
    signIn(providerId, { callbackUrl: `${current.pathname}${current.search}` });
  };

  const light = variant === 'light';
  const googleClass = light
    ? 'border border-palette-stone/40 bg-white text-gray-900 hover:bg-palette-cream'
    : 'border border-white/15 bg-white text-gray-900 hover:bg-white/90';
  const appleClass = light
    ? 'border border-palette-ink bg-palette-ink text-palette-cream hover:bg-palette-ink/90'
    : 'border border-white/20 bg-black text-white hover:bg-white/10';

  const labelFor = (id: string) => (id === 'apple' ? 'Continuar con Apple' : 'Continuar con Google');

  return (
    <div className="mb-5 space-y-3">
      {providers.map((provider) => {
        const isApple = provider.id === 'apple';
        return (
          <button
            key={provider.id}
            type="button"
            disabled={Boolean(pending)}
            onClick={() => start(provider.id)}
            className={`flex w-full items-center justify-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition disabled:cursor-wait disabled:opacity-70 ${isApple ? appleClass : googleClass}`}
          >
            {isApple ? <AppleIcon /> : <GoogleIcon />}
            {pending === provider.id ? 'Redirigiendo...' : labelFor(provider.id)}
          </button>
        );
      })}
      <div className={`flex items-center gap-3 text-xs ${light ? 'text-palette-stone' : 'text-white/60'}`}>
        <span className={`h-px flex-1 ${light ? 'bg-palette-stone/30' : 'bg-white/15'}`} />
        o con tu email
        <span className={`h-px flex-1 ${light ? 'bg-palette-stone/30' : 'bg-white/15'}`} />
      </div>
    </div>
  );
}
