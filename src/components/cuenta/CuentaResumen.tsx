'use client';

import Link from 'next/link';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { formatDisplayFirstName } from '../../lib/formatDisplayTitle';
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

export default function CuentaResumen() {
  const { data, loading, error, reload } = useAccountDashboard();

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudo cargar tu cuenta'} onRetry={reload} />;

  const firstName = formatDisplayFirstName(data.profile.firstName || data.profile.name);
  const activeServices = data.services.filter((service) => service.status === 'active' || service.status === 'scheduled');
  const inactiveServices = data.services.filter((service) => service.status === 'expired' || service.status === 'revoked');

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Tu cuenta</p>
        <h1 className={cuentaTitleClass}>{firstName ? `Hola, ${firstName}` : 'Mi cuenta'}</h1>
        <p className={cuentaBodyClass}>
          {data.profile.email}
          {data.profile.createdAt ? ` · Cuenta desde el ${formatCuentaDate(data.profile.createdAt)}` : ''}
        </p>
      </div>

      <section className="grid gap-3 md:grid-cols-3">
        <article className={cuentaCardClass}>
          <p className={cuentaEyebrowClass}>Estado</p>
          <p className="mt-2 text-[15px] font-medium text-[var(--admin-fg)]">
            {data.accountStatus.emailVerified ? 'Email verificado' : 'Email pendiente de verificación'}
          </p>
        </article>
        <article className={cuentaCardClass}>
          <p className={cuentaEyebrowClass}>Accesos activos</p>
          <p className="mt-2 text-[15px] font-medium text-[var(--admin-fg)]">
            {data.accountStatus.activeServices === 0
              ? 'Ningún servicio activo'
              : `${data.accountStatus.activeServices} ${data.accountStatus.activeServices === 1 ? 'servicio' : 'servicios'}`}
          </p>
        </article>
        <article className={cuentaCardClass}>
          <p className={cuentaEyebrowClass}>Datos</p>
          <Link href="/cuenta/datos" className={`mt-2 ${cuentaLinkClass}`}>
            Revisar información personal
          </Link>
        </article>
      </section>

      {activeServices.length ? (
        <section className="space-y-3">
          <div className="flex items-end justify-between gap-4">
            <h2 className={cuentaSectionTitleClass}>Tus espacios</h2>
            <Link href="/cuenta/programas" className={cuentaLinkClass}>
              Ver todos
            </Link>
          </div>
          <div className="grid gap-3">
            {activeServices.map((service) => (
              <article key={service.id} className={`${cuentaCardClass} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <div>
                  <p className={cuentaEyebrowClass}>{service.accessLabel}</p>
                  <h3 className="mt-1 text-[15px] font-medium text-[var(--admin-fg)]">{service.name}</h3>
                  <p className={`mt-1 text-[13px] ${cuentaMutedClass}`}>{service.statusLabel}</p>
                </div>
                {service.href && service.cta ? (
                  <Link href={service.href} className={cuentaPrimaryBtn}>
                    {service.cta}
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className={cuentaCardClass}>
          <h2 className={cuentaSectionTitleClass}>Todavía no hay servicios activos</h2>
          <p className={`mt-2 max-w-xl ${cuentaBodyClass}`}>
            Cuando tengas un programa, la Escuela o una mentoría, vas a poder entrar desde acá.
          </p>
        </section>
      )}

      {data.pending.length ? (
        <section className="space-y-3">
          <h2 className={cuentaSectionTitleClass}>Pendientes</h2>
          <div className="grid gap-3">
            {data.pending.map((item) => (
              <article key={item.id} className={`${cuentaCardClass} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}>
                <p className="text-[13px] text-[var(--admin-fg)]">{item.title}</p>
                {item.href ? (
                  <Link href={item.href} className={cuentaSecondaryBtn}>
                    {item.cta || 'Continuar'}
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {data.upcoming.length ? (
        <section className="space-y-3">
          <h2 className={cuentaSectionTitleClass}>Próximas fechas</h2>
          <ul className="space-y-2">
            {data.upcoming.map((item) => (
              <li key={item.id} className={`${cuentaCardClass} flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between`}>
                <span className="text-[13px] text-[var(--admin-fg)]">{item.label}</span>
                <span className={`text-[13px] ${cuentaMutedClass}`}>{formatCuentaDate(item.date)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {inactiveServices.length ? (
        <section className="space-y-2">
          <h2 className={cuentaSectionTitleClass}>Accesos anteriores</h2>
          <p className={cuentaBodyClass}>
            Tenés {inactiveServices.length} {inactiveServices.length === 1 ? 'acceso vencido o revocado' : 'accesos vencidos o revocados'}.
            El detalle está en Programas.
          </p>
        </section>
      ) : null}

      {data.discover.length ? (
        <section className="space-y-2">
          <h2 className={cuentaSectionTitleClass}>Si querés conocer más</h2>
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
