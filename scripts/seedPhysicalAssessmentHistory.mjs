// Reescribe el historial de evaluación de una cuenta de prueba.
// Uso: node scripts/seedPhysicalAssessmentHistory.mjs --email mformovers@gmail.com
// Solo corre si la base conectada se llama test.

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { addDays } from '../src/lib/physicalAssessment/compare.mjs';
import { freshQuestions, freshTests } from '../src/lib/physicalAssessment/catalog.mjs';

function arg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : '';
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq);
    if (process.env[key]) continue;
    process.env[key] = trimmed.slice(eq + 1).replace(/^['"]|['"]$/g, '');
  }
}

function resultFor(test, stage) {
  const optionsSnapshot = (test.options || []).map((option) => ({ value: option.value, label: option.label }));
  const base = {
    testId: test.id,
    level: '',
    reps: null,
    variant: '',
    secondsRight: null,
    secondsLeft: null,
    couldNotDo: false,
    note: '',
    optionsSnapshot,
    photoKey: '',
    photoMeta: {},
    angles: null,
    landmarks: null,
    angleSource: '',
    modelVersion: '',
  };
  if (test.id === 'plegado') return { ...base, level: String(Math.min(5, 2 + stage)) };
  if (test.id === 'sentadilla') return { ...base, level: String(Math.min(4, 1 + stage)) };
  if (test.id === 'flexiones') return { ...base, variant: stage === 0 ? 'rodillas' : stage === 1 ? 'rodillas' : 'completas', reps: 8 + stage * 3 };
  if (test.id === 'silla') return { ...base, reps: 12 + stage * 3 };
  if (test.id === 'equilibrio') return { ...base, secondsRight: 18 + stage * 8, secondsLeft: 14 + stage * 7 };
  if (test.id === 'hombros') return { ...base, level: String(Math.min(4, 2 + stage)) };
  return base;
}

function answersFor(questions, moment, values) {
  return questions
    .filter((question) => question.active !== false && (question.moments || []).includes(moment))
    .map((question) => ({
      questionId: question.id,
      group: question.group,
      promptSnapshot: question.prompt,
      value: String(values[question.id] ?? ''),
    }))
    .filter((answer) => answer.value);
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));
  const email = String(arg('--email') || 'mformovers@gmail.com').trim().toLowerCase();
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
  const { default: PhysicalAssessment } = await import('../src/models/physicalAssessmentModel.js');
  const { default: PhysicalAssessmentWindow } = await import('../src/models/physicalAssessmentWindowModel.js');
  const { default: PhysicalAssessmentNotice } = await import('../src/models/physicalAssessmentNoticeModel.js');
  const { default: PhysicalAssessmentMail } = await import('../src/models/physicalAssessmentMailModel.js');
  const { default: PhysicalAssessmentDefinition } = await import('../src/models/physicalAssessmentDefinitionModel.js');

  const user = await Users.findOne({ email }).select('_id email');
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' }).select('_id');
  if (!user || !product) {
    console.error('No encontré el alumno o el curso en la base de prueba.');
    await mongoose.disconnect();
    process.exit(1);
  }

  const definition = await PhysicalAssessmentDefinition.findOne({ productId: product._id });
  const tests = (definition?.tests?.length ? definition.tests : freshTests()).filter((test) => test.active !== false);
  const questions = definition?.questions?.length ? definition.questions : freshQuestions();

  const week0At = new Date('2026-04-04T15:00:00.000Z');
  const week12At = addDays(week0At, 84);
  const follow1At = addDays(week12At, 84);
  const follow2Opens = addDays(follow1At, 84);

  const stages = [
    {
      moment: 'week_0',
      sequence: 0,
      completedAt: week0At,
      values: {
        trains: 'Camino y hago movilidad 2 veces por semana',
        goal: 'Moverme con más soltura y menos rigidez',
        discomfort: 'Espalda baja al final del día',
        awareness: '5',
        mobility: '4',
        strength: '4',
        autonomy: '3',
      },
      reflection: '',
    },
    {
      moment: 'week_12',
      sequence: 0,
      completedAt: week12At,
      values: {
        awareness: '7',
        mobility: '6',
        strength: '6',
        autonomy: '5',
        reflection: 'Me siento más estable y noto menos rigidez al levantarme.',
      },
      reflection: 'Me siento más estable y noto menos rigidez al levantarme.',
    },
    {
      moment: 'follow_up',
      sequence: 1,
      completedAt: follow1At,
      values: {
        awareness: '8',
        mobility: '7',
        strength: '7',
        autonomy: '6',
        reflection: 'Puedo sostener la sentadilla más tiempo y el equilibrio mejoró.',
      },
      reflection: 'Puedo sostener la sentadilla más tiempo y el equilibrio mejoró.',
    },
  ];

  await PhysicalAssessment.deleteMany({ userId: user._id, productId: product._id });
  await PhysicalAssessmentWindow.deleteMany({ userId: user._id, productId: product._id });
  await PhysicalAssessmentNotice.deleteMany({ userId: user._id, productId: product._id });
  await PhysicalAssessmentMail.deleteMany({ userId: user._id, productId: product._id });

  for (const [index, stage] of stages.entries()) {
    const answers = answersFor(questions, stage.moment, stage.values);
    await PhysicalAssessment.create({
      userId: user._id,
      productId: product._id,
      moment: stage.moment,
      sequence: stage.sequence,
      status: 'completed',
      step: 'review',
      testIndex: tests.length - 1,
      startedAt: stage.completedAt,
      completedAt: stage.completedAt,
      context: {
        trainsNow: stage.values.trains || '',
        goal: stage.values.goal || '',
        discomfort: stage.values.discomfort || '',
      },
      perception: {
        awareness: Number(stage.values.awareness),
        mobility: Number(stage.values.mobility),
        strength: Number(stage.values.strength),
        autonomy: Number(stage.values.autonomy),
      },
      reflection: stage.reflection,
      answers,
      results: tests.map((test) => resultFor(test, index)),
    });
  }

  await PhysicalAssessmentNotice.create({
    userId: user._id,
    productId: product._id,
    moment: 'week_0',
    sequence: 0,
    activatedAt: week0At,
    dismissedAt: week0At,
  });
  await PhysicalAssessmentNotice.create({
    userId: user._id,
    productId: product._id,
    moment: 'follow_up',
    sequence: 2,
    activatedAt: follow2Opens,
    dismissedAt: null,
  });

  console.log(`Historial reescrito para ${email}`);
  console.log(`Inicial ${week0At.toISOString().slice(0, 10)}`);
  console.log(`Semana 12 ${week12At.toISOString().slice(0, 10)}`);
  console.log(`Seguimiento 1 ${follow1At.toISOString().slice(0, 10)}`);
  console.log(`Seguimiento 2 se habilita ${follow2Opens.toISOString().slice(0, 10)}`);
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : 'No se pudo reescribir el historial.');
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
