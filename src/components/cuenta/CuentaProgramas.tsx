'use client';

import Link from 'next/link';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { CuentaError, CuentaLoading } from './CuentaState';
import {
  cuentaBodyClass,
  cuentaCardClass,
  cuentaEyebrowClass,
  cuentaMutedClass,
  cuentaPrimaryBtn,
  cuentaSecondaryBtn,
  cuentaSectionTitleClass,
  cuentaTitleClass,
  formatCuentaDate,
} from './cuentaUi';

export default function CuentaProgramas() {
  const { data, loading, error, reload } = useAccountDashboard();

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudo cargar tus programas'} onRetry={reload} />;

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Programas y servicios</p>
        <h1 className={cuentaTitleClass}>Mis programas</h1>
        <p className={cuentaBodyClass}>
          Acá ves los accesos vinculados a tu cuenta, con su origen y su vigencia.
        </p>
      </div>

      {data.services.length ? (
        <div className="grid gap-3">
          {data.services.map((service) => (
            <article key={service.id} className={cuentaCardClass}>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className={cuentaEyebrowClass}>{service.accessLabel}</p>
                  <h2 className="mt-1 text-[15px] font-medium text-[var(--admin-fg)]">{service.name}</h2>
                </div>
                <span className="inline-flex h-6 items-center rounded-[var(--admin-radius)] bg-[var(--admin-hover)] px-2 text-[12px] font-medium text-[var(--admin-fg)]">
                  {service.statusLabel}
                </span>
              </div>

              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {service.startsAt ? (
                  <div>
                    <dt className={`text-[12px] ${cuentaMutedClass}`}>Inicio</dt>
                    <dd className="mt-1 text-[13px] text-[var(--admin-fg)]">{formatCuentaDate(service.startsAt)}</dd>
                  </div>
                ) : null}
                {service.expiresAt ? (
                  <div>
                    <dt className={`text-[12px] ${cuentaMutedClass}`}>Vencimiento</dt>
                    <dd className="mt-1 text-[13px] text-[var(--admin-fg)]">{formatCuentaDate(service.expiresAt)}</dd>
                  </div>
                ) : null}
                {service.paymentLabel ? (
                  <div>
                    <dt className={`text-[12px] ${cuentaMutedClass}`}>Pago</dt>
                    <dd className="mt-1 text-[13px] text-[var(--admin-fg)]">
                      {service.paymentLabel}
                      {service.amountLabel ? ` · ${service.amountLabel}` : ''}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className={`text-[12px] ${cuentaMutedClass}`}>Modalidad</dt>
                  <dd className="mt-1 text-[13px] text-[var(--admin-fg)]">
                    {service.isSubscription ? 'Suscripción recurrente' : service.accessLabel}
                  </dd>
                </div>
              </dl>

              {service.note ? <p className={`mt-3 ${cuentaBodyClass}`}>{service.note}</p> : null}
              {service.cancelHint ? <p className={`mt-2 ${cuentaBodyClass}`}>{service.cancelHint}</p> : null}

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                {service.href && service.cta ? (
                  <Link href={service.href} className={cuentaPrimaryBtn}>
                    {service.cta}
                  </Link>
                ) : null}
                {service.secondaryHref && service.secondaryCta ? (
                  <Link href={service.secondaryHref} className={cuentaSecondaryBtn}>
                    {service.secondaryCta}
                  </Link>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <section className={cuentaCardClass}>
          <p className="text-[13px] text-[var(--admin-fg)]">No hay programas vinculados a esta cuenta.</p>
        </section>
      )}

      {data.discover.length ? (
        <section className="space-y-2">
          <h2 className={cuentaSectionTitleClass}>Otros espacios</h2>
          <div className="flex flex-wrap gap-3">
            {data.discover.map((item) => (
              <Link key={item.id} href={item.href} className={`text-[13px] ${cuentaMutedClass} underline-offset-4 hover:text-[var(--admin-fg)] hover:underline`}>
                {item.label}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
