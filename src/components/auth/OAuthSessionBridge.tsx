'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { oauthErrorMessage } from '../../constants/oauthErrors';
import { useAuth } from '../../hooks/useAuth';
import { toast } from '../../hooks/useToast';
import { finishPlatformLogin } from '../../utils/finishPlatformLogin';
import { beginOAuthHandoff } from '../../utils/oauthHandoff';

type CompletePayload = {
  token?: string;
  error?: string;
  isNewUser?: boolean;
  user?: {
    _id?: string;
    email?: string;
    name?: string;
    rol?: string;
  };
};

let inFlight: Promise<{ ok: boolean; data: CompletePayload }> | null = null;

function completeOAuthSession() {
  if (!inFlight) {
    inFlight = fetch('/api/user/auth/oauth/complete', {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        return { ok: response.ok, data };
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

function stripAuthParams() {
  const params = new URLSearchParams(window.location.search);
  params.delete('oauth');
  params.delete('error');
  const next = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
}

export default function OAuthSessionBridge() {
  const auth = useAuth();
  const authRef = useRef(auth);
  authRef.current = auth;
  const router = useRouter();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get('error');
    const oauth = params.get('oauth');

    if (error && oauth !== '1') {
      toast.error(oauthErrorMessage(error));
      stripAuthParams();
      return;
    }

    if (oauth !== '1') return;

    let cancelled = false;
    setPending(true);

    (async () => {
      try {
        const { ok, data } = await completeOAuthSession();
        if (cancelled) return;
        if (!ok || !data?.token) {
          toast.error(data?.error || oauthErrorMessage(error));
          stripAuthParams();
          setPending(false);
          return;
        }

        beginOAuthHandoff();
        const signed = await authRef.current.signInPostRegister(data.token);
        if (cancelled) return;
        if (signed?.type === 'error') {
          toast.error(signed.message || 'No pudimos entrar a tu cuenta.');
          stripAuthParams();
          setPending(false);
          return;
        }

        toast.success(data.isNewUser ? '¡Cuenta creada!' : '¡Login exitoso!');
        stripAuthParams();
        await finishPlatformLogin(signed?.user || data.user, router);
      } catch (bridgeError) {
        console.error('oauth bridge', bridgeError);
        if (!cancelled) {
          toast.error('No pudimos completar el ingreso. Probá de nuevo.');
          stripAuthParams();
        }
      } finally {
        if (!cancelled) setPending(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Solo al montar: la URL de vuelta trae ?oauth=1 o ?error=.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!pending) return null;

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/70 px-6 font-montserrat text-white">
      <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-palette-ink px-6 py-8 text-center shadow-2xl">
        <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
        <p className="text-base font-semibold">Ingresando a tu cuenta</p>
        <p className="mt-1 text-sm text-white/70">Estamos preparando tu acceso.</p>
      </div>
    </div>
  );
}
