'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import ProfileMentorshipSection from './ProfileMentorshipSection';
import AssessmentPhotoThumb from '../Course/AssessmentPhotoThumb';
import { escuelaHomePath } from '../../../lib/escuelaPaths';
import {
  hubBodyMutedOnLight,
  hubBodyOnLight,
  hubEyebrowOnLight,
  hubMetaOnLight,
  hubPrimaryCtaOnLight,
  hubSecondaryCtaOnLight,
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
  photos?: { beforeKey: string | null; afterKey: string | null } | null;
  mateoNote?: { mensaje: string; fotoUrl: string } | null;
  hrefContenido?: string | null;
  hrefProgreso?: string | null;
  assessmentEnabled?: boolean;
};

function ProgressBar({ progress }: { progress: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-palette-ink/10">
      <div
        className="h-full rounded-full bg-palette-sage-vivid transition-all"
        style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
      />
    </div>
  );
}

function HeroProgramCard({ program }: { program: ProgramCard }) {
  const showWeek =
    program.week && program.week.phase !== 'need_initial' && program.statusLabel;
  const showHighlights = Boolean(program.highlights?.length);
  const showPhotos = Boolean(program.photos?.beforeKey || program.photos?.afterKey);
  const primaryHref = program.nextAssessment?.href;
  const primaryCta = program.nextAssessment?.cta;
  const primaryIsAction =
    primaryHref &&
    primaryCta &&
    (program.nextAssessment?.status === 'pending' ||
      program.nextAssessment?.status === 'continue' ||
      program.nextAssessment?.status === 'available');

  return (
    <article className="bg-white px-6 py-8 md:px-10 md:py-10">
      <h3 className="font-montserrat text-[18px] font-medium tracking-tight text-palette-ink md:text-[20px]">
        {program.name}
      </h3>

      {showWeek ? (
        <div className="mt-6 space-y-4">
          <p className="font-montserrat text-[clamp(2rem,7vw,2.75rem)] font-medium leading-[1.05] tracking-tight text-palette-ink">
            {program.statusLabel}
          </p>
          {program.week ? <ProgressBar progress={program.week.progress} /> : null}
        </div>
      ) : null}

      {!showWeek && program.nextAssessment?.text ? (
        <p className={`mt-5 ${hubBodyOnLight}`}>{program.nextAssessment.text}</p>
      ) : null}

      {program.mateoNote?.mensaje ? (
        <div className="mt-7 flex items-start gap-3">
          {program.mateoNote.fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={program.mateoNote.fotoUrl}
              alt="Mateo"
              className="mt-0.5 h-10 w-10 shrink-0 rounded-full object-cover"
            />
          ) : null}
          <p className={`${hubBodyOnLight} text-[15px] md:text-[16px]`}>
            {program.mateoNote.mensaje}
          </p>
        </div>
      ) : null}

      {showHighlights ? (
        <div className="mt-8 space-y-4">
          <ul className="space-y-3">
            {program.highlights!.map((line) => (
              <li key={line} className="flex items-start gap-3">
                <CheckIcon className="mt-1 h-5 w-5 shrink-0 text-palette-sage-vivid" aria-hidden />
                <span className="font-montserrat text-[17px] font-medium leading-snug text-palette-ink md:text-[18px]">
                  {line}
                </span>
              </li>
            ))}
          </ul>
          {showPhotos && program.slug ? (
            <div className="grid grid-cols-2 gap-3 pt-2">
              {program.photos?.beforeKey ? (
                <div className="overflow-hidden rounded-md bg-palette-ink/5">
                  <AssessmentPhotoThumb
                    slug={program.slug}
                    photoKey={program.photos.beforeKey}
                    className="!max-h-40 object-cover"
                  />
                  <p className={`px-2 py-1.5 ${hubMetaOnLight}`}>Antes</p>
                </div>
              ) : null}
              {program.photos?.afterKey ? (
                <div className="overflow-hidden rounded-md bg-palette-ink/5">
                  <AssessmentPhotoThumb
                    slug={program.slug}
                    photoKey={program.photos.afterKey}
                    className="!max-h-40 object-cover"
                  />
                  <p className={`px-2 py-1.5 ${hubMetaOnLight}`}>Ahora</p>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {showWeek && program.nextAssessment?.text && program.nextAssessment.status === 'scheduled' ? (
        <p className={`mt-5 ${hubBodyMutedOnLight}`}>{program.nextAssessment.text}</p>
      ) : null}

      {showWeek &&
      program.nextAssessment?.status === 'completed' &&
      program.nextAssessment.text ? (
        <p className={`mt-5 flex items-center gap-2 ${hubBodyMutedOnLight}`}>
          <CheckIcon className="h-5 w-5 text-palette-sage-vivid" aria-hidden />
          {program.nextAssessment.text}
        </p>
      ) : null}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        {primaryIsAction ? (
          <Link href={primaryHref!} className={`${hubPrimaryCtaOnLight} flex-1`}>
            {primaryCta}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        ) : null}
        {program.hrefContenido ? (
          <Link
            href={program.isCuerpoAutonomo ? escuelaHomePath() : program.hrefContenido}
            className={`${primaryIsAction ? hubSecondaryCtaOnLight : hubPrimaryCtaOnLight} flex-1`}
          >
            Entrar a {program.isCuerpoAutonomo ? 'Escuela online' : 'curso'}
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        ) : null}
        {program.hrefProgreso ? (
          <Link href={program.hrefProgreso} className={`${hubSecondaryCtaOnLight} flex-1`}>
            Ver mi progreso
          </Link>
        ) : null}
      </div>
    </article>
  );
}

function CompactProgramCard({ program }: { program: ProgramCard }) {
  return (
    <article className="border-t border-palette-ink/10 py-5 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-montserrat text-[16px] font-medium text-palette-ink">
            {program.name}
          </h3>
          {program.fechaCompra ? (
            <p className={`mt-1 ${hubMetaOnLight}`}>
              Acceso desde el {formatAccountDate(program.fechaCompra)}
            </p>
          ) : null}
        </div>
        {program.hrefContenido ? (
          <Link href={program.hrefContenido} className={`${hubSecondaryCtaOnLight} shrink-0`}>
            Entrar
            <ArrowRightIcon className="h-4 w-4" />
          </Link>
        ) : null}
      </div>
    </article>
  );
}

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

  const hero = programs.find((p) => p.isCuerpoAutonomo && p.assessmentEnabled) || null;
  const rest = programs.filter((p) => p.productId !== hero?.productId);

  return (
    <motion.section variants={itemVariants} className="space-y-6">
      <div>
        <p className={`${hubEyebrowOnLight} mb-2`}>Programas</p>
        <h2 className={hubSectionTitleOnLight}>Mis programas</h2>
      </div>

      <div className="space-y-6">
        {hero ? <HeroProgramCard program={hero} /> : null}

        {rest.length > 0 || hasMentorship ? (
          <div className={hero ? 'space-y-1 pt-2' : 'space-y-1'}>
            {rest.map((program) =>
              program.assessmentEnabled ? (
                <HeroProgramCard key={program.productId} program={program} />
              ) : (
                <CompactProgramCard key={program.productId} program={program} />
              )
            )}
            {hasMentorship ? (
              <div className="border-t border-palette-ink/10 py-5">
                <h3 className="mb-3 font-montserrat text-[16px] font-medium text-palette-ink">
                  Mentoría
                </h3>
                <ProfileMentorshipSection itemVariants={{}} embedded />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.section>
  );
}
