export const ASSESSMENT_TEST_EMAIL = 'evaluacion.test@example.com';

export function assessmentDevResetAllowed() {
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.VERCEL_ENV === 'production') return false;
  const uri = process.env.MONGODB_URI || '';
  return uri.includes('clustertest');
}

export function isAssessmentTestEmail(email) {
  return String(email || '').trim().toLowerCase() === ASSESSMENT_TEST_EMAIL;
}
