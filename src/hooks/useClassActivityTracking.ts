'use client';

import { useCallback, useEffect, useRef } from 'react';
import { capturePostHog } from '../lib/analytics/posthogClient';
import { PH } from '../lib/analytics/events';

type Options = {
  productId: string | null | undefined;
  classId: string | null | undefined;
  /** Duración del video en segundos (si se conoce). */
  durationSec?: number | null;
  /** Posición inicial para retomar (segundos). */
  resumeAtSec?: number | null;
  enabled?: boolean;
};

const HEARTBEAT_MS = 30_000;
const COMPLETE_RATIO = 0.8;

async function postActivity(body: Record<string, unknown>) {
  try {
    await fetch('/api/activity', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    // no bloquear la UI
  }
}

/**
 * Registra class_started, heartbeats class_progress cada 30s y class_completed
 * al 80% o vía markComplete().
 */
export function useClassActivityTracking({
  productId,
  classId,
  durationSec,
  enabled = true,
}: Options) {
  const startedRef = useRef(false);
  const completedRef = useRef(false);
  const lastHeartbeatAtRef = useRef(0);
  const lastPositionRef = useRef(0);
  const lastSentPositionRef = useRef(0);
  const playingRef = useRef(false);

  const canTrack = Boolean(enabled && productId && classId);

  const markComplete = useCallback(
    async (reason: 'ratio' | 'ended' | 'manual' = 'manual') => {
      if (!canTrack || completedRef.current) return;
      completedRef.current = true;
      await postActivity({
        productId,
        type: 'class_completed',
        refId: classId,
        metadata: {
          reason,
          positionSec: lastPositionRef.current,
        },
      });
      capturePostHog(
        reason === 'manual' ? PH.classMarkedDone : PH.classCompleted,
        { classId: String(classId), reason }
      );
    },
    [canTrack, productId, classId]
  );

  const onPlay = useCallback(async () => {
    playingRef.current = true;
    if (!canTrack || startedRef.current) return;
    startedRef.current = true;
    await postActivity({
      productId,
      type: 'class_started',
      refId: classId,
      metadata: { positionSec: lastPositionRef.current },
    });
    capturePostHog(PH.classStarted, { classId: String(classId) });
  }, [canTrack, productId, classId]);

  const onPause = useCallback(() => {
    playingRef.current = false;
  }, []);

  const onTimeUpdate = useCallback(
    (seconds: number, duration?: number) => {
      if (!canTrack) return;
      lastPositionRef.current = seconds;

      const dur = duration || durationSec || 0;
      if (dur > 0 && seconds / dur >= COMPLETE_RATIO) {
        void markComplete('ratio');
      }

      const now = Date.now();
      if (!playingRef.current) return;
      if (now - lastHeartbeatAtRef.current < HEARTBEAT_MS) return;

      const delta = Math.max(0, Math.floor(seconds - lastSentPositionRef.current));
      // Si el usuario seek-eó hacia atrás, no sumar negativo; mandar 0–30s max.
      const watchedSeconds = Math.min(35, delta > 0 ? delta : 0);
      lastHeartbeatAtRef.current = now;
      lastSentPositionRef.current = seconds;

      void postActivity({
        productId,
        type: 'class_progress',
        refId: classId,
        metadata: {
          positionSec: Math.floor(seconds),
          watchedSeconds,
          durationSec: dur || undefined,
        },
      });
    },
    [canTrack, productId, classId, durationSec, markComplete]
  );

  const onEnded = useCallback(() => {
    playingRef.current = false;
    void markComplete('ended');
  }, [markComplete]);

  // Reset al cambiar de clase
  useEffect(() => {
    startedRef.current = false;
    completedRef.current = false;
    lastHeartbeatAtRef.current = 0;
    lastPositionRef.current = 0;
    lastSentPositionRef.current = 0;
    playingRef.current = false;
  }, [classId, productId]);

  return {
    onPlay,
    onPause,
    onTimeUpdate,
    onEnded,
    markComplete,
  };
}
