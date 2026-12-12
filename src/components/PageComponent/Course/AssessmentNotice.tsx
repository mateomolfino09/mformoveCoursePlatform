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
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  if (!mounted || !open || !notice) return null;

  const activeNotice = notice;
  const copy = copyFor(activeNotice);

  async function dismiss() {
    await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/aviso`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ moment: activeNotice.moment, sequence: activeNotice.sequence }),
    });
    setOpen(false);
  }

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[320] flex items-end justify-center bg-palette-ink/72 p-3 backdrop-blur-[6px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28 }}
          role="presentation"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assessment-notice-title"
            className="w-full max-w-[26rem] overflow-hidden rounded-[1.75rem] border border-palette-stone/20 bg-palette-cream font-montserrat text-palette-ink shadow-[0_28px_70px_-28px_rgba(20,20,17,0.65)]"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="h-1 bg-palette-sage-cream" aria-hidden />
            <div className="px-6 pb-6 pt-7 sm:px-7">
              <p className={hubEyebrowOnLight}>{copy.eyebrow}</p>
              <h2 id="assessment-notice-title" className="mt-3 text-[1.85rem] font-medium leading-[1.12] tracking-tight text-palette-ink">
                {copy.title}
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-palette-ink/90">
                No es un examen ni un diagnóstico. Es una foto de cómo está tu cuerpo hoy, para mirarla de nuevo más adelante.
              </p>
              <p className={`mt-3 ${hubBodyMutedOnLight}`}>
                Lleva unos 15 minutos, en casa. Si alguna prueba genera dolor, la frenás.
              </p>
              <ul className="mt-6 grid grid-cols-3 gap-2.5">
                {ASSESSMENT_NEEDS.map(({ label, note, Icon }, index) => (
                  <motion.li
                    key={label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.12 + index * 0.06, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    className="group relative overflow-hidden rounded-[1.35rem] border border-palette-stone/20 bg-white px-2.5 pb-3.5 pt-4 text-center shadow-[0_10px_28px_-18px_rgba(20,20,17,0.35)]"
                  >
                    <span className="absolute inset-x-5 top-0 h-px bg-palette-sage-cream/80" aria-hidden />
                    <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-palette-ink text-palette-cream shadow-[0_8px_20px_-10px_rgba(20,20,17,0.55)] transition-transform duration-300 group-hover:scale-[1.04]">
                      <Icon className="h-9 w-9" />
                    </span>
                    <span className="mt-3 block text-[13px] font-semibold tracking-tight text-palette-ink">{label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-palette-stone">{note}</span>
                  </motion.li>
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
