'use client';

import { useEffect, useState } from 'react';
import EscuelaShell from './EscuelaShell';
import ModuleLibrarySkeleton from '../../ModuleLibrarySkeleton';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import { hubBodyMutedOnLight, hubBodyOnLight, hubSectionTitleOnLight } from '../Course/courseHubTypography';

type Encuentro = {
  titulo: string;
  descripcion: string;
  fechaFormateada: string;
  horaFormateada: string;
  zoomLink: string;
  calendarUrl: string | null;
};

type Comunidad = {
  whatsappGrupo?: { url: string | null; titulo: string; descripcion: string; ctaTexto: string };
  proximoEncuentro: Encuentro | null;
};

export default function EscuelaEncuentros() {
  const [comunidad, setComunidad] = useState<Comunidad | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/curso/${CUERPO_AUTONOMO_COURSE_SLUG}/contenido`, { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudieron abrir los encuentros');
        return json.comunidad as Comunidad;
      })
      .then((data) => {
        if (!cancelled) setComunidad(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const encuentro = comunidad?.proximoEncuentro;
  const grupo = comunidad?.whatsappGrupo;

  if (!error && !comunidad) {
    return <ModuleLibrarySkeleton />;
  }

  return (
    <EscuelaShell current="encuentros">
      <h1 className={hubSectionTitleOnLight}>Encuentros</h1>
      <p className={`mt-3 max-w-2xl ${hubBodyOnLight}`}>
        El espacio grupal de la Escuela. Cuerpo Autónomo sigue disponible en Formación.
      </p>
      {error ? <p className="mt-6 text-sm text-red-700">{error}</p> : null}
      {comunidad && !encuentro ? (
        <p className={`mt-6 ${hubBodyOnLight}`}>Cuando haya un encuentro programado, vas a verlo acá.</p>
      ) : null}
      {encuentro ? (
        <article className="mt-8 rounded-2xl border border-palette-stone/20 bg-white p-5">
          <h2 className="text-xl font-semibold text-palette-ink">{encuentro.titulo}</h2>
          <p className={`mt-2 ${hubBodyOnLight}`}>
            {encuentro.fechaFormateada}
            {encuentro.horaFormateada ? ` · ${encuentro.horaFormateada}` : ''}
          </p>
          {encuentro.descripcion ? <p className={`mt-2 ${hubBodyMutedOnLight}`}>{encuentro.descripcion}</p> : null}
          <div className="mt-4 flex flex-wrap gap-4 text-sm">
            {encuentro.zoomLink ? (
              <a href={encuentro.zoomLink} className="text-palette-ink underline" target="_blank" rel="noopener noreferrer">
                Entrar al encuentro
              </a>
            ) : null}
            {encuentro.calendarUrl ? (
              <a href={encuentro.calendarUrl} className="text-palette-ink underline">
                Agregar al calendario
              </a>
            ) : null}
          </div>
        </article>
      ) : null}
      {grupo?.url ? (
        <article className="mt-4 rounded-2xl border border-palette-stone/20 bg-white p-5">
          <h2 className="text-lg font-semibold text-palette-ink">{grupo.titulo}</h2>
          {grupo.descripcion ? <p className={`mt-2 ${hubBodyMutedOnLight}`}>{grupo.descripcion}</p> : null}
          <a href={grupo.url} className="mt-4 inline-flex text-sm text-palette-ink underline" target="_blank" rel="noopener noreferrer">
            {grupo.ctaTexto || 'Unirme al grupo'}
          </a>
        </article>
      ) : null}
    </EscuelaShell>
  );
}
