'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { DocumentArrowDownIcon, PlayIcon } from '@heroicons/react/24/solid';
import { CldImage } from 'next-cloudinary';
import Head from 'next/head';
import MainSideBar from '../../MainSidebar/MainSideBar';
import Footer from '../../Footer';
import CursoAppShell from './CursoAppShell';
import { useAppDispatch } from '../../../redux/hooks';
import { toggleScroll } from '../../../redux/features/headerLibrarySlice';
import { CURSO_APP_CONTENT_MAX, CURSO_APP_CONTENT_PAD } from '../../../lib/cursoAppNav';
import {
  cursoBibliotecaPath,
  cursoClasePath,
  cursoRecursoPath,
} from '../../../lib/cursoPaths';
import AssessmentNotice from './AssessmentNotice';
import { cloudinaryAttachmentUrl } from '../../../lib/cloudinaryFiles';
import {
  resolveCloudinaryOrHttpUrl,
  resolveCourseClassThumbnailUrl,
  vimeoThumbnailUrl,
} from '../../../lib/resolveMediaImageUrl';
import { splitAboutDescriptionText } from '../../../lib/cursoAboutDescription';
import type { CursoRecursoAdicional } from '../../../types/cursoLanding';
import CourseContentHubCommunity, {
  type CourseHubComunidad,
} from './CourseContentHubCommunity';
import CourseDarkSectionBackground from './CourseDarkSectionBackground';
import {
  hubBodyMuted,
  hubBodyMutedOnLight,
  hubBlockTitleOnLight,
  hubEyebrow,
  hubEyebrowOnLight,
  hubHeroTitle,
  hubMeta,
  hubMetaOnLight,
  hubMicroLabelOnLight,
  hubSectionTitle,
  hubSectionTitleOnLight,
} from './courseHubTypography';

function extractVimeoId(link: string | null | undefined): string | null {
  if (!link || typeof link !== 'string') return null;
  const trimmed = link.trim();
  const patterns = [
    /vimeo\.com\/(?:video\/)?(\d+)/,
    /player\.vimeo\.com\/video\/(\d+)/,
    /^(\d+)$/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export type CourseHubClass = {
  _id: string;
  name: string;
  description?: string;
  videoThumbnail?: string;
  videoId?: string;
  videoUrl?: string;
  duration?: number;
  level?: number;
  materials?: string[];
  order?: number;
  pdfUrl?: string;
  pdfNombre?: string;
  pdfPublicId?: string;
  pdfResourceType?: string;
};

export type CourseHubModulo = {
  timelineIndex: number;
  titulo: string;
  esencia?: string;
  descripcion?: string;
  imagenPublicId?: string;
  clases: CourseHubClass[];
};

export type CourseContentHubData = {
  slug: string;
  nombre: string;
  invitacionGrupoWhatsapp: string | null;
  comunidad: CourseHubComunidad;
  modulos: CourseHubModulo[];
  recursosAdicionales?: CursoRecursoAdicional[];
  evaluacion?: {
    progresoHref: string;
    notice: {
      href: string;
      title: string;
      detail: string;
      moment: string;
      sequence: number;
    } | null;
  } | null;
  hub: {
    heroVideoId: string;
    heroHeadline: string;
    heroEyebrow: string;
    heroTagline: string;
    aboutDescription: string;
    heroThumbnailPublicId: string;
    practicesCount: number;
    modulosCount: number;
  };
};

function visibleRecurso(recurso: CursoRecursoAdicional) {
  if (recurso.tipo === 'archivo') {
    return Boolean(recurso.archivoUrl || recurso.archivoPublicId);
  }
  return Boolean(recurso.titulo || recurso.videoId || recurso.videoUrl);
}

type Props = {
  data: CourseContentHubData;
};

const contentPadding = CURSO_APP_CONTENT_PAD;
const contentMax = `${CURSO_APP_CONTENT_MAX} mx-auto`;

/** Mismos CTAs que secciones oscuras de la landing (CourseCTA, CoursePlans). */
const btnPrimaryDarkClass =
  'inline-flex items-center justify-center rounded-full bg-palette-cream text-palette-ink border-2 border-palette-cream/80 font-montserrat font-semibold text-xs uppercase tracking-[0.1em] px-4 py-2 md:text-base md:tracking-[0.14em] md:px-8 md:py-3.5 hover:bg-palette-sage-cream hover:border-palette-sage-cream hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 shadow-lg';

export default function CourseContentHubView({ data }: Props) {
  const dispatch = useAppDispatch();
  const [privateToken, setPrivateToken] = useState<string | null>(null);

  const { slug, nombre, modulos, hub } = data;
  const recursos = (data.recursosAdicionales || [])
    .filter(visibleRecurso)
    .slice()
    .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
  const vimeoId = extractVimeoId(hub.heroVideoId);
  const hasVideo = !!vimeoId;
  const heroThumbnail = hub.heroThumbnailPublicId
    ? resolveCloudinaryOrHttpUrl(hub.heroThumbnailPublicId)
    : vimeoThumbnailUrl(vimeoId, 1280);

  useEffect(() => {
    const syncScroll = () => {
      const y =
        window.scrollY ||
        document.documentElement.scrollTop ||
        document.body.scrollTop ||
        0;
      dispatch(toggleScroll(y > 0));
    };
    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncScroll);
      dispatch(toggleScroll(false));
    };
  }, [dispatch]);

  const [vimeoTokenFetched, setVimeoTokenFetched] = useState(!vimeoId);
  useEffect(() => {
    if (!vimeoId) return;
    let cancelled = false;
    fetch('/api/vimeo/getPrivateToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ videoId: vimeoId }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((tokenData) => {
        if (!cancelled) {
          if (tokenData?.privateToken) setPrivateToken(tokenData.privateToken);
          setVimeoTokenFetched(true);
        }
      })
      .catch(() => {
        if (!cancelled) setVimeoTokenFetched(true);
      });
    return () => {
      cancelled = true;
    };
  }, [vimeoId]);

  const vimeoIframeSrc =
    vimeoId && vimeoTokenFetched
      ? `https://player.vimeo.com/video/${vimeoId}?autoplay=1&loop=1&background=1&muted=1&preload=auto${privateToken ? `&h=${privateToken}` : ''}`
      : '';

  const [videoLoaded, setVideoLoaded] = useState(false);

  useEffect(() => {
    setVideoLoaded(false);
  }, [vimeoIframeSrc]);

  const handleVideoLoaded = () => {
    setVideoLoaded(true);
  };

  const firstClass = modulos.flatMap((m) =>
    m.clases.map((c) => ({ clase: c, moduloIndex: m.timelineIndex }))
  )[0];

  const beginPracticeHref = firstClass
    ? cursoClasePath(slug, firstClass.clase._id, firstClass.moduloIndex)
    : '#modulos';

  const aboutLines = splitAboutDescriptionText(hub.aboutDescription);
  const showAboutSection = Boolean(hub.heroHeadline?.trim() || aboutLines.length);

  function CoursePracticeCard({
    clase,
    moduloIndex,
  }: {
    clase: CourseHubClass;
    moduloIndex: number;
  }) {
    const thumb = resolveCourseClassThumbnailUrl({
      videoThumbnail: clase.videoThumbnail,
      videoId: clase.videoId,
      videoUrl: clase.videoUrl,
    });
    const pdfHref =
      clase.pdfUrl?.trim() || clase.pdfPublicId?.trim()
        ? cloudinaryAttachmentUrl({
            url: clase.pdfUrl,
            publicId: clase.pdfPublicId,
            resourceType: clase.pdfResourceType,
            filename: clase.pdfNombre || 'material.pdf',
          })
        : '';
    return (
      <div className="relative aspect-video overflow-hidden rounded-md border border-palette-stone/20 bg-palette-ink transition-colors hover:border-palette-stone/45">
        <Link
          href={cursoClasePath(slug, clase._id, moduloIndex)}
          className="group absolute inset-0 block"
          aria-label={clase.name}
        >
          <div className="absolute inset-0 overflow-hidden">
            {thumb ? (
              <img
                src={thumb}
                alt=""
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-90"
              />
            ) : (
              <div className="absolute inset-0 bg-palette-ink" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          </div>
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-palette-cream/95">
              <PlayIcon className="ml-0.5 h-4 w-4 text-palette-ink" />
            </div>
          </div>
        </Link>
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 p-3 text-left">
          <p className="line-clamp-2 text-[12px] font-medium leading-snug text-palette-cream">
            {clase.name}
          </p>
        </div>
        {pdfHref ? (
          <a
            href={pdfHref}
            target="_blank"
            rel="noopener noreferrer"
            download
            aria-label="Descargar PDF de la clase"
            className="absolute -right-7 top-2.5 z-20 w-24 rotate-45 bg-palette-ink py-[2px] text-center text-[8px] font-semibold uppercase tracking-[0.16em] text-palette-cream shadow-[0_1px_2px_rgba(0,0,0,0.28)] transition-colors hover:bg-palette-ink/90"
          >
            PDF
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="relative isolate min-h-screen overflow-x-hidden font-montserrat">
      <MainSideBar where="membership" flowLayout>
        <CursoAppShell slug={slug} programName={nombre}>
        <div className="relative min-h-screen overflow-x-hidden bg-palette-ink">
        <Head>
          <title>{slug === 'cuerpo-autonomo' ? 'Formación' : 'Contenido'} — {nombre}</title>
          <meta name="description" content={hub.aboutDescription || `Contenido del curso ${nombre}`} />
          <link rel="icon" href="/favicon.ico" />
        </Head>

        <main className="relative">
          <section className="relative flex min-h-[78vh] flex-col justify-end overflow-hidden md:min-h-[85vh]">
            <div className="absolute inset-0 z-0 overflow-hidden bg-palette-ink">
              <div className="absolute inset-0 flex items-center justify-center">
                {vimeoIframeSrc ? (
                  <iframe
                    src={vimeoIframeSrc}
                    onLoad={handleVideoLoaded}
                    className="pointer-events-none absolute left-1/2 top-1/2 min-h-[100vh] min-w-[177.78vh] h-[56.25vw] w-[100vw] -translate-x-1/2 -translate-y-1/2"
                    style={{ width: '100vw', height: '56.25vw', minWidth: '177.78vh' }}
                    frameBorder="0"
                    allow="autoplay; fullscreen; picture-in-picture"
                    title=""
                    aria-hidden
                  />
                ) : null}
              </div>
              {!hasVideo && heroThumbnail ? (
                <div
                  className="absolute inset-0 h-full w-full bg-cover"
                  style={{ backgroundImage: `url(${heroThumbnail})`, backgroundPosition: 'center center' }}
                  aria-hidden
                />
              ) : null}
              <div className="absolute inset-0 z-[5] bg-black/40" aria-hidden />
              <div
                className="absolute inset-0 z-10"
                style={{
                  background:
                    'linear-gradient(to bottom, transparent 0%, transparent 28%, rgba(20,20,17,0.25) 52%, rgba(20,20,17,0.75) 78%, rgb(20,20,17) 100%)',
                }}
                aria-hidden
              />
              {hasVideo && !videoLoaded && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-palette-ink/80" aria-hidden>
                  <div className="h-8 w-8 animate-spin rounded-full border border-palette-cream/25 border-t-palette-cream" />
                </div>
              )}
            </div>

            <div className={`relative z-20 ${contentPadding} pb-10 pt-28 md:pb-14 md:pt-32`}>
              <div className={contentMax}>
                <p className={`${hubEyebrow} mb-3`}>{hub.heroEyebrow || nombre}</p>

                <h1 className={`${hubHeroTitle} mb-4 max-w-2xl`}>{hub.heroTagline}</h1>

                {showAboutSection && hub.heroHeadline?.trim() ? (
                  <p className={`${hubBodyMuted} mb-5 max-w-xl`}>{hub.heroHeadline}</p>
                ) : null}

                <div className="mb-5 flex flex-wrap items-center gap-3 md:mb-6 md:gap-4">
                  <Link href={beginPracticeHref} className={btnPrimaryDarkClass}>
                    Comenzar práctica
                  </Link>
                  <Link href={cursoBibliotecaPath(slug)} className={btnPrimaryDarkClass}>
                    Biblioteca
                  </Link>
                  {data.evaluacion?.progresoHref ? (
                    <Link href={data.evaluacion.progresoHref} className={btnPrimaryDarkClass}>
                      Mi evolución
                    </Link>
                  ) : null}
                </div>

                <p className={hubBodyMuted}>
                  {hub.practicesCount} práctica{hub.practicesCount !== 1 ? 's' : ''} ·{' '}
                  {hub.modulosCount} módulo{hub.modulosCount !== 1 ? 's' : ''}
                </p>
              </div>
            </div>
          </section>

          <AssessmentNotice slug={slug} notice={data.evaluacion?.notice || null} />

          <section className="relative border-t border-palette-ink/5 bg-palette-cream py-12 text-palette-ink md:py-16">
            <div className={contentPadding}>
              <div className={contentMax}>
                <div className="mb-8 max-w-xl md:mb-10">
                  <p className={`${hubEyebrowOnLight} mb-2`}>Recorrido</p>
                  <h2 id="modulos" className={hubSectionTitleOnLight}>
                    Módulos y prácticas
                  </h2>
                  <p className={`mt-2 ${hubBodyMutedOnLight}`}>
                    Avanzá en orden o volvé al módulo que tu cuerpo necesita hoy.
                  </p>
                </div>

                <div className="space-y-4 md:space-y-5">
                  {modulos.map((modulo, index) => {
                    const sortedClases = [...modulo.clases].sort(
                      (a, b) => (a.order ?? 0) - (b.order ?? 0)
                    );
                    const pieceNumber = String(index + 1).padStart(2, '0');

                    return (
                      <motion.section
                        key={modulo.timelineIndex}
                        initial={{ opacity: 0, y: 12 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.2) }}
                      >
                        <article className="rounded-lg border border-palette-stone/20 bg-white/60">
                          <div className="border-b border-palette-stone/15 px-4 py-4 md:px-5 md:py-5">
                            <div className="flex items-start gap-3">
                              {modulo.imagenPublicId ? (
                                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-palette-stone/10 md:h-20 md:w-20">
                                  <CldImage
                                    src={modulo.imagenPublicId}
                                    alt={modulo.titulo || 'Módulo'}
                                    fill
                                    className="object-cover"
                                    sizes="80px"
                                  />
                                </div>
                              ) : null}
                              <span className={`${hubMicroLabelOnLight} mt-0.5`}>{pieceNumber}</span>
                              <div className="min-w-0 flex-1">
                                <h3 className={hubBlockTitleOnLight}>
                                  {modulo.titulo || `Módulo ${modulo.timelineIndex + 1}`}
                                </h3>
                                {modulo.esencia?.trim() ? (
                                  <p className={`mt-1.5 ${hubBodyMutedOnLight}`}>{modulo.esencia}</p>
                                ) : modulo.descripcion ? (
                                  <p className={`mt-1.5 ${hubBodyMutedOnLight}`}>{modulo.descripcion}</p>
                                ) : null}
                                <p className={`mt-2 ${hubMetaOnLight}`}>
                                  {sortedClases.length} clase
                                  {sortedClases.length !== 1 ? 's' : ''}
                                </p>
                              </div>
                            </div>
                          </div>

                          {sortedClases.length > 0 ? (
                            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 md:gap-4 md:p-5 lg:grid-cols-3">
                              {sortedClases.map((clase) => (
                                <CoursePracticeCard
                                  key={clase._id}
                                  clase={clase}
                                  moduloIndex={modulo.timelineIndex}
                                />
                              ))}
                            </div>
                          ) : (
                            <p className={`px-4 py-5 ${hubBodyMutedOnLight} md:px-5`}>
                              Todavía no hay clases en este módulo.
                            </p>
                          )}
                        </article>
                      </motion.section>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {recursos.length > 0 ? (
            <section
              id="recursos"
              className="relative scroll-mt-24 border-t border-white/10 bg-palette-ink py-12 text-palette-cream md:py-16"
            >
              <div
                className="pointer-events-none absolute inset-0 overflow-hidden"
                aria-hidden
              >
                <div className="absolute -right-20 top-10 h-72 w-72 rounded-full bg-palette-sage-cream/[0.08] blur-[90px]" />
              </div>
              <div className={`relative ${contentPadding}`}>
                <div className={contentMax}>
                  <p className={hubEyebrow}>{slug === 'cuerpo-autonomo' ? 'Formación' : 'Práctica'}</p>
                  <h2 className={`mt-2 ${hubSectionTitle}`}>Recursos adicionales</h2>
                  <p className={`mt-3 max-w-2xl ${hubBodyMuted}`}>
                    Materiales y piezas extra para acompañar tu camino, fuera de los módulos.
                  </p>

                  <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 md:gap-5">
                    {recursos.map((recurso) => {
                      if (recurso.tipo === 'archivo') {
                        const href = cloudinaryAttachmentUrl({
                          url: recurso.archivoUrl,
                          publicId: recurso.archivoPublicId,
                          resourceType: recurso.archivoResourceType,
                          filename:
                            recurso.archivoNombre || recurso.titulo || 'archivo',
                        });
                        return (
                          <li key={recurso.recursoId}>
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              download
                              className="group flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-white/[0.04] transition hover:border-palette-sage-cream/40 hover:bg-white/[0.06]"
                            >
                              <div className="flex aspect-[16/10] items-center justify-center bg-palette-sage-cream/10 text-palette-sage-cream">
                                <DocumentArrowDownIcon className="h-9 w-9 transition group-hover:scale-105" />
                              </div>
                              <div className="flex flex-1 flex-col px-4 py-4 md:px-5">
                                <p className="font-montserrat text-[15px] font-medium leading-snug text-white">
                                  {recurso.titulo ||
                                    recurso.archivoNombre ||
                                    'Archivo'}
                                </p>
                                {recurso.descripcion ? (
                                  <p className={`mt-1.5 line-clamp-2 ${hubMeta}`}>
                                    {recurso.descripcion}
                                  </p>
                                ) : null}
                                <span className="mt-3 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-sage-cream">
                                  Descargar
                                </span>
                              </div>
                            </a>
                          </li>
                        );
                      }

                      const thumb = recurso.videoThumbnail
                        ? resolveCloudinaryOrHttpUrl(recurso.videoThumbnail)
                        : '';
                      const minutes =
                        recurso.duration > 0
                          ? Math.round(recurso.duration / 60)
                          : 0;

                      return (
                        <li key={recurso.recursoId}>
                          <Link
                            href={cursoRecursoPath(slug, recurso.recursoId)}
                            className="group flex h-full flex-col overflow-hidden rounded-[1.35rem] border border-white/[0.08] bg-white/[0.04] transition hover:border-palette-sage-cream/40 hover:bg-white/[0.06]"
                          >
                            <div className="relative aspect-[16/10] overflow-hidden bg-black/40">
                              {thumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thumb}
                                  alt=""
                                  className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-palette-sage-cream">
                                  <PlayIcon className="h-9 w-9" />
                                </div>
                              )}
                              <span className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-palette-sage-cream text-palette-ink shadow-[0_0_24px_-6px_rgba(232,233,212,0.7)]">
                                <PlayIcon className="h-5 w-5" />
                              </span>
                            </div>
                            <div className="flex flex-1 flex-col px-4 py-4 md:px-5">
                              <p className="font-montserrat text-[15px] font-medium leading-snug text-white">
                                {recurso.titulo || 'Recurso'}
                              </p>
                              {recurso.descripcion ? (
                                <p className={`mt-1.5 line-clamp-2 ${hubMeta}`}>
                                  {recurso.descripcion}
                                </p>
                              ) : null}
                              <p className={`mt-3 ${hubMeta}`}>
                                {minutes > 0 ? `${minutes} min · ` : ''}
                                Video
                              </p>
                            </div>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </section>
          ) : null}
        </main>

        <section className="w-full">
          <Footer />
        </section>
        </div>
        </CursoAppShell>
      </MainSideBar>
    </div>
  );
}
