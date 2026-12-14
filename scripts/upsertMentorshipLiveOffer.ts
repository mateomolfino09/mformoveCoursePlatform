/**
 * Crea o actualiza el plan de mentoría personalizada en vivo.
 * Idempotente: busca por modalidad y no toca los planes habituales.
 *
 * Uso: npx tsx scripts/upsertMentorshipLiveOffer.ts
 * Requiere MONGODB_URI. No crea precios de Stripe ni suscripciones.
 */

import mongoose from 'mongoose';
import {
  LIVE_MENTORSHIP_NAME,
  MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
  liveMentorshipPlanDocument,
} from '../src/lib/mentorshipLiveOffer';

async function loadEnv() {
  try {
    const dotenv = await import('dotenv');
    const fs = await import('fs');
    const path = await import('path');
    const envLocalPath = path.resolve(process.cwd(), '.env.local');
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envLocalPath)) dotenv.config({ path: envLocalPath });
    else if (fs.existsSync(envPath)) dotenv.config({ path: envPath });
  } catch {
    // env del sistema
  }
}

async function main() {
  await loadEnv();

  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Conectado a MongoDB');

  const MentorshipPlan = (await import('../src/models/mentorshipPlanModel.js')).default;
  const payload = liveMentorshipPlanDocument();

  const existing = await MentorshipPlan.findOne({
    modalidad: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO,
  });

  if (!existing) {
    const created = await MentorshipPlan.create(payload);
    console.log(`Creado: ${created.name} (${created._id})`);
  } else {
    existing.name = payload.name;
    existing.description = payload.description;
    existing.features = payload.features;
    existing.level = payload.level;
    existing.modalidad = payload.modalidad;
    existing.active = true;
    existing.proveedoresHabilitados = payload.proveedoresHabilitados;
    existing.descuentoCuerpoAutonomo = {
      ...(existing.descuentoCuerpoAutonomo?.toObject?.() ?? existing.descuentoCuerpoAutonomo ?? {}),
      activo: false,
      porcentajeCorto: 0,
      porcentajeAnual: 0,
    };
    existing.prices = payload.prices;
    existing.markModified('prices');
    existing.markModified('descuentoCuerpoAutonomo');
    existing.markModified('features');
    await existing.save();
    console.log(`Actualizado: ${existing.name} (${existing._id})`);
  }

  const habitual = await MentorshipPlan.countDocuments({
    modalidad: { $ne: MENTORSHIP_MODALIDAD_PERSONALIZADA_EN_VIVO },
  });
  console.log(`Planes habituales sin cambios: ${habitual}`);
  console.log(`Oferta: ${LIVE_MENTORSHIP_NAME}`);

  await mongoose.disconnect();
  console.log('Listo. No se ejecutó ningún cobro.');
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
