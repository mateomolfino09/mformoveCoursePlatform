'use client';

import { useEffect, useState } from 'react';
import { AdminButton } from '../../admin/AdminButton';
import TrainingVariantMedia from './TrainingVariantMedia';
import { adminFormFieldClass, adminFormFieldHeightClass, adminFormLabelClass } from '../../admin/formClasses';

const fieldClass = adminFormFieldHeightClass;
const areaClass = `${adminFormFieldClass} min-h-[4.5rem] py-2`;
const VARIANT_NAMES = ['Inicial', 'Intermedia', 'Avanzada'];

type Variant = { id: string; name: string; prescription: string; rest: string; demoVideoId: string; demoVideoKey?: string; previewVideoKey?: string };
type Exercise = { id: string; order: number; name: string; description?: string; variants: Variant[] };
type Session = { id: string; order: number; code: string; title: string; videoId: string; exercises: Exercise[] };
type Block = { id: string; order: number; title: string; durationHint: string; sessions: Session[] };

function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function DoseField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [mode, setMode] = useState<'series' | 'tiempo' | 'texto'>(() => {
    if (/^\d+\s*x\s*\d+$/i.test(value)) return 'series';
    if (/^\d+\s*s$/i.test(value)) return 'tiempo';
    return value ? 'texto' : 'series';
  });
  const series = value.match(/^(\d+)\s*x\s*(\d+)$/i);
  const seconds = value.match(/^(\d+)\s*s$/i);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {([
          ['series', 'Series y repeticiones'],
          ['tiempo', 'Duración'],
          ['texto', 'Texto'],
        ] as const).map(([item, label]) => (
          <button
            key={item}
            type="button"
            className={`rounded-full px-3 py-1 text-xs ${mode === item ? 'bg-[var(--admin-fg)] text-[var(--admin-bg)]' : 'border border-[var(--admin-border)] text-[var(--admin-fg)]'}`}
            onClick={() => setMode(item)}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === 'series' ? (
        <div className="grid grid-cols-2 gap-2">
          <input
            className={fieldClass}
            inputMode="numeric"
            placeholder="Series"
            value={series?.[1] || ''}
            onChange={(e) => onChange(`${e.target.value.replace(/\D/g, '')} x ${series?.[2] || ''}`)}
          />
          <input
            className={fieldClass}
            inputMode="numeric"
            placeholder="Repeticiones"
            value={series?.[2] || ''}
            onChange={(e) => onChange(`${series?.[1] || ''} x ${e.target.value.replace(/\D/g, '')}`)}
          />
        </div>
      ) : null}
      {mode === 'tiempo' ? (
        <input
          className={fieldClass}
          inputMode="numeric"
          placeholder="Segundos"
          value={seconds?.[1] || ''}
          onChange={(e) => onChange(`${e.target.value.replace(/\D/g, '')} s`)}
        />
      ) : null}
      {mode === 'texto' ? (
        <textarea className={areaClass} placeholder="Dosis en texto libre" value={value} onChange={(e) => onChange(e.target.value)} />
      ) : null}
    </div>
  );
}

function PreviewVideo({ videoId }: { videoId: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    fetch('/api/vimeo/getPrivateToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId }),
    })
      .then((res) => res.json())
      .then((json) => {
        const token = json?.token || json?.privateToken || '';
        if (!cancelled && token) setSrc(`https://player.vimeo.com/video/${videoId}?h=${token}`);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [videoId]);
  if (!videoId) return <p className="text-sm text-[var(--admin-muted)]">Sin video.</p>;
  if (!src) return <p className="text-sm text-[var(--admin-muted)]">Video {videoId}</p>;
  return <iframe title="Vista previa del video" src={src} className="aspect-video w-full rounded-[var(--admin-radius)]" allow="fullscreen" />;
}

export default function TrainingEditorWorkout({
  blocks,
  focus,
  onChange,
}: {
  blocks: Block[];
  focus: { blockId?: string; sessionId?: string } | null;
  onChange: (blocks: Block[]) => void;
}) {
  const [openBlockId, setOpenBlockId] = useState('');
  const [openSessionId, setOpenSessionId] = useState('');
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    if (!focus?.blockId) return;
    setOpenBlockId(focus.blockId);
    setOpenSessionId(focus.sessionId || '');
    setPreview(false);
  }, [focus]);

  const blockIndex = blocks.findIndex((item) => item.id === openBlockId);
  const block = blockIndex >= 0 ? blocks[blockIndex] : null;
  const sessionIndex = block ? block.sessions.findIndex((item) => item.id === openSessionId) : -1;
  const session = block && sessionIndex >= 0 ? block.sessions[sessionIndex] : null;

  function updateBlock(index: number, partial: Partial<Block>) {
    onChange(blocks.map((item, i) => (i === index ? { ...item, ...partial } : item)));
  }

  function updateSession(partial: Partial<Session>) {
    if (!block || sessionIndex < 0) return;
    updateBlock(blockIndex, {
      sessions: block.sessions.map((item, i) => (i === sessionIndex ? { ...item, ...partial } : item)),
    });
  }

  function updateExercise(exerciseIndex: number, partial: Partial<Exercise>) {
    if (!session) return;
    updateSession({
      exercises: session.exercises.map((item, i) => (i === exerciseIndex ? { ...item, ...partial } : item)),
    });
  }

  if (!block) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[var(--admin-fg)]">Bloques</h2>
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() =>
              onChange([
                ...blocks,
                { id: uid(), order: blocks.length, title: '', durationHint: '', sessions: [] },
              ])
            }
          >
            Agregar bloque
          </AdminButton>
        </div>
        {blocks.length === 0 ? <p className="text-sm text-[var(--admin-muted)]">Todavía no hay bloques.</p> : null}
        {blocks.map((item, index) => (
          <article key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
            <button type="button" className="text-left" onClick={() => { setOpenBlockId(item.id); setOpenSessionId(''); setPreview(false); }}>
              <span className="block font-medium text-[var(--admin-fg)]">{item.title || `Bloque ${index + 1}`}</span>
              <span className="text-sm text-[var(--admin-muted)]">{item.sessions.length} sesiones{item.durationHint ? ` · ${item.durationHint}` : ''}</span>
            </button>
            <div className="flex gap-2">
              <AdminButton variant="ghost" size="sm" onClick={() => {
                if (index === 0) return;
                const next = [...blocks];
                const [moved] = next.splice(index, 1);
                next.splice(index - 1, 0, moved);
                onChange(next);
              }}>Subir</AdminButton>
              <AdminButton variant="ghost" size="sm" onClick={() => {
                if (index === blocks.length - 1) return;
                const next = [...blocks];
                const [moved] = next.splice(index, 1);
                next.splice(index + 1, 0, moved);
                onChange(next);
              }}>Bajar</AdminButton>
            </div>
          </article>
        ))}
      </section>
    );
  }

  if (!session) {
    return (
      <section className="space-y-3">
        <AdminButton variant="ghost" size="sm" onClick={() => setOpenBlockId('')}>Volver a los bloques</AdminButton>
        <label className="block">
          <span className={adminFormLabelClass}>Título del bloque</span>
          <input className={fieldClass} value={block.title} placeholder="Nombre del bloque" onChange={(e) => updateBlock(blockIndex, { title: e.target.value })} />
        </label>
        <label className="block">
          <span className={adminFormLabelClass}>Duración orientativa</span>
          <input className={fieldClass} value={block.durationHint} placeholder="Texto libre, sin fecha exacta" onChange={(e) => updateBlock(blockIndex, { durationHint: e.target.value })} />
        </label>
        <div className="grid gap-2 sm:grid-cols-3">
          {block.sessions.map((item) => (
            <button
              key={item.id}
              type="button"
              className="rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-3 text-left"
              onClick={() => { setOpenSessionId(item.id); setPreview(false); }}
            >
              <span className="block font-medium text-[var(--admin-fg)]">{item.code || 'Sesión'}</span>
              <span className="text-sm text-[var(--admin-muted)]">{item.title || 'Sin nombre'} · {item.exercises.length} ejercicios</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              const used = new Set(block.sessions.map((item) => item.code.toUpperCase()));
              const code = ['A', 'B', 'C'].find((item) => !used.has(item)) || '';
              updateBlock(blockIndex, {
                sessions: [...block.sessions, { id: uid(), order: block.sessions.length, code, title: code ? `Sesión ${code}` : '', videoId: '', exercises: [] }],
              });
            }}
          >
            Agregar sesión
          </AdminButton>
          <AdminButton variant="destructive" size="sm" onClick={() => { onChange(blocks.filter((item) => item.id !== block.id)); setOpenBlockId(''); }}>
            Quitar bloque
          </AdminButton>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <AdminButton variant="ghost" size="sm" onClick={() => { setOpenSessionId(''); setPreview(false); }}>
        Volver a {block.title || 'el bloque'}
      </AdminButton>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block">
          <span className={adminFormLabelClass}>Código</span>
          <input className={fieldClass} value={session.code} placeholder="A" onChange={(e) => updateSession({ code: e.target.value })} />
        </label>
        <label className="block sm:col-span-2">
          <span className={adminFormLabelClass}>Sesión</span>
          <input className={fieldClass} value={session.title} placeholder="Nombre de la sesión" onChange={(e) => updateSession({ title: e.target.value })} />
        </label>
      </div>
      <label className="block">
        <span className={adminFormLabelClass}>Video de la sesión (Vimeo)</span>
        <input className={fieldClass} value={session.videoId} placeholder="Id numérico" onChange={(e) => updateSession({ videoId: e.target.value })} />
      </label>
      {session.exercises.map((exercise, exerciseIndex) => (
        <article key={exercise.id} className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4">
          <label className="block">
            <span className={adminFormLabelClass}>Nombre</span>
            <input className={fieldClass} value={exercise.name} placeholder="Nombre del ejercicio" onChange={(e) => updateExercise(exerciseIndex, { name: e.target.value })} />
          </label>
          <label className="block">
            <span className={adminFormLabelClass}>Objetivo</span>
            <input className={fieldClass} value={exercise.description || ''} placeholder="Descripción breve" onChange={(e) => updateExercise(exerciseIndex, { description: e.target.value })} />
          </label>
          {exercise.variants.map((variant, variantIndex) => (
            <div key={variant.id} className="space-y-2 rounded-[var(--admin-radius)] border border-[var(--admin-border)] p-3">
              <label className="block">
                <span className={adminFormLabelClass}>Variante</span>
                <input
                  className={fieldClass}
                  value={variant.name}
                  placeholder={VARIANT_NAMES[variantIndex] || 'Variante'}
                  onChange={(e) => updateExercise(exerciseIndex, { variants: exercise.variants.map((item, i) => i === variantIndex ? { ...item, name: e.target.value } : item) })}
                />
              </label>
              <DoseField
                value={variant.prescription}
                onChange={(prescription) => updateExercise(exerciseIndex, { variants: exercise.variants.map((item, i) => i === variantIndex ? { ...item, prescription } : item) })}
              />
              <input
                className={fieldClass}
                value={variant.rest || ''}
                placeholder="Descanso"
                onChange={(e) => updateExercise(exerciseIndex, { variants: exercise.variants.map((item, i) => i === variantIndex ? { ...item, rest: e.target.value } : item) })}
              />
              <input
                className={fieldClass}
                value={variant.demoVideoId}
                placeholder="Video de la variante (Vimeo)"
                onChange={(e) => updateExercise(exerciseIndex, { variants: exercise.variants.map((item, i) => i === variantIndex ? { ...item, demoVideoId: e.target.value } : item) })}
              />
              <TrainingVariantMedia
                demoVideoKey={variant.demoVideoKey || ''}
                previewVideoKey={variant.previewVideoKey || ''}
                onChange={(patch) => updateExercise(exerciseIndex, { variants: exercise.variants.map((item, i) => i === variantIndex ? { ...item, ...patch } : item) })}
              />
              <AdminButton
                variant="destructive"
                size="sm"
                onClick={() => updateExercise(exerciseIndex, { variants: exercise.variants.filter((item) => item.id !== variant.id) })}
              >
                Quitar variante
              </AdminButton>
            </div>
          ))}
          {exercise.variants.length < 3 ? (
            <AdminButton
              variant="ghost"
              size="sm"
              onClick={() => updateExercise(exerciseIndex, {
                variants: [...exercise.variants, { id: uid(), name: VARIANT_NAMES[exercise.variants.length] || 'Variante', prescription: '', rest: '', demoVideoId: '', demoVideoKey: '', previewVideoKey: '' }],
              })}
            >
              Agregar variante
            </AdminButton>
          ) : null}
          <AdminButton
            variant="destructive"
            size="sm"
            onClick={() => updateSession({ exercises: session.exercises.filter((item) => item.id !== exercise.id) })}
          >
            Quitar ejercicio
          </AdminButton>
        </article>
      ))}
      <div className="flex flex-wrap gap-2">
        <AdminButton
          variant="secondary"
          size="sm"
          onClick={() => updateSession({
            exercises: [...session.exercises, {
              id: uid(),
              order: session.exercises.length,
              name: '',
              description: '',
              variants: [{ id: uid(), name: 'Inicial', prescription: '', rest: '', demoVideoId: '', demoVideoKey: '', previewVideoKey: '' }],
            }],
          })}
        >
          Agregar ejercicio
        </AdminButton>
        <AdminButton variant="secondary" size="sm" onClick={() => setPreview((current) => !current)}>
          Vista previa del alumno
        </AdminButton>
        <AdminButton variant="destructive" size="sm" onClick={() => { updateBlock(blockIndex, { sessions: block.sessions.filter((item) => item.id !== session.id) }); setOpenSessionId(''); }}>
          Quitar sesión
        </AdminButton>
      </div>
      {preview ? (
        <article className="space-y-3 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-hover)] p-4">
          <h3 className="font-semibold text-[var(--admin-fg)]">Así se ve esta sesión en el borrador</h3>
          <p className="text-sm text-[var(--admin-muted)]">Es una vista previa. No guarda registros, no cambia el progreso y no envía correos.</p>
          <p className="text-[var(--admin-fg)]">{session.code} · {session.title || 'Sesión'}</p>
          <PreviewVideo videoId={session.videoId} />
          {session.exercises.map((exercise) => (
            <div key={exercise.id} className="space-y-2">
              <p className="font-medium text-[var(--admin-fg)]">{exercise.name || 'Ejercicio sin nombre'}</p>
              {exercise.description ? <p className="text-sm text-[var(--admin-muted)]">{exercise.description}</p> : null}
              {exercise.variants.map((variant) => (
                <div key={variant.id} className="text-sm text-[var(--admin-fg)]">
                  <p>{variant.name || 'Variante'}</p>
                  {variant.prescription ? <p>{variant.prescription}</p> : null}
                  {variant.rest ? <p>Descanso: {variant.rest}</p> : null}
                  <PreviewVideo videoId={variant.demoVideoId} />
                </div>
              ))}
            </div>
          ))}
        </article>
      ) : null}
    </section>
  );
}
