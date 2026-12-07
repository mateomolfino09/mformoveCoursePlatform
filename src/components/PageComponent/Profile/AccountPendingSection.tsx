'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRightIcon } from '@heroicons/react/24/outline';
import {
  hubBodyOnLight,
  hubEyebrowOnLight,
  hubPrimaryCtaOnLight,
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
    <motion.section variants={itemVariants} className="space-y-5">
      <div>
        <p className={`${hubEyebrowOnLight} mb-2`}>Pendientes</p>
        <h2 className={hubSectionTitleOnLight}>Lo que tenés que hacer</h2>
      </div>
      <ul className="space-y-4">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <p className={`${hubBodyOnLight} leading-snug`}>{item.title}</p>
            <Link
              href={item.href}
              className={`${hubPrimaryCtaOnLight} shrink-0 ${index > 0 ? 'bg-palette-ink text-palette-cream hover:bg-palette-ink/90' : ''}`}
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
