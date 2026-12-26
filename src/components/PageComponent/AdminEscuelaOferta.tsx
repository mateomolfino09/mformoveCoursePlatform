'use client';

import AdmimDashboardLayout from '../AdmimDashboardLayout';
import { useAuth } from '../../hooks/useAuth';
import { toast } from '../../hooks/useToast';
import Cookies from 'js-cookie';
import Head from 'next/head';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AdminPage,
  AdminPageHeader,
  AdminButton,
  adminFormFieldHeightClass,
  adminFormLabelClass,
} from '../admin';

type OfertaForm = {
  etiqueta: string;
  inicio: string;
  cupo: string;
  precioAnteriorUsd: string;
  pagoUnicoUsd: string;
  cuotas: string;
  cuotaUsd: string;
  totalFinanciadoUsd: string;
  cuotasNota: string;
  confirmacion: string;
  uruguay: string;
  cta: string;
  ultimosLugares: boolean;
  etiquetaUltimosLugares: string;
  cohorte: string;
  accesoHasta: string;
  accesoDuracionMeses: string;
};

const fieldClass = `${adminFormFieldHeightClass} text-gray-900 bg-white placeholder:text-gray-500`;

const emptyForm: OfertaForm = {
  etiqueta: '',
  inicio: '',
  cupo: '',
  precioAnteriorUsd: '145',
  pagoUnicoUsd: '175',
  cuotas: '4',
  cuotaUsd: '48',
  totalFinanciadoUsd: '192',
  cuotasNota: '',
  confirmacion: '',
  uruguay: '',
  cta: '',
  ultimosLugares: false,
  etiquetaUltimosLugares: 'Últimos lugares',
  cohorte: 'enero-2027',
  accesoHasta: '',
  accesoDuracionMeses: '3',
};

function toDateInput(value?: string | Date | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

export default function AdminEscuelaOferta() {
  const router = useRouter();
  const auth = useAuth();
  const [form, setForm] = useState<OfertaForm>(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enlaces, setEnlaces] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    const userToken = Cookies.get('userToken');
    if (!userToken) {
      router.push('/iniciar-sesion');
      return;
    }
    if (!auth.user) auth.fetchUser();
    else if (auth.user.rol !== 'Admin') router.push('/iniciar-sesion');
  }, [auth.user, router]);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/admin/escuela-oferta', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (response.status === 403) {
          router.push('/iniciar-sesion');
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data?.error || 'No se pudo cargar');
        const oferta = data.oferta || {};
        setForm({
          etiqueta: oferta.etiqueta || '',
          inicio: oferta.inicio || '',
          cupo: oferta.cupo || '',
          precioAnteriorUsd: String(oferta.precioAnteriorUsd ?? 145),
          pagoUnicoUsd: String(oferta.pagoUnicoUsd ?? 175),
          cuotas: String(oferta.cuotas ?? 4),
          cuotaUsd: String(oferta.cuotaUsd ?? 48),
          totalFinanciadoUsd: String(oferta.totalFinanciadoUsd ?? 192),
          cuotasNota: oferta.cuotasNota || '',
          confirmacion: oferta.confirmacion || '',
          uruguay: oferta.uruguay || '',
          cta: oferta.cta || '',
          ultimosLugares: Boolean(oferta.ultimosLugares),
          etiquetaUltimosLugares: oferta.etiquetaUltimosLugares || 'Últimos lugares',
          cohorte: oferta.cohorte || 'enero-2027',
          accesoHasta: toDateInput(oferta.accesoHasta),
          accesoDuracionMeses: String(oferta.accesoDuracionMeses ?? 3),
        });
        setEnlaces(oferta.enlacesPago || null);
      } catch (error) {
        console.error(error);
        toast.error('Error al cargar la oferta de la Escuela');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [router]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch('/api/admin/escuela-oferta', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          precioAnteriorUsd: Number(form.precioAnteriorUsd),
          pagoUnicoUsd: Number(form.pagoUnicoUsd),
          cuotas: Number(form.cuotas),
          cuotaUsd: Number(form.cuotaUsd),
          totalFinanciadoUsd: Number(form.totalFinanciadoUsd),
          accesoDuracionMeses: Number(form.accesoDuracionMeses),
          accesoHasta: form.accesoHasta || null,
        }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        toast.error(data?.error || 'No se pudo guardar');
        return;
      }
      toast.success('Oferta de la Escuela guardada. El cobro sigue inactivo.');
    } catch {
      toast.error('Error al guardar la oferta');
    } finally {
      setSaving(false);
    }
  };

  if (auth.user && auth.user.rol !== 'Admin') return null;

  return (
    <AdmimDashboardLayout>
      <Head>
        <title>Oferta Escuela | Admin</title>
      </Head>
      <AdminPage>
        <AdminPageHeader
          title="Oferta de la Escuela"
          description="Precios, etiqueta de últimos lugares y vigencia del acceso. El cobro permanece inactivo."
        />
        {loading ? (
          <p className="text-[13px] text-[var(--admin-muted)]">Cargando…</p>
        ) : (
          <form
            onSubmit={save}
            className="space-y-4 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4"
          >
            {(
              [
                ['etiqueta', 'Etiqueta'],
                ['inicio', 'Inicio'],
                ['cupo', 'Cupo'],
                ['cta', 'CTA'],
                ['cohorte', 'Cohorte'],
                ['cuotasNota', 'Nota de cuotas'],
                ['confirmacion', 'Confirmación'],
                ['uruguay', 'Uruguay'],
                ['etiquetaUltimosLugares', 'Texto de últimos lugares'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label htmlFor={`oferta-${key}`} className={adminFormLabelClass}>
                  {label}
                </label>
                <input
                  id={`oferta-${key}`}
                  value={form[key]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={fieldClass}
                />
              </div>
            ))}

            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ['precioAnteriorUsd', 'Precio anterior USD'],
                  ['pagoUnicoUsd', 'Pago único USD'],
                  ['cuotas', 'Cantidad de cuotas'],
                  ['cuotaUsd', 'Valor de cada cuota USD'],
                  ['totalFinanciadoUsd', 'Total financiado USD'],
                  ['accesoDuracionMeses', 'Meses de acceso si no hay fecha exacta'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label htmlFor={`oferta-${key}`} className={adminFormLabelClass}>
                    {label}
                  </label>
                  <input
                    id={`oferta-${key}`}
                    type="number"
                    min={0}
                    value={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
                    className={fieldClass}
                  />
                </div>
              ))}
            </div>

            <div>
              <label htmlFor="oferta-accesoHasta" className={adminFormLabelClass}>
                Fin exacto del acceso pago
              </label>
              <input
                id="oferta-accesoHasta"
                type="date"
                value={form.accesoHasta}
                onChange={(e) => setForm((prev) => ({ ...prev, accesoHasta: e.target.value }))}
                className={fieldClass}
              />
            </div>

            <label className="flex items-center gap-2 text-[13px] text-[var(--admin-fg)]">
              <input
                type="checkbox"
                checked={form.ultimosLugares}
                onChange={(e) => setForm((prev) => ({ ...prev, ultimosLugares: e.target.checked }))}
                className="h-3.5 w-3.5 accent-[var(--admin-fg)]"
              />
              Mostrar “Últimos lugares” solo si la disponibilidad real lo justifica
            </label>

            <p className="text-[12px] text-[var(--admin-muted)]">
              cobroActivo permanece en false. Esta pantalla no habilita cobros.
            </p>

            {enlaces ? (
              <pre className="overflow-x-auto rounded-[var(--admin-radius)] bg-[var(--admin-hover)] p-3 text-[11px] text-[var(--admin-fg)]">
                {JSON.stringify(enlaces, null, 2)}
              </pre>
            ) : null}

            <AdminButton type="submit" variant="primary" loading={saving} className="w-full">
              Guardar oferta
            </AdminButton>
          </form>
        )}
      </AdminPage>
    </AdmimDashboardLayout>
  );
}
