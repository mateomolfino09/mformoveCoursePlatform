import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateBlockAdvance, publishProgram, saveDraft } from './trainingAdvance.mjs';
import { adminGate, canAccessProduct, scopeStudentLogs } from './trainingAccess.mjs';
import { measurementsComparable, measurementChangePercent, normalizeDraft } from './trainingDraft.mjs';
import { trainingMediaKey, validateTrainingUpload } from './trainingMediaKey.mjs';
import { describeTrainingStart, studentProgramView, toStudentProgram } from './studentProgram.mjs';
import { nextTrainingStep, normalizePracticeEntry } from './sessionLog.mjs';
import {
  appendAssessmentAttempt,
  missingRequiredAnswers,
  normalizeAssessmentEntry,
  onboardingBlocksTraining,
  programOnboardingReady,
  requiredTestsWithoutGuide,
  applySessionVariantChoices,
  resolveOpeningPreferences,
  sessionVariantPreparation,
  listPublishIssues,
  welcomeContinuesToOnboarding,
} from './trainingOnboarding.mjs';

const cuerpoAutonomoRules = {
  sessionCodes: ['A', 'B', 'C'],
  completionsRequiredPerSession: 3,
  advanceByCalendar: false,
  unlockAssessmentOnBlockComplete: true,
  assessmentBlocksNextBlock: false,
};

describe('avance de bloque', () => {
  it('no completa el bloque de Cuerpo Autónomo hasta nueve sesiones, tres de cada código', () => {
    const partial = evaluateBlockAdvance({
      rules: cuerpoAutonomoRules,
      completionsByCode: { A: 3, B: 3, C: 2 },
      calendarDaysElapsed: 21,
    });
    assert.equal(partial.blockComplete, false);
    assert.equal(partial.nextBlockEligible, false);
    assert.equal(partial.assessmentStatus, 'locked');
    assert.equal(partial.calendarAdvancedBlock, false);

    const done = evaluateBlockAdvance({
      rules: cuerpoAutonomoRules,
      completionsByCode: { A: 3, B: 3, C: 3 },
      calendarDaysElapsed: 0,
    });
    assert.equal(done.blockComplete, true);
    assert.equal(done.nextBlockEligible, true);
    assert.equal(done.assessmentStatus, 'pending');
  });

  it('otro programa usa sus propios números', () => {
    const other = evaluateBlockAdvance({
      rules: {
        sessionCodes: ['X'],
        completionsRequiredPerSession: 1,
        unlockAssessmentOnBlockComplete: true,
        assessmentBlocksNextBlock: false,
      },
      completionsByCode: { X: 1 },
    });
    assert.equal(other.blockComplete, true);

    const unset = evaluateBlockAdvance({
      rules: { sessionCodes: [], completionsRequiredPerSession: null },
      completionsByCode: { A: 9, B: 9, C: 9 },
      calendarDaysElapsed: 40,
    });
    assert.equal(unset.configured, false);
    assert.equal(unset.blockComplete, false);
  });

  it('la evaluación pendiente no frena el bloque siguiente salvo que el programa lo pida', () => {
    const open = evaluateBlockAdvance({
      rules: cuerpoAutonomoRules,
      completionsByCode: { A: 3, B: 3, C: 3 },
      blockAssessmentCompleted: false,
    });
    assert.equal(open.nextBlockEligible, true);
    assert.equal(open.assessmentStatus, 'pending');

    const blocking = evaluateBlockAdvance({
      rules: { ...cuerpoAutonomoRules, assessmentBlocksNextBlock: true },
      completionsByCode: { A: 3, B: 3, C: 3 },
      blockAssessmentCompleted: false,
    });
    assert.equal(blocking.blockComplete, true);
    assert.equal(blocking.nextBlockEligible, false);
  });
});

describe('permisos y aislamiento', () => {
  const productId = '6a0a4d25d13df40e5d2ecfeb';
  const studentA = {
    _id: 'user-a',
    rol: 'Alumno',
    cursosAdquiridos: [{ productoId: productId, status: 'active', expiresAt: null }],
  };
  const studentB = {
    _id: 'user-b',
    rol: 'Alumno',
    cursosAdquiridos: [],
  };
  const admin = { _id: 'admin-1', rol: 'Admin', cursosAdquiridos: [] };

  it('el editor solo lo abre un admin con sesión', () => {
    assert.equal(adminGate(null).status, 401);
    assert.equal(adminGate(studentA).status, 403);
    assert.equal(adminGate(admin).ok, true);
  });

  it('el acceso al producto exige compra vigente y no alcanza con otro curso', () => {
    assert.equal(canAccessProduct(studentA, productId), true);
    assert.equal(canAccessProduct(studentA, 'otro-producto'), false);
    assert.equal(canAccessProduct(studentB, productId), false);
    assert.equal(
      canAccessProduct(
        {
          _id: 'vencido',
          rol: 'Alumno',
          cursosAdquiridos: [
            { productoId: productId, status: 'active', expiresAt: '2020-01-01T00:00:00.000Z' },
          ],
        },
        productId,
        new Date('2026-01-01T00:00:00.000Z')
      ),
      false
    );
    assert.equal(canAccessProduct(admin, productId), true);
  });

  it('un alumno no lee ni escribe el historial de otro', () => {
    const own = scopeStudentLogs(studentA, productId);
    assert.deepEqual(own.query, { userId: 'user-a', productId });

    const foreign = scopeStudentLogs(studentA, productId, 'user-b');
    assert.equal(foreign.status, 403);

    const noPurchase = scopeStudentLogs(studentB, productId);
    assert.equal(noPurchase.status, 403);

    const adminAll = scopeStudentLogs(admin, productId);
    assert.equal(adminAll.status, 400);

    const adminOne = scopeStudentLogs(admin, productId, 'user-b');
    assert.deepEqual(adminOne.query, { userId: 'user-b', productId });
  });
});

describe('versión publicada y borrador', () => {
  it('guardar el borrador no cambia la revisión ni un registro ya hecho', () => {
    const program = {
      status: 'published',
      revision: 2,
      draft: { blocks: [{ title: 'uno' }] },
      publishedSnapshot: { blocks: [{ title: 'uno' }] },
      revisionLog: [{ revision: 2, publishedAt: '2026-01-01T00:00:00.000Z' }],
    };
    const log = {
      userId: 'user-a',
      programRevision: 2,
      protocolVersion: 1,
      unit: 'cm',
      conditions: 'rodilla a la pared',
      value: 8,
    };
    const saved = saveDraft(program, { blocks: [{ title: 'editado' }] });
    assert.equal(saved.revision, 2);
    assert.equal(saved.publishedSnapshot.blocks[0].title, 'uno');
    assert.equal(log.programRevision, 2);
    assert.equal(log.unit, 'cm');
    assert.equal(log.value, 8);

    const published = publishProgram(saved, new Date('2026-02-01T00:00:00.000Z'));
    assert.equal(published.revision, 3);
    assert.equal(published.publishedSnapshot.blocks[0].title, 'editado');
    assert.equal(log.programRevision, 2);
    assert.equal(published.revisionLog.at(-1).revision, 3);
  });

  it('normalizar conserva unidad, condiciones y versión, y descarta campos ajenos', () => {
    const draft = normalizeDraft({
      extra: 'no',
      advanceRules: {
        sessionCodes: ['A', 'B', 'C', 'A'],
        completionsRequiredPerSession: 3,
        advanceByCalendar: true,
        assessmentBlocksNextBlock: false,
      },
      blocks: [{ id: 'bloque-uno', title: 'Bloque', sessions: [] }],
      assessments: [
        {
          id: 'eval-uno1',
          name: 'Tobillo',
          unit: 'cm',
          conditions: 'rodilla a la pared',
          protocolVersion: 4,
          resultType: 'number',
          laterality: 'bilateral',
          timing: 'block_end',
          blockId: 'bloque-uno',
          diagnostico: 'no debe persistir',
        },
      ],
    });
    assert.equal(draft.extra, undefined);
    assert.deepEqual(draft.advanceRules.sessionCodes, ['A', 'B', 'C']);
    assert.equal(draft.advanceRules.completionsRequiredPerSession, 3);
    assert.equal(draft.advanceRules.advanceByCalendar, false);
    assert.equal(draft.assessments[0].unit, 'cm');
    assert.equal(draft.assessments[0].conditions, 'rodilla a la pared');
    assert.equal(draft.assessments[0].protocolVersion, 4);
    assert.equal(draft.assessments[0].diagnostico, undefined);
    assert.deepEqual(draft.tests, []);
    assert.deepEqual(draft.batteries, []);
    assert.deepEqual(draft.moments, []);
  });

  it('guarda la clave del video y descarta una URL', () => {
    const key = 'training/demo/11111111-1111-1111-1111-111111111111.mp4';
    const draft = normalizeDraft({
      blocks: [{
        id: 'bloque-uno',
        sessions: [{
          id: 'sesion-uno',
          exercises: [{
            id: 'ejercicio1',
            variants: [{ id: 'variante1', name: 'Inicial', demoVideoKey: key, previewVideoKey: 'https://r2.example/video.mp4' }],
          }],
        }],
      }],
    });
    assert.equal(draft.blocks[0].sessions[0].exercises[0].variants[0].demoVideoKey, key);
    assert.equal(draft.blocks[0].sessions[0].exercises[0].variants[0].previewVideoKey, '');
    assert.equal(trainingMediaKey(key), key);
    assert.equal(validateTrainingUpload({ kind: 'preview', size: 1024, contentType: 'video/mp4', fileName: 'corto.mp4' }).ok, true);
    assert.equal(validateTrainingUpload({ kind: 'demo', size: 1024, contentType: 'video/webm', fileName: 'corto.mp4' }).ok, false);
  });

  it('la misma prueba entra en dos baterías y el momento de bloque no se usa como final', () => {
    const draft = normalizeDraft({
      blocks: [{ id: 'bloque-uno', title: 'Bloque 1', sessions: [] }],
      assessments: [{ id: 'eval-uno1', name: 'Evaluación inicial', timing: 'initial' }],
      tests: [{ id: 'prueba-uno', name: 'Antes de estirar', resultType: 'text', videoId: '1212826028' }],
      batteries: [
        { id: 'bat-completa', name: 'Completa', testIds: ['prueba-uno', 'prueba-uno', 'no-existe'] },
        { id: 'bat-breve', name: 'Breve', testIds: ['prueba-uno'] },
      ],
      moments: [
        { id: 'mom-inicial', batteryId: 'bat-completa', timing: 'initial', blockId: 'bloque-uno' },
        { id: 'mom-bloque', batteryId: 'bat-breve', timing: 'block_end', blockId: 'bloque-uno' },
        { id: 'mom-final', batteryId: 'bat-completa', timing: 'final', blockId: 'bloque-uno' },
      ],
    });
    assert.equal(draft.assessments[0].name, 'Evaluación inicial');
    assert.equal(draft.tests[0].resultType, 'text');
    assert.equal(draft.tests[0].required, false);
    const withRest = normalizeDraft({
      blocks: [{
        id: 'bloque-uno',
        sessions: [{
          id: 'sesion-a',
          exercises: [{ id: 'ejercicio1', name: 'Sentadilla', description: 'Bajar con control', variants: [{ id: 'variante1', name: 'Base', prescription: '8', rest: '60 s', extra: 'no' }] }],
        }],
      }],
    });
    assert.equal(withRest.blocks[0].sessions[0].exercises[0].variants[0].rest, '60 s');
    assert.equal(withRest.blocks[0].sessions[0].exercises[0].description, 'Bajar con control');
    assert.equal(withRest.blocks[0].sessions[0].exercises[0].variants[0].extra, undefined);
    assert.deepEqual(draft.batteries[0].testIds, ['prueba-uno']);
    assert.deepEqual(draft.batteries[1].testIds, ['prueba-uno']);
    assert.equal(draft.moments[0].blockId, '');
    assert.equal(draft.moments[1].blockId, 'bloque-uno');
    assert.equal(draft.moments[2].blockId, '');
  });
});

describe('comparación de mediciones', () => {
  it('compara la misma prueba y protocolo, y no calcula porcentaje sobre texto', () => {
    const base = { testId: 'prueba-uno', protocolVersion: 1, unit: 'cm', conditions: 'igual', resultType: 'number' };
    assert.equal(measurementsComparable({ ...base, numericValue: 8 }, { ...base, numericValue: 10 }), true);
    assert.equal(measurementsComparable(base, { ...base, protocolVersion: 2 }), false);
    assert.equal(measurementsComparable(base, { ...base, unit: 'repeticiones' }), false);
    assert.equal(measurementChangePercent({ ...base, numericValue: 8 }, { ...base, numericValue: 10 }), 25);
    assert.equal(
      measurementChangePercent(
        { ...base, resultType: 'text', numericValue: 8 },
        { ...base, resultType: 'text', numericValue: 10 }
      ),
      null
    );
  });
});

describe('vista del alumno', () => {
  const snapshot = {
    blocks: [
      { id: 'bloque-uno', title: 'Bloque publicado', sessions: [{ id: 'sesion-a', code: 'A', title: 'Sesión A', videoId: '' }] },
    ],
    assessments: [{ id: 'eval-uno1', name: 'Evaluación inicial', timing: 'initial' }],
  };
  const draft = {
    blocks: [{ id: 'bloque-uno', title: 'Bloque 1 borrador 2', sessions: [{ id: 'sesion-a', videoId: '1212826028' }] }],
  };

  it('un alumno no ve el programa si no está publicado, aunque exista una revisión guardada', () => {
    const hidden = studentProgramView({
      entrenamientoHabilitado: true,
      status: 'draft',
      publishedSnapshot: snapshot,
      isAdmin: false,
    });
    assert.equal(hidden.visible, false);
    assert.equal(hidden.program, null);
  });

  it('el administrador revisa la última revisión publicada y no el borrador', () => {
    const preview = studentProgramView({
      entrenamientoHabilitado: true,
      status: 'draft',
      publishedSnapshot: snapshot,
      isAdmin: true,
    });
    assert.equal(preview.visible, true);
    assert.equal(preview.preview, true);
    assert.equal(preview.program, snapshot);
    assert.notEqual(preview.program, draft);

    const published = studentProgramView({
      entrenamientoHabilitado: true,
      status: 'published',
      publishedSnapshot: snapshot,
      isAdmin: false,
    });
    const student = toStudentProgram(published.program);
    assert.equal(student.blocks[0].title, 'Bloque publicado');
    assert.equal(student.blocks[0].sessions[0].videoId, '');
    assert.equal(describeTrainingStart(student).kind, 'inicio');
    assert.equal(describeTrainingStart({ blocks: [] }).kind, 'sin-bloques');
    assert.equal(describeTrainingStart({ blocks: [{ id: 'b', sessions: [] }] }).kind, 'sin-sesiones');
  });

  it('un curso sin entrenamiento no muestra las secciones', () => {
    const view = studentProgramView({
      entrenamientoHabilitado: false,
      status: 'published',
      publishedSnapshot: snapshot,
      isAdmin: true,
    });
    assert.equal(view.visible, false);
  });
});

describe('recorrido de la sesión', () => {
  const blocks = [
    {
      id: 'b1',
      sessions: [
        { id: 'sa', code: 'A', exercises: [{ id: 'e1', name: 'Movimiento', variants: [{ id: 'v1', name: 'Base', prescription: '8' }] }] },
        { id: 'sb', code: 'B', exercises: [] },
        { id: 'sc', code: 'C', exercises: [] },
      ],
    },
    {
      id: 'b2',
      sessions: [
        { id: 'sa2', code: 'A', exercises: [] },
        { id: 'sb2', code: 'B', exercises: [] },
        { id: 'sc2', code: 'C', exercises: [] },
      ],
    },
  ];
  const done = (blockId, sessionCode) => ({ status: 'completed', blockId, sessionCode });

  it('avanza A, B y C solo con sesiones completas', () => {
    assert.equal(nextTrainingStep({ blocks, rules: cuerpoAutonomoRules, logs: [] }).sessionCode, 'A');
    assert.equal(
      nextTrainingStep({ blocks, rules: cuerpoAutonomoRules, logs: [done('b1', 'A')] }).sessionCode,
      'B'
    );
    const afterPartial = nextTrainingStep({
      blocks,
      rules: cuerpoAutonomoRules,
      logs: [done('b1', 'A'), { status: 'partial', blockId: 'b1', sessionCode: 'B' }, { status: 'not_done', blockId: 'b1', sessionCode: 'B' }],
    });
    assert.equal(afterPartial.sessionCode, 'B');
    assert.equal(
      nextTrainingStep({
        blocks,
        rules: cuerpoAutonomoRules,
        logs: [done('b1', 'A'), done('b1', 'A'), done('b1', 'A')],
      }).sessionCode,
      'B'
    );
  });

  it('cierra el bloque al completar tres veces cada código y pasa al siguiente', () => {
    const logs = ['A', 'B', 'C'].flatMap((code) => [done('b1', code), done('b1', code), done('b1', code)]);
    const step = nextTrainingStep({ blocks, rules: cuerpoAutonomoRules, logs });
    assert.equal(step.blockId, 'b2');
    assert.equal(step.sessionCode, 'A');
  });

  it('no guarda la dosis sugerida como resultado si no está confirmada', () => {
    const session = blocks[0].sessions[0];
    const entry = normalizePracticeEntry(session, {
      status: 'completed',
      exercises: [{ exerciseId: 'e1', variantId: 'v1', reps: 8, seconds: 30, confirmed: false, effort: 4 }],
    });
    assert.equal(entry.status, 'partial');
    assert.equal(entry.countsAsCompletion, false);
    assert.equal(entry.exercises[0].reps, null);
    assert.equal(entry.exercises[0].seconds, null);

    const confirmed = normalizePracticeEntry(session, {
      status: 'completed',
      exercises: [{ exerciseId: 'e1', variantId: 'v1', reps: 8, confirmed: true, skipped: false, effort: 4 }],
    });
    assert.equal(confirmed.countsAsCompletion, true);
    assert.equal(confirmed.exercises[0].reps, 8);
    assert.equal(confirmed.exercises[0].variantName, 'Base');
  });

  it('una sesión sigue completa si el desafío opcional no se confirma', () => {
    const session = {
      exercises: [
        { id: 'e1', name: 'Sentadilla', variants: [{ id: 'v1', name: 'Inicial' }] },
        { id: 'reto', name: 'Desafío final', description: 'AMRAP opcional de 5 min', variants: [{ id: 'vr', name: 'Ritmo propio' }] },
      ],
    };
    const entry = normalizePracticeEntry(session, {
      status: 'completed',
      exercises: [
        { exerciseId: 'e1', variantId: 'v1', reps: 8, confirmed: true },
        { exerciseId: 'reto', variantId: 'vr', skipped: true, confirmed: false },
      ],
    });
    assert.equal(entry.status, 'completed');
    assert.equal(entry.countsAsCompletion, true);
    const untouched = normalizePracticeEntry(session, {
      status: 'completed',
      exercises: [
        { exerciseId: 'e1', variantId: 'v1', reps: 8, confirmed: true },
        { exerciseId: 'reto', variantId: 'vr', confirmed: false },
      ],
    });
    assert.equal(untouched.status, 'completed');
  });
});

describe('onboarding inicial', () => {
  const ready = {
    tests: [
      { id: 'obligatoria', name: 'Sentadilla', required: true, instructions: 'Bajá y subí', videoId: '111', resultType: 'number', unit: 'cm', protocolVersion: 1 },
      { id: 'opcional', name: 'Extra', required: false, instructions: '', videoId: '', resultType: 'text' },
    ],
    batteries: [{ id: 'bat', name: 'Inicio', testIds: ['obligatoria', 'opcional'] }],
    moments: [{ id: 'mom', batteryId: 'bat', timing: 'initial' }],
    blocks: [{
      id: 'b1',
      sessions: [
        { id: 'sa', code: 'A', exercises: [{ id: 'e1', name: 'Sentadilla', variants: [{ id: 'v1', name: 'Inicial', prescription: '8' }, { id: 'v2', name: 'Avanzada', prescription: '12' }] }] },
        { id: 'sb', code: 'B', exercises: [{ id: 'e2', name: 'Empuje', variants: [{ id: 'v3', name: 'Inicial', prescription: '6' }] }] },
        { id: 'sc', code: 'C', exercises: [{ id: 'e3', name: 'Desafío', variants: [{ id: 'v4', name: 'Ritmo propio', prescription: '5 min' }] }] },
      ],
    }],
  };
  const incomplete = {
    ...ready,
    tests: [{ id: 'obligatoria', name: 'Sentadilla', required: true, instructions: '', videoId: '', resultType: 'number' }],
  };

  it('no bloquea un borrador ni una revisión incompleta', () => {
    assert.equal(programOnboardingReady(incomplete), false);
    assert.equal(welcomeContinuesToOnboarding({ status: 'draft', program: ready }), false);
    assert.equal(welcomeContinuesToOnboarding({ status: 'published', program: incomplete }), false);
    assert.equal(onboardingBlocksTraining({ status: 'draft', program: ready, progress: { completedAt: null } }), false);
    assert.equal(onboardingBlocksTraining({ status: 'published', program: incomplete, progress: { completedAt: null } }), false);
    assert.equal(onboardingBlocksTraining({ status: 'published', program: ready, progress: null }), false);
  });

  it('pide el recorrido solo a quien lo tiene pendiente y la revisión está lista', () => {
    assert.equal(onboardingBlocksTraining({ status: 'published', program: ready, progress: { completedAt: null } }), true);
    assert.equal(onboardingBlocksTraining({ status: 'published', program: ready, progress: { completedAt: '2026-11-14' } }), false);
    assert.equal(requiredTestsWithoutGuide(incomplete).length, 1);
    assert.equal(requiredTestsWithoutGuide(ready).length, 0);
  });

  it('conserva la evaluación inicial y no inventa un resultado si no se pudo hacer', () => {
    const skipped = normalizeAssessmentEntry(ready.tests[0], { status: 'not_performed', values: [{ numericValue: 20 }], notes: 'molestia' });
    assert.equal(skipped.entry.status, 'not_performed');
    assert.deepEqual(skipped.entry.values, []);
    const first = normalizeAssessmentEntry(ready.tests[0], { values: [{ numericValue: 12 }] });
    const later = normalizeAssessmentEntry(ready.tests[0], { values: [{ numericValue: 16 }] });
    const history = appendAssessmentAttempt(appendAssessmentAttempt([], first.entry), later.entry);
    assert.equal(history.length, 2);
    assert.equal(history[0].values[0].numericValue, 12);
    assert.equal(history[1].values[0].numericValue, 16);
    assert.equal(missingRequiredAnswers(ready.tests, [{ testId: 'obligatoria', status: 'not_performed' }]).length, 0);
    assert.equal(missingRequiredAnswers(ready.tests, []).length, 1);
  });

  it('guarda la única variante de un desafío sin pedir una elección', () => {
    const exercises = ready.blocks[0].sessions.flatMap((session) => session.exercises);
    const resolved = resolveOpeningPreferences(exercises, [{ exerciseId: 'e1', variantId: 'v2' }]);
    assert.equal(resolved.missing.length, 0);
    assert.deepEqual(resolved.saved.find((item) => item.exerciseId === 'e3'), { exerciseId: 'e3', variantId: 'v4' });
    assert.equal(resolved.saved.find((item) => item.exerciseId === 'e1').variantId, 'v2');
    const pending = resolveOpeningPreferences(exercises, []);
    assert.equal(pending.missing.some((item) => item.id === 'e1'), true);
    assert.equal(pending.saved.some((item) => item.exerciseId === 'e3'), true);
  });

  it('pide la variante solo del ejercicio cuya elección ya no existe', () => {
    const exercises = [
      { id: 'e1', variants: [{ id: 'v1' }, { id: 'v2' }] },
      { id: 'e2', variants: [{ id: 'v3' }] },
      { id: 'e3', variants: [{ id: 'nuevo' }, { id: 'otro' }] },
    ];
    const ready = sessionVariantPreparation(exercises, [
      { exerciseId: 'e1', variantId: 'v2' },
      { exerciseId: 'e2', variantId: 'v3' },
      { exerciseId: 'e3', variantId: 'viejo' },
    ]);
    assert.deepEqual(ready.pending.map((item) => item.id), ['e3']);
    assert.deepEqual(ready.automatic, []);
    const first = sessionVariantPreparation(exercises, []);
    assert.deepEqual(first.pending.map((item) => item.id), ['e1', 'e3']);
    assert.deepEqual(first.automatic, [{ exerciseId: 'e2', variantId: 'v3' }]);
    const saved = applySessionVariantChoices(exercises, [
      { exerciseId: 'e1', variantId: 'v1' },
      { exerciseId: 'e3', variantId: 'nuevo' },
    ]);
    assert.equal(saved.missing.length, 0);
    assert.equal(saved.saved.find((item) => item.exerciseId === 'e2').variantId, 'v3');
    const incomplete = applySessionVariantChoices(exercises, []);
    assert.deepEqual(incomplete.missing.map((item) => item.id), ['e1', 'e3']);
  });
});

describe('avisos antes de publicar', () => {
  it('señala el ejercicio sin variante y la evaluación obligatoria sin video', () => {
    const issues = listPublishIssues({
      blocks: [{
        id: 'bloque-uno',
        title: 'Bloque 1',
        sessions: [{
          id: 'sesion-a',
          code: 'A',
          title: 'Sesión A',
          exercises: [{ id: 'ejercicio1', name: 'Sentadilla', variants: [] }],
        }],
      }],
      tests: [{ id: 'prueba', name: 'Alcance', required: true, instructions: '', videoId: '' }],
      batteries: [{ id: 'bat', name: 'Inicio', testIds: ['prueba'] }],
      moments: [{ id: 'mom', batteryId: 'bat', timing: 'initial' }],
    });
    assert.equal(issues.some((item) => item.message.includes('no tiene variantes')), true);
    assert.equal(issues.some((item) => item.message.includes('no tiene instrucciones o video')), true);
    const labeled = listPublishIssues({
      blocks: [{
        id: 'bloque-dos',
        title: 'Bloque 2 — Progresión',
        sessions: [{ id: 'sesion-a2', code: 'A', title: 'A2 — Piernas y movilidad', exercises: [] }],
      }],
      tests: [{ id: 'prueba', name: 'Alcance', required: true, instructions: 'Cómo se toma', videoId: '123' }],
      batteries: [{ id: 'bat', name: 'Inicio', testIds: ['prueba'] }],
      moments: [{ id: 'mom', batteryId: 'bat', timing: 'initial' }],
    });
    assert.equal(labeled.some((item) => item.message.includes('A A2')), false);
    assert.equal(
      labeled.some((item) => item.message.includes('Bloque 2 — Progresión · A2 — Piernas y movilidad no tiene ejercicios')),
      true
    );
  });

  it('acepta un borrador con sesión, variante y evaluación obligatoria completa', () => {
    const issues = listPublishIssues({
      blocks: [{
        id: 'bloque-uno',
        title: 'Bloque 1',
        sessions: [
          { id: 'sesion-a', code: 'A', title: 'Sesión A', exercises: [{ id: 'ejercicio1', name: 'Sentadilla', variants: [{ id: 'variante1', name: 'Inicial' }] }] },
          { id: 'sesion-b', code: 'B', title: 'Sesión B', exercises: [{ id: 'ejercicio2', name: 'Empuje', variants: [{ id: 'variante2', name: 'Inicial' }] }] },
          { id: 'sesion-c', code: 'C', title: 'Sesión C', exercises: [{ id: 'ejercicio3', name: 'Desafío', variants: [{ id: 'variante3', name: 'Única' }] }] },
        ],
      }],
      tests: [{ id: 'prueba', name: 'Alcance', required: true, instructions: 'Cómo se toma', videoId: '123' }],
      batteries: [{ id: 'bat', name: 'Inicio', testIds: ['prueba'] }],
      moments: [{ id: 'mom', batteryId: 'bat', timing: 'initial' }],
    });
    assert.deepEqual(issues, []);
  });

  it('no exige una prueba obligatoria para publicar sesiones completas', () => {
    const issues = listPublishIssues({
      blocks: [{
        id: 'bloque-uno',
        title: 'Bloque 1',
        sessions: [
          { id: 'sesion-a', code: 'A', title: 'Sesión A', exercises: [{ id: 'ejercicio1', name: 'Sentadilla', variants: [{ id: 'variante1', name: 'Inicial' }] }] },
          { id: 'sesion-b', code: 'B', title: 'Sesión B', exercises: [{ id: 'ejercicio2', name: 'Empuje', variants: [{ id: 'variante2', name: 'Inicial' }] }] },
          { id: 'sesion-c', code: 'C', title: 'Sesión C', exercises: [{ id: 'ejercicio3', name: 'Desafío', variants: [{ id: 'variante3', name: 'Única' }] }] },
        ],
      }],
      tests: [{ id: 'prueba', name: 'Alcance', required: false, instructions: '', videoId: '' }],
      batteries: [{ id: 'bat', name: 'Inicio', testIds: ['prueba'] }],
      moments: [{ id: 'mom', batteryId: 'bat', timing: 'initial' }],
    });
    assert.deepEqual(issues, []);
  });
});
