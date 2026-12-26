/**
 * Carga el programa guiado de Escuela y tres clases de prueba en TEST.
 * Reutiliza videos de Cuerpo Autónomo. No modifica esos módulos.
 * No escribe producción.
 *
 * Uso:
 *   node scripts/seedEscuelaEntrenamientosTest.js
 *   node scripts/seedEscuelaEntrenamientosTest.js --confirm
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

const CLASES_PRUEBA = [
  { codigo: 'A1', categoria: 'fuerza', titulo: 'Fuerza', nombre: 'Despertar el cuerpo' },
  { codigo: 'B1', categoria: 'movilidad', titulo: 'Movilidad', nombre: 'Movilidad: sé fuerte donde sos flexible' },
  { codigo: 'C1', categoria: 'movimiento', titulo: 'Movimiento', nombre: 'Tu cuerpo es un gimnasio' },
];

function defaultBlocks() {
  return [
    [1, 3],
    [4, 6],
    [7, 9],
    [10, 12],
  ].map(([desde, hasta], index) => ({
    id: `bloque-${index + 1}`,
    orden: index,
    titulo: `Período ${index + 1}`,
    semanaDesde: desde,
    semanaHasta: hasta,
    publicado: index === 0,
    disponibleDesde: index === 0 ? new Date('2026-12-01T12:00:00.000Z') : null,
    clases: [],
  }));
}

async function main() {
  await mongoose.connect(URI);
  const db = mongoose.connection.db;
  const school = await db.collection('schools').findOne({ slug: 'escuela-online' });
  if (!school) throw new Error('Escuela no encontrada');

  const product = await db.collection('products').findOne({
    tipo: 'curso',
    'cursoConfig.slug': 'cuerpo-autonomo',
  });
  if (!product) throw new Error('Cuerpo Autónomo no encontrado');

  const clases = [];
  for (const item of CLASES_PRUEBA) {
    const source = await db.collection('courseclasses').findOne({
      productId: product._id,
      name: item.nombre,
    });
    if (!source || !(source.videoId || source.videoUrl)) {
      throw new Error(`No hay video reutilizable para ${item.nombre}`);
    }
    clases.push({
      id: `prueba-${item.codigo.toLowerCase()}`,
      orden: clases.length,
      codigo: item.codigo,
      categoria: item.categoria,
      titulo: item.titulo,
      descripcion: source.descripcionCorta || source.description || '',
      duracionMinutos: source.duration ? Math.max(1, Math.round(Number(source.duration) / 60)) : 0,
      publicada: true,
      disponibleDesde: new Date('2026-12-01T12:00:00.000Z'),
      videoUrl: source.videoUrl || '',
      videoId: source.videoId || '',
      videoThumbnail: source.videoThumbnail || '',
      fuenteClaseId: String(source._id),
      fuenteProductoSlug: 'cuerpo-autonomo',
      prueba: true,
    });
  }

  const periodos = defaultBlocks();
  periodos[0].clases = clases;
  const cohortes = [
    {
      id: 'cohorte-enero-2027',
      slug: 'enero-2027',
      nombre: 'Enero 2027',
      empieza: new Date('2027-01-05T12:00:00.000Z'),
      activa: true,
    },
  ];

  console.log('Escuela', String(school._id));
  for (const clase of clases) {
    console.log(clase.codigo, clase.titulo, clase.videoId, `${clase.duracionMinutos} min`);
  }

  if (!CONFIRM) {
    console.log('Dry run. Volvé a correr con --confirm para escribir en TEST.');
    await mongoose.disconnect();
    return;
  }

  const program = await db.collection('trainingprograms').findOne({ productId: product._id });
  if (!program) throw new Error('TrainingProgram de Cuerpo Autónomo no encontrado');

  await db.collection('trainingprograms').updateOne(
    { _id: program._id },
    {
      $set: {
        escuelaId: school._id,
        modelo: 'clases-guiadas',
        periodos,
        cohortes,
        updatedAt: new Date(),
      },
    }
  );
  console.log('Programa de prueba guardado en TrainingProgram de TEST.');
  console.log('draft y publishedSnapshot no se modificaron.');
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
