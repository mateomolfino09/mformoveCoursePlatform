/**
 * Actualiza la identidad visible de Cuerpo Autónomo en TEST.
 * No toca precios, módulos, clases, compras ni producción.
 *
 * Uso:
 *   node scripts/updateCuerpoAutonomoIdentidadTest.js
 *   node scripts/updateCuerpoAutonomoIdentidadTest.js --confirm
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

const FAQ_REPLACEMENTS = [
  [
    'Sí. El gimnasio y otros deportes pueden convivir con la escuela. Cuerpo Autónomo no los reemplaza: suma una práctica para entender y entrenar el cuerpo.',
    'Sí. El gimnasio y otros deportes pueden convivir con esta formación. Cuerpo Autónomo no los reemplaza: suma una práctica para entender y entrenar el cuerpo.',
  ],
  [
    'Son encuentros grupales con Mateo para practicar movimiento, profundizar en lo que estamos aprendiendo y resolver dudas. El día y el horario se confirman dentro de la escuela.',
    'Son encuentros grupales con Mateo para practicar movimiento, profundizar en lo que estamos aprendiendo y resolver dudas. El día y el horario se confirman dentro de Cuerpo Autónomo.',
  ],
  [
    'La mentoría es un proceso individual. Cuerpo Autónomo es una escuela grupal: practicás a tu ritmo, te encontrás con el grupo cada semana y compartís el proceso con otras personas. No incluye una sesión individual.',
    'La mentoría es un proceso individual. Cuerpo Autónomo es una formación grupal: practicás a tu ritmo, te encontrás con el grupo cada semana y compartís el proceso con otras personas. No incluye una sesión individual.',
  ],
];

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const products = conn.collection('products');
  const product = await products.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  if (!product) throw new Error('TEST no tiene cuerpo-autonomo');

  const cfg = product.cursoConfig || {};
  const faqItems = (cfg.faq?.items || []).map((item) => {
    const replacement = FAQ_REPLACEMENTS.find(([from]) => item.respuesta === from);
    return replacement ? { ...item, respuesta: replacement[1] } : item;
  });

  const set = {
    'cursoConfig.hero.eyebrow': 'CUERPO AUTÓNOMO · FORMACIÓN DE MOVIMIENTO',
    'cursoConfig.highlights.titulos': [
      cfg.highlights?.titulos?.[0] || 'Un camino para aprender a entender y entrenar tu cuerpo.',
      'Empezamos por tres módulos que construyen las bases de tu práctica. Son herramientas para seguir desarrollando capacidades con más criterio.',
    ],
    'cursoConfig.planes.parrafosValor': [
      'Una formación para construir una práctica con dirección, aprender a entrenar tu cuerpo y moverte con más criterio.',
    ],
    'cursoConfig.faq.items': faqItems,
  };

  if (cfg.introHighlights?.imagenAlt) {
    set['cursoConfig.introHighlights.imagenAlt'] = 'Cuerpo Autónomo — la formación en práctica';
  }

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} TEST db=${conn.name}`);
  console.log(`eyebrow actual: "${cfg.hero?.eyebrow || ''}"`);
  console.log(`eyebrow nuevo: "${set['cursoConfig.hero.eyebrow']}"`);
  console.log(
    `opcionesPago se mantienen: ${((cfg.planes?.opcionesPago) || [])
      .map((p) => `${p.proveedor} ${p.monto}/${p.intervaloMeses}`)
      .join(', ')}`
  );
  console.log(
    `modulos se mantienen: ${(cfg.contenidoModulos || []).map((m) => m.titulo).join(', ')}`
  );

  if (CONFIRM) {
    await products.updateOne({ _id: product._id }, { $set: set });
    console.log('TEST: identidad de Cuerpo Autónomo actualizada.');
  } else {
    console.log('Dry-run. Pasá --confirm para escribir solo en TEST.');
  }

  await conn.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
