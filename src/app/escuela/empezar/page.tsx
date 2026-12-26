'use client';

import { useEffect, useRef, useState } from 'react';
import MainSideBar from '../../../components/MainSidebar/MainSideBar';
import FooterProfile from '../../../components/PageComponent/Profile/FooterProfile';
import EscuelaCheckoutStart from '../../../components/PageComponent/Escuela/EscuelaCheckoutStart';
import { CourseCheckoutSkeletonBody } from '../../../components/PageComponent/Course/CourseCheckoutSkeleton';
import type { EscuelaOfertaStored } from '../../../constants/escuelaLandingCopy';
import { useAppDispatch } from '../../../redux/hooks';
import { toggleScroll } from '../../../redux/features/headerLibrarySlice';

export default function EscuelaEmpezarPage() {
  const dispatch = useAppDispatch();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [oferta, setOferta] = useState<EscuelaOfertaStored | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const el = scrollContainerRef.current;
    dispatch(toggleScroll(false));

    let rafId: number | null = null;
    const update = () => {
      const scrollTop = (el?.scrollTop || 0) || window.scrollY;
      dispatch(toggleScroll(scrollTop > 0));
    };
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        update();
      });
    };

    update();
    el?.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      el?.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
      dispatch(toggleScroll(false));
    };
  }, [dispatch]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/escuela/landing', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo obtener la oferta de la Escuela');
        return json as { oferta?: EscuelaOfertaStored | null };
      })
      .then((payload) => {
        if (!cancelled) setOferta(payload.oferta || {});
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-palette-cream px-6 text-center font-montserrat text-palette-ink">
        <h1 className="mb-4 text-3xl font-bold md:text-4xl">Tuvimos un problema</h1>
        <p className="mb-6 max-w-xl text-base text-palette-stone md:text-lg">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl border-2 border-palette-ink bg-palette-ink px-8 py-3 font-semibold text-palette-cream"
        >
          Reintentar
        </button>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="relative min-h-screen overflow-x-hidden bg-palette-cream font-montserrat text-palette-ink"
    >
      <MainSideBar where="membership" forceStandardHeader>
        {loading ? <CourseCheckoutSkeletonBody /> : <EscuelaCheckoutStart ofertaStored={oferta} />}
        <FooterProfile />
      </MainSideBar>
    </div>
  );
}
