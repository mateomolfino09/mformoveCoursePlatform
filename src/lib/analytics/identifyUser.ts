'use client';

import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../constants/mentorshipCuerpoAutonomoDiscount';
import { userOwnsCursoSlug } from '../cursoAppNav';
import { hasActiveMentorship } from '../mentorshipUser';
import { identifyPostHogUser } from './posthogClient';

/** Identify en PostHog solo con userId interno + props no-PII. */
export function identifyFromUser(user: any) {
  if (!user) return;
  const userId = String(user._id || user.id || '');
  if (!userId) return;

  const hasCA = userOwnsCursoSlug(user, CUERPO_AUTONOMO_COURSE_SLUG);
  let groupStartDate: string | null = null;
  let processWeek: number | null = null;

  for (const entry of user.cursosAdquiridos || []) {
    const product = entry?.productoId;
    const slug =
      (typeof product === 'object' && product?.cursoConfig?.slug) ||
      entry?.slug ||
      null;
    if (slug !== CUERPO_AUTONOMO_COURSE_SLUG) continue;
    const raw = entry?.createdAt || entry?.startDate || null;
    if (raw) {
      try {
        groupStartDate = new Date(raw).toISOString().slice(0, 10);
      } catch {
        groupStartDate = null;
      }
    }
    break;
  }

  identifyPostHogUser(userId, {
    hasCuerpoAutonomo: hasCA,
    hasMentorship: hasActiveMentorship(user),
    processWeek,
    groupStartDate,
  });
}
