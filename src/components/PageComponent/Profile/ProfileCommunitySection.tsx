'use client';

import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import type { CursoCommunitySnippet } from '../../../lib/cursoCommunitySnippet';
import { WHATSAPP_GROUP_LINK } from '../../../constants/community';
import {
  hubBodyMutedOnLight,
  hubEyebrowOnLight,
  hubSectionTitleOnLight,
} from '../Course/courseHubTypography';

type Props = {
  itemVariants: {
    hidden: { opacity: number; y: number };
    visible: { opacity: number; y: number; transition: { duration: number } };
  };
  preferredSlug?: string | null;
};

export default function ProfileCommunitySection({ itemVariants, preferredSlug }: Props) {
  const [snippet, setSnippet] = useState<CursoCommunitySnippet | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const qs = preferredSlug ? `?slug=${encodeURIComponent(preferredSlug)}` : '';
        const res = await fetch(`/api/product/curso-community${qs}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({ snippet: null }));
        if (!cancelled) setSnippet(data?.snippet ?? null);
      } catch {
        if (!cancelled) setSnippet(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [preferredSlug]);

  if (loading) {
    return (
      <motion.div
        variants={itemVariants}
        className="h-28 animate-pulse bg-white/70"
      />
    );
  }

  if (!snippet) return null;

  const href = snippet.invitacionGrupoWhatsapp || WHATSAPP_GROUP_LINK;

  return (
    <motion.section variants={itemVariants} className="space-y-4">
      <div>
        <p className={`${hubEyebrowOnLight} mb-2`}>Comunidad</p>
        <h2 className={hubSectionTitleOnLight}>{snippet.titulo}</h2>
      </div>
      <div className="space-y-4">
        <p className={hubBodyMutedOnLight}>{snippet.descripcion}</p>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-palette-ink/25 px-5 font-montserrat text-[13px] font-semibold tracking-wide text-palette-ink transition hover:border-palette-ink md:w-auto"
        >
          {snippet.ctaTexto}
        </a>
      </div>
    </motion.section>
  );
}
