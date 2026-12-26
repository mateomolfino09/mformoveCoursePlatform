'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { SITE_CONTACT_EMAIL } from '../../lib/siteContact';
import { CuentaError, CuentaLoading } from './CuentaState';
import {
  cuentaBodyClass,
  cuentaCardClass,
  cuentaEyebrowClass,
  cuentaLinkClass,
  cuentaMutedClass,
  cuentaPrimaryBtn,
  cuentaSecondaryBtn,
  cuentaSectionTitleClass,
  cuentaTitleClass,
  formatCuentaDate,
} from './cuentaUi';

export default function CuentaPagos() {
  const auth = useAuth();
  const { data, loading, error, reload } = useAccountDashboard();
  const [canceling, setCanceling] = useState(false);

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudo cargar tus pagos'} onRetry={reload} />;

  const subscriptions = data.services.filter((service) => service.isSubscription || service.canCancelRenewal || service.cancelHint);

  const cancelMentorshipRenewal = async () => {
    const confirmed = window.confirm(
      '¿Cancelar la renovación automática de la mentoría? Vas a mantener el acceso hasta el fin del período ya pago.'
    );
    if (!confirmed) return;
    setCanceling(true);
    try {
      const res = await fetch('/api/payments/mentorship/cancel', {
        method: 'POST',
        credentials: 'include',
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'No se pudo cancelar la renovación');
      toast.success(payload.message || 'Renovación cancelada');
      await auth.fetchUser({ force: true });
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo cancelar la renovación');
    } finally {
      setCanceling(false);
    }
  };

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Pagos y suscripciones</p>
        <h1 className={cuentaTitleClass}>Historial y renovaciones</h1>
        <p className={cuentaBodyClass}>
          Una compra única o en cuotas no es una suscripción. Cancelar una renovación no borra el acceso ya pago.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className={cuentaSectionTitleClass}>Renovaciones</h2>
        {subscriptions.length ? (
          subscriptions.map((service) => (
            <article key={service.id} className={`${cuentaCardClass} space-y-2`}>
              <h3 className="text-[15px] font-medium text-[var(--admin-fg)]">{service.name}</h3>
              <p className={`text-[13px] ${cuentaMutedClass}`}>
                {service.statusLabel}
                {service.expiresAt ? ` · vigente hasta el ${formatCuentaDate(service.expiresAt)}` : ''}
              </p>
              {service.cancelHint ? <p className={cuentaBodyClass}>{service.cancelHint}</p> : null}
              {service.canCancelRenewal ? (
                <button type="button" onClick={cancelMentorshipRenewal} disabled={canceling} className={cuentaSecondaryBtn}>
                  {canceling ? 'Cancelando…' : 'Cancelar renovación'}
                </button>
              ) : (
                <Link
                  href={`mailto:${SITE_CONTACT_EMAIL}?subject=${encodeURIComponent(`Consulta de renovación: ${service.name}`)}`}
                  className={cuentaLinkClass}
                >
                  Solicitar gestión por correo
                </Link>
              )}
            </article>
          ))
        ) : (
          <article className={cuentaCardClass}>
            <p className={cuentaBodyClass}>No hay suscripciones recurrentes activas en esta cuenta.</p>
          </article>
        )}
      </section>

      <section className="space-y-3">
        <h2 className={cuentaSectionTitleClass}>Historial</h2>
        {data.payments.length ? (
          <div className="overflow-x-auto rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)]">
            <table className="min-w-full text-left text-[13px]">
              <thead className="border-b border-[var(--admin-border)] text-[11px] uppercase tracking-wider text-[var(--admin-subtle)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Concepto</th>
                  <th className="px-3 py-2 font-medium">Fecha</th>
                  <th className="px-3 py-2 font-medium">Importe</th>
                  <th className="px-3 py-2 font-medium">Medio</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                  <th className="px-3 py-2 font-medium">Comprobante</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.map((payment) => (
                  <tr key={payment.id} className="border-b border-[var(--admin-border)] last:border-0">
                    <td className="px-3 py-2 text-[var(--admin-fg)]">{payment.concept}</td>
                    <td className="px-3 py-2 text-[var(--admin-fg)]">{formatCuentaDate(payment.date) || '—'}</td>
                    <td className="px-3 py-2 text-[var(--admin-fg)]">{payment.amountLabel || '—'}</td>
                    <td className="px-3 py-2 text-[var(--admin-fg)]">{payment.methodLabel}</td>
                    <td className="px-3 py-2 text-[var(--admin-fg)]">{payment.statusLabel}</td>
                    <td className="px-3 py-2">
                      {payment.receiptUrl ? (
                        <a href={payment.receiptUrl} className="underline underline-offset-4">
                          Ver
                        </a>
                      ) : payment.reference ? (
                        <span className={cuentaMutedClass}>{payment.reference}</span>
                      ) : (
                        'No disponible'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <article className={cuentaCardClass}>
            <p className={cuentaBodyClass}>Todavía no hay pagos registrados en esta cuenta.</p>
          </article>
        )}
      </section>

      <section className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Otras gestiones</h2>
        <p className={cuentaBodyClass}>
          Revocar un acceso, pedir una baja o eliminar la cuenta son acciones distintas. Desde acá no se revoca un acceso ya pago ni se borra la cuenta.
        </p>
        <Link href="/cuenta/seguridad" className={cuentaPrimaryBtn}>
          Ir a seguridad y privacidad
        </Link>
      </section>
    </div>
  );
}
