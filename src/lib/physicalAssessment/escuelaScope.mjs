import School from '../../models/schoolModel.js';
import { ESCUELA_ONLINE_SLUG } from '../escuelaAccessRules.mjs';

function productSlug(product) {
  return product?.cursoConfig?.slug || product?.slug || '';
}

export async function escuelaIdForAssessmentProduct(product) {
  const slug = productSlug(product);
  const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG }).select('_id trainingProductSlug').lean();
  if (!school) return null;
  const trainingSlug = String(school.trainingProductSlug || 'cuerpo-autonomo').trim().toLowerCase();
  if (slug !== 'cuerpo-autonomo' && slug !== trainingSlug) return null;
  return school._id || null;
}

export function assessmentOwnerFilter(userId, productId, escuelaId) {
  if (!escuelaId) return { userId, productId };
  return {
    userId,
    $or: [{ productId }, { escuelaId }],
  };
}
