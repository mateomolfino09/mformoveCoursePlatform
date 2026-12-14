// Adelanta las fechas de la evaluación de un alumno en la base local de prueba.
// Uso: node scripts/advancePhysicalAssessmentClock.mjs --email alumno@ejemplo.com --days 8
// No corre si la base conectada no se llama test.

import mongoose from 'mongoose';

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

async function main() {
  const email = String(arg('--email') || '').trim().toLowerCase();
  const days = Number(arg('--days') || 0);
  if (!email || !Number.isFinite(days) || days <= 0) {
    console.error('Indicá --email y --days.');
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI.');
    process.exit(1);
  }
  if (process.env.MONGODB_URI_PRODUCTION && process.env.MONGODB_URI === process.env.MONGODB_URI_PRODUCTION) {
    console.error('Este script no corre contra la base de producción.');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  if (mongoose.connection.db.databaseName !== 'test') {
    console.error('Este script solo corre cuando la base conectada es test.');
    await mongoose.disconnect();
    process.exit(1);
  }
  const { default: Users } = await import('../src/models/userModel.js');
  const { default: Product } = await import('../src/models/productModel.js');
  const { shiftAssessmentClock } = await import('../src/lib/physicalAssessment/clock.mjs');
  const user = await Users.findOne({ email }).select('_id email');
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' }).select('_id');
  if (!user || !product) {
    console.error('No encontré el alumno o el curso en la base de prueba.');
    await mongoose.disconnect();
    process.exit(1);
  }
  const result = await shiftAssessmentClock({ userId: user._id, productId: product._id, days });
  console.log(`Fechas adelantadas ${result.days} días para ${email}. Evaluaciones: ${result.attempts}. Mails: ${result.mails}.`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : 'No se pudieron adelantar las fechas.');
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
