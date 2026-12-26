/**
 * Restaura el copy de landing de Cuerpo Autónomo en TEST
 * leyendo la configuración de producción en solo lectura.
 *
 * No toca: publicado, opcionesPago, testimonios, clases, videos,
 * payment links ni contenidoModulos.
 *
 * Uso:
 *   node scripts/restoreCuerpoAutonomoLandingTest.js
 *   node scripts/restoreCuerpoAutonomoLandingTest.js --confirm
 */

require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM = process.argv.includes('--confirm');
const TEST_URI = process.env.MONGODB_URI;
const PROD_URI = process.env.MONGODB_URI_PRODUCTION;

if (!TEST_URI) {
  console.error('Falta MONGODB_URI en .env');
  process.exit(1);
}
if (!TEST_URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando.');
  process.exit(1);
}
if (!PROD_URI) {
  console.error('Falta MONGODB_URI_PRODUCTION para leer la landing anterior.');
  process.exit(1);
}

const LANDING_PATHS = [
  'hero',
  'navegacion',
  'betweenHero',
  'bannerAncho',
  'introHighlights',
  'outcomes',
  'highlights',
  'queIncluye',
  'fundador',
  'faq',
  'ctaFinal',
  'presentacionTestimonios',
];

const PLAN_COPY_PATHS = [
  'titulo',
  'parrafosValor',
  'copyUruguayLatam',
  'beneficiosTitulo',
  'beneficios',
  'ventaPorLlamada',
  'anclaId',
];

function pickLanding(cfg) {
  const set = {};
  for (const key of LANDING_PATHS) {
    if (cfg[key] !== undefined) set[`cursoConfig.${key}`] = cfg[key];
  }
  const planes = cfg.planes || {};
  for (const key of PLAN_COPY_PATHS) {
    if (planes[key] !== undefined) set[`cursoConfig.planes.${key}`] = planes[key];
  }
  return set;
}

async function main() {
  const prod = await mongoose.createConnection(PROD_URI).asPromise();
  const test = await mongoose.createConnection(TEST_URI).asPromise();
  const ProdProduct = prod.collection('products');
  const TestProduct = test.collection('products');

  const source = await ProdProduct.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  const target = await TestProduct.findOne({ 'cursoConfig.slug': 'cuerpo-autonomo' });
  if (!source) throw new Error('Producción no tiene cuerpo-autonomo');
  if (!target) throw new Error('TEST no tiene cuerpo-autonomo');

  const set = pickLanding(source.cursoConfig || {});
  if (set['cursoConfig.hero']) {
    set['cursoConfig.hero'] = {
      ...set['cursoConfig.hero'],
      rutaUsuarioSuscriptor: '/cuerpo-autonomo/contenido',
    };
  }
  const sourceHero = source.cursoConfig?.hero?.eyebrow || '';
  const targetHero = target.cursoConfig?.hero?.eyebrow || '';

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} TEST db=${test.name}`);
  console.log(`prod hero: "${sourceHero}"`);
  console.log(`test hero actual: "${targetHero}"`);
  console.log(`test publicado se mantiene: ${target.cursoConfig?.publicado}`);
  console.log(
    `test opcionesPago se mantienen: ${((target.cursoConfig?.planes?.opcionesPago) || [])
      .map((p) => `${p.proveedor} ${p.monto}/${p.intervaloMeses}`)
      .join(', ')}`
  );
  console.log(
    `modulos: ${(target.cursoConfig?.contenidoModulos || []).map((m) => m.titulo).join(', ')} (sin cambios)`
  );

  if (CONFIRM) {
    await TestProduct.updateOne({ _id: target._id }, { $set: set });
    await TestProduct.updateOne(
      { _id: target._id },
      {
        $set: {
          'cursoConfig.hero.eyebrow': 'CUERPO AUTÓNOMO · FORMACIÓN DE MOVIMIENTO',
          'cursoConfig.highlights.titulos.1':
            'Empezamos por tres módulos que construyen las bases de tu práctica. Son herramientas para seguir desarrollando capacidades con más criterio.',
          'cursoConfig.planes.parrafosValor': [
            'Una formación para construir una práctica con dirección, aprender a entrenar tu cuerpo y moverte con más criterio.',
          ],
        },
      }
    );
    console.log('TEST: landing de Cuerpo Autónomo restaurada desde producción (solo lectura).');
    console.log('TEST: identidad actualizada a FORMACIÓN DE MOVIMIENTO.');
  } else {
    console.log('Dry-run. Pasá --confirm para escribir solo en TEST.');
  }

  await prod.close();
  await test.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
