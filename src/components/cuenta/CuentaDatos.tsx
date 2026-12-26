'use client';

import { FormEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { toast } from '../../hooks/useToast';
import { useAuth, invalidateProfileCache } from '../../hooks/useAuth';
import { useAccountDashboard } from '../../hooks/useAccountDashboard';
import { genders } from '../../constants/genders';
import { CuentaError, CuentaLoading } from './CuentaState';
import {
  cuentaBodyClass,
  cuentaCardClass,
  cuentaEyebrowClass,
  cuentaInputClass,
  cuentaLinkClass,
  cuentaMutedClass,
  cuentaPrimaryBtn,
  cuentaSelectClass,
  cuentaTitleClass,
} from './cuentaUi';

export default function CuentaDatos() {
  const auth = useAuth();
  const { data, loading, error, reload } = useAccountDashboard();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('');
  const [country, setCountry] = useState('');
  const [saving, setSaving] = useState(false);
  const [emailSending, setEmailSending] = useState(false);

  useEffect(() => {
    if (!data) return;
    setFirstName(data.profile.firstName);
    setLastName(data.profile.lastName);
    setGender(data.profile.gender);
    setCountry(data.profile.country);
  }, [data]);

  if (loading) return <CuentaLoading />;
  if (error || !data) return <CuentaError message={error || 'No se pudieron cargar tus datos'} onRetry={reload} />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/user/cuenta/perfil', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName, lastName, gender, country }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'No se pudieron guardar los datos');
      toast.success('Datos actualizados');
      invalidateProfileCache();
      await auth.fetchUser({ force: true });
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudieron guardar los datos');
    } finally {
      setSaving(false);
    }
  };

  const requestEmailChange = async () => {
    setEmailSending(true);
    try {
      const res = await fetch('/api/user/auth/resetEmail', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.profile.email }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || payload.error || 'No se pudo enviar el correo');
      toast.success(payload.message || 'Te enviamos un correo para cambiar el email');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo enviar el correo');
    } finally {
      setEmailSending(false);
    }
  };

  return (
    <div className="space-y-6 py-6">
      <div className="space-y-1">
        <p className={cuentaEyebrowClass}>Datos personales</p>
        <h1 className={cuentaTitleClass}>Tu información</h1>
        <p className={cuentaBodyClass}>
          Podés actualizar los datos de perfil. El email se cambia con verificación por correo.
        </p>
      </div>

      <form onSubmit={onSubmit} className={`${cuentaCardClass} space-y-4`}>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-1.5">
            <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Nombre</span>
            <input
              className={cuentaInputClass}
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="given-name"
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Apellido</span>
            <input
              className={cuentaInputClass}
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="family-name"
            />
          </label>
          <label className="block space-y-1.5">
            <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>Género</span>
            <select
              className={cuentaSelectClass}
              value={gender}
              onChange={(event) => setGender(event.target.value)}
            >
              <option value="">Sin especificar</option>
              {genders.map((item) => (
                <option key={item.value} value={item.label}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block space-y-1.5">
            <span className={`text-[12px] font-medium ${cuentaMutedClass}`}>País</span>
            <input
              className={cuentaInputClass}
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              autoComplete="country-name"
            />
          </label>
        </div>
        <button type="submit" disabled={saving} className={cuentaPrimaryBtn}>
          {saving ? 'Guardando…' : 'Guardar datos'}
        </button>
      </form>

      <section className={`${cuentaCardClass} space-y-3`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Email</h2>
        <p className="text-[13px] text-[var(--admin-fg)]">{data.profile.email}</p>
        <p className={cuentaBodyClass}>
          Para cambiarlo te enviamos un enlace de verificación al correo actual. El email no se modifica hasta que confirmes el cambio.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={requestEmailChange} disabled={emailSending} className={cuentaPrimaryBtn}>
            {emailSending ? 'Enviando…' : 'Enviar enlace para cambiar email'}
          </button>
          <Link href="/restablecer-correo" className={cuentaLinkClass}>
            Ir al formulario de cambio de email
          </Link>
        </div>
      </section>

      <section className={`${cuentaCardClass} space-y-2`}>
        <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Fotografía de perfil</h2>
        <p className={cuentaBodyClass}>
          El modelo actual de usuario no guarda una foto de perfil. Por ahora se usa la inicial de tu nombre.
        </p>
      </section>
    </div>
  );
}
