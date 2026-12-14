'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import {
  initPostHog,
  syncPostHogReplayForPath,
} from '../../lib/analytics/posthogClient';

export default function PostHogProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  useEffect(() => {
    initPostHog();
  }, []);

  useEffect(() => {
    if (pathname) syncPostHogReplayForPath(pathname);
  }, [pathname]);

  return <>{children}</>;
}
