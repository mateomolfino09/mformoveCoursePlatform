'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isSitioNavActive, SITIO_NAV_ITEMS } from '../../constants/sitioNav';

export default function SitioMobileDock() {
  const pathname = usePathname() || '/';

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-[270] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 md:hidden"
      aria-label="Sitio"
    >
      <div
        className="mx-auto flex h-14 max-w-md items-stretch rounded-full border border-white/10 bg-black/75 px-1 shadow-[0_12px_40px_rgba(0,0,0,0.35)] backdrop-blur-[16px] sm:h-[3.75rem]"
      >
        {SITIO_NAV_ITEMS.map((item) => {
          const active = isSitioNavActive(pathname, item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              className="flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5"
              aria-label={item.label}
              aria-current={active ? 'page' : undefined}
            >
              <span
                className={`font-montserrat text-[13px] font-normal leading-none transition-colors duration-150 min-[390px]:text-[14px] ${
                  active ? 'text-white' : 'text-white/55'
                }`}
              >
                {item.label}
              </span>
              <span
                className={`h-1 w-1 rounded-full bg-palette-sage-vivid transition-opacity duration-150 ${
                  active ? 'opacity-100' : 'opacity-0'
                }`}
                aria-hidden
              />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
