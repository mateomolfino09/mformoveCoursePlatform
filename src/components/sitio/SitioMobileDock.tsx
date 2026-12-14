'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpenIcon,
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  RectangleStackIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, SVGProps } from 'react';
import {
  isSitioNavActive,
  SITIO_NAV_ITEMS,
  type SitioNavItem,
} from '../../constants/sitioNav';

const DOCK_ICONS: Record<
  SitioNavItem['id'],
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  nosotros: BookOpenIcon,
  curso: RectangleStackIcon,
  eventos: CalendarDaysIcon,
  mentoria: ChatBubbleLeftRightIcon,
};

export default function SitioMobileDock() {
  const pathname = usePathname() || '/';

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[270] flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      aria-label="Sitio"
    >
      <div className="flex h-[4.25rem] w-full max-w-[22.5rem] items-stretch rounded-[1.75rem] border border-white/[0.08] bg-[#1a1a1a]/[0.92] px-2 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-[16px]">
        {SITIO_NAV_ITEMS.map((item) => {
          const active = isSitioNavActive(pathname, item.href);
          const Icon = DOCK_ICONS[item.id];
          return (
            <Link
              key={item.id}
              href={item.href}
              className="flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5"
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <Icon
                className={`h-[22px] w-[22px] stroke-[1.5] transition-colors duration-150 ${
                  active ? 'text-white' : 'text-white/45'
                }`}
                aria-hidden
              />
              <span
                className={`font-montserrat text-[11px] leading-none tracking-wide transition-colors duration-150 ${
                  active ? 'font-semibold text-white' : 'font-normal text-white/45'
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
