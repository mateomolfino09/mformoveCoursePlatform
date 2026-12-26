/**
 * Plan de backfill no destructivo: copia escuelaId en registros de entrenamiento
 * que hoy solo tienen productId.
 *
 * No borra productId. No reescribe historial. No corre solo.
 * Este archivo NO debe ejecutarse hasta autorización explícita.
 *
 * Uso futuro:
 *   node scripts/backfillEscuelaIdHistorial.js
 *   node scripts/backfillEscuelaIdHistorial.js --confirm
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
if (CONFIRM) {
  console.error('El backfill de escuelaId todavía no está autorizado. Abortando.');
  process.exit(1);
}

const COLLECTIONS = [
  'practicelogs',
  'assessmentattempts',
  'trainingcursors',
  'trainingonboardings',
  'variantpreferences',
  'trainingprograms',
];

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const school = await conn.collection('schools').findOne({ slug: 'escuela-online' });
  const product = await conn.collection('products').findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  if (!school) throw new Error('TEST no tiene Escuela');
  if (!product) throw new Error('TEST no tiene cuerpo-autonomo');

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} TEST db=${conn.name}`);
  console.log(`schoolId=${school._id} productId=${product._id}`);

  for (const name of COLLECTIONS) {
    const col = conn.collection(name);
    const pending = await col.countDocuments({
      productId: product._id,
      $or: [{ escuelaId: null }, { escuelaId: { $exists: false } }],
    });
    const already = await col.countDocuments({
      productId: product._id,
      escuelaId: school._id,
    });
    console.log(`${name}: pendientes=${pending} yaVinculados=${already}`);
    if (CONFIRM && pending > 0) {
      const result = await col.updateMany(
        {
          productId: product._id,
          $or: [{ escuelaId: null }, { escuelaId: { $exists: false } }],
        },
        { $set: { escuelaId: school._id } }
      );
      console.log(`${name}: actualizados=${result.modifiedCount}`);
    }
  }

  if (!CONFIRM) {
    console.log('Dry-run. El backfill no se ejecuta hasta autorización.');
  }

  await conn.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
