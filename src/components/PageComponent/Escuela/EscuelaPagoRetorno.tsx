'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import FooterProfile from '../Profile/FooterProfile';
import { landingCtaUniformPrimary, landingSectionContainer } from '../../../constants/landingSectionDesign';
import { escuelaHomePath, escuelaOnlinePath } from '../../../lib/escuelaPaths';

type StatusPayload = {
  status?: string;
  accesoOtorgado?: boolean;
  error?: string;
};

export default function EscuelaPagoRetorno() {
  const searchParams = useSearchParams();
  const checkoutId = searchParams.get('checkoutId')?.trim() || '';
  const [payload, setPayload] = useState<StatusPayload | null>(null);

  useEffect(() => {
    if (!checkoutId) return;
    let cancelled = false;
    let attempts = 0;

    const poll = async () => {
      try {
        const res = await fetch(`/api/payments/escuela/status?checkoutId=${encodeURIComponent(checkoutId)}`, {
          cache: 'no-store',
          credentials: 'include',
        });
        const json = (await res.json()) as StatusPayload;
        if (!cancelled) setPayload(json);
        if (json.accesoOtorgado || json.status === 'paid' || json.status === 'rejected' || json.status === 'refunded') {
          return;
        }
      } catch {
        if (!cancelled) setPayload({ error: 'No pudimos consultar el estado del pago' });
      }
      attempts += 1;
      if (!cancelled && attempts < 8) {
        window.setTimeout(poll, 2500);
      }
    };

    poll();
    return () => {
      cancelled = true;
    };
  }, [checkoutId]);

  const acceso = Boolean(payload?.accesoOtorgado);

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-palette-cream font-montserrat text-palette-ink">
      <MainSideBar where="membership" forceStandardHeader>
        <section className={`${landingSectionContainer} py-28 md:py-32`}>
          <h1 className="text-3xl font-bold md:text-4xl">
            {acceso ? 'Tu acceso a la Escuela ya está activo' : 'Estamos confirmando el pago'}
          </h1>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed">
            {acceso
              ? 'El proveedor acreditó la operación y el acceso quedó registrado.'
              : 'Volver de la página de pago no otorga acceso. Esperamos la confirmación segura del proveedor.'}
          </p>
          {payload?.status ? (
            <p className="mt-3 text-[14px] text-palette-stone">Estado de la operación: {payload.status}</p>
          ) : null}
          {payload?.error ? <p className="mt-3 text-[14px]">{payload.error}</p> : null}
          <Link
            href={acceso ? escuelaHomePath() : escuelaOnlinePath()}
            className={`${landingCtaUniformPrimary} mt-8 inline-flex`}
          >
            {acceso ? 'Entrar a la escuela' : 'Volver a la Escuela'}
          </Link>
        </section>
        <FooterProfile />
      </MainSideBar>
    </div>
  );
}
