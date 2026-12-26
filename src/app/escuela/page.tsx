'use client';

import { useEffect, useState } from 'react';
import Course from '../../components/PageComponent/Course/Course';
import CourseLandingSkeleton from '../../components/PageComponent/Course/CourseLandingSkeleton';
import { CursoLandingProvider } from '../../components/PageComponent/Course/CursoLandingContext';
import SitioShell from '../../components/sitio/SitioShell';
import { CursoLandingConfig } from '../../types/cursoLanding';
import state from '../../valtio';
import { formatTitleCaseWords } from '../../lib/formatDisplayTitle';
import { ESCUELA_ONLINE_SLUG } from '../../constants/escuelaAccess';
import type { EscuelaOfertaStored } from '../../constants/escuelaLandingCopy';

type EscuelaLandingPayload = {
  product: {
    nombre: string;
    esSuscripcion?: boolean;
  };
  cursoConfig: CursoLandingConfig;
  oferta?: EscuelaOfertaStored | null;
};

export default function EscuelaPage() {
  const [landing, setLanding] = useState<EscuelaLandingPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchEscuela = async () => {
      try {
        setError(null);
        const response = await fetch('/api/escuela/landing', { cache: 'default' });
        const text = await response.text();
        if (!response.ok) {
          let message = 'Error al obtener la Escuela';
          if (text) {
            try {
              const payload = JSON.parse(text);
              message = payload?.error || text;
            } catch {
              message = text;
            }
          }
          throw new Error(message);
        }
        const data = JSON.parse(text) as EscuelaLandingPayload;
        setLanding({
          product: data.product,
          cursoConfig: data.cursoConfig,
          oferta: data.oferta || null,
        });
      } catch (err) {
        console.error('Error obteniendo /escuela', err);
        setError(err instanceof Error ? err.message : 'Error desconocido');
      }
    };

    fetchEscuela();
  }, []);

  useEffect(() => {
    if (!landing) return;
    const raw =
      landing.product?.nombre?.trim() || landing.cursoConfig.introHighlights.titulo?.trim() || '';
    state.cursoHeaderTitle = raw ? formatTitleCaseWords(raw) : null;
  }, [landing]);

  useEffect(() => {
    return () => {
      state.cursoHeaderTitle = null;
    };
  }, []);

  if (error) {
    return (
      <SitioShell>
        <div className="min-h-screen bg-black flex flex-col items-center justify-center text-white font-montserrat px-6 text-center">
          <h1 className="text-3xl md:text-4xl font-bold mb-4">Tuvimos un problema</h1>
          <p className="text-base md:text-lg text-white/70 max-w-xl mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-8 py-3 bg-white text-black rounded-xl font-semibold"
          >
            Reintentar
          </button>
        </div>
      </SitioShell>
    );
  }

  if (!landing) {
    return (
      <SitioShell>
        <CourseLandingSkeleton />
      </SitioShell>
    );
  }

  return (
    <SitioShell>
      <CursoLandingProvider
        cursoConfig={landing.cursoConfig}
        productName={landing.product?.nombre || landing.cursoConfig.introHighlights.titulo}
        slug={ESCUELA_ONLINE_SLUG}
        esSuscripcion={false}
        escuelaOferta={landing.oferta}
      >
        <Course checkoutPlans={[]} />
      </CursoLandingProvider>
    </SitioShell>
  );
}
