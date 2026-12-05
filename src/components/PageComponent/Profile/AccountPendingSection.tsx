'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import {
  hubBodyOnLight,
  hubEyebrowOnLight,
  hubSectionTitleOnLight,
} from '../Course/courseHubTypography';

export type PendingItem = {
  id: string;
  title: string;
  cta: string;
  href: string;
};

export default function AccountPendingSection({
  items,
  itemVariants,
}: {
  items: PendingItem[];
  itemVariants: any;
}) {
  if (!items.length) return null;

  return (
    <motion.section variants={itemVariants} className="space-y-4">
      <div>
        <p className={`${hubEyebrowOnLight} mb-2`}>Pendientes</p>
        <h2 className={hubSectionTitleOnLight}>Lo que tenés que hacer</h2>
      </div>
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 rounded-lg border border-palette-stone/20 bg-white/60 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5"
          >
            <p className={`${hubBodyOnLight} leading-snug`}>{item.title}</p>
            <Link
              href={item.href}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border-2 border-palette-ink bg-palette-ink px-5 font-montserrat text-[12px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition hover:border-palette-sage hover:bg-palette-sage hover:text-palette-ink"
            >
              {item.cta}
              <ArrowRightIcon className="h-4 w-4" />
            </Link>
          </li>
        ))}
      </ul>
    </motion.section>
  );
}
