import Product from '../../models/productModel';
import Users from '../../models/userModel';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../constants/mentorshipCuerpoAutonomoDiscount';
import { inviteInitialAssessment } from './notify';

/**
 * Habilita la evaluación inicial de Escuela sin mandar mail.
 * El aviso queda en la cuenta; el envío real de invitaciones queda para más adelante.
 */
export async function enableEscuelaInitialAssessment(userId: unknown) {
  if (!userId) return { ok: false as const, skipped: true };
  const user = await Users.findById(userId).select('_id email name rol cursosAdquiridos escuelasAdquiridas');
  if (!user) return { ok: false as const, skipped: true };
  const product = await Product.findOne({
    tipo: 'curso',
    'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
  }).select('_id cursoConfig');
  if (!product) return { ok: false as const, skipped: true };
  const result = await inviteInitialAssessment(user, product, new Date(), { sendEmail: false });
  return { ok: true as const, ...result };
}
