'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import EscuelaShell from './EscuelaShell';
import ModuleLibrarySkeleton from '../../ModuleLibrarySkeleton';
import { escuelaEntrenarClasePath } from '../../../lib/escuelaPaths';
import { categoriaLabel } from '../../../constants/escuelaNavCopy';
import { resolveCourseClassThumbnailUrl } from '../../../lib/resolveMediaImageUrl';
import {
  hubBlockTitle,
  hubBody,
  hubBodyMuted,
  hubEyebrow,
  hubMeta,
  hubPrimaryCta,
  hubSectionTitle,
} from '../Course/courseHubTypography';

type Clase = {
  id: string;
  codigo: string;
  categoria?: string;
  titulo: string;
  descripcion: string;
  duracionMinutos: number;
  videoId: string;
  videoUrl: string;
  videoThumbnail?: string;
  prueba: boolean;
  realizadas: number;
  ultima: string | null;
};

type Periodo = {
  id: string;
  titulo: string;
  semanaDesde: number;
  semanaHasta: number;
  actual: boolean;
  clases: Clase[];
};

type Historial = {
  id: string;
  sessionId: string;
  sessionCode: string;
  completedAt: string | null;
};

type HistorialAnterior = {
  id: string;
  sessionCode: string;
  status: string;
  completedAt: string | null;
  ejercicios: number;
};

type Payload = {
  preview: boolean;
  semanaActual: number;
  antesDeEmpezar: boolean;
  cohorte: { slug: string; nombre: string; empieza: string | null } | null;
  periodoActual: { id: string; titulo: string; semanaDesde: number; semanaHasta: number } | null;
  periodos: Periodo[];
  historial: Historial[];
  historialAnterior: HistorialAnterior[];
  clasesCerradas?: boolean;
  abreEl?: string | null;
  mensajeCierre?: string;
};

type HistorialGrupo<T> = {
  key: string;
  label: string;
  items: T[];
};

function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatDateShort(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'short',
  });
}

function claseNombre(clase: Clase) {
  return categoriaLabel(clase.categoria, clase.codigo) || clase.titulo || 'Clase';
}

function claseThumb(clase: Clase) {
  return resolveCourseClassThumbnailUrl({
    videoThumbnail: clase.videoThumbnail,
    videoId: clase.videoId,
    videoUrl: clase.videoUrl,
  });
}

function localDateKey(value?: string | null) {
  if (!value) return 'sin-fecha';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'sin-fecha';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function groupByDate<T extends { completedAt: string | null }>(items: T[]): HistorialGrupo<T>[] {
  const groups: HistorialGrupo<T>[] = [];
  for (const item of items) {
    const key = localDateKey(item.completedAt);
    const last = groups[groups.length - 1];
    if (last && last.key === key) {
      last.items.push(item);
      continue;
    }
    groups.push({
      key,
      label: item.completedAt ? formatDate(item.completedAt) : 'Sin fecha',
      items: [item],
    });
  }
  return groups;
}

export default function EscuelaEntrenar() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const claseId = searchParams.get('clase') || '';
  const preview = searchParams.get('preview') === '1';
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');

  const query = preview ? '?preview=1' : '';

  async function load() {
    const res = await fetch(`/api/escuela/entrenar${query}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir Entrenar');
    setData(json as Payload);
  }

  useEffect(() => {
    if (!claseId) return;
    router.replace(escuelaEntrenarClasePath(claseId, preview));
  }, [claseId, preview, router]);

  useEffect(() => {
    if (claseId) return;
    let cancelled = false;
    load().catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
    });
    return () => {
      cancelled = true;
    };
  }, [preview, claseId]);

  const historialGrupos = useMemo(() => groupByDate(data?.historial || []), [data?.historial]);
  const historialAnteriorGrupos = useMemo(
    () => groupByDate(data?.historialAnterior || []),
    [data?.historialAnterior]
  );

  if (claseId || (!error && !data)) {
    return <ModuleLibrarySkeleton />;
  }

  return (
    <EscuelaShell>
      <>
          <h1 className={hubSectionTitle}>Entrenar</h1>
          {data?.preview ? (
            <p className="mt-3 text-sm text-palette-sage-cream">Vista previa de administrador.</p>
          ) : null}
          {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

          <p className={`mt-3 max-w-2xl ${hubBody}`}>
            Tres clases del período: Fuerza, Movilidad y Movimiento. Podés hacerlas en cualquier orden y
            repetirlas cuando quieras.
          </p>
          {data?.cohorte ? (
            <p className={`mt-3 ${hubMeta}`}>
              {data.cohorte.nombre}
              {data.antesDeEmpezar && data.cohorte.empieza
                ? ` · empieza el ${formatDate(data.cohorte.empieza)}`
                : data.semanaActual
                  ? ` · semana ${data.semanaActual}`
                  : ''}
            </p>
          ) : null}
          {data?.clasesCerradas || (data?.periodos || []).length === 0 ? (
            <p className={`mt-8 max-w-2xl ${hubBody}`}>
              {data?.mensajeCierre || 'Las clases se abren el 5 de enero.'}
            </p>
          ) : null}
          {(data?.periodos || []).map((block) => (
            <section key={block.id} className="mt-12">
              <p className={hubEyebrow}>
                Semanas {block.semanaDesde}–{block.semanaHasta}
              </p>
              <h2 className={`mt-2 ${hubBlockTitle}`}>
                {block.titulo}
                {block.actual ? '' : ' · disponible para repetir'}
              </h2>
              {block.clases.length === 0 ? (
                <p className={`mt-3 ${hubBodyMuted}`}>Este período todavía no tiene clases publicadas.</p>
              ) : (
                <ul className="mt-6 grid gap-5 md:grid-cols-3">
                  {block.clases.map((clase) => {
                    const thumb = claseThumb(clase);
                    return (
                      <li
                        key={clase.id}
                        className="overflow-hidden rounded-[1.75rem] bg-[#1a1a17] ring-1 ring-white/10 transition hover:ring-palette-sage-cream/40"
                      >
                        <div className="relative aspect-[16/10] bg-[#1a1a17]">
                          {thumb ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={thumb} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="h-full w-full bg-gradient-to-br from-[#2a2a24] via-[#1a1a16] to-[#0e0e0c]" />
                          )}
                        </div>
                        <div className="p-5">
                          <h3 className="font-montserrat text-[1.15rem] font-medium tracking-tight text-white">
                            {claseNombre(clase)}
                          </h3>
                          {clase.titulo && clase.titulo !== claseNombre(clase) ? (
                            <p className={`mt-1 ${hubMeta}`}>{clase.titulo}</p>
                          ) : null}
                          {clase.descripcion ? (
                            <p className={`mt-3 line-clamp-3 ${hubBodyMuted}`}>{clase.descripcion}</p>
                          ) : null}
                          <p className={`mt-3 ${hubMeta}`}>
                            {clase.duracionMinutos ? `${clase.duracionMinutos} min` : 'Duración por confirmar'}
                            {clase.realizadas > 0
                              ? ` · realizada ${clase.realizadas} ${clase.realizadas === 1 ? 'vez' : 'veces'}`
                              : ' · pendiente'}
                          </p>
                          <Link
                            href={escuelaEntrenarClasePath(clase.id, preview)}
                            className={`${hubPrimaryCta} mt-5`}
                          >
                            VER
                          </Link>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}

          {data && !data.clasesCerradas && data.periodos.length === 0 ? (
            <p className={`mt-8 ${hubBodyMuted}`}>Todavía no hay clases publicadas para tu cohorte.</p>
          ) : null}

          {historialGrupos.length > 0 ? (
            <section className="mt-14">
              <p className={hubEyebrow}>Registro</p>
              <h2 className={`mt-2 ${hubBlockTitle}`}>Historial</h2>
              <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03]">
                {historialGrupos.map((grupo, groupIndex) => (
                  <div
                    key={grupo.key}
                    className={groupIndex > 0 ? 'border-t border-white/[0.08]' : ''}
                  >
                    <p className={`px-5 pt-4 ${hubMeta}`}>{grupo.label}</p>
                    <ul>
                      {grupo.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-baseline justify-between gap-4 px-5 py-3.5"
                        >
                          <span className="font-montserrat text-[15px] font-medium tracking-tight text-palette-cream">
                            {categoriaLabel('', item.sessionCode) || item.sessionCode || 'Clase'}
                          </span>
                          <span className={hubMeta}>{formatDateShort(item.completedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {historialAnteriorGrupos.length > 0 ? (
            <section className="mt-12">
              <p className={hubEyebrow}>Antes</p>
              <h2 className={`mt-2 ${hubBlockTitle}`}>Registros anteriores</h2>
              <div className="mt-6 overflow-hidden rounded-[1.5rem] border border-white/[0.08] bg-white/[0.03]">
                {historialAnteriorGrupos.map((grupo, groupIndex) => (
                  <div
                    key={grupo.key}
                    className={groupIndex > 0 ? 'border-t border-white/[0.08]' : ''}
                  >
                    <p className={`px-5 pt-4 ${hubMeta}`}>{grupo.label}</p>
                    <ul>
                      {grupo.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-baseline justify-between gap-4 px-5 py-3.5"
                        >
                          <span className="min-w-0">
                            <span className="block font-montserrat text-[15px] font-medium tracking-tight text-palette-cream">
                              {item.sessionCode || 'Entrenamiento'}
                            </span>
                            {item.ejercicios > 0 ? (
                              <span className={`mt-1 block ${hubMeta}`}>
                                {item.ejercicios} {item.ejercicios === 1 ? 'ejercicio' : 'ejercicios'}
                              </span>
                            ) : null}
                          </span>
                          <span className={hubMeta}>{formatDateShort(item.completedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
      </>
    </EscuelaShell>
  );
}
