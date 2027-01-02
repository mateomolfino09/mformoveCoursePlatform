'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import MainSideBar from '../../MainSidebar/MainSideBar';
import MoveCrewVideoPlayer, {
  type MoveCrewVideoPlayerHandle,
} from '../ClassPage/MoveCrewVideoPlayer';
import CourseDarkSectionBackground from '../Course/CourseDarkSectionBackground';
import EscuelaClasesCerradasDialog from './EscuelaClasesCerradasDialog';
import { landingEyebrowDark } from '../../../constants/landingSectionDesign';
import { hubSecondaryCta } from '../Course/courseHubTypography';
import { categoriaLabel } from '../../../constants/escuelaNavCopy';
import {
  escuelaEntrenarClasePath,
  escuelaEntrenarPath,
} from '../../../lib/escuelaPaths';

function extractVimeoId(link: string | null | undefined): string | null {
  if (!link || typeof link !== 'string') return null;
  const trimmed = link.trim();
  const patterns = [/vimeo\.com\/(?:video\/)?(\d+)/, /player\.vimeo\.com\/video\/(\d+)/, /^(\d+)$/];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

function isDirectVideoUrl(url: string | null | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  try {
    const path = new URL(url, 'https://example.com').pathname.toLowerCase();
    return /\.(mp4|webm|ogg|mov)(\?|$)/i.test(path);
  } catch {
    return false;
  }
}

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
  bloqueada?: boolean;
};

type Periodo = {
  id: string;
  titulo: string;
  semanaDesde: number;
  semanaHasta: number;
  actual: boolean;
  bloqueado?: boolean;
  clases: Clase[];
};

type Payload = {
  preview: boolean;
  periodos: Periodo[];
  clasesCerradas?: boolean;
  mensajeCierre?: string;
};

const INTRO_COUNTDOWN_SEC = 7;
const INTRO_MORE_TIME_SEC = 30;

function claseNombre(clase: Clase) {
  return categoriaLabel(clase.categoria, clase.codigo) || clase.titulo || 'Clase';
}

function formatDate(value?: string | null) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function EscuelaEntrenarClassPractice({ classId }: { classId: string }) {
  const searchParams = useSearchParams();
  const preview = searchParams.get('preview') === '1';
  const query = preview ? '?preview=1' : '';
  const backHref = `${escuelaEntrenarPath()}${preview ? '?preview=1' : ''}`;
  const backLabelLong = 'Volver a Entrenar';

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [videoAreaHover, setVideoAreaHover] = useState(false);
  const [introDismissed, setIntroDismissed] = useState(false);
  const [videoEnded, setVideoEnded] = useState(false);
  const [countdown, setCountdown] = useState(INTRO_COUNTDOWN_SEC);
  const [videoCurrentTime, setVideoCurrentTime] = useState(0);
  const [videoPlayingSource, setVideoPlayingSource] = useState<'desktop' | 'mobile' | null>(null);
  const [markingDone, setMarkingDone] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);

  const desktopPlayerRef = useRef<MoveCrewVideoPlayerHandle>(null);
  const mobilePlayerRef = useRef<MoveCrewVideoPlayerHandle>(null);
  const desktopVideoRef = useRef<HTMLVideoElement>(null);
  const mobileVideoRef = useRef<HTMLVideoElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/escuela/entrenar${query}`, {
      credentials: 'include',
      cache: 'no-store',
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'No se pudo abrir la clase');
    setData(json as Payload);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    load()
      .catch((err) => {
        if (!cancelled) {
          setData(null);
          setError(err instanceof Error ? err.message : 'Error');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflowX;
    const prevBody = body.style.overflowX;
    const prevHtmlBg = html.style.backgroundColor;
    const prevBodyBg = body.style.backgroundColor;
    html.style.overflowX = 'clip';
    body.style.overflowX = 'clip';
    html.style.backgroundColor = '#141411';
    body.style.backgroundColor = '#141411';
    return () => {
      html.style.overflowX = prevHtml;
      body.style.overflowX = prevBody;
      html.style.backgroundColor = prevHtmlBg;
      body.style.backgroundColor = prevBodyBg;
    };
  }, []);

  useEffect(() => {
    setIntroDismissed(false);
    setVideoEnded(false);
    setCountdown(INTRO_COUNTDOWN_SEC);
    setVideoCurrentTime(0);
    setVideoPlayingSource(null);
    setSidebarOpen(false);
  }, [classId]);

  const selected = useMemo(() => {
    if (!data) return null;
    for (const block of data.periodos) {
      const clase = block.clases.find((item) => item.id === classId);
      if (clase) return { block, clase };
    }
    return null;
  }, [data, classId]);

  const classLocked = Boolean(data?.clasesCerradas || selected?.clase.bloqueada);

  const allClasses = useMemo(() => {
    if (!data) return [] as Array<Clase & { periodoTitulo: string }>;
    return data.periodos.flatMap((block) =>
      block.clases.map((clase) => ({ ...clase, periodoTitulo: block.titulo }))
    );
  }, [data]);

  const currentIndex = allClasses.findIndex((clase) => clase.id === classId);
  const previousClass = currentIndex > 0 ? allClasses[currentIndex - 1] : null;
  const nextClass =
    currentIndex >= 0 && currentIndex < allClasses.length - 1
      ? allClasses[currentIndex + 1]
      : null;

  const practice = classLocked ? null : selected?.clase || null;

  useEffect(() => {
    if (!loading && (classLocked || data?.clasesCerradas)) setLockOpen(true);
  }, [loading, classLocked, data?.clasesCerradas]);
  const vimeoId = practice?.videoId
    ? String(practice.videoId).trim()
    : extractVimeoId(practice?.videoUrl);
  const directVideoUrl =
    practice?.videoUrl && isDirectVideoUrl(practice.videoUrl) ? practice.videoUrl : null;

  useEffect(() => {
    if (introDismissed || !practice) return;
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => (c <= 0 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [introDismissed, practice, countdown]);

  const handlePlayingChangeDesktop = useCallback((playing: boolean) => {
    if (!playing) setSidebarOpen(true);
    if (playing) {
      setSidebarOpen(false);
      setVideoPlayingSource('desktop');
      mobilePlayerRef.current?.pause();
    } else {
      setVideoPlayingSource(null);
    }
  }, []);

  const handlePlayingChangeMobile = useCallback((playing: boolean) => {
    if (!playing) setSidebarOpen(true);
    if (playing) {
      setSidebarOpen(false);
      setVideoPlayingSource('mobile');
      desktopPlayerRef.current?.pause();
    } else {
      setVideoPlayingSource(null);
    }
  }, []);

  const handleTimeUpdate = useCallback((seconds: number) => {
    setVideoCurrentTime(seconds);
  }, []);

  const marcarRealizada = useCallback(async () => {
    if (!practice || markingDone) return;
    setMarkingDone(true);
    try {
      const res = await fetch(`/api/escuela/entrenar${query}`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claseId: practice.id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo registrar');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setMarkingDone(false);
    }
  }, [practice, markingDone, query, load]);

  const handleEnded = useCallback(() => {
    setVideoEnded(true);
    if (practice && practice.realizadas === 0) {
      void marcarRealizada();
    }
  }, [practice, marcarRealizada]);

  const startVideo = useCallback(() => {
    setIntroDismissed(true);
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    const play = () => {
      if (vimeoId) {
        if (isDesktop) desktopPlayerRef.current?.play();
        else mobilePlayerRef.current?.play();
      } else if (directVideoUrl) {
        if (isDesktop) desktopVideoRef.current?.play();
        else mobileVideoRef.current?.play();
      }
    };
    requestAnimationFrame(() => setTimeout(play, 50));
  }, [vimeoId, directVideoUrl]);

  useEffect(() => {
    if (countdown !== 0 || introDismissed || !practice) return;
    startVideo();
  }, [countdown, introDismissed, practice, startVideo]);

  const classHref = (id: string) => escuelaEntrenarClasePath(id, preview);

  const navPrevClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-full border border-palette-cream/45 bg-transparent px-4 py-2.5 font-montserrat text-[11px] font-semibold uppercase tracking-[0.14em] text-palette-cream transition-colors hover:border-palette-cream hover:bg-palette-cream/10';
  const navNextClass =
    'inline-flex w-full items-center justify-center gap-2 rounded-full border border-palette-cream/80 bg-palette-cream px-4 py-2.5 font-montserrat text-[11px] font-semibold uppercase tracking-[0.14em] text-palette-ink transition-colors hover:border-white hover:bg-white';

  const classDetails = practice?.descripcion ? (
    <section>
      <h3 className={`${landingEyebrowDark} mb-2`}>Sobre esta clase</h3>
      <p className="text-[14px] font-normal leading-[1.68] text-palette-cream/85 whitespace-pre-line">
        {practice.descripcion}
      </p>
    </section>
  ) : null;

  const sidebarClassList = (
    <div className="space-y-6">
      {(data?.periodos || []).map((block) => {
        if (block.clases.length === 0) return null;
        return (
          <section key={block.id}>
            <h2 className={`${landingEyebrowDark} mb-3 px-1`}>{block.titulo}</h2>
            <ul className="space-y-0.5 border-t border-white/10">
              {block.clases.map((clase, idx) => {
                const isActive = clase.id === classId;
                return (
                  <li key={clase.id} className="border-b border-white/10">
                    <Link
                      href={classHref(clase.id)}
                      onClick={() => setSidebarOpen(false)}
                      className={`group flex items-center gap-3 px-2 py-3 text-[13px] leading-snug transition-colors ${
                        isActive
                          ? 'text-palette-cream font-semibold'
                          : 'text-palette-cream/70 font-normal hover:text-palette-cream'
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-montserrat text-[11px] font-semibold tabular-nums ${
                          isActive
                            ? 'border-palette-sage-cream/70 bg-palette-ink text-palette-cream shadow-[0_0_0_3px_rgba(223,224,195,0.1)]'
                            : 'border-palette-cream/25 text-palette-cream/50 group-hover:border-palette-cream/45 group-hover:text-palette-cream/80'
                        }`}
                      >
                        {(idx + 1).toString().padStart(2, '0')}
                      </span>
                      <span className="min-w-0 flex-1 truncate tracking-tight">
                        {claseNombre(clase)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );

  const markButton = practice ? (
    <button
      type="button"
      onClick={() => void marcarRealizada()}
      disabled={markingDone}
      className="mt-4 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-palette-cream/35 px-4 py-2.5 text-[13px] font-semibold text-palette-cream transition hover:border-palette-cream/60 hover:bg-palette-cream/10 disabled:cursor-default disabled:opacity-60"
    >
      <CheckCircleIcon className="h-5 w-5 shrink-0" aria-hidden />
      {markingDone
        ? 'Guardando…'
        : practice.realizadas > 0
          ? 'Registrar otra vez'
          : 'Marcar como realizada'}
    </button>
  ) : null;

  if (loading) {
    return (
      <MainSideBar where="membership" skipAppNav className="bg-palette-ink">
        <div className="min-h-screen bg-palette-ink flex items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-palette-cream/30 border-t-palette-cream" />
        </div>
      </MainSideBar>
    );
  }

  if (!practice) {
    return (
      <MainSideBar where="membership" skipAppNav className="bg-palette-ink">
        <div className="min-h-screen bg-palette-ink text-palette-cream flex flex-col items-center justify-center gap-4 px-6">
          <p>{error || data?.mensajeCierre || 'Las clases se abren cuando empieza tu formación.'}</p>
          <Link href={backHref} className={hubSecondaryCta}>
            <ArrowLeftIcon className="w-4 h-4" />
            {backLabelLong}
          </Link>
        </div>
        <EscuelaClasesCerradasDialog
          open={lockOpen && Boolean(data?.clasesCerradas || classLocked)}
          message={data?.mensajeCierre || 'Las clases se abren cuando empieza tu formación.'}
          onClose={() => setLockOpen(false)}
        />
      </MainSideBar>
    );
  }

  return (
    <MainSideBar where="membership" skipAppNav sidebarOpen={sidebarOpen} className="bg-palette-ink">
      <div
        className="flex flex-col min-h-screen bg-palette-ink text-palette-cream font-montserrat overflow-x-clip max-w-[100vw] min-w-0 w-full"
        style={{ overflowX: 'clip' }}
      >
        <section className="relative w-full max-w-full md:h-screen md:min-h-[100vh] bg-palette-ink overflow-hidden overflow-x-clip shrink-0">
          {!introDismissed && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-palette-ink/70 md:bg-palette-ink/80 md:backdrop-blur-sm"
              role="dialog"
              aria-label="Preparación de la clase"
            >
              <div
                className="relative isolate w-full overflow-hidden rounded-none border-0 border-white/10 bg-palette-ink shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7),0_0_40px_-12px_rgba(232,233,212,0.16)] md:max-w-md md:rounded-3xl md:border"
                onClick={(e) => e.stopPropagation()}
              >
                <CourseDarkSectionBackground />
                <div className="relative z-20 flex flex-col items-center gap-7 p-6 pt-16 md:gap-8 md:px-9 md:pb-9 md:pt-12 max-w-md mx-auto w-full text-center">
                  {practice.duracionMinutos > 0 && (
                    <p className={`${landingEyebrowDark} !text-palette-cream/55`}>
                      {practice.duracionMinutos} min
                    </p>
                  )}

                  <div className="flex flex-col items-center py-3 md:py-4 border-y border-white/10 w-full">
                    <span className={`${landingEyebrowDark} !text-palette-cream/55`}>Empieza en</span>
                    <span className="font-montserrat mt-2 text-3xl md:text-4xl font-semibold tabular-nums tracking-tight text-palette-cream">
                      {countdown > 0 ? countdown : '¡Listo!'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 w-full sm:flex-row sm:justify-center">
                    <button
                      type="button"
                      onClick={startVideo}
                      className="group inline-flex items-center justify-center gap-1.5 rounded-full border border-palette-cream/80 bg-palette-cream px-4 py-1.5 font-montserrat text-[11px] font-semibold uppercase tracking-[0.16em] text-palette-ink transition-all duration-200 hover:border-white hover:bg-white sm:min-w-[7rem]"
                    >
                      <span>Empezar</span>
                      <span className="text-palette-ink/70 transition-transform duration-200 group-hover:translate-x-0.5">
                        →
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCountdown(INTRO_MORE_TIME_SEC)}
                      className="inline-flex items-center justify-center rounded-full border border-palette-cream/45 bg-transparent px-4 py-1.5 font-montserrat text-[11px] font-semibold uppercase tracking-[0.16em] text-palette-cream transition-all duration-200 hover:border-palette-cream hover:bg-palette-cream/10"
                    >
                      Necesito más tiempo
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {videoEnded && (
            <div className="fixed inset-0 z-[61] flex items-center justify-center p-4 bg-black/50 md:bg-black/70 md:backdrop-blur-sm">
              <div className="relative w-full md:max-w-md rounded-none md:rounded-3xl border-0 md:border md:border-palette-sage-cream/20 bg-palette-ink md:shadow-2xl p-6 md:p-8 text-center">
                <button
                  type="button"
                  onClick={() => setVideoEnded(false)}
                  className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-palette-sage-cream hover:bg-palette-sage-cream/20"
                  aria-label="Cerrar"
                >
                  <XMarkIcon className="w-5 h-5" />
                </button>
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-palette-sage-cream/20 text-palette-sage-cream mb-4">
                  <CheckCircleIcon className="w-9 h-9" strokeWidth={2} />
                </div>
                <h2 className="font-montserrat text-xl font-semibold text-white mb-2">Clase completada</h2>
                {nextClass ? (
                  <>
                    <p className="text-palette-cream/80 text-sm mb-4">
                      Siguiente: <span className="font-medium">{claseNombre(nextClass)}</span>
                    </p>
                    <Link
                      href={classHref(nextClass.id)}
                      onClick={() => setVideoEnded(false)}
                      className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-palette-sage-cream text-palette-ink font-medium py-3 px-4 hover:bg-palette-sage-cream/90"
                    >
                      Siguiente: {claseNombre(nextClass)}
                      <ChevronRightIcon className="w-5 h-5" />
                    </Link>
                  </>
                ) : (
                  <Link
                    href={backHref}
                    onClick={() => setVideoEnded(false)}
                    className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-palette-sage-cream text-palette-ink font-medium py-3 px-4 hover:bg-palette-sage-cream/90"
                  >
                    {backLabelLong}
                    <ArrowLeftIcon className="w-5 h-5" />
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="block md:hidden w-full aspect-video bg-palette-ink">
            {vimeoId ? (
              <MoveCrewVideoPlayer
                ref={mobilePlayerRef}
                videoId={vimeoId}
                className="w-full h-full !ring-0 !shadow-none"
                userStartsPlayback
                onEnded={handleEnded}
                syncTime={videoCurrentTime}
                isActiveSource={videoPlayingSource === 'mobile'}
                onTimeUpdate={handleTimeUpdate}
                onPlayingChange={handlePlayingChangeMobile}
              />
            ) : directVideoUrl ? (
              <video
                ref={mobileVideoRef}
                src={directVideoUrl}
                controls
                className="w-full h-full object-contain bg-palette-ink"
                poster={practice.videoThumbnail || undefined}
                playsInline
                onPlay={() => handlePlayingChangeMobile(true)}
                onPause={() => handlePlayingChangeMobile(false)}
                onTimeUpdate={(e) =>
                  handleTimeUpdate((e.target as HTMLVideoElement).currentTime)
                }
                onEnded={handleEnded}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-palette-sage-cream gap-4">
                <PlayIcon className="w-16 h-16 opacity-50" />
                <p>No hay video disponible.</p>
              </div>
            )}
          </div>

          <div
            className={`hidden md:block absolute top-0 bottom-0 right-0 h-full overflow-hidden bg-palette-ink transition-[left] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              sidebarOpen ? 'left-96' : 'left-0'
            }`}
            onMouseEnter={() => setVideoAreaHover(true)}
            onMouseLeave={() => setVideoAreaHover(false)}
          >
            <div className="absolute inset-0 w-full h-full overflow-hidden bg-palette-ink">
              {vimeoId ? (
                <MoveCrewVideoPlayer
                  ref={desktopPlayerRef}
                  videoId={vimeoId}
                  className="!aspect-auto absolute inset-0 w-full h-full min-w-full min-h-full !ring-0 !shadow-none"
                  userStartsPlayback
                  onPlayingChange={handlePlayingChangeDesktop}
                  showControlsFromParent={videoAreaHover}
                  onEnded={handleEnded}
                  syncTime={videoCurrentTime}
                  isActiveSource={videoPlayingSource === 'desktop'}
                  onTimeUpdate={handleTimeUpdate}
                />
              ) : directVideoUrl ? (
                <video
                  ref={desktopVideoRef}
                  src={directVideoUrl}
                  controls
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  poster={practice.videoThumbnail || undefined}
                  playsInline
                  onPlay={() => handlePlayingChangeDesktop(true)}
                  onPause={() => handlePlayingChangeDesktop(false)}
                  onTimeUpdate={(e) =>
                    handleTimeUpdate((e.target as HTMLVideoElement).currentTime)
                  }
                  onEnded={handleEnded}
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-palette-sage-cream gap-4">
                  <PlayIcon className="w-16 h-16 opacity-50" />
                  <p>No hay video disponible.</p>
                </div>
              )}
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className={`hidden md:flex fixed left-0 top-1/2 -translate-y-1/2 z-30 h-14 w-10 items-center justify-center rounded-r-xl bg-palette-ink/95 text-palette-cream shadow-lg border border-l-0 border-white/15 hover:bg-palette-ink hover:w-12 transition-all duration-500 ${
            sidebarOpen ? 'opacity-0 pointer-events-none -translate-x-4' : 'opacity-100 translate-x-0'
          }`}
          aria-label="Abrir menú de clases"
        >
          <ChevronRightIcon className="w-6 h-6 shrink-0" />
        </button>

        <div
          className={`hidden md:flex fixed inset-y-0 left-0 z-40 w-96 max-w-[90vw] flex-col bg-palette-ink border-r border-white/10 shadow-xl overflow-hidden pt-20 font-montserrat transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-palette-cream/30 text-palette-cream transition-colors hover:border-palette-cream/60 hover:bg-palette-cream/10"
              aria-label="Cerrar menú"
            >
              <ChevronLeftIcon className="w-5 h-5 shrink-0" strokeWidth={2.5} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-6 flex flex-col gap-7">
            <section>
              <p className={`${landingEyebrowDark} mb-2`}>
                {selected?.block.titulo || 'Entrenar'}
                {practice.prueba ? ' · Prueba' : ''}
              </p>
              <h1 className="font-montserrat text-[1.35rem] font-bold leading-[1.15] tracking-tight text-palette-cream">
                {claseNombre(practice)}
              </h1>
              {practice.titulo && practice.titulo !== claseNombre(practice) ? (
                <p className="mt-2 text-[13px] text-palette-cream/55">{practice.titulo}</p>
              ) : null}
              {markButton}
              {practice.duracionMinutos > 0 && (
                <p className="mt-2 text-[13px] text-palette-cream/55">
                  {practice.duracionMinutos} min
                </p>
              )}
              {practice.realizadas > 0 ? (
                <p className="mt-2 text-[13px] leading-relaxed text-palette-cream/80">
                  Realizada {practice.realizadas}{' '}
                  {practice.realizadas === 1 ? 'vez' : 'veces'}
                  {practice.ultima ? ` · última el ${formatDate(practice.ultima)}` : ''}
                </p>
              ) : null}
              {error ? <p className="mt-2 text-[13px] text-red-300">{error}</p> : null}
            </section>
            {classDetails}
            <section>
              <h2 className={`${landingEyebrowDark} mb-4`}>Clases de Entrenar</h2>
              {sidebarClassList}
            </section>
            {previousClass && (
              <section className="mt-auto pt-5 border-t border-white/10">
                <Link
                  href={classHref(previousClass.id)}
                  onClick={() => setSidebarOpen(false)}
                  className={navPrevClass}
                >
                  <ChevronLeftIcon className="w-4 h-4 shrink-0" />
                  <span className="truncate normal-case tracking-normal font-medium">
                    Anterior: {claseNombre(previousClass)}
                  </span>
                </Link>
              </section>
            )}
            {nextClass && (
              <section className={previousClass ? 'pt-2.5' : 'mt-auto pt-5 border-t border-white/10'}>
                <Link
                  href={classHref(nextClass.id)}
                  onClick={() => setSidebarOpen(false)}
                  className={navNextClass}
                >
                  <span className="truncate normal-case tracking-normal font-medium">
                    Siguiente: {claseNombre(nextClass)}
                  </span>
                  <ChevronRightIcon className="w-4 h-4 shrink-0" />
                </Link>
              </section>
            )}
          </div>
        </div>

        <div className="md:hidden mx-auto w-full max-w-7xl px-3 sm:px-4 py-8 flex flex-col gap-7 font-montserrat">
          <Link href={backHref} className={`${hubSecondaryCta} w-fit`}>
            <ArrowLeftIcon className="h-4 w-4 shrink-0" />
            {backLabelLong}
          </Link>
          <section>
            <p className={`${landingEyebrowDark} mb-2`}>
              {selected?.block.titulo || 'Entrenar'}
              {practice.prueba ? ' · Prueba' : ''}
            </p>
            <h1 className="font-montserrat text-[1.45rem] font-bold leading-[1.15] tracking-tight text-palette-cream">
              {claseNombre(practice)}
            </h1>
            {practice.duracionMinutos > 0 && (
              <p className="mt-2 text-[13px] text-palette-cream/55">
                {practice.duracionMinutos} min
              </p>
            )}
            {markButton}
            {practice.realizadas > 0 ? (
              <p className="mt-2 text-[13px] leading-relaxed text-palette-cream/80">
                Realizada {practice.realizadas}{' '}
                {practice.realizadas === 1 ? 'vez' : 'veces'}
                {practice.ultima ? ` · última el ${formatDate(practice.ultima)}` : ''}
              </p>
            ) : null}
            {error ? <p className="mt-2 text-[13px] text-red-300">{error}</p> : null}
          </section>
          {classDetails}
          <section>
            <h2 className={`${landingEyebrowDark} mb-4`}>Clases de Entrenar</h2>
            {sidebarClassList}
          </section>
          {previousClass && (
            <Link href={classHref(previousClass.id)} className={navPrevClass}>
              <ChevronLeftIcon className="w-4 h-4 shrink-0" />
              <span className="truncate normal-case tracking-normal font-medium">
                Anterior: {claseNombre(previousClass)}
              </span>
            </Link>
          )}
          {nextClass && (
            <Link href={classHref(nextClass.id)} className={navNextClass}>
              <span className="truncate normal-case tracking-normal font-medium">
                Siguiente: {claseNombre(nextClass)}
              </span>
              <ChevronRightIcon className="w-4 h-4 shrink-0" />
            </Link>
          )}
        </div>
      </div>
    </MainSideBar>
  );
}
