import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Product from '../../../../../models/productModel';
import Users from '../../../../../models/userModel';
import TrainingProgram from '../../../../../models/trainingProgramModel';
import AssessmentAttempt from '../../../../../models/assessmentAttemptModel';
import { formatTitleCaseWords } from '../../../../../lib/formatDisplayTitle';
import PracticeLog from '../../../../../models/practiceLogModel';
import VariantPreference from '../../../../../models/variantPreferenceModel';
import TrainingCursor from '../../../../../models/trainingCursorModel';
import TrainingOnboarding from '../../../../../models/trainingOnboardingModel';
import {
  describeTrainingStart,
  presentAttempt,
  studentProgramView,
  toStudentProgram,
} from '../../../../../lib/training/studentProgram.mjs';
import { nextTrainingStep, normalizePracticeEntry } from '../../../../../lib/training/sessionLog.mjs';
import { applySessionVariantChoices, onboardingBlocksTraining } from '../../../../../lib/training/trainingOnboarding.mjs';
import {
  isEscuelaTrainingSlug,
  resolveEscuelaId,
  userBelongsToEscuela,
} from '../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

async function getSessionUser() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return null;
    return Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
  } catch {
    return null;
  }
}

export async function GET(
  _req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    await connectDB();
    const slug = params.slug?.trim().toLowerCase();
    if (!slug) {
      return NextResponse.json({ error: 'Slug requerido' }, { status: 400 });
    }

    const product = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': slug,
    })
      .select('nombre cursoConfig entrenamientoHabilitado escuela')
      .lean();

    if (!product) {
      return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    }

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Iniciá sesión para entrar a la Escuela.' },
        { status: 401 }
      );
    }
    if (!(await userBelongsToEscuela(user))) {
      return NextResponse.json(
        { error: 'El entrenamiento pertenece a la Escuela.' },
        { status: 403 }
      );
    }
    if (!(await isEscuelaTrainingSlug(slug))) {
      return NextResponse.json(
        { error: 'El entrenamiento pertenece a la Escuela.' },
        { status: 403 }
      );
    }

    const nombre = formatTitleCaseWords(product.nombre);
    const stored = await TrainingProgram.findOne({ productId: product._id })
      .select('status revision publishedSnapshot')
      .lean();
    const view = studentProgramView({
      entrenamientoHabilitado: product.entrenamientoHabilitado === true,
      status: stored?.status,
      publishedSnapshot: stored?.publishedSnapshot,
      isAdmin: user?.rol === 'Admin',
    });

    if (!view.visible || !view.program || !user) {
      return NextResponse.json(
        { visible: false, preview: false, slug, nombre },
        { status: 200, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const program = toStudentProgram(view.program);
    const logs = await PracticeLog.find({ userId: user._id, productId: product._id })
      .sort({ completedAt: -1, createdAt: -1 })
      .limit(40)
      .lean();
    const preferences = await VariantPreference.find({ userId: user._id, productId: product._id }).lean();
    const plainLogs = logs.map((log) => ({
      id: String(log._id),
      status: log.status || 'completed',
      blockId: log.blockId || '',
      sessionId: log.sessionId || '',
      sessionCode: log.sessionCode || '',
      note: log.note || '',
      completedAt: log.completedAt ? new Date(log.completedAt).toISOString() : null,
      exercises: (log.exercises || []).map((item) => ({
        exerciseId: item.exerciseId || '',
        variantId: item.variantId || '',
        variantName: item.variantName || '',
        reps: item.reps ?? null,
        seconds: item.seconds ?? null,
        effort: item.effort ?? null,
        skipped: item.skipped === true,
        confirmed: item.confirmed === true,
      })),
    }));
    const step = nextTrainingStep({
      blocks: program.blocks,
      rules: view.program.advanceRules,
      logs: plainLogs,
    });
    const start = describeTrainingStart(program);
    const progress = await TrainingOnboarding.findOne({ userId: user._id, productId: product._id })
      .select('step completedAt')
      .lean();
    const onboardingRequired = onboardingBlocksTraining({
      status: stored?.status,
      program: stored?.publishedSnapshot,
      progress,
    });
    const attempts = await AssessmentAttempt.find({
      userId: user._id,
      productId: product._id,
    })
      .sort({ recordedAt: -1, createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json(
      {
        visible: true,
        preview: view.preview,
        slug,
        nombre,
        revision: Number(stored?.revision) || 0,
        completionsRequired: Number(view.program?.advanceRules?.completionsRequiredPerSession) || null,
        start,
        step,
        onboarding: {
          required: onboardingRequired && view.preview !== true,
          step: progress?.step || null,
        },
        program,
        logs: plainLogs,
        preferences: preferences.map((item) => ({
          exerciseId: item.exerciseId,
          variantId: item.variantId || '',
        })),
        attempts: attempts.map(presentAttempt),
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[curso entrenamiento]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: { slug: string } }
) {
  try {
    await connectDB();
    const slug = params.slug?.trim().toLowerCase();
    if (!slug) return NextResponse.json({ error: 'Slug requerido' }, { status: 400 });

    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug })
      .select('nombre cursoConfig entrenamientoHabilitado escuela')
      .lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Iniciá sesión para entrar a la Escuela.' },
        { status: 401 }
      );
    }
    if (!(await userBelongsToEscuela(user))) {
      return NextResponse.json(
        { error: 'El entrenamiento pertenece a la Escuela.' },
        { status: 403 }
      );
    }
    if (!(await isEscuelaTrainingSlug(slug))) {
      return NextResponse.json(
        { error: 'El entrenamiento pertenece a la Escuela.' },
        { status: 403 }
      );
    }

    const stored = await TrainingProgram.findOne({ productId: product._id })
      .select('status revision publishedSnapshot')
      .lean();
    const view = studentProgramView({
      entrenamientoHabilitado: product.entrenamientoHabilitado === true,
      status: stored?.status,
      publishedSnapshot: stored?.publishedSnapshot,
      isAdmin: user.rol === 'Admin',
    });
    if (!view.visible || !view.program) {
      return NextResponse.json({ error: 'No hay una revisión publicada para registrar.' }, { status: 409 });
    }

    const program = toStudentProgram(view.program);
    const body = await req.json();

    if (body?.kind === 'variante') {
      const exerciseId = String(body.exerciseId || '');
      const variantId = String(body.variantId || '');
      const exercise = program.blocks
        .flatMap((block) => block.sessions.flatMap((session) => session.exercises || []))
        .find((item) => item.id === exerciseId);
      const variant = exercise?.variants?.find((item) => item.id === variantId);
      if (!exercise || !variant) {
        return NextResponse.json({ error: 'Esa variante no está en la revisión publicada.' }, { status: 400 });
      }
      await VariantPreference.findOneAndUpdate(
        { userId: user._id, productId: product._id, exerciseId },
        { $set: { variantId, programRevision: Number(stored?.revision) || 0 } },
        { upsert: true }
      );
      return NextResponse.json({ ok: true, exerciseId, variantId });
    }

    if (body?.kind === 'preparacion') {
      const sessionRef = program.blocks.flatMap((block) =>
        block.sessions.map((session) => ({ block, session }))
      ).find((item) => item.session.id === String(body?.sessionId || '') && item.block.id === String(body?.blockId || ''));
      if (!sessionRef) {
        return NextResponse.json({ error: 'La sesión no está en la revisión publicada.' }, { status: 400 });
      }
      const prepared = applySessionVariantChoices(sessionRef.session.exercises, body?.preferences);
      if (prepared.missing.length > 0) {
        const names = prepared.missing.map((item) => item.name || 'ejercicio').join(', ');
        return NextResponse.json({ error: `Elegí una variante para: ${names}` }, { status: 400 });
      }
      const programRevision = Number(stored?.revision) || 0;
      const escuelaId = await resolveEscuelaId();
      for (const row of prepared.saved) {
        await VariantPreference.findOneAndUpdate(
          { userId: user._id, productId: product._id, exerciseId: row.exerciseId },
          { $set: { variantId: row.variantId, programRevision, escuelaId } },
          { upsert: true }
        );
      }
      return NextResponse.json({ ok: true, preferences: prepared.saved });
    }

    const sessionRef = program.blocks.flatMap((block) =>
      block.sessions.map((session) => ({ block, session }))
    ).find((item) => item.session.id === String(body?.sessionId || '') && item.block.id === String(body?.blockId || ''));
    if (!sessionRef) {
      return NextResponse.json({ error: 'La sesión no está en la revisión publicada.' }, { status: 400 });
    }

    const entry = normalizePracticeEntry(sessionRef.session, body);
    const escuelaId = await resolveEscuelaId();
    const saved = await PracticeLog.create({
      userId: user._id,
      productId: product._id,
      escuelaId,
      programRevision: Number(stored?.revision) || 0,
      blockId: sessionRef.block.id,
      sessionId: sessionRef.session.id,
      sessionCode: sessionRef.session.code,
      status: entry.status,
      completedAt: new Date(),
      note: entry.note,
      exercises: entry.exercises,
    });

    if (entry.countsAsCompletion) {
      const previous = await PracticeLog.find({ userId: user._id, productId: product._id })
        .select('status blockId sessionCode')
        .lean();
      const step = nextTrainingStep({
        blocks: program.blocks,
        rules: view.program.advanceRules,
        logs: previous.map((log) => ({
          status: log.status,
          blockId: log.blockId,
          sessionCode: log.sessionCode,
        })),
      });
      await TrainingCursor.findOneAndUpdate(
        { userId: user._id, productId: product._id },
        {
          $set: {
            programRevision: Number(stored?.revision) || 0,
            lastCompletedSessionId: sessionRef.session.id,
            currentBlockId: step.kind === 'sesion' ? step.blockId : sessionRef.block.id,
            pinnedAt: new Date(),
            escuelaId,
          },
        },
        { upsert: true }
      );
    }

    return NextResponse.json({
      ok: true,
      status: saved.status,
      countsAsCompletion: entry.countsAsCompletion,
      id: String(saved._id),
    });
  } catch (error) {
    console.error('[curso entrenamiento registro]', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Error interno' },
      { status: 500 }
    );
  }
}
