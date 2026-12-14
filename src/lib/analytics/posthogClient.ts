'use client';

import posthog from 'posthog-js';

let initialized = false;

function hasDoNotTrack(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const dnt =
    (navigator as Navigator & { doNotTrack?: string }).doNotTrack ||
    (window as Window & { doNotTrack?: string }).doNotTrack ||
    (navigator as Navigator & { msDoNotTrack?: string }).msDoNotTrack;
  return dnt === '1' || dnt === 'yes';
}

export function isPostHogEnabled(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim());
}

/** Rutas donde no se graba session replay. */
export function shouldExcludeReplay(pathname: string): boolean {
  if (!pathname) return false;
  if (pathname === '/cuenta' || pathname.startsWith('/cuenta/')) return true;
  // Pantallas de evaluación (incluye flujo de foto)
  if (pathname.includes('/evaluacion')) return true;
  return false;
}

export function initPostHog() {
  if (typeof window === 'undefined') return;
  if (initialized) return;
  if (!isPostHogEnabled()) return;
  if (hasDoNotTrack()) return;

  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY!.trim();
  const host =
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || 'https://eu.i.posthog.com';

  try {
    posthog.init(key, {
      api_host: '/ingest',
      ui_host: host,
      person_profiles: 'identified_only',
      capture_pageview: true,
      capture_pageleave: true,
      persistence: 'localStorage+cookie',
      session_recording: {
        maskAllInputs: true,
        maskTextSelector: '*',
        blockSelector: 'img, video, iframe, [data-ph-block]',
      },
      loaded: (ph) => {
        if (shouldExcludeReplay(window.location.pathname)) {
          ph.stopSessionRecording();
        }
      },
    });
    initialized = true;
  } catch {
    // Si PostHog falla o está bloqueado, la app sigue normal.
  }
}

export function identifyPostHogUser(
  userId: string,
  props?: {
    hasCuerpoAutonomo?: boolean;
    hasMentorship?: boolean;
    processWeek?: number | null;
    groupStartDate?: string | null;
  }
) {
  if (!initialized || !userId) return;
  try {
    posthog.identify(userId, {
      hasCuerpoAutonomo: Boolean(props?.hasCuerpoAutonomo),
      hasMentorship: Boolean(props?.hasMentorship),
      processWeek: props?.processWeek ?? null,
      groupStartDate: props?.groupStartDate ?? null,
    });
  } catch {
    // no-op
  }
}

export function resetPostHog() {
  if (!initialized) return;
  try {
    posthog.reset();
  } catch {
    // no-op
  }
}

export function capturePostHog(
  event: string,
  properties?: Record<string, string | number | boolean | null | undefined>
) {
  if (!initialized) return;
  try {
    const clean: Record<string, string | number | boolean | null> = {};
    if (properties) {
      for (const [k, v] of Object.entries(properties)) {
        if (v === undefined) continue;
        clean[k] = v;
      }
    }
    posthog.capture(event, clean);
  } catch {
    // no-op
  }
}

export function syncPostHogReplayForPath(pathname: string) {
  if (!initialized) return;
  try {
    if (shouldExcludeReplay(pathname)) {
      posthog.stopSessionRecording();
    } else if (!hasDoNotTrack()) {
      posthog.startSessionRecording();
    }
  } catch {
    // no-op
  }
}

export { posthog };
