'use client';

import { useCallback, useEffect, useState } from 'react';

export type AccountDashboard = {
  profile: {
    name: string;
    firstName: string;
    lastName: string;
    email: string;
    gender: string;
    country: string;
    createdAt: string | null;
    validEmail: boolean;
    hasPassword: boolean;
    oauthProviders: string[];
    role: string;
  };
  accountStatus: {
    emailVerified: boolean;
    activeServices: number;
    hasEscuela: boolean;
    hasMentorship: boolean;
  };
  services: Array<{
    id: string;
    kind: 'escuela' | 'curso' | 'producto' | 'mentoria';
    name: string;
    slug?: string | null;
    status: 'active' | 'scheduled' | 'expired' | 'revoked';
    statusLabel: string;
    accessLabel: string;
    paymentLabel: string | null;
    startsAt: string | null;
    expiresAt: string | null;
    amountLabel: string | null;
    href: string | null;
    cta: string | null;
    secondaryHref?: string | null;
    secondaryCta?: string | null;
    note?: string | null;
    isSubscription: boolean;
    canCancelRenewal: boolean;
    cancelHint?: string | null;
  }>;
  payments: Array<{
    id: string;
    concept: string;
    amountLabel: string | null;
    currency: string | null;
    date: string | null;
    methodLabel: string;
    statusLabel: string;
    reference: string | null;
    receiptUrl: string | null;
    kind: string;
  }>;
  upcoming: Array<{
    id: string;
    label: string;
    date: string;
    href?: string | null;
  }>;
  pending: Array<{
    id: string;
    title: string;
    cta?: string;
    href?: string;
  }>;
  discover: Array<{ id: string; label: string; href: string }>;
  consents: Array<{
    productId: string;
    productName: string;
    slug: string | null;
    privacyAcceptedAt: string | null;
    researchAcceptedAt: string | null;
    declinedAt: string | null;
  }>;
};

export function useAccountDashboard() {
  const [data, setData] = useState<AccountDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/user/cuenta', { credentials: 'include', cache: 'no-store' });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.error || 'No se pudo cargar tu cuenta');
      }
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar tu cuenta');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, loading, error, reload };
}
