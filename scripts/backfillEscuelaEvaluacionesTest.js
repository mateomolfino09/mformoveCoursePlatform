/**
 * Asocia evaluaciones físicas existentes a la Escuela en TEST.
 * Conserva productId. No escribe producción.
 *
 * Uso:
 *   node scripts/backfillEscuelaEvaluacionesTest.js
 *   node scripts/backfillEscuelaEvaluacionesTest.js --confirm
 */

require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM = process.argv.includes('--confirm');
const URI = process.env.MONGODB_URI;

if (!URI) {
  console.error('Falta MONGODB_URI en .env');
  process.exit(1);
}
if (!URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando.');
  process.exit(1);
}

async function main() {
  await mongoose.connect(URI);
  const db = mongoose.connection.db;
  const school = await db.collection('schools').findOne({ slug: 'escuela-online' });
  const product = await db.collection('products').findOne({
    tipo: 'curso',
    'cursoConfig.slug': 'cuerpo-autonomo',
  });
  if (!school || !product) throw new Error('Escuela o Cuerpo Autónomo no encontrados');

  const collections = [
    'physicalassessments',
    'physicalassessmentdefinitions',
    'physicalassessmentwindows',
    'physicalassessmentnotices',
  ];

  for (const name of collections) {
    const pending = await db.collection(name).countDocuments({
      productId: product._id,
      $or: [{ escuelaId: { $exists: false } }, { escuelaId: null }],
    });
    console.log(name, 'pendientes', pending);
    if (CONFIRM && pending) {
      const result = await db.collection(name).updateMany(
        {
          productId: product._id,
          $or: [{ escuelaId: { $exists: false } }, { escuelaId: null }],
        },
        { $set: { escuelaId: school._id } }
      );
      console.log(name, 'actualizados', result.modifiedCount);
    }
  }

  if (!CONFIRM) console.log('Dry run. Volvé a correr con --confirm para escribir en TEST.');
  await mongoose.disconnect();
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
