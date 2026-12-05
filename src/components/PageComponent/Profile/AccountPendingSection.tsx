'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { BellAlertIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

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
    <motion.section
      variants={itemVariants}
      className="rounded-2xl border border-palette-ink/15 bg-white p-5 shadow-[0_4px_24px_rgba(20,20,17,0.06)] md:rounded-3xl md:p-7"
    >
      <div className="mb-4 flex items-center gap-3">
        <div className="rounded-xl border border-palette-stone/30 bg-palette-sage/15 p-2.5">
          <BellAlertIcon className="h-5 w-5 text-palette-ink" />
        </div>
        <h2 className="font-montserrat text-lg font-semibold tracking-tight text-palette-ink md:text-xl">
          Pendientes
        </h2>
      </div>
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 rounded-2xl border border-palette-stone/20 bg-palette-cream/70 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-[15px] leading-snug text-palette-ink">{item.title}</p>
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
