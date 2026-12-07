'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import AdmimDashboardLayout from '../../../components/AdmimDashboardLayout';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';

const AdminGroupCharts = dynamic(
  () =>
    import('../../../components/PageComponent/Course/stats/AdminGroupCharts'),
  { ssr: false }
);

type Panel = {
  productId: string;
  totals: {
    students: number;
    assessmentRate: number;
    firstClassIn7Rate: number;
    activeThisWeekRate: number;
    avgPracticeDaysThisWeek: number;
    moduleAvg: { percibir: number; ordenar: number; construir: number };
  };
  weeklyActive?: Array<{ week: string; activos: number }>;
  needHelp: Array<{
    userId: string;
    name: string;
    email: string;
    reason: string;
    lastActivityAt: string | null;
  }>;
  asOf: string;
};

export default function AdminActividadPage() {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [error, setError] = useState('');
  const [encounterId, setEncounterId] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [timelineUser, setTimelineUser] = useState<string | null>(null);
  const [timeline, setTimeline] = useState<any[]>([]);

  async function load() {
    setError('');
    const res = await fetch(
      `/api/admin/activity?view=group&slug=${encodeURIComponent(CUERPO_AUTONOMO_COURSE_SLUG)}`,
      { credentials: 'include', cache: 'no-store' }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'No se pudo cargar');
    setPanel(data);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, []);

  async function loadTimeline(userId: string) {
    setTimelineUser(userId);
    const res = await fetch(
      `/api/admin/activity?view=student&slug=${encodeURIComponent(CUERPO_AUTONOMO_COURSE_SLUG)}&userId=${encodeURIComponent(userId)}`,
      { credentials: 'include', cache: 'no-store' }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || 'No se pudo cargar la línea de tiempo');
      return;
    }
    setTimeline(Array.isArray(data.events) ? data.events : []);
  }

  async function markAttendance() {
    if (!panel || !encounterId.trim()) return;
    const userIds = Object.entries(selected)
      .filter(([, v]) => v)
      .map(([id]) => id);
    if (!userIds.length) {
      setError('Elegí al menos un alumno');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/activity', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'live_attended',
          slug: CUERPO_AUTONOMO_COURSE_SLUG,
          refId: encounterId.trim(),
          userIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo marcar');
      setSelected({});
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  function copyContact(email: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(email);
    }
  }

  return (
    <AdmimDashboardLayout>
      <div className="mx-auto max-w-5xl px-4 py-8 font-montserrat text-palette-ink">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Actividad del grupo</h1>
            <p className="mt-1 text-sm text-palette-stone">
              Cuerpo Autónomo · {panel?.asOf || '…'}
            </p>
          </div>
          <a
            href={`/api/admin/activity?view=csv&slug=${encodeURIComponent(CUERPO_AUTONOMO_COURSE_SLUG)}`}
            className="inline-flex min-h-[44px] items-center rounded-full border border-palette-ink/20 px-4 text-[13px] font-semibold"
          >
            Exportar CSV
          </a>
        </div>

        {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}

        {panel ? (
          <>
            <div className="mt-6">
              <AdminGroupCharts
                totals={panel.totals}
                weeklyActive={panel.weeklyActive || []}
              />
            </div>

            <div className="mt-4 rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="font-semibold text-[15px]">Avance por módulo (promedio)</h2>
              <ul className="mt-3 grid grid-cols-3 gap-3 text-[14px]">
                <li>Percibir: {panel.totals.moduleAvg.percibir}%</li>
                <li>Ordenar: {panel.totals.moduleAvg.ordenar}%</li>
                <li>Construir: {panel.totals.moduleAvg.construir}%</li>
              </ul>
              <p className="mt-2 text-[13px] text-palette-stone">
                1ª clase en 7 días: {panel.totals.firstClassIn7Rate}%
              </p>
            </div>

            <section className="mt-8">
              <h2 className="text-lg font-semibold">Necesitan una mano</h2>
              <p className="mt-1 text-[14px] text-palette-stone">
                Sin actividad hace 10 días o más, o sin evaluación inicial a los 7 días.
              </p>
              <div className="mt-4 overflow-x-auto rounded-2xl bg-white shadow-sm">
                <table className="min-w-full text-left text-[14px]">
                  <thead className="border-b border-palette-stone/15 text-[12px] uppercase tracking-wide text-palette-stone">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Alumno</th>
                      <th className="px-4 py-3 font-semibold">Motivo</th>
                      <th className="px-4 py-3 font-semibold">Última actividad</th>
                      <th className="px-4 py-3 font-semibold">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {panel.needHelp.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-6 text-palette-stone"
                        >
                          Nadie en la lista por ahora.
                        </td>
                      </tr>
                    ) : (
                      panel.needHelp.map((row) => (
                        <tr
                          key={row.userId}
                          className="border-b border-palette-stone/10 last:border-0"
                        >
                          <td className="px-4 py-3 font-medium text-gray-900">
                            {row.name || 'Sin nombre'}
                          </td>
                          <td className="px-4 py-3 text-palette-stone">{row.reason}</td>
                          <td className="px-4 py-3 text-palette-stone">
                            {row.lastActivityAt
                              ? new Date(row.lastActivityAt).toLocaleDateString(
                                  'es-UY'
                                )
                              : '—'}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => copyContact(row.email)}
                                className="min-h-[40px] rounded-full border border-palette-ink/20 px-3 text-[12px] font-semibold text-gray-900"
                              >
                                Copiar contacto
                              </button>
                              <button
                                type="button"
                                onClick={() => loadTimeline(row.userId)}
                                className="min-h-[40px] rounded-full bg-palette-ink px-3 text-[12px] font-semibold text-palette-cream"
                              >
                                Ver actividad
                              </button>
                              <label className="inline-flex min-h-[40px] items-center gap-2 text-[12px] text-gray-900">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selected[row.userId])}
                                  onChange={(e) =>
                                    setSelected((prev) => ({
                                      ...prev,
                                      [row.userId]: e.target.checked,
                                    }))
                                  }
                                  className="h-4 w-4"
                                />
                                Asistencia
                              </label>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="mt-8 rounded-2xl bg-white p-4 shadow-sm">
              <h2 className="font-semibold">Marcar asistencia a encuentro en vivo</h2>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                <label className="flex-1 text-[13px]">
                  ID del encuentro
                  <input
                    value={encounterId}
                    onChange={(e) => setEncounterId(e.target.value)}
                    placeholder="ej. 2026-04-12"
                    className="mt-1 w-full rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-gray-900 placeholder:text-gray-500"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={markAttendance}
                  className="min-h-[44px] rounded-full bg-palette-sage px-5 text-[13px] font-semibold text-palette-ink disabled:opacity-60"
                >
                  {busy ? 'Guardando…' : 'Marcar seleccionados'}
                </button>
              </div>
            </section>

            {timelineUser ? (
              <section className="mt-8">
                <h2 className="text-lg font-semibold">Línea de tiempo</h2>
                <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-2xl bg-white p-4 text-sm shadow-sm">
                  {timeline.length === 0 ? (
                    <li className="text-palette-stone">Sin eventos.</li>
                  ) : (
                    timeline.map((ev) => (
                      <li key={String(ev._id)} className="border-b border-palette-stone/10 py-2">
                        <span className="font-medium">{ev.type}</span>
                        <span className="text-palette-stone">
                          {' '}
                          · {ev.occurredAt
                            ? new Date(ev.occurredAt).toLocaleString('es-UY')
                            : ''}
                        </span>
                        {ev.refId ? (
                          <span className="text-palette-stone"> · ref {ev.refId}</span>
                        ) : null}
                      </li>
                    ))
                  )}
                </ul>
              </section>
            ) : null}
          </>
        ) : (
          <p className="mt-6 text-sm">Cargando…</p>
        )}
      </div>
    </AdmimDashboardLayout>
  );
}
