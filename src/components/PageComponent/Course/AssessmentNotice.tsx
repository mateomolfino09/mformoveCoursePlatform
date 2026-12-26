'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { hubBodyMutedOnLight, hubEyebrowOnLight } from './courseHubTypography';
import { ASSESSMENT_NEEDS } from './AssessmentNeedIcons';

type Notice = {
  href: string;
  title: string;
  detail: string;
  moment: string;
  sequence: number;
};

function copyFor(notice: Notice) {
  if (notice.moment === 'week_12') {
    return {
      eyebrow: 'Doce semanas después',
      title: 'Tu evaluación de cierre',
    };
  }
  if (notice.moment === 'follow_up') {
    return {
      eyebrow: 'Tu proceso sigue',
      title: notice.title.replace(/^Ya podés hacer tu evaluación:\s*/i, '') || 'Tu evaluación de seguimiento',
    };
  }
  return {
    eyebrow: 'Antes de empezar',
    title: 'Tu evaluación inicial',
  };
}

export default function AssessmentNotice({ slug, notice }: { slug: string; notice: Notice | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(Boolean(notice));
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (notice) setOpen(true);
  }, [notice]);

  useEffect(() => {
    if (!open) return undefined;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const previous = {
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
    };
    body.style.overflow = 'hidden';
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    html.style.overflow = 'hidden';
    html.style.overscrollBehavior = 'none';
    const blockScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && target instanceof Element && target.closest('[data-assessment-notice]')) return;
      event.preventDefault();
    };
    document.addEventListener('touchmove', blockScroll, { passive: false });
    document.addEventListener('wheel', blockScroll, { passive: false });
    return () => {
      body.style.overflow = previous.bodyOverflow;
      body.style.position = previous.bodyPosition;
      body.style.top = previous.bodyTop;
      body.style.left = previous.bodyLeft;
      body.style.right = previous.bodyRight;
      body.style.width = previous.bodyWidth;
      html.style.overflow = previous.htmlOverflow;
      html.style.overscrollBehavior = previous.htmlOverscroll;
      document.removeEventListener('touchmove', blockScroll);
      document.removeEventListener('wheel', blockScroll);
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  if (!mounted || !open || !notice) return null;

  const activeNotice = notice;
  const copy = copyFor(activeNotice);

  async function dismiss() {
    if (activeNotice.moment !== 'week_0') {
      await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/aviso`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ moment: activeNotice.moment, sequence: activeNotice.sequence }),
      });
    }
    setOpen(false);
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[320] flex items-center justify-center overflow-hidden overscroll-none bg-palette-ink/80 p-4 backdrop-blur-[8px] touch-none sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          role="presentation"
        >
          <motion.div
            data-assessment-notice
            role="dialog"
            aria-modal="true"
            aria-labelledby="assessment-notice-title"
            className="max-h-[calc(100dvh-2rem)] w-full max-w-[24rem] touch-auto overflow-y-auto overscroll-contain rounded-[1.75rem] border border-palette-stone/15 bg-palette-cream font-montserrat text-palette-ink shadow-[0_24px_60px_-24px_rgba(20,20,17,0.55)]"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="h-1 bg-palette-sage-cream" aria-hidden />
            <div className="px-6 pb-6 pt-7 sm:px-7">
              <p className={`${hubEyebrowOnLight} text-center`}>{copy.eyebrow}</p>
              <h2 id="assessment-notice-title" className="mt-3 text-center text-[1.85rem] font-medium leading-[1.12] tracking-tight text-palette-ink">
                {copy.title}
              </h2>
              <p className="mt-4 text-center text-[15px] leading-relaxed text-palette-ink/90">
                No es un examen ni un diagnóstico. Es una foto de cómo está tu cuerpo hoy, para mirarla de nuevo más adelante.
              </p>
              <p className={`mt-3 text-center ${hubBodyMutedOnLight}`}>
                Lleva unos 15 minutos, en casa. Si alguna prueba genera dolor, la frenás.
              </p>
              <ul className="mt-6 grid grid-cols-2 gap-2.5">
                {ASSESSMENT_NEEDS.map(({ label, note, Icon, optional }) => (
                  <li
                    key={label}
                    className="flex flex-col items-center rounded-2xl border border-palette-stone/15 bg-white px-3 py-4 text-center"
                  >
                    <span className="flex h-12 w-12 items-center justify-center text-palette-ink">
                      <Icon className="h-10 w-10" />
                    </span>
                    <span className="mt-2 block text-[13px] font-semibold tracking-tight text-palette-ink">{label}</span>
                    <span className={`mt-0.5 block leading-snug text-palette-stone ${optional ? 'text-[10px] font-semibold uppercase tracking-[0.14em]' : 'text-[11px]'}`}>
                      {note}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-col gap-2.5">
                <button
                  type="button"
                  className="inline-flex h-12 w-full items-center justify-center rounded-full border-2 border-palette-ink bg-palette-ink font-montserrat text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition-all duration-200 hover:border-palette-sage-cream hover:bg-palette-sage-cream hover:text-palette-ink"
                  onClick={async () => {
                    await dismiss();
                    router.push(activeNotice.href);
                  }}
                >
                  Hacerla ahora
                </button>
                <button
                  type="button"
                  className="inline-flex h-12 w-full items-center justify-center rounded-full border-2 border-palette-ink/25 bg-transparent font-montserrat text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-ink transition-all duration-200 hover:border-palette-ink hover:bg-palette-ink hover:text-palette-cream"
                  onClick={dismiss}
                >
                  Más tarde
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
