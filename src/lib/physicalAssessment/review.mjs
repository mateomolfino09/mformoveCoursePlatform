export const REVIEW_STATUSES = ['pending', 'in_review', 'reviewed'];

export const REVIEW_LABEL = {
  pending: 'Pendiente de revisión',
  in_review: 'En revisión',
  reviewed: 'Revisada',
};

export function reviewStatusOf(attempt) {
  if (attempt?.status !== 'completed') return '';
  if (REVIEW_STATUSES.includes(attempt?.reviewStatus)) return attempt.reviewStatus;
  return 'pending';
}

export function reviewLabel(status) {
  return REVIEW_LABEL[status] || '';
}

export function evaluationTypeLabel(moment) {
  if (moment === 'week_12') return 'semana 12';
  if (moment === 'follow_up') return 'seguimiento';
  return 'inicial';
}

export function studentSeesReviewedMeasurement(attempt) {
  return reviewStatusOf(attempt) === 'reviewed';
}

export function adminReviewPath(productId, userId, assessmentId) {
  const params = new URLSearchParams();
  if (userId) params.set('userId', String(userId));
  if (assessmentId) params.set('assessmentId', String(assessmentId));
  const query = params.toString();
  return `/admin/productos/${encodeURIComponent(String(productId))}/evaluacion${query ? `?${query}` : ''}`;
}

export function attemptsForStudentProgress(attempts) {
  return (attempts || []).map((attempt) => {
    if (studentSeesReviewedMeasurement(attempt)) return attempt;
    return {
      ...attempt,
      results: (attempt.results || []).map((result) => ({
        ...result,
        angles: null,
        landmarks: null,
      })),
    };
  });
}

export function hideUnreviewedMeasurements(tests, attempts) {
  const byId = new Map((attempts || []).map((attempt) => [String(attempt.id || attempt._id), attempt]));
  return (tests || []).map((test) => ({
    ...test,
    points: (test.points || []).map((point) => {
      const attempt = byId.get(String(point.assessmentId || ''));
      if (studentSeesReviewedMeasurement(attempt)) {
        return { ...point, measurementPending: false };
      }
      return {
        ...point,
        angles: null,
        landmarks: null,
        measurementPending: Boolean(point.photoKey || (point.photos || []).some((photo) => photo.key)),
      };
    }),
  }));
}
