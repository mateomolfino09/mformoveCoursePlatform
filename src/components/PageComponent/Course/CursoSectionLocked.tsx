'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { CURSO_APP_CONTENT_CLASS, cursoAppDisplayName } from '../../../lib/cursoAppNav';
import { cursoLandingPath } from '../../../lib/cursoPaths';
import { escuelaOnlinePath } from '../../../lib/escuelaPaths';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import { capturePostHog } from '../../../lib/analytics/posthogClient';
import { PH } from '../../../lib/analytics/events';
import CursoAppShell from './CursoAppShell';

export type LockedSeccion = 'practica' | 'progreso' | 'comunidad';

const COPY: Record<
  LockedSeccion,
  { title: string; lines: string[]; blurLabel: string }
> = {
  practica: {
    title: 'Práctica',
    lines: [
      'Acá están las clases del proceso, organizadas para que practiques a tu ritmo.',
      'Percibir, Ordenar y Construir: un camino claro, sin adivinanzas.',
      'Cuando te sumás, abrís todo el contenido y podés continuar donde quedaste.',
    ],
    blurLabel: 'Vista previa de las clases',
  },
  progreso: {
    title: 'Mi evolución',
    lines: [
      'Acá ves tu constancia, los minutos practicados y el avance por módulo.',
      'También la evaluación física y cómo vas cambiando a lo largo de las 12 semanas.',
      'Es tu espacio para entender el proceso, sin compararte con nadie.',
    ],
    blurLabel: 'Vista previa de tu progreso',
  },
  comunidad: {
    title: 'Comunidad',
    lines: [
      'Un lugar para encontrarte con el grupo, compartir cómo te fue y resolver dudas.',
      'Los encuentros semanales y el chat del programa viven acá.',
      'No es ruido: es compañía para sostener la práctica.',
    ],
    blurLabel: 'Vista previa de la comunidad',
  },
};

type Props = {
  slug: string;
  seccion: LockedSeccion;
};

export default function CursoSectionLocked({ slug, seccion }: Props) {
  const copy = COPY[seccion];
  const programName = cursoAppDisplayName(slug);
  const landingHref =
    slug === CUERPO_AUTONOMO_COURSE_SLUG ? escuelaOnlinePath() : cursoLandingPath(slug);

  useEffect(() => {
    capturePostHog(PH.lockedSectionViewed, { section: seccion, slug });
  }, [seccion, slug]);

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} theme="dark" hasCourseAccess={false} programName={programName}>
        <div className="min-h-screen bg-palette-ink font-montserrat text-palette-cream">
          <main className={`${CURSO_APP_CONTENT_CLASS} pb-36 pt-24 md:pb-28 md:pt-28`}>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <p className="mb-3 font-montserrat text-[13px] font-semibold uppercase tracking-[0.14em] text-white/50">
                {programName}
              </p>
              <h1 className="font-montserrat text-[clamp(1.85rem,4.5vw,2.5rem)] font-medium leading-tight tracking-tight text-white">
                {copy.title}
              </h1>
              <div className="mt-5 space-y-3">
                {copy.lines.map((line) => (
                  <p key={line} className="text-[16px] leading-relaxed text-white/75">
                    {line}
                  </p>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.06 }}
              className="relative mt-10 overflow-hidden rounded-[1.5rem] border border-white/10"
              aria-hidden
            >
              <div className="aspect-[16/10] bg-gradient-to-br from-[#2a2a24] via-[#1a1a17] to-[#121210]">
                <div className="flex h-full flex-col justify-end gap-3 p-6 blur-[2px] opacity-70">
                  <div className="h-3 w-2/5 rounded-full bg-white/20" />
                  <div className="h-3 w-3/5 rounded-full bg-white/15" />
                  <div className="mt-2 grid grid-cols-3 gap-3">
                    <div className="aspect-video rounded-xl bg-white/10" />
                    <div className="aspect-video rounded-xl bg-white/10" />
                    <div className="aspect-video rounded-xl bg-white/10" />
                  </div>
                </div>
              </div>
              <p className="absolute inset-x-0 bottom-4 text-center text-[12px] text-white/45">
                {copy.blurLabel}
              </p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="mt-8"
            >
              <Link
                href={landingHref}
                onClick={() =>
                  capturePostHog(PH.purchaseCtaClicked, {
                    section: seccion,
                    slug,
                    source: 'locked_section',
                  })
                }
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-palette-sage-cream px-6 text-[14px] font-semibold text-palette-ink transition hover:bg-palette-cream"
              >
                Sumarme a Escuela online
              </Link>
            </motion.div>
          </main>
        </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
