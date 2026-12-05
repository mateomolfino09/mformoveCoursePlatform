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
        className="h-36 animate-pulse rounded-lg border border-palette-stone/20 bg-white/40"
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
      <div className="rounded-lg border border-palette-stone/20 bg-white/60 p-5 md:p-6">
        <p className={`${hubBodyMutedOnLight} mb-4`}>{snippet.descripcion}</p>
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-11 w-full items-center justify-center rounded-full border-2 border-palette-ink bg-palette-ink px-5 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition hover:border-palette-sage hover:bg-palette-sage hover:text-palette-ink md:w-auto"
        >
          {snippet.ctaTexto}
        </a>
      </div>
    </motion.section>
  );
}
