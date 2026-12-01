'use client';

import { useEffect, useState } from 'react';
import AdmimDashboardLayout from '../../AdmimDashboardLayout';
import AssessmentVideoField from './AssessmentVideoField';

type Option = { value: string; label: string };
type Test = {
  id: string;
  order: number;
  name: string;
  instruction: string;
  resultType: string;
  options: Option[];
  demoVideoKey: string;
  previewVideoKey: string;
  active: boolean;
};
type Row = {
  userId: string;
  name: string;
  email: string;
  status: string;
  comparison: { name: string; change: string }[];
  perceptionComparison: { label: string; change: string }[];
  week0: { context?: { trainsNow?: string; goal?: string; discomfort?: string } } | null;
};

const field = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500';

export default function PhysicalAssessmentAdmin({ productId }: { productId: string }) {
  const [definition, setDefinition] = useState<{ enabled: boolean; week12AfterDays: number; introVideoKey: string; tests: Test[] } | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openId, setOpenId] = useState('');

  async function load() {
    const res = await fetch(`/api/admin/physical-assessment?productId=${encodeURIComponent(productId)}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setDefinition(json.definition);
    setRows(json.rows || []);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [productId]);

  function patchTest(id: string, patch: Partial<Test>) {
    setDefinition((current) => current && ({
      ...current,
      tests: current.tests.map((test) => (test.id === id ? { ...test, ...patch } : test)),
    }));
  }

  async function save() {
    if (!definition) return;
    setError('');
    const res = await fetch('/api/admin/physical-assessment', {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, ...definition }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || 'No se pudo guardar');
      return;
    }
    setDefinition(json.definition);
    setNotice('Evaluación guardada.');
  }

  return (
    <AdmimDashboardLayout>
      <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-8 font-montserrat">
        <h1 className="text-2xl font-semibold text-gray-900">Evaluación física</h1>
        <p className="text-sm text-gray-700">Semana 0 y semana 12. No es un diagnóstico. Los videos se guardan en el bucket privado y se pueden reutilizar.</p>
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        {notice ? <p className="text-sm text-gray-900">{notice}</p> : null}
        {definition ? (
          <section className="space-y-4 rounded-2xl bg-white p-4">
            <label className="flex items-center gap-2 text-sm text-gray-900">
              <input type="checkbox" className="bg-white text-gray-900" checked={definition.enabled} onChange={(event) => setDefinition({ ...definition, enabled: event.target.checked })} />
              Visible para los alumnos de este curso
            </label>
            <label className="block text-sm text-gray-900">Días hasta la evaluación de cierre
              <input className={`${field} mt-1 max-w-xs`} inputMode="numeric" value={definition.week12AfterDays} onChange={(event) => setDefinition({ ...definition, week12AfterDays: Number(event.target.value) })} />
            </label>
            <AssessmentVideoField label="Video de introducción" kind="demo" videoKey={definition.introVideoKey} onChange={(introVideoKey) => setDefinition({ ...definition, introVideoKey })} />
            {definition.tests.map((test) => (
              <article key={test.id} className="space-y-3 border-t border-gray-200 pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-gray-900">
                    <input type="checkbox" className="bg-white text-gray-900" checked={test.active} onChange={(event) => patchTest(test.id, { active: event.target.checked })} />
                    Activa
                  </label>
                  <label className="text-sm text-gray-900">Orden
                    <input className={`${field} ml-2 w-20`} inputMode="numeric" value={test.order} onChange={(event) => patchTest(test.id, { order: Number(event.target.value) })} />
                  </label>
                </div>
                <input className={field} value={test.name} onChange={(event) => patchTest(test.id, { name: event.target.value })} />
                <textarea className={field} rows={3} value={test.instruction} onChange={(event) => patchTest(test.id, { instruction: event.target.value })} />
                <p className="text-xs text-gray-600">Tipo: {test.resultType}</p>
                {test.options.map((option, index) => (
                  <input key={option.value} className={field} value={option.label} onChange={(event) => {
                    const options = test.options.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item);
                    patchTest(test.id, { options });
                  }} />
                ))}
                <div className="grid gap-3 sm:grid-cols-2">
                  <AssessmentVideoField label="Video completo" kind="demo" videoKey={test.demoVideoKey || ''} onChange={(demoVideoKey) => patchTest(test.id, { demoVideoKey })} />
                  <AssessmentVideoField label="Preview" kind="preview" videoKey={test.previewVideoKey || ''} onChange={(previewVideoKey) => patchTest(test.id, { previewVideoKey })} />
                </div>
              </article>
            ))}
            <button type="button" onClick={save} className="rounded-full bg-gray-900 px-4 py-2 text-sm text-white">Guardar pruebas</button>
          </section>
        ) : null}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Resultados</h2>
            <a className="text-sm text-gray-900 underline" href={`/api/admin/physical-assessment?productId=${encodeURIComponent(productId)}&format=csv`}>Exportar CSV</a>
          </div>
          {rows.map((row) => (
            <article key={row.userId} className="rounded-2xl bg-white p-4">
              <button type="button" className="w-full text-left" onClick={() => setOpenId(openId === row.userId ? '' : row.userId)}>
                <span className="block font-medium text-gray-900">{row.name || row.email}</span>
                <span className="text-sm text-gray-600">{row.email} · {row.status}</span>
              </button>
              {openId === row.userId ? (
                <div className="mt-3 space-y-2 text-sm text-gray-900">
                  {row.week0?.context?.trainsNow ? <p>Hoy entrena: {row.week0.context.trainsNow}</p> : null}
                  {row.week0?.context?.goal ? <p>Quiere lograr: {row.week0.context.goal}</p> : null}
                  {row.week0?.context?.discomfort ? <p>Molestia: {row.week0.context.discomfort}</p> : null}
                  {row.comparison.map((item) => <p key={item.name}>{item.name}: {item.change}</p>)}
                  {row.perceptionComparison.map((item) => <p key={item.label}>{item.label}: {item.change}</p>)}
                </div>
              ) : null}
            </article>
          ))}
        </section>
      </div>
    </AdmimDashboardLayout>
  );
}
