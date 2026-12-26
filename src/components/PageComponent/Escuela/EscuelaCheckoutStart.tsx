'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../hooks/useAuth';
import { toast } from '../../../hooks/useToast';
import {
  formatEscuelaOferta,
  type EscuelaOfertaStored,
} from '../../../constants/escuelaLandingCopy';
import { escuelaHomePath, escuelaOnlinePath } from '../../../lib/escuelaPaths';
import { userBelongsToEscuelaClient } from '../../../lib/clientEscuelaAccess';
import {
  landingCtaUniformPrimary,
  landingPlanCard,
  landingSectionContainer,
  landingSectionTitle,
} from '../../../constants/landingSectionDesign';
import { type PaymentProveedor } from '../../../constants/paymentProveedores';

const ESCUELA_PROVIDER_LABELS: Record<PaymentProveedor, string> = {
  mercadopago: 'Mercado Pago (Latinoamérica)',
  dlocalgo: 'dLocal (Latinoamérica)',
  stripe: 'Stripe (internacional)',
};

type Plan = 'pago_unico' | 'cuotas';

const LATAM_PROVIDERS: PaymentProveedor[] = ['mercadopago', 'dlocalgo'];
const INTL_PROVIDERS: PaymentProveedor[] = ['stripe'];

export default function EscuelaCheckoutStart({
  ofertaStored,
}: {
  ofertaStored?: EscuelaOfertaStored | null;
}) {
  const router = useRouter();
  const auth = useAuth();
  const oferta = useMemo(() => formatEscuelaOferta(ofertaStored), [ofertaStored]);
  const [plan, setPlan] = useState<Plan>('pago_unico');
  const [provider, setProvider] = useState<PaymentProveedor>('mercadopago');
  const [submitting, setSubmitting] = useState(false);

  const yaEsAlumno = userBelongsToEscuelaClient(auth.user);

  const startCheckout = async () => {
    if (!auth.user) {
      router.push('/iniciar-sesion');
      return;
    }
    if (yaEsAlumno) {
      router.push(escuelaHomePath());
      return;
    }
    if (!oferta.cobroActivo) {
      toast.info('El cobro de la Escuela todavía no está activo. No se creó ningún pago.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/payments/escuela/checkout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, provider }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error || 'No se pudo iniciar el pago');
        return;
      }
      if (data?.redirectUrl) {
        window.location.href = data.redirectUrl;
        return;
      }
      toast.error('El proveedor no devolvió un enlace de pago');
    } catch {
      toast.error('No se pudo iniciar el pago');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className={`${landingSectionContainer} py-28 md:py-32`}>
      <p className="font-montserrat text-[11px] font-semibold uppercase tracking-[0.18em] text-palette-stone">
        {oferta.etiqueta}
      </p>
      <h1 className={`${landingSectionTitle} mt-4`}>Inscripción a la Escuela</h1>
      <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-palette-ink">
        Recorrido inicial de 12 semanas. El acceso se confirma cuando el proveedor acredita el
        pago; volver de la página de cobro no alcanza.
      </p>

      <article className={`${landingPlanCard} mt-10 max-w-xl px-6 py-7 text-left sm:px-8`}>
        {oferta.ultimosLugares ? (
          <p className="font-montserrat text-[12px] font-semibold uppercase tracking-[0.16em] text-palette-ink">
            {oferta.etiquetaUltimosLugares}
          </p>
        ) : null}
        {oferta.ultimosLugares && oferta.precioAnteriorUsd > 0 ? (
          <p className="mt-2 text-[14px] text-palette-stone line-through">
            Antes USD {oferta.precioAnteriorUsd}
          </p>
        ) : null}
        <p className="mt-3 font-montserrat text-[2.35rem] font-bold leading-none tracking-tight text-palette-ink">
          {oferta.pagoUnico}
        </p>
        <p className="mt-4 text-[15px] font-semibold leading-relaxed text-palette-ink">{oferta.inicio}</p>
        <p className="mt-2 text-[15px] leading-relaxed text-palette-ink">{oferta.cupo}</p>
        <p className="mt-4 text-[15px] leading-relaxed text-palette-ink">{oferta.cuotas}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-palette-ink/80">{oferta.cuotasNota}</p>
        <p className="mt-2 text-[14px] leading-relaxed text-palette-ink/80">{oferta.confirmacion}</p>

        <div className="mt-6">
          <p className="text-[13px] font-semibold text-palette-ink">Forma de pago</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {(
              [
                ['pago_unico', `Pago único · USD ${oferta.pagoUnicoUsd}`],
                ['cuotas', `${oferta.cuotasCount} cuotas · USD ${oferta.cuotaUsd}`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setPlan(value)}
                className={`rounded-xl border px-4 py-3 text-left text-[14px] ${
                  plan === value
                    ? 'border-palette-ink bg-palette-ink text-palette-cream'
                    : 'border-palette-stone/30 bg-white text-gray-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="text-[13px] font-semibold text-palette-ink">Proveedor</p>
          <p className="mt-1 text-[12px] leading-relaxed text-palette-stone">
            Mercado Pago y dLocal cubren los mercados latinoamericanos habilitados. Stripe es la
            opción internacional.
          </p>
          <div className="mt-2 grid gap-2">
            {[...LATAM_PROVIDERS, ...INTL_PROVIDERS].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setProvider(value)}
                className={`rounded-xl border px-4 py-3 text-left text-[14px] ${
                  provider === value
                    ? 'border-palette-ink bg-palette-ink text-palette-cream'
                    : 'border-palette-stone/30 bg-white text-gray-900'
                }`}
              >
                {ESCUELA_PROVIDER_LABELS[value]}
              </button>
            ))}
          </div>
        </div>

        {plan === 'cuotas' ? (
          <p className="mt-4 text-[13px] leading-relaxed text-palette-ink/80">
            Las {oferta.cuotasCount} cuotas financian el recorrido completo, total USD{' '}
            {oferta.totalFinanciadoUsd}. El acceso no depende del calendario de cobro de cada
            cuota.
            {provider === 'stripe'
              ? ' En Stripe son 4 cobros mensuales de USD 48, no una suscripción indefinida.'
              : ' En Mercado Pago y dLocal las cuotas son financiación en tarjeta sobre el total, según el país; no son 4 cobros programados de USD 48.'}
          </p>
        ) : null}

        <p className="mt-4 text-[13px] leading-relaxed text-palette-stone">{oferta.uruguay}</p>
        <p className="mt-4 text-[14px] leading-relaxed text-palette-ink">
          {oferta.cobroActivo
            ? 'Al continuar vas a salir al proveedor elegido. El lugar se confirma cuando el pago queda acreditado.'
            : 'Los enlaces de cobro todavía no están habilitados en público. Podés elegir plan y proveedor; no se crea ningún pago.'}
        </p>

        {yaEsAlumno ? (
          <Link href={escuelaHomePath()} className={`${landingCtaUniformPrimary} mt-7 inline-flex`}>
            Entrar a la escuela
          </Link>
        ) : (
          <button
            type="button"
            onClick={startCheckout}
            disabled={submitting}
            className={`${landingCtaUniformPrimary} mt-7 inline-flex disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {submitting ? 'Preparando...' : oferta.cobroActivo ? 'Continuar al pago' : 'El cobro aún no está activo'}
          </button>
        )}
        <Link href={escuelaOnlinePath()} className="mt-4 block text-[14px] text-palette-ink underline">
          Volver a la Escuela
        </Link>
      </article>
    </section>
  );
}
