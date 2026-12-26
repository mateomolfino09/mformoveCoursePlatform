'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { toast } from '../../hooks/useToast';
import { useLogout } from '../../hooks/useLogout';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { SITE_CONTACT_EMAIL } from '../../lib/siteContact';
import { CuentaError, CuentaLoading } from './CuentaState';
import {
  cuentaBodyClass,
  cuentaCardClass,
  cuentaEyebrowClass,
  cuentaInputClass,
  cuentaLinkClass,
  cuentaMutedClass,
  cuentaPrimaryBtn,
  cuentaSecondaryBtn,
  cuentaTitleClass,
} from './cuentaUi';

export default function CuentaSeguridad() {
  const { data, loading, error, reload } = useAccountDashboard();
  const { performLogout } = useLogout('/');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const passwordType = showPasswords ? 'text' : 'password';

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudo cargar seguridad'} onRetry={reload} />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/user/cuenta/password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'No se pudo cambiar la contraseña');
      toast.success('Contraseña actualizada');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Seguridad y privacidad</p>
        <h1 className={cuentaTitleClass}>Cuidá tu acceso</h1>
      </div>

      <form onSubmit={onSubmit} className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Contraseña</h2>
        {data.profile.hasPassword ? (
          <label className="block space-y-1.5">
            <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Contraseña actual</span>
            <input
              type={passwordType}
              className={cuentaInputClass}
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              autoComplete="current-password"
              placeholder="Tu contraseña actual"
            />
          </label>
        ) : (
          <p className={cuentaBodyClass}>
            Esta cuenta entra con {data.profile.oauthProviders.join(' o ') || 'un proveedor externo'}. Podés crear una contraseña para también ingresar con email.
          </p>
        )}
        <label className="block space-y-1.5">
          <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Nueva contraseña</span>
          <input
            type={passwordType}
            className={cuentaInputClass}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Mínimo 6 caracteres"
            minLength={6}
            required
          />
        </label>
        <label className="block space-y-1.5">
          <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Confirmar contraseña</span>
          <input
            type={passwordType}
            className={cuentaInputClass}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            autoComplete="new-password"
            placeholder="Repetí la nueva contraseña"
            minLength={6}
            required
          />
        </label>
        <label className="flex items-center gap-2 text-[13px] text-[var(--admin-fg)]">
          <input
            type="checkbox"
            checked={showPasswords}
            onChange={(event) => setShowPasswords(event.target.checked)}
            className="h-4 w-4 accent-[var(--admin-fg)]"
          />
          Mostrar contraseñas
        </label>
        <button type="submit" disabled={saving} className={cuentaPrimaryBtn}>
          {saving ? 'Guardando…' : 'Actualizar contraseña'}
        </button>
      </form>

      <section className={`${cuentaCardClass} space-y-2`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Sesión</h2>
        <p className={cuentaBodyClass}>
          Podés cerrar la sesión en este dispositivo. El sistema actual no guarda un listado de sesiones abiertas en otros dispositivos, así que no hay un cierre remoto independiente.
        </p>
        <button type="button" onClick={() => performLogout('/')} className={cuentaSecondaryBtn}>
          Cerrar sesión
        </button>
      </section>

      <section className={`${cuentaCardClass} space-y-2`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Tratamiento de datos</h2>
        <p className={cuentaBodyClass}>
          El detalle de qué datos se usan y para qué está en la política de privacidad.
        </p>
        <Link href="/privacidad" className={cuentaLinkClass}>
          Leer política de privacidad
        </Link>
      </section>

      <section className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Eliminar la cuenta</h2>
        <p className={cuentaBodyClass}>
          La eliminación no es inmediata: hay compras, evaluaciones y registros que pueden tener obligación de conservación. Por eso no se borra la cuenta desde este panel.
        </p>
        {!confirmDelete ? (
          <button type="button" onClick={() => setConfirmDelete(true)} className={cuentaSecondaryBtn}>
            Quiero solicitar la eliminación
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-[13px] text-[var(--admin-fg)]">
              Confirmá que querés pedir la eliminación. Esto no borra nada todavía: abre un correo a soporte.
            </p>
            <a
              href={`mailto:${SITE_CONTACT_EMAIL}?subject=${encodeURIComponent('Solicitud de eliminación de cuenta')}&body=${encodeURIComponent(`Hola,\n\nQuiero solicitar la eliminación de mi cuenta ${data.profile.email}.\n\nEntiendo que puede haber registros que deban conservarse.\n`)}`}
              className={cuentaPrimaryBtn}
            >
              Enviar solicitud
            </a>
          </div>
        )}
      </section>
    </div>
  );
}
