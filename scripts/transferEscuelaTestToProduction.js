/**
 * Traspasa el modelo de Escuela Online desde TEST hacia producción
 * y otorga un pasaje a los alumnos con Cuerpo Autónomo vigente.
 *
 * Copia: school, schooltraining, programa guiado, definición v2 de evaluación
 * y catálogo de media. No copia alumnos, evaluaciones, mails ni logs de TEST.
 * No activa cobros. No envía mails.
 *
 * Uso:
 *   node scripts/transferEscuelaTestToProduction.js            # dry-run
 *   node scripts/transferEscuelaTestToProduction.js --confirm  # escribe en PRODUCCIÓN
 *
 * Requiere MONGODB_URI (TEST / clustertest) y MONGODB_URI_PRODUCTION.
 */

require('dotenv').config();
const mongoose = require('mongoose');

const CONFIRM = process.argv.includes('--confirm');
const TEST_URI = process.env.MONGODB_URI;
const PROD_URI = process.env.MONGODB_URI_PRODUCTION;
const ESCUELA_SLUG = 'escuela-online';
const CA_SLUG = 'cuerpo-autonomo';

if (!TEST_URI || !TEST_URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (TEST). Abortando.');
  process.exit(1);
}
if (!PROD_URI) {
  console.error('Falta MONGODB_URI_PRODUCTION.');
  process.exit(1);
}
if (PROD_URI.includes('clustertest')) {
  console.error('MONGODB_URI_PRODUCTION apunta a clustertest. Abortando.');
  process.exit(1);
}
if (TEST_URI === PROD_URI) {
  console.error('TEST y producción no pueden ser la misma URI.');
  process.exit(1);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stripDoc(doc) {
  const next = clone(doc);
  delete next._id;
  delete next.__v;
  delete next.createdAt;
  delete next.updatedAt;
  return next;
}

function isActiveCaEntry(entry, productId, now) {
  if (String(entry?.productoId || '') !== String(productId)) return false;
  const status = entry?.status || 'active';
  if (status !== 'active') return false;
  if (!entry?.expiresAt) return true;
  return new Date(entry.expiresAt).getTime() > now.getTime();
}

function latestActiveCaEntry(user, productId, now) {
  const entries = (user.cursosAdquiridos || []).filter((entry) => isActiveCaEntry(entry, productId, now));
  if (!entries.length) return null;
  return entries.sort((a, b) => new Date(b.expiresAt || 0) - new Date(a.expiresAt || 0))[0];
}

function remapClassIds(periodos, classIdByVideo) {
  return (periodos || []).map((periodo) => ({
    ...periodo,
    clases: (periodo.clases || []).map((clase) => {
      const mapped = classIdByVideo.get(String(clase.videoId || ''));
      return {
        ...clase,
        fuenteClaseId: mapped || clase.fuenteClaseId || '',
        fuenteProductoSlug: 'cuerpo-autonomo',
      };
    }),
  }));
}

async function main() {
  const testConn = await mongoose.createConnection(TEST_URI).asPromise();
  const prodConn = await mongoose.createConnection(PROD_URI).asPromise();
  const testDb = testConn.db;
  const prodDb = prodConn.db;

  if (prodConn.name === testConn.name) {
    throw new Error('La conexión de producción resolvió la misma base que TEST.');
  }

  const testSchool = await testDb.collection('schools').findOne({ slug: ESCUELA_SLUG });
  const testCa = await testDb.collection('products').findOne({ tipo: 'curso', 'cursoConfig.slug': CA_SLUG });
  const prodCa = await prodDb.collection('products').findOne({ tipo: 'curso', 'cursoConfig.slug': CA_SLUG });
  if (!testSchool || !testCa) throw new Error('Falta Escuela o Cuerpo Autónomo en TEST.');
  if (!prodCa) throw new Error('Falta Cuerpo Autónomo en producción.');

  const testProgram = await testDb.collection('trainingprograms').findOne({ productId: testCa._id });
  const testTraining = await testDb.collection('schooltrainings').findOne({ escuelaId: testSchool._id });
  const testDefinition = await testDb.collection('physicalassessmentdefinitions').findOne({ productId: testCa._id });
  const testMedia = await testDb.collection('physicalassessmentmedias').find({}).toArray();
  if (!testProgram || !testDefinition) throw new Error('Falta el programa o la definición de evaluación en TEST.');

  const prodClasses = await prodDb.collection('courseclasses')
    .find({ productId: prodCa._id })
    .project({ _id: 1, videoId: 1, name: 1 })
    .toArray();
  const classIdByVideo = new Map(
    prodClasses.filter((item) => item.videoId).map((item) => [String(item.videoId), String(item._id)])
  );

  const missingVideos = [];
  for (const periodo of testProgram.periodos || []) {
    for (const clase of periodo.clases || []) {
      if (clase.videoId && !classIdByVideo.has(String(clase.videoId))) {
        missingVideos.push(clase.codigo || clase.titulo || clase.videoId);
      }
    }
  }
  if (missingVideos.length) {
    throw new Error(`Producción no tiene las clases fuente: ${missingVideos.join(', ')}`);
  }

  const prodSchoolExisting = await prodDb.collection('schools').findOne({ slug: ESCUELA_SLUG });
  const prodProgramExisting = await prodDb.collection('trainingprograms').findOne({ productId: prodCa._id });
  const prodDefinitionExisting = await prodDb.collection('physicalassessmentdefinitions').findOne({ productId: prodCa._id });
  const prodAdmin = await prodDb.collection('users').findOne({ rol: 'Admin' }, { projection: { _id: 1 } });
  if (!prodAdmin) throw new Error('No hay un Admin en producción para registrar el pasaje.');

  const now = new Date();
  const cohortStart = ((testProgram.cohortes || []).find((item) => item.activa) || {}).empieza
    || new Date('2027-01-05T12:00:00.000Z');

  const prodUsers = await prodDb.collection('users')
    .find({ 'cursosAdquiridos.productoId': prodCa._id })
    .project({ _id: 1, cursosAdquiridos: 1, escuelasAdquiridas: 1 })
    .toArray();

  const grants = [];
  for (const user of prodUsers) {
    const caEntry = latestActiveCaEntry(user, prodCa._id, now);
    if (!caEntry) continue;
    grants.push({
      userId: user._id,
      expiresAt: caEntry.expiresAt || null,
      already: Boolean(prodSchoolExisting && (user.escuelasAdquiridas || []).some(
        (entry) => String(entry.escuelaId) === String(prodSchoolExisting._id) && (entry.status || 'active') === 'active'
      )),
    });
  }

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} producción db=${prodConn.name}`);
  console.log(`school TEST ${testSchool._id} -> prod ${prodSchoolExisting ? prodSchoolExisting._id : 'nueva'}`);
  console.log(`CA prod ${prodCa._id}`);
  console.log(`definición TEST v${testDefinition.protocolVersion} tests=${(testDefinition.tests || []).length}`);
  console.log(`definición prod actual tests=${prodDefinitionExisting ? (prodDefinitionExisting.tests || []).length : 0}`);
  console.log(`media TEST ${testMedia.length}`);
  console.log(`programa periodos=${(testProgram.periodos || []).length} clases=${(testProgram.periodos || []).reduce((n, p) => n + (p.clases || []).length, 0)}`);
  console.log(`cobroActivo queda en false`);
  console.log(`pasajes CA vigentes: ${grants.length} (ya tenían Escuela: ${grants.filter((item) => item.already).length})`);

  if (!CONFIRM) {
    console.log('Dry-run. Pasá --confirm para escribir solo en producción.');
    await testConn.close();
    await prodConn.close();
    return;
  }

  const schoolDoc = stripDoc(testSchool);
  schoolDoc.productos = (schoolDoc.productos || []).map((item) => ({
    ...item,
    productId: item.slug === CA_SLUG ? prodCa._id : item.productId,
  }));
  schoolDoc.oferta = {
    ...(schoolDoc.oferta || {}),
    cobroActivo: false,
    paymentLinks: { pagoUnico: '', cuotas: '' },
  };
  schoolDoc.updatedAt = now;
  await prodDb.collection('schools').updateOne(
    { slug: ESCUELA_SLUG },
    { $set: schoolDoc, $setOnInsert: { createdAt: testSchool.createdAt || now } },
    { upsert: true }
  );
  const prodSchool = await prodDb.collection('schools').findOne({ slug: ESCUELA_SLUG });

  if (testTraining) {
    const trainingDoc = stripDoc(testTraining);
    trainingDoc.escuelaId = prodSchool._id;
    trainingDoc.bloques = remapClassIds(trainingDoc.bloques || trainingDoc.periodos || [], classIdByVideo);
    delete trainingDoc.periodos;
    trainingDoc.updatedAt = now;
    await prodDb.collection('schooltrainings').updateOne(
      { escuelaId: prodSchool._id },
      { $set: trainingDoc, $setOnInsert: { createdAt: testTraining.createdAt || now } },
      { upsert: true }
    );
  }

  const periodos = remapClassIds(testProgram.periodos || [], classIdByVideo);
  const programSet = {
    productId: prodCa._id,
    escuelaId: prodSchool._id,
    modelo: testProgram.modelo || 'clases-guiadas',
    periodos,
    cohortes: testProgram.cohortes || [],
    updatedAt: now,
  };
  if (prodProgramExisting) {
    await prodDb.collection('trainingprograms').updateOne(
      { _id: prodProgramExisting._id },
      { $set: programSet }
    );
  } else {
    await prodDb.collection('trainingprograms').insertOne({
      ...programSet,
      status: testProgram.status || 'published',
      revision: 0,
      draft: {},
      publishedSnapshot: null,
      revisionLog: [],
      createdAt: now,
    });
  }

  const definitionSet = stripDoc(testDefinition);
  definitionSet.productId = prodCa._id;
  definitionSet.escuelaId = prodSchool._id;
  definitionSet.updatedAt = now;
  if (prodDefinitionExisting) {
    if (!(definitionSet.legacyTests || []).length && (prodDefinitionExisting.tests || []).length) {
      definitionSet.legacyTests = prodDefinitionExisting.tests;
    }
    await prodDb.collection('physicalassessmentdefinitions').updateOne(
      { _id: prodDefinitionExisting._id },
      { $set: definitionSet }
    );
  } else {
    await prodDb.collection('physicalassessmentdefinitions').insertOne({
      ...definitionSet,
      createdAt: now,
    });
  }

  for (const media of testMedia) {
    const mediaDoc = stripDoc(media);
    delete mediaDoc.createdBy;
    mediaDoc.updatedAt = now;
    await prodDb.collection('physicalassessmentmedias').updateOne(
      { key: media.key },
      { $set: mediaDoc, $setOnInsert: { createdAt: media.createdAt || now } },
      { upsert: true }
    );
  }

  let granted = 0;
  let skipped = 0;
  for (const item of grants) {
    const user = await prodDb.collection('users').findOne(
      { _id: item.userId },
      { projection: { escuelasAdquiridas: 1 } }
    );
    const already = (user.escuelasAdquiridas || []).some(
      (entry) => String(entry.escuelaId) === String(prodSchool._id) && (entry.status || 'active') !== 'revoked'
    );
    if (already) {
      skipped += 1;
    } else {
      const expiresAt = item.expiresAt ? new Date(item.expiresAt) : null;
      await prodDb.collection('users').updateOne(
        { _id: item.userId },
        {
          $push: {
            escuelasAdquiridas: {
              escuelaId: prodSchool._id,
              fechaInscripcion: now,
              startsAt: new Date(cohortStart),
              accessStartsAt: now,
              assessmentOpensAt: now,
              metodoPago: 'gratis',
              transaccionId: `compat-ca-escuela:${String(item.userId)}:${now.getTime()}`,
              monto: 0,
              moneda: 'USD',
              source: 'compat_cuerpo_autonomo',
              durationKind: expiresAt ? 'personalizada' : 'indefinida',
              cohorte: (prodSchool.oferta && prodSchool.oferta.cohorte) || 'enero-2027',
              grantedByAdminId: prodAdmin._id,
              status: 'active',
              expiresAt,
            },
          },
        }
      );
      granted += 1;
    }

    await prodDb.collection('physicalassessmentnotices').updateOne(
      { userId: item.userId, productId: prodCa._id, moment: 'week_0', sequence: 0 },
      {
        $setOnInsert: {
          escuelaId: prodSchool._id,
          activatedAt: now,
          dismissedAt: null,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
  }

  const verifySchool = await prodDb.collection('schools').findOne({ slug: ESCUELA_SLUG });
  const verifyDefinition = await prodDb.collection('physicalassessmentdefinitions').findOne({ productId: prodCa._id });
  const verifyMedia = await prodDb.collection('physicalassessmentmedias').countDocuments();
  const verifyProgram = await prodDb.collection('trainingprograms').findOne({ productId: prodCa._id });
  const verifyGranted = await prodDb.collection('users').countDocuments({
    'escuelasAdquiridas.escuelaId': verifySchool._id,
    'escuelasAdquiridas.status': 'active',
  });

  console.log('Producción actualizada.');
  console.log(`school ${verifySchool._id} publicado=${verifySchool.publicado} cobroActivo=${Boolean(verifySchool.oferta && verifySchool.oferta.cobroActivo)}`);
  console.log(`definición v${verifyDefinition.protocolVersion} tests=${(verifyDefinition.tests || []).length} intro=${verifyDefinition.introVideoKey ? 'si' : 'no'}`);
  console.log(`media ${verifyMedia}`);
  console.log(`programa clases=${((verifyProgram && verifyProgram.periodos) || []).reduce((n, p) => n + (p.clases || []).length, 0)}`);
  console.log(`pasajes nuevos=${granted} ya tenían=${skipped} activos=${verifyGranted}`);

  await testConn.close();
  await prodConn.close();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
