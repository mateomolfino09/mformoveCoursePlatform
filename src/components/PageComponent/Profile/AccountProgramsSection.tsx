'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import ProfileMentorshipSection from './ProfileMentorshipSection';
import {
  hubBodyMutedOnLight,
  hubBodyOnLight,
  hubEyebrowOnLight,
  hubMetaOnLight,
  hubMicroLabelOnLight,
  hubSectionTitleOnLight,
} from '../Course/courseHubTypography';

function formatAccountDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Montevideo',
  });
}

export type ProgramCard = {
  productId: string;
  slug: string;
  name: string;
  isCuerpoAutonomo?: boolean;
  fechaCompra?: string | null;
  week?: { phase: string; week: number; total: number; progress: number } | null;
  statusLabel?: string | null;
  nextAssessment?: {
    label: string;
    status: string;
    text: string;
    href: string | null;
    cta: string | null;
  } | null;
  highlights?: string[];
  hrefContenido?: string | null;
  hrefProgreso?: string | null;
  assessmentEnabled?: boolean;
};

export default function AccountProgramsSection({
  programs,
  hasMentorship,
  itemVariants,
}: {
  programs: ProgramCard[];
  hasMentorship: boolean;
  itemVariants: any;
}) {
  const empty = !programs.length && !hasMentorship;
  if (empty) return null;

  return (
    <motion.section variants={itemVariants} className="space-y-5">
      <div>
        <p className={`${hubEyebrowOnLight} mb-2`}>Programas</p>
        <h2 className={hubSectionTitleOnLight}>Mis programas</h2>
      </div>

      <div className="space-y-4">
        {programs.map((program) => (
          <article
            key={program.productId}
            className="rounded-lg border border-palette-stone/20 bg-white/60 p-5 md:p-6"
          >
            <p className={hubMicroLabelOnLight}>
              {program.isCuerpoAutonomo ? 'Programa' : 'Curso'}
            </p>
            <h3 className="mt-1 font-montserrat text-[17px] font-medium tracking-tight text-palette-ink md:text-xl">
              {program.name}
            </h3>

            {program.assessmentEnabled ? (
              <div className="mt-4 space-y-3">
                <p className={hubBodyOnLight}>{program.statusLabel}</p>
                {program.week && program.week.phase !== 'need_initial' ? (
                  <div>
                    <div className="h-1 overflow-hidden rounded-full bg-palette-stone/15">
                      <div
                        className="h-full rounded-full bg-palette-ink/80 transition-all"
                        style={{ width: `${program.week.progress}%` }}
                      />
                    </div>
                    <p className={`mt-1.5 ${hubMetaOnLight}`}>
                      {program.week.phase === 'completed_initial'
                        ? '12 de 12 semanas'
                        : `${program.week.week} de ${program.week.total} semanas`}
                    </p>
                  </div>
                ) : null}

                {program.nextAssessment ? (
                  <div className="border-t border-palette-stone/15 pt-3">
                    <p className={hubMicroLabelOnLight}>
                      Próxima evaluación · {program.nextAssessment.label}
                    </p>
                    <p className={`mt-1 ${hubBodyOnLight}`}>{program.nextAssessment.text}</p>
                    {program.nextAssessment.href && program.nextAssessment.cta ? (
                      <Link
                        href={program.nextAssessment.href}
                        className="mt-2 inline-flex text-[13px] font-medium text-palette-ink underline underline-offset-4"
                      >
                        {program.nextAssessment.cta}
                      </Link>
                    ) : null}
                  </div>
                ) : null}

                {program.highlights && program.highlights.length > 0 ? (
                  <ul className="space-y-1 border-t border-palette-stone/15 pt-3">
                    {program.highlights.map((line) => (
                      <li key={line} className={hubBodyMutedOnLight}>
                        {line}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                  {program.hrefContenido ? (
                    <Link
                      href={program.hrefContenido}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-palette-ink bg-palette-ink px-4 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition hover:border-palette-sage hover:bg-palette-sage hover:text-palette-ink"
                    >
                      Entrar a {program.isCuerpoAutonomo ? 'Cuerpo Autónomo' : 'curso'}
                      <ArrowRightIcon className="h-4 w-4" />
                    </Link>
                  ) : null}
                  {program.hrefProgreso ? (
                    <Link
                      href={program.hrefProgreso}
                      className="inline-flex h-11 flex-1 items-center justify-center rounded-full border-2 border-palette-ink/25 px-4 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-ink transition hover:border-palette-ink"
                    >
                      Ver mi progreso
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className={hubBodyMutedOnLight}>
                  {program.fechaCompra
                    ? `Acceso desde el ${formatAccountDate(program.fechaCompra)}`
                    : 'Acceso activo'}
                </p>
                {program.hrefContenido ? (
                  <Link
                    href={program.hrefContenido}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border-2 border-palette-ink bg-palette-ink px-5 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition hover:border-palette-sage hover:bg-palette-sage hover:text-palette-ink"
                  >
                    Entrar
                    <ArrowRightIcon className="h-4 w-4" />
                  </Link>
                ) : null}
              </div>
            )}
          </article>
        ))}

        {hasMentorship ? (
          <article className="rounded-lg border border-palette-stone/20 bg-white/60 p-5 md:p-6">
            <p className={hubMicroLabelOnLight}>Mentoría</p>
            <ProfileMentorshipSection itemVariants={{}} embedded />
          </article>
        ) : null}
      </div>
    </motion.section>
  );
}
