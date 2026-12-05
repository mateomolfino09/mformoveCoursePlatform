'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import { cursoContenidoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import AssessmentNotice from './AssessmentNotice';
import AssessmentPhotoThumb from './AssessmentPhotoThumb';
import CursoAppShell from './CursoAppShell';

type Point = {
  label: string;
  text?: string;
  number: number | null;
  assessmentId?: string;
  completedAt?: string | null;
  photoKey?: string;
  photoMeta?: { bodySide?: string; orientation?: string } | null;
};
type Payload = {
  enabled: boolean;
  notice: { href: string; title: string; detail: string; moment: string; sequence: number } | null;
  current: { label: string; href: string } | null;
  timeline: { id: string; label: string; completedAt: string | null; context?: { trainsNow?: string; goal?: string; discomfort?: string }; reflection?: string; answers?: { questionId: string; promptSnapshot: string; value: string }[] }[];
  tests: { id: string; name: string; resultType: string; photoEnabled?: boolean; points: Point[] }[];
  perception: { id: string; label: string; points: Point[] }[];
  comparison: { testId: string; name: string; before: string; after: string; change: string }[];
  perceptionComparison: { key: string; label: string; change: string }[];
  options: { id: string; label: string }[];
  selected: { from: string; to: string };
};

function Bars({ points }: { points: Point[] }) {
  const numbers = points.map((point) => point.number).filter((value): value is number => value != null);
  const max = Math.max(1, ...numbers);
  if (!numbers.length) return null;
  return (
    <div className="mt-3 flex items-end gap-2">
      {points.map((point) => (
        <div key={point.label} className="flex flex-1 flex-col items-center gap-1">
          <div className="flex h-24 w-full items-end rounded-lg bg-palette-stone/10">
            <div className="w-full rounded-lg bg-palette-ink/80" style={{ height: `${point.number == null ? 0 : Math.max(8, (point.number / max) * 100)}%` }} />
          </div>
          <span className="text-center text-[11px] text-gray-800">{point.number ?? '—'}</span>
          <span className="text-center text-[11px] text-palette-stone">{point.label}</span>
        </div>
      ))}
    </div>
  );
}

function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function PhysicalAssessmentProgress({ slug }: { slug: string }) {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busyKey, setBusyKey] = useState('');

  async function load() {
    const query = from && to ? `?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}` : '';
    const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/progreso${query}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json();
    if (res.status === 401 && typeof window !== 'undefined') {
      saveRedirectUrl(window.location.pathname + window.location.search);
      router.push('/iniciar-sesion');
    }
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir');
    setData(json);
    if (!from && json.selected?.from) setFrom(json.selected.from);
    if (!to && json.selected?.to) setTo(json.selected.to);
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : 'Error'));
  }, [slug, from, to, router]);

  async function deletePhoto(photoKey: string) {
    setBusyKey(photoKey);
    setError('');
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', key: photoKey }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo borrar');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo borrar');
    } finally {
      setBusyKey('');
    }
  }

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug}>
      <div className="min-h-screen bg-palette-cream px-4 pb-16 pt-20 font-montserrat text-palette-ink">
        <div className="mx-auto w-full max-w-lg">
          <Link href={cursoContenidoPath(slug)} className="text-sm text-palette-stone underline">Volver al programa</Link>
          <h1 className="mt-4 text-2xl font-semibold">Mi progreso</h1>
          <p className="mt-2 text-sm text-palette-stone">Los cambios se muestran sin un juicio. Si algo no subió, queda registrado igual.</p>
          {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}
          {!data ? <p className="mt-6 text-sm">Cargando…</p> : null}
          {data?.current ? (
            <Link href={data.current.href} className="mt-5 block rounded-2xl bg-white p-4">
              <span className="text-xs uppercase tracking-wide text-palette-stone">Pendiente</span>
              <span className="mt-1 block font-semibold">{data.current.label}</span>
            </Link>
          ) : null}
          {data?.timeline?.length ? (
            <ol className="mt-6 space-y-3">
              {data.timeline.map((item) => (
                <li key={item.id} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold">{item.label}</p>
                  <p className="text-sm text-palette-stone">{item.completedAt ? formatDate(item.completedAt) : ''}</p>
                  {(item.answers || []).filter((answer) => answer.value).map((answer) => (
                    <p key={answer.questionId} className="mt-2 text-sm text-gray-900">{answer.promptSnapshot}: {answer.value}</p>
                  ))}
                  {!item.answers?.length && item.context?.trainsNow ? <p className="mt-2 text-sm text-gray-900">{item.context.trainsNow}</p> : null}
                  {!item.answers?.length && item.context?.goal ? <p className="mt-2 text-sm text-gray-900">{item.context.goal}</p> : null}
                  {!item.answers?.length && item.context?.discomfort ? <p className="mt-2 text-sm text-gray-900">{item.context.discomfort}</p> : null}
                  {item.reflection ? <p className="mt-2 text-sm text-gray-900">{item.reflection}</p> : null}
                </li>
              ))}
            </ol>
          ) : data ? <p className="mt-6 text-sm">Cuando completes una evaluación, el recorrido queda guardado acá.</p> : null}
          {data?.tests?.map((test) => {
            const photoPoints = test.points.filter((point) => point.photoKey);
            return (
              <article key={test.id} className="mt-4 rounded-2xl bg-white p-4">
                <h2 className="font-semibold">{test.name}</h2>
                {test.resultType === 'level' ? (
                  <p className="mt-2 text-sm text-gray-900">{test.points.map((point) => point.text).filter(Boolean).join(' → ') || 'Sin datos'}</p>
                ) : (
                  <Bars points={test.points} />
                )}
                {test.photoEnabled && photoPoints.length ? (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {photoPoints.map((point) => (
                      <div key={`${point.label}-${point.photoKey}`} className="overflow-hidden rounded-2xl border border-palette-stone/15 bg-palette-ink">
                        <AssessmentPhotoThumb slug={slug} photoKey={point.photoKey || ''} />
                        <div className="bg-white px-3 py-2">
                          <p className="text-[12px] font-medium text-palette-ink">{point.label}</p>
                          <p className="text-[11px] text-palette-stone">{formatDate(point.completedAt)}</p>
                          <button
                            type="button"
                            disabled={busyKey === point.photoKey}
                            className="mt-1 text-[11px] text-red-700 underline disabled:opacity-50"
                            onClick={() => point.photoKey && deletePhoto(point.photoKey)}
                          >
                            {busyKey === point.photoKey ? 'Borrando…' : 'Borrar foto'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </article>
            );
          })}
          {data?.perception?.map((item) => (
            <article key={item.id} className="mt-4 rounded-2xl bg-white p-4">
              <h2 className="text-sm font-semibold">{item.label}</h2>
              <Bars points={item.points} />
            </article>
          ))}
          {data && data.options.length > 1 ? (
            <section className="mt-6 space-y-3">
              <h2 className="text-lg font-semibold">Comparar</h2>
              <div className="grid grid-cols-2 gap-2">
                <select className="rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-sm text-gray-900" value={from} onChange={(event) => setFrom(event.target.value)}>
                  {data.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
                <select className="rounded-xl border border-palette-stone/40 bg-white px-3 py-3 text-sm text-gray-900" value={to} onChange={(event) => setTo(event.target.value)}>
                  {data.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </div>
              {data.comparison.map((item) => (
                <article key={item.testId} className="rounded-2xl bg-white p-4">
                  <p className="font-semibold">{item.name}</p>
                  <p className="mt-1 text-sm text-gray-800">{item.change}</p>
                </article>
              ))}
              {data.perceptionComparison.map((item) => (
                <article key={item.key} className="rounded-2xl bg-white p-4">
                  <p className="text-sm">{item.label}</p>
                  <p className="mt-1 text-sm text-gray-800">{item.change}</p>
                </article>
              ))}
            </section>
          ) : null}
        </div>
        <AssessmentNotice slug={slug} notice={data?.notice || null} />
        <Footer />
      </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
