'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { AcademicCapIcon, ArrowRightIcon, SparklesIcon } from '@heroicons/react/24/outline';
import ProfileMentorshipSection from './ProfileMentorshipSection';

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
    <motion.section
      variants={itemVariants}
      className="rounded-2xl border border-palette-stone/25 bg-palette-cream p-5 shadow-[0_4px_24px_rgba(20,20,17,0.06)] md:rounded-3xl md:p-7"
    >
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-xl border border-palette-stone/30 bg-palette-sage/15 p-2.5">
          <AcademicCapIcon className="h-6 w-6 text-palette-sage" />
        </div>
        <h2 className="font-montserrat text-xl font-semibold tracking-tight text-palette-ink md:text-2xl">
          Mis programas
        </h2>
      </div>

      <div className="space-y-4">
          {programs.map((program) => (
            <article
              key={program.productId}
              className="rounded-2xl border border-palette-stone/20 bg-white/80 p-5 md:p-6"
            >
              <p className="font-montserrat text-[11px] uppercase tracking-[0.18em] text-palette-stone">
                {program.isCuerpoAutonomo ? 'Programa' : 'Curso'}
              </p>
              <h3 className="mt-1 font-montserrat text-lg font-semibold tracking-tight text-palette-ink md:text-xl">
                {program.name}
              </h3>

              {program.assessmentEnabled ? (
                <div className="mt-4 space-y-3">
                  <p className="text-[15px] text-palette-ink">{program.statusLabel}</p>
                  {program.week && program.week.phase !== 'need_initial' ? (
                    <div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-palette-stone/15">
                        <div
                          className="h-full rounded-full bg-palette-sage transition-all"
                          style={{ width: `${program.week.progress}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[12px] text-palette-stone">
                        {program.week.phase === 'completed_initial'
                          ? '12 de 12 semanas'
                          : `${program.week.week} de ${program.week.total} semanas`}
                      </p>
                    </div>
                  ) : null}

                  {program.nextAssessment ? (
                    <div className="rounded-xl border border-palette-stone/15 bg-palette-cream/80 px-3.5 py-3">
                      <p className="font-montserrat text-[11px] uppercase tracking-[0.16em] text-palette-stone">
                        Próxima evaluación · {program.nextAssessment.label}
                      </p>
                      <p className="mt-1 text-[14px] text-palette-ink">{program.nextAssessment.text}</p>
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
                    <ul className="space-y-1">
                      {program.highlights.map((line) => (
                        <li key={line} className="text-[13px] text-palette-stone">
                          {line}
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="flex flex-col gap-2 sm:flex-row">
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
                  <p className="text-sm text-palette-stone">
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
            <div className="rounded-2xl border border-palette-stone/20 bg-white/80 p-1">
              <div className="flex items-center gap-2 px-4 pt-4">
                <SparklesIcon className="h-5 w-5 text-palette-sage" />
                <p className="font-montserrat text-[11px] uppercase tracking-[0.18em] text-palette-stone">
                  Mentoría
                </p>
              </div>
              <ProfileMentorshipSection itemVariants={{}} embedded />
            </div>
          ) : null}
      </div>
    </motion.section>
  );
}
