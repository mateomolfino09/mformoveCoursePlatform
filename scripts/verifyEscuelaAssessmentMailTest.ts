/**
 * Prueba el mail de evaluación completada en TEST.
 * No envía correos reales. No toca producción. No completa la evaluación del alumno TEST.
 */

import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import connectDB from '../src/config/connectDB';
import Users from '../src/models/userModel';
import Product from '../src/models/productModel';
import School from '../src/models/schoolModel';
import PhysicalAssessment from '../src/models/physicalAssessmentModel.js';
import PhysicalAssessmentStudentMail from '../src/models/physicalAssessmentStudentMailModel.js';
import { grantEscuelaAccessToEmail } from '../src/lib/grantEscuelaAccess';
import { escuelaIdForAssessmentProduct } from '../src/lib/physicalAssessment/escuelaScope.mjs';
import {
  notifyStudentAssessmentCompleted,
  notifyStudentAssessmentReviewed,
  previewStudentAssessmentMail,
  studentAssessmentMailLive,
} from '../src/lib/physicalAssessment/studentMail';
import { addDays } from '../src/lib/physicalAssessment/compare.mjs';

const EMAILS = {
  initial: 'assessment-mail-initial@example.com',
  skipped: 'assessment-mail-skipped@example.com',
  week12: 'assessment-mail-week12@example.com',
  follow: 'assessment-mail-follow@example.com',
  noAccess: 'assessment-mail-noaccess@example.com',
};

function assert(name: string, condition: unknown) {
  if (!condition) throw new Error(`FAIL ${name}`);
  console.log('ok', name);
}

function fullResults(options: { skipped?: boolean; reviewedAngles?: boolean } = {}) {
  const photos = { photoKey: 'assessment/test/foto.jpg' };
  const rows = [
    { testId: 'plegado', ...photos, angles: { hip_flexion: 72 } },
    { testId: 'sentadilla', ...photos, angles: { knee_angle: 48, hip_angle: 62, heel_raised: 0 } },
    { testId: 'hombros', ...photos, angles: { shoulder_flexion: 171 } },
    {
      testId: 'cadera',
      photos: [
        { slot: 'interna_izquierda', key: 'assessment/test/c1.jpg' },
        { slot: 'externa_izquierda', key: 'assessment/test/c2.jpg' },
        { slot: 'interna_derecha', key: 'assessment/test/c3.jpg' },
        { slot: 'externa_derecha', key: 'assessment/test/c4.jpg' },
      ],
      angles: { hip_ir_left: 34, hip_er_left: 41, hip_ir_right: 32, hip_er_right: 39 },
    },
    { testId: 'flexiones', reps: 8, variant: 'rodillas', videoKey: 'assessment/test/flexiones.mp4' },
    { testId: 'barra', seconds: 12, videoKey: 'assessment/test/barra.mp4' },
    { testId: 'silla', reps: 14, videoKey: 'assessment/test/silla.mp4' },
    { testId: 'saltos', reps: 18 },
    { testId: 'equilibrio', secondsLeft: 18, secondsRight: 20 },
    { testId: 'secuencia', description: 'Me sentí estable.', videoKey: 'assessment/test/secuencia.mp4' },
  ];
  if (options.skipped) {
    return rows.map((item) => (
      item.testId === 'saltos' || item.testId === 'cadera'
        ? { testId: item.testId, couldNotDo: true }
        : item
    ));
  }
  if (!options.reviewedAngles) {
    return rows.map((item) => ({ ...item, angles: item.testId === 'hombros' ? { shoulder_flexion: 171 } : item.angles }));
  }
  return rows;
}

async function cleanup() {
  const emails = Object.values(EMAILS);
  const users = await Users.find({ email: { $in: emails } }).select('_id');
  const userIds = users.map((user) => user._id);
  await PhysicalAssessmentStudentMail.deleteMany({ email: { $in: emails } });
  if (userIds.length) await PhysicalAssessment.deleteMany({ userId: { $in: userIds } });
  await Users.deleteMany({ email: { $in: emails } });
}

async function ensureStudent(email: string, name: string, adminId: string) {
  let user = await Users.findOne({ email });
  if (!user) {
    user = await Users.create({
      name,
      email,
      rol: 'User',
      password: 'AssessmentMailTest2026',
      validEmail: 'yes',
    });
  }
  const granted = await grantEscuelaAccessToEmail({
    email,
    durationKind: 'formacion',
    accessStartsAt: '2026-12-21',
    startsAt: '2027-01-05',
    assessmentOpensAt: '2026-12-21',
    source: 'manual',
    grantedByAdminId: adminId,
    sendMail: false,
  });
  if (!granted.ok) throw new Error(`No se pudo habilitar ${email}: ${granted.code}`);
  return Users.findOne({ email });
}

async function createCompleted(user: any, product: any, escuelaId: unknown, moment: string, sequence: number, completedAt: Date, results: unknown[], reviewStatus = 'pending') {
  return PhysicalAssessment.create({
    userId: user._id,
    productId: product._id,
    escuelaId,
    moment,
    sequence,
    status: 'completed',
    reviewStatus,
    completedAt,
    protocolVersion: 2,
    results,
  });
}

async function main() {
  const uri = process.env.MONGODB_URI || '';
  if (!uri.includes('clustertest')) throw new Error('MONGODB_URI no apunta a clustertest');
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    throw new Error('Este script no corre en producción');
  }
  assert('live_send_off', studentAssessmentMailLive() === false);

  await connectDB();
  await cleanup();

  const admin = await Users.findOne({ rol: 'Admin' }).select('_id').lean();
  if (!admin) throw new Error('No hay admin TEST');
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' });
  if (!product) throw new Error('No está el producto Cuerpo Autónomo');
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  const school = await School.findById(escuelaId).select('_id').lean();
  assert('escuela', Boolean(school));

  const testStudent = await Users.findOne({ email: 'evaluacion.test@example.com' }).select('_id').lean();
  const testAttempt = testStudent
    ? await PhysicalAssessment.findOne({ userId: testStudent._id, moment: 'week_0' }).select('status testIndex').lean()
    : null;

  const initialUser = await ensureStudent(EMAILS.initial, 'Alumno mail inicial', String(admin._id));
  const skippedUser = await ensureStudent(EMAILS.skipped, 'Alumno mail incompleto', String(admin._id));
  const week12User = await ensureStudent(EMAILS.week12, 'Alumno mail semana 12', String(admin._id));
  const followUser = await ensureStudent(EMAILS.follow, 'Alumno mail seguimiento', String(admin._id));
  const noAccessUser = await ensureStudent(EMAILS.noAccess, 'Alumno mail sin acceso', String(admin._id));

  const initial = await createCompleted(
    initialUser,
    product,
    escuelaId,
    'week_0',
    0,
    new Date('2026-12-24T15:00:00.000Z'),
    fullResults()
  );
  const first = await notifyStudentAssessmentCompleted(initial._id);
  const second = await notifyStudentAssessmentCompleted(initial._id);
  const initialMail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: initial._id, kind: 'completed' }).lean();
  assert('initial_dry_run', first.status === 'dry_run' && initialMail?.status === 'dry_run');
  assert('initial_duplicate', second.duplicate === true);
  assert('initial_recipient', initialMail?.email === EMAILS.initial);
  assert('initial_not_admin', initialMail?.email !== 'mformovers@gmail.com');
  assert('initial_pending_copy', String(initialMail?.html || '').includes('todavía las tengo que medir'));
  assert('initial_hides_unreviewed_angle', !String(initialMail?.html || '').includes('171°') && !String(initialMail?.html || '').includes('shoulder_flexion'));
  assert('initial_numeric', String(initialMail?.html || '').includes('Flexiones: 8, con rodillas'));
  assert('initial_progress_link', String(initialMail?.html || '').includes('https://mateomove.com/escuela/progreso'));
  assert('initial_no_ngrok', !String(initialMail?.html || '').includes('ngrok') && !String(initialMail?.html || '').includes('localhost'));
  assert('initial_personal', String(initialMail?.html || '').includes('Hola Alumno') && !String(initialMail?.html || '').includes('El equipo de MMOVE'));
  const formationWeek12 = addDays(new Date('2027-01-05T03:00:00.000Z'), 84);
  const earlyWeek12 = addDays(new Date('2026-12-24T15:00:00.000Z'), 84);
  const formationLabel = formationWeek12.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  const earlyLabel = earlyWeek12.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  assert('week12_from_formation', String(initialMail?.html || '').includes(formationLabel));
  assert('week12_not_from_early_completion', !String(initialMail?.html || '').includes(earlyLabel) || formationLabel === earlyLabel);
  assert('week12_formation_copy', String(initialMail?.html || '').includes('inicio oficial de la formación'));

  const skipped = await createCompleted(
    skippedUser,
    product,
    escuelaId,
    'week_0',
    0,
    new Date('2026-12-24T15:00:00.000Z'),
    fullResults({ skipped: true })
  );
  await notifyStudentAssessmentCompleted(skipped._id);
  const skippedMail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: skipped._id, kind: 'completed' }).lean();
  assert('skipped_copy', String(skippedMail?.html || '').includes('quedaron sin hacer'));
  assert('skipped_no_fake_reps', !String(skippedMail?.html || '').includes('Saltos: 18'));
  assert('skipped_list', /cadera/i.test(String(skippedMail?.html || '')) && /saltos/i.test(String(skippedMail?.html || '')));

  await PhysicalAssessment.updateOne({ _id: initial._id }, { $set: { reviewStatus: 'reviewed', reviewedAt: new Date() } });
  const reviewedFirst = await notifyStudentAssessmentReviewed(initial._id);
  const reviewedSecond = await notifyStudentAssessmentReviewed(initial._id);
  const reviewedMail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: initial._id, kind: 'reviewed' }).lean();
  const completedCount = await PhysicalAssessmentStudentMail.countDocuments({ assessmentId: initial._id, kind: 'completed' });
  assert('reviewed_dry_run', reviewedFirst.status === 'dry_run');
  assert('reviewed_duplicate', reviewedSecond.duplicate === true);
  assert('reviewed_brief', String(reviewedMail?.html || '').includes('ya quedaron cargadas las mediciones de movilidad'));
  assert('reviewed_not_full_summary', !String(reviewedMail?.html || '').includes('Esto es lo que quedó'));
  assert('completed_not_duplicated_by_review', completedCount === 1);

  const reviewedPreview = await previewStudentAssessmentMail({
    kind: 'completed',
    moment: 'week_0',
    scenario: 'reviewed',
    email: 'evaluacion.test@example.com',
  });
  assert('reviewed_results_show_angles', reviewedPreview.html.includes('Flexión de hombro: 171°'));
  assert('reviewed_results_named', reviewedPreview.html.includes('Rotación externa izquierda'));

  await createCompleted(week12User, product, escuelaId, 'week_0', 0, new Date('2026-12-24T15:00:00.000Z'), fullResults({ reviewedAngles: true }), 'reviewed');
  const week12 = await createCompleted(
    week12User,
    product,
    escuelaId,
    'week_12',
    0,
    new Date('2027-03-30T15:00:00.000Z'),
    fullResults()
  );
  await notifyStudentAssessmentCompleted(week12._id);
  const week12Mail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: week12._id, kind: 'completed' }).lean();
  const followUpDate = addDays(new Date('2027-03-30T15:00:00.000Z'), 84);
  const followUpLabel = followUpDate.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  assert('week12_subject', week12Mail?.subject === 'Tu evaluación de la semana 12');
  assert('week12_next_follow_up', String(week12Mail?.html || '').includes(followUpLabel));
  assert('week12_compares', String(week12Mail?.html || '').includes('de 8 a 8') || String(week12Mail?.html || '').includes('Esto es lo que se puede comparar'));

  await createCompleted(followUser, product, escuelaId, 'week_0', 0, new Date('2026-12-24T15:00:00.000Z'), fullResults(), 'reviewed');
  await createCompleted(followUser, product, escuelaId, 'week_12', 0, new Date('2027-03-30T15:00:00.000Z'), fullResults(), 'reviewed');
  const follow = await createCompleted(
    followUser,
    product,
    escuelaId,
    'follow_up',
    1,
    new Date('2027-06-22T15:00:00.000Z'),
    fullResults()
  );
  await notifyStudentAssessmentCompleted(follow._id);
  const followMail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: follow._id, kind: 'completed' }).lean();
  assert('follow_subject', String(followMail?.subject || '').toLowerCase().includes('seguimiento'));

  await Users.updateOne(
    { _id: noAccessUser._id },
    { $set: { 'escuelasAdquiridas.$[].status': 'revoked' } }
  );
  await createCompleted(noAccessUser, product, escuelaId, 'week_0', 0, new Date('2026-12-24T15:00:00.000Z'), fullResults(), 'reviewed');
  const noAccessWeek12 = await createCompleted(
    noAccessUser,
    product,
    escuelaId,
    'week_12',
    0,
    new Date('2027-03-30T15:00:00.000Z'),
    fullResults()
  );
  await notifyStudentAssessmentCompleted(noAccessWeek12._id);
  const noAccessMail = await PhysicalAssessmentStudentMail.findOne({ assessmentId: noAccessWeek12._id, kind: 'completed' }).lean();
  assert('undefined_next_date', String(noAccessMail?.html || '').includes('todavía no está definida'));

  const previewDir = path.join('/tmp', 'escuela-assessment-mail-preview');
  fs.mkdirSync(previewDir, { recursive: true });
  const variants = [
    ['inicial-pendiente', { kind: 'completed' as const, moment: 'week_0', scenario: 'pending' }],
    ['inicial-revisada', { kind: 'completed' as const, moment: 'week_0', scenario: 'reviewed' }],
    ['inicial-no-realizadas', { kind: 'completed' as const, moment: 'week_0', scenario: 'skipped' }],
    ['semana-12', { kind: 'completed' as const, moment: 'week_12', scenario: 'pending' }],
    ['seguimiento', { kind: 'completed' as const, moment: 'follow_up', scenario: 'pending' }],
    ['mediciones-disponibles', { kind: 'reviewed' as const, moment: 'week_0', scenario: 'reviewed' }],
  ] as const;
  const rendered = [];
  for (const [name, query] of variants) {
    const preview = await previewStudentAssessmentMail({ ...query, email: 'evaluacion.test@example.com' });
    fs.writeFileSync(path.join(previewDir, `${name}.html`), preview.html);
    rendered.push({ name, from: preview.from, to: preview.to, subject: preview.subject });
  }
  fs.writeFileSync(path.join(previewDir, 'index.json'), JSON.stringify(rendered, null, 2));

  const after = testStudent
    ? await PhysicalAssessment.findOne({ userId: testStudent._id, moment: 'week_0' }).select('status testIndex').lean()
    : null;
  assert('test_student_untouched', !testAttempt || (after?.status === testAttempt.status && after?.testIndex === testAttempt.testIndex));

  await cleanup();
  await mongoose.disconnect();
  console.log('preview', previewDir);
}

main().catch(async (error) => {
  console.error(error);
  try { await cleanup(); } catch {}
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
