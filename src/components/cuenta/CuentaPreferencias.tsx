'use client';

import Link from 'next/link';
import { AdminThemeToggle } from '../admin/AdminThemeToggle';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { escuelaEntrenarPath } from '../../lib/escuelaPaths';
import { useCuentaTheme } from './CuentaShell';
import { CuentaError, CuentaLoading } from './CuentaState';
import {
  cuentaBodyClass,
  cuentaCardClass,
  cuentaEyebrowClass,
  cuentaLinkClass,
  cuentaMutedClass,
  cuentaTitleClass,
  formatCuentaDate,
} from './cuentaUi';

export default function CuentaPreferencias() {
  const { data, loading, error, reload } = useAccountDashboard();
  const { theme, setTheme } = useCuentaTheme();

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudieron cargar tus preferencias'} onRetry={reload} />;

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Preferencias</p>
        <h1 className={cuentaTitleClass}>Lo que ya se puede configurar</h1>
        <p className={cuentaBodyClass}>
          Solo mostramos preferencias que existen hoy en la plataforma. Las de entrenamiento se siguen gestionando en la Escuela.
        </p>
      </div>

      <section className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Apariencia</h2>
        <p className={cuentaBodyClass}>
          Elegí modo claro u oscuro. La preferencia queda guardada en este dispositivo.
        </p>
        <AdminThemeToggle theme={theme} onChange={setTheme} />
      </section>

      <section className={`${cuentaCardClass} space-y-2`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Comunicaciones</h2>
        <p className={cuentaBodyClass}>
          Esta cuenta todavía no tiene un panel propio para activar o silenciar avisos. Los correos transaccionales de acceso, pago y verificación se siguen enviando cuando corresponde.
        </p>
      </section>

      {data.accountStatus.hasEscuela ? (
        <section className={`${cuentaCardClass} space-y-2`}>
          <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Entrenamiento</h2>
          <p className={cuentaBodyClass}>
            Las preferencias de práctica viven en la Escuela, para no duplicar configuraciones.
          </p>
          <Link href={escuelaEntrenarPath()} className={cuentaLinkClass}>
            Ir a Entrenar
          </Link>
        </section>
      ) : null}

      <section className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Privacidad de fotos de evaluación</h2>
        {data.consents.length ? (
          <ul className="space-y-3">
            {data.consents.map((consent) => (
              <li key={consent.productId} className="border-t border-[var(--admin-border)] pt-3 first:border-0 first:pt-0">
                <p className="font-medium text-[var(--admin-fg)]">{consent.productName}</p>
                <p className={`mt-1 text-[13px] ${cuentaMutedClass}`}>
                  {consent.declinedAt
                    ? `Fotos rechazadas el ${formatCuentaDate(consent.declinedAt)}`
                    : consent.privacyAcceptedAt
                      ? `Uso privado aceptado el ${formatCuentaDate(consent.privacyAcceptedAt)}`
                      : 'Sin decisión registrada'}
                  {consent.researchAcceptedAt ? ` · Investigación aceptada el ${formatCuentaDate(consent.researchAcceptedAt)}` : ''}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cuentaBodyClass}>
            Todavía no hay una decisión de fotos guardada. Esa preferencia se pide durante la evaluación, cuando corresponde.
          </p>
        )}
        {data.accountStatus.hasEscuela ? (
          <Link href="/escuela/evaluacion" className={cuentaLinkClass}>
            Ir a evaluación
          </Link>
        ) : null}
      </section>
    </div>
  );
}
