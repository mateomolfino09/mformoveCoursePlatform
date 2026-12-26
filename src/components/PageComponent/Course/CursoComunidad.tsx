'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import {
  CURSO_APP_CONTENT_CLASS,
  cursoAppDisplayName,
  cursoDesbloqueaPath,
} from '../../../lib/cursoAppNav';
import { cursoContenidoPath, cursoInicioPath } from '../../../lib/cursoPaths';
import { escuelaAprenderPath } from '../../../lib/escuelaPaths';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import CursoAppShell from './CursoAppShell';
import CourseContentHubCommunity, {
  type CourseHubComunidad,
} from './CourseContentHubCommunity';
import { CursoAmbientGlow, Reveal } from './cursoAppViz';
import { hubBodyMuted, hubPrimaryCta, hubSecondaryCta } from './courseHubTypography';

type Props = {
  slug: string;
};

export default function CursoComunidad({ slug }: Props) {
  const router = useRouter();
  const [comunidad, setComunidad] = useState<CourseHubComunidad | null>(null);
  const [programName, setProgramName] = useState(cursoAppDisplayName(slug));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/contenido`, {
          credentials: 'include',
          cache: 'no-store',
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;

        if (res.status === 401) {
          if (typeof window !== 'undefined') {
            saveRedirectUrl(window.location.pathname);
          }
          router.push('/iniciar-sesion');
          return;
        }
        if (res.status === 403) {
          router.replace(cursoDesbloqueaPath(slug, 'comunidad'));
          return;
        }
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo cargar la comunidad');
        }

        if (data.nombre) setProgramName(data.nombre);
        setComunidad(data.comunidad || null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} theme="dark" programName={programName}>
        <div className="relative min-h-screen overflow-hidden bg-palette-ink font-montserrat text-palette-cream">
          <CursoAmbientGlow />
          <main className={`relative ${CURSO_APP_CONTENT_CLASS} pb-28 pt-24 md:pb-24 md:pt-28`}>
            <Reveal>
              <p className="font-montserrat text-[12px] font-medium uppercase tracking-[0.18em] text-palette-sage-cream/80">
                {programName}
              </p>
              <h1 className="mt-2 font-montserrat text-[clamp(2rem,5vw,2.75rem)] font-semibold leading-[1.05] tracking-tight text-white">
                Comunidad
              </h1>
              <p className={`mt-3 max-w-2xl ${hubBodyMuted}`}>
                El espacio para conectar, practicar en vivo y escribirle a Mateo cuando hace falta.
              </p>
            </Reveal>

            {loading ? (
              <div className="mt-10 h-48 animate-pulse rounded-[1.5rem] bg-white/5" />
            ) : null}

            {error ? <p className="mt-8 text-[15px] text-red-300">{error}</p> : null}

            {!loading && !error && comunidad ? (
              <Reveal delay={0.06} className="mt-10">
                <CourseContentHubCommunity
                  comunidad={comunidad}
                  hideSectionHeading
                />
              </Reveal>
            ) : null}

            {!loading && !error && !comunidad ? (
              <p className={`mt-10 ${hubBodyMuted}`}>
                Todavía no hay información de comunidad para este programa.
              </p>
            ) : null}

            <Reveal delay={0.1} className="mt-10 flex flex-wrap gap-3">
              <Link
                href={slug === CUERPO_AUTONOMO_COURSE_SLUG ? escuelaAprenderPath() : cursoContenidoPath(slug)}
                className={hubPrimaryCta}
              >
                {slug === CUERPO_AUTONOMO_COURSE_SLUG ? 'Ir a formación' : 'Ir a la práctica'}
              </Link>
              <Link href={cursoInicioPath(slug)} className={hubSecondaryCta}>
                {slug === CUERPO_AUTONOMO_COURSE_SLUG ? 'Volver a mi espacio' : 'Volver al inicio'}
              </Link>
            </Reveal>
          </main>
        </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
