/**
 * Recorre la evaluación v2 con la cuenta de prueba, en desarrollo.
 * No toca otros usuarios ni manda mails.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../src/config/connectDB';
import Users from '../src/models/userModel';
import PhysicalAssessment from '../src/models/physicalAssessmentModel';
import PhysicalAssessmentNotice from '../src/models/physicalAssessmentNoticeModel';
import PhysicalAssessmentWindow from '../src/models/physicalAssessmentWindowModel';
import { ASSESSMENT_TEST_EMAIL, assessmentDevResetAllowed } from '../src/lib/physicalAssessment/devReset.mjs';

dotenv.config();

const BASE = process.env.ASSESSMENT_DEV_BASE || 'http://localhost:3001';
const SLUG = 'cuerpo-autonomo';
const PASSWORD = 'EvaluacionTest2026';
const JPEG = Buffer.from(
  'ffd8ffe000104a46494600010100000100010000ffdb004300080606070605080707070909080a0c140d0c0b0b0c1912130f141d1a1f1e1d1a1c1c20242e2720222c231c1c2837292c30313434341f27393d38323c2e333432ffc0000b080001000101011100ffc4001f0000010501010101010100000000000000000102030405060708090a0bffc400b5100002010303020403050504040000017d01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9faffda000c03010002110311003f00f7ffd9',
  'hex'
);

const report: Record<string, unknown> = {};

function cookie(token: string) {
  return `userToken=${token}`;
}

async function api(token: string, url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set('cookie', cookie(token));
  if (init.body && !(init.body instanceof Buffer) && typeof init.body === 'string' && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function answers(extra: Record<string, string> = {}) {
  return {
    trains: 'Prueba local, 2 veces por semana',
    goal: 'Probar el recorrido de la evaluación',
    awareness: '6',
    mobility: '6',
    strength: '6',
    autonomy: '6',
    ...extra,
  };
}

function score(id: string, moment: 'week_0' | 'week_12') {
  const bump = moment === 'week_12' ? 2 : 0;
  if (id === 'flexiones') return { variant: 'rodillas', reps: 8 + bump };
  if (id === 'barra') return { seconds: 12 + bump };
  if (id === 'silla' || id === 'saltos') return { reps: id === 'saltos' ? 10 + bump : 14 + bump };
  if (id === 'equilibrio') return { secondsRight: 20 + bump, secondsLeft: 18 + bump };
  if (id === 'secuencia') return { description: moment === 'week_12' ? 'Segunda prueba, más fluida.' : 'Primera prueba de secuencia.' };
  return {};
}

async function uploadPhoto(token: string, moment: string, sequence: number, testId: string, slot: string) {
  const signed = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/foto`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'sign',
      moment,
      sequence,
      testId,
      slot,
      size: JPEG.length,
      contentType: 'image/jpeg',
    }),
  });
  if (signed.status !== 200) throw new Error(`sign foto ${testId}/${slot}: ${signed.status} ${signed.json.error || ''}`);
  const put = await fetch(signed.json.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    body: JPEG,
  });
  if (!put.ok) throw new Error(`put foto ${testId}/${slot}: ${put.status}`);
  const confirmed = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/foto`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'confirm',
      key: signed.json.key,
      moment,
      sequence,
      testId,
      slot,
      size: JPEG.length,
      width: 1,
      height: 1,
      orientation: 'portrait',
      capturedAt: new Date().toISOString(),
      bodySide: slot.includes('derecha') ? 'right' : 'left',
    }),
  });
  if (confirmed.status !== 200) throw new Error(`confirm foto ${testId}/${slot}: ${confirmed.json.error || confirmed.status}`);
  return confirmed.json.photoKey as string;
}

async function uploadVideo(token: string, moment: string, sequence: number, testId: string, file: Buffer, name: string) {
  const signed = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'sign',
      moment,
      sequence,
      testId,
      size: file.length,
      contentType: 'video/mp4',
      fileName: name,
    }),
  });
  if (signed.status !== 200) throw new Error(`sign video ${testId}: ${signed.status} ${signed.json.error || ''}`);
  const put = await fetch(signed.json.uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': signed.json.contentType || 'video/mp4' },
    body: file,
  });
  if (!put.ok) throw new Error(`put video ${testId}: ${put.status}`);
  const confirmed = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia`, {
    method: 'POST',
    body: JSON.stringify({ action: 'confirm', key: signed.json.key, moment, sequence, testId }),
  });
  if (confirmed.status !== 200) throw new Error(`confirm video ${testId}: ${confirmed.json.error || confirmed.status}`);
  return confirmed.json.videoKey as string;
}

async function finish(token: string, state: any, moment: 'week_0' | 'week_12', sequence: number) {
  const tests = state.definition.tests as { id: string; photoSlots?: string[]; videoRequired?: boolean }[];
  const saved = new Map((state.attempt?.results || []).map((item: { testId: string }) => [item.testId, item]));
  const results = tests.map((test) => ({
    testId: test.id,
    couldNotDo: false,
    note: '',
    ...(saved.get(test.id) || {}),
    ...score(test.id, moment),
  }));
  const savedPut = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`, {
    method: 'PUT',
    body: JSON.stringify({
      action: 'complete',
      moment,
      sequence,
      step: 'review',
      testIndex: tests.length - 1,
      answers: answers(),
      results,
    }),
  });
  if (savedPut.status !== 200) throw new Error(`complete ${moment}: ${savedPut.json.error || savedPut.status}`);
  return savedPut.json;
}

async function main() {
  if (!assessmentDevResetAllowed()) throw new Error('Solo desarrollo sobre clustertest.');
  await connectDB();
  const testUser = await Users.findOne({ email: ASSESSMENT_TEST_EMAIL }).select('_id').lean();
  if (!testUser) throw new Error('Falta la cuenta de prueba');
  const beforeOthers = await PhysicalAssessment.countDocuments({ userId: { $ne: testUser._id } });
  const login = await fetch(`${BASE}/api/user/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: ASSESSMENT_TEST_EMAIL, password: PASSWORD }),
  });
  const loginJson = await login.json();
  if (!login.ok || !loginJson.token) throw new Error(`login ${login.status}`);
  const token = loginJson.token as string;
  const resetFirst = await api(token, `${BASE}/api/dev/reset-assessment`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  if (resetFirst.status !== 200) throw new Error(`reinicio inicial ${resetFirst.json.error || resetFirst.status}`);

  const opened = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  if (opened.status !== 200) throw new Error(`abrir ${opened.status} ${opened.json.error || ''}`);
  const tests = opened.json.definition.tests as {
    id: string;
    block?: string;
    photoSlots?: string[];
    demoVideoKey?: string;
    previewVideoKey?: string;
    cameraGuide?: string;
  }[];
  report.acceso = {
    current: opened.json.current?.label,
    moment: opened.json.current?.moment,
    blocks: {
      movilidad: tests.filter((item) => item.block === 'movilidad').map((item) => item.id),
      fuerza: tests.filter((item) => item.block === 'fuerza').map((item) => item.id),
      capacidad: tests.filter((item) => item.block === 'capacidad').map((item) => item.id),
    },
    caderaSlots: tests.find((item) => item.id === 'cadera')?.photoSlots,
    demos: Object.fromEntries(tests.map((item) => [item.id, Boolean(item.demoVideoKey && item.previewVideoKey)])),
    saltosGuide: tests.find((item) => item.id === 'saltos')?.cameraGuide,
    secuenciaGuide: tests.find((item) => item.id === 'secuencia')?.cameraGuide,
  };

  const partial = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`, {
    method: 'PUT',
    body: JSON.stringify({
      action: 'save',
      moment: 'week_0',
      sequence: 0,
      step: 'test',
      testIndex: 1,
      answers: answers(),
      results: [{ testId: 'flexiones', variant: 'rodillas', reps: 8, couldNotDo: false }],
    }),
  });
  if (partial.status !== 200) throw new Error(`parcial ${partial.json.error || partial.status}`);
  const resumed = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  report.parcial = {
    step: resumed.json.attempt?.step,
    testIndex: resumed.json.attempt?.testIndex,
    flexiones: (resumed.json.attempt?.results || []).find((item: { testId: string }) => item.testId === 'flexiones')?.reps,
  };

  const incomplete = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`, {
    method: 'PUT',
    body: JSON.stringify({
      action: 'complete',
      moment: 'week_0',
      sequence: 0,
      step: 'review',
      answers: answers(),
      results: [{ testId: 'flexiones', variant: 'rodillas', reps: 8 }],
    }),
  });
  report.validacionIncompleta = { status: incomplete.status, error: incomplete.json.error };

  const consent = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/foto`, {
    method: 'POST',
    body: JSON.stringify({ action: 'consent', privacy: true, research: false }),
  });
  if (consent.status !== 200) throw new Error(`consentimiento ${consent.json.error || consent.status}`);

  const badSlot = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/foto`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'sign',
      moment: 'week_0',
      sequence: 0,
      testId: 'cadera',
      slot: 'perfil',
      size: JPEG.length,
      contentType: 'image/jpeg',
    }),
  });
  report.tomaInvalida = { status: badSlot.status, error: badSlot.json.error };

  const bigVideo = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'sign',
      moment: 'week_0',
      sequence: 0,
      testId: 'saltos',
      size: 90 * 1024 * 1024,
      contentType: 'video/mp4',
      fileName: 'grande.mp4',
    }),
  });
  report.videoGrande = { status: bigVideo.status, error: bigVideo.json.error };
  const badType = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia`, {
    method: 'POST',
    body: JSON.stringify({
      action: 'sign',
      moment: 'week_0',
      sequence: 0,
      testId: 'saltos',
      size: 1000,
      contentType: 'text/plain',
      fileName: 'nota.txt',
    }),
  });
  report.videoTipo = { status: badType.status, error: badType.json.error };

  const photoKeys: Record<string, string> = {};
  for (const test of tests.filter((item) => ['plegado', 'sentadilla', 'hombros', 'cadera'].includes(item.id))) {
    for (const slot of test.photoSlots || ['perfil']) {
      photoKeys[`${test.id}:${slot}`] = await uploadPhoto(token, 'week_0', 0, test.id, slot);
    }
  }
  const dir = mkdtempSync(path.join(tmpdir(), 'eval-video-'));
  const videoPath = path.join(dir, 'prueba.mp4');
  execFileSync('ffmpeg', [
    '-y', '-f', 'lavfi', '-i', 'color=c=black:s=160x90:d=1',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', videoPath,
  ], { stdio: 'ignore' });
  const video = writeFileSync ? await import('node:fs/promises').then((fs) => fs.readFile(videoPath)) : Buffer.alloc(0);
  const saltosKey = await uploadVideo(token, 'week_0', 0, 'saltos', video, 'saltos.mp4');
  const secuenciaKey = await uploadVideo(token, 'week_0', 0, 'secuencia', video, 'secuencia.mp4');
  report.archivos = { fotos: Object.keys(photoKeys).length, saltosKey: Boolean(saltosKey), secuenciaKey: Boolean(secuenciaKey) };

  const latest = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  await finish(token, latest.json, 'week_0', 0);
  const progress = await api(token, `${BASE}/api/curso/${SLUG}/progreso`);
  report.evolucion = {
    status: progress.status,
    pruebas: (progress.json.tests || []).map((item: { id: string; points: { text?: string; photoKey?: string; videoKey?: string; photos?: unknown[] }[] }) => ({
      id: item.id,
      text: item.points?.[0]?.text,
      photos: (item.points?.[0]?.photos || []).length || (item.points?.[0]?.photoKey ? 1 : 0),
      video: Boolean(item.points?.[0]?.videoKey),
    })),
  };

  const admin = await Users.findOne({ rol: 'Admin' }).select('_id').lean();
  if (!admin) throw new Error('Sin admin de prueba');
  const adminToken = jwt.sign({ userId: String(admin._id) }, process.env.NEXTAUTH_SECRET as string, { expiresIn: '1h' });
  const productId = opened.json.productId as string;
  const adminView = await api(adminToken, `${BASE}/api/admin/physical-assessment?productId=${productId}`);
  const row = (adminView.json.rows || []).find((item: { email: string }) => item.email === ASSESSMENT_TEST_EMAIL);
  const plegado = row?.progress?.tests?.find((item: { id?: string; name?: string }) => item.id === 'plegado' || item.name?.includes('Plegado'));
  const point = plegado?.points?.[0];
  const angles = await api(adminToken, `${BASE}/api/admin/physical-assessment`, {
    method: 'POST',
    body: JSON.stringify({
      productId,
      action: 'save-angles',
      assessmentId: point?.assessmentId,
      testId: 'plegado',
      angles: { hip_flexion: 72 },
      landmarks: { hip: { x: 0.4, y: 0.5 }, shoulder: { x: 0.4, y: 0.2 }, knee: { x: 0.5, y: 0.8 } },
    }),
  });
  const videoRead = await api(adminToken, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia?key=${encodeURIComponent(saltosKey)}`);
  const stranger = await Users.findOne({ email: { $ne: ASSESSMENT_TEST_EMAIL }, rol: 'User' }).select('_id').lean();
  const strangerToken = stranger
    ? jwt.sign({ userId: String(stranger._id) }, process.env.NEXTAUTH_SECRET as string, { expiresIn: '10m' })
    : '';
  const forbidden = strangerToken
    ? await api(strangerToken, `${BASE}/api/curso/${SLUG}/evaluacion/evidencia?key=${encodeURIComponent(saltosKey)}`)
    : { status: 0, json: {} };
  report.admin = {
    status: adminView.status,
    alumno: Boolean(row),
    angulos: angles.status,
    videoAdmin: videoRead.status,
    videoAjeno: forbidden.status,
  };

  const user = await Users.findOne({ email: ASSESSMENT_TEST_EMAIL }).select('_id').lean();
  await PhysicalAssessmentWindow.findOneAndUpdate(
    { userId: user?._id, productId, moment: 'week_12', sequence: 0 },
    { $set: { opensAt: new Date(), manual: true } },
    { upsert: true }
  );
  await PhysicalAssessmentNotice.updateOne(
    { userId: user?._id, productId, moment: 'week_12', sequence: 0 },
    { $setOnInsert: { activatedAt: new Date(), dismissedAt: null } },
    { upsert: true }
  );
  const secondOpen = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  if (secondOpen.json.current?.moment !== 'week_12') {
    throw new Error(`la segunda evaluación no abrió: ${secondOpen.json.current?.moment || 'ninguna'}`);
  }
  for (const test of tests.filter((item) => ['plegado', 'sentadilla', 'hombros', 'cadera'].includes(item.id))) {
    for (const slot of test.photoSlots || ['perfil']) {
      await uploadPhoto(token, 'week_12', 0, test.id, slot);
    }
  }
  await uploadVideo(token, 'week_12', 0, 'saltos', video, 'saltos-2.mp4');
  await uploadVideo(token, 'week_12', 0, 'secuencia', video, 'secuencia-2.mp4');
  const secondState = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  await finish(token, secondState.json, 'week_12', 0);
  const compared = await api(token, `${BASE}/api/curso/${SLUG}/progreso`);
  report.comparacion = {
    opciones: (compared.json.options || []).map((item: { label: string }) => item.label),
    cambios: (compared.json.comparison || []).length,
    ejemplo: (compared.json.comparison || []).slice(0, 3),
  };

  const resetOther = await api(token, `${BASE}/api/dev/reset-assessment`, {
    method: 'POST',
    body: JSON.stringify({ email: 'mformovers@gmail.com' }),
  });
  const reset = await api(token, `${BASE}/api/dev/reset-assessment`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
  const afterReset = await api(token, `${BASE}/api/curso/${SLUG}/evaluacion`);
  const afterOthers = await PhysicalAssessment.countDocuments({ userId: { $ne: testUser._id } });
  report.reinicio = {
    otroUsuario: { status: resetOther.status, error: resetOther.json.error },
    propio: reset.json,
    vuelveAInicial: afterReset.json.current?.moment,
    historicosAjenos: { antes: beforeOthers, despues: afterOthers },
  };
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

main().catch((error) => {
  console.error(report);
  console.error(error instanceof Error ? error.stack || error.message : error);
  process.exit(1);
});
