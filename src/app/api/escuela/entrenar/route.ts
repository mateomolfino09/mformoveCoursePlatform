import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import PracticeLog from '../../../../models/practiceLogModel';
import { userBelongsToEscuela } from '../../../../lib/escuelaAccess';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';
import {
  bloqueAbierto,
  claseVisible,
  resolveCohorte,
  vistaAlumno,
} from '../../../../lib/escuelaTraining.mjs';
import {
  ensureEscuelaTrainingProgram,
  loadEscuelaOnline,
  serializePrograma,
} from '../../../../lib/escuelaTrainingStore';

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
    return Users.findById(userId).select('rol escuelasAdquiridas cursosAdquiridos').lean();
  } catch {
    return null;
  }
}

function userCohorte(user: { escuelasAdquiridas?: Array<{ cohorte?: string; status?: string }> }, escuelaId: string) {
  const entries = (user.escuelasAdquiridas || []).filter(
    (entry: any) => String(entry?.escuelaId || '') === escuelaId && (entry?.status || 'active') === 'active'
  );
  const latest = entries[entries.length - 1];
  return latest?.cohorte || '';
}

async function loadContext(req: Request) {
  await connectDB();
  const user = await getSessionUser();
  if (!user) return { error: 'Iniciá sesión para entrar a la Escuela.', status: 401 as const };
  const preview = new URL(req.url).searchParams.get('preview') === '1' && user.rol === 'Admin';
  if (!preview && !(await userBelongsToEscuela(user))) {
    return { error: 'La Escuela está disponible para sus alumnos.', status: 403 as const };
  }
  const school = await loadEscuelaOnline();
  if (!school) return { error: 'Escuela no encontrada', status: 404 as const };
  const stored = await ensureEscuelaTrainingProgram(String(school._id));
  const programa = serializePrograma(stored);
  const cohorte = resolveCohorte(programa, userCohorte(user as any, String(school._id)));
  return { user, school, programa, cohorte, preview };
}

export async function GET(req: Request) {
  try {
    const loaded = await loadContext(req);
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const sessionIds = loaded.programa.periodos.flatMap((block) => block.clases.map((clase) => clase.id));
    const logs = sessionIds.length
      ? await PracticeLog.find({
          userId: loaded.user._id,
          escuelaId: loaded.school._id,
          sessionId: { $in: sessionIds },
        })
          .sort({ completedAt: -1, createdAt: -1 })
          .limit(80)
          .lean()
      : [];

    const product = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
    })
      .select('_id')
      .lean();

    const previousLogs = await PracticeLog.find({
      userId: loaded.user._id,
      kind: { $ne: 'guiada' },
      $or: [
        { escuelaId: loaded.school._id },
        ...(product ? [{ productId: product._id }] : []),
      ],
      ...(sessionIds.length ? { sessionId: { $nin: sessionIds } } : {}),
    })
      .sort({ completedAt: -1, createdAt: -1 })
      .limit(40)
      .lean();

    const plainLogs = logs.map((log) => ({
      id: String(log._id),
      sessionId: log.sessionId || '',
      sessionCode: log.sessionCode || '',
      status: log.status || 'completed',
      completedAt: log.completedAt ? new Date(log.completedAt).toISOString() : null,
    }));

    const historialAnterior = previousLogs.map((log) => ({
      id: String(log._id),
      sessionCode: log.sessionCode || '',
      status: log.status || 'completed',
      completedAt: log.completedAt ? new Date(log.completedAt).toISOString() : null,
      ejercicios: Array.isArray(log.exercises) ? log.exercises.length : 0,
    }));

    return NextResponse.json(
      {
        ...vistaAlumno({
          programa: loaded.programa,
          cohorte: loaded.cohorte,
          logs: plainLogs,
          preview: loaded.preview,
        }),
        historial: plainLogs,
        historialAnterior,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[escuela entrenar GET]', error);
    return NextResponse.json({ error: 'No se pudo abrir Entrenar' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const loaded = await loadContext(req);
    if ('error' in loaded) {
      return NextResponse.json({ error: loaded.error }, { status: loaded.status });
    }

    const body = await req.json().catch(() => null);
    const claseId = String(body?.claseId || '');
    const found = loaded.programa.periodos
      .flatMap((block) => block.clases.map((clase) => ({ block, clase })))
      .find((item) => item.clase.id === claseId);
    if (!found) {
      return NextResponse.json({ error: 'Esa clase no está en el programa.' }, { status: 400 });
    }
    const open = bloqueAbierto(found.block, loaded.cohorte, new Date(), loaded.preview);
    if (!claseVisible(found.clase, open, new Date(), loaded.preview)) {
      return NextResponse.json({ error: 'Esa clase todavía no está disponible.' }, { status: 403 });
    }

    const product = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
    })
      .select('_id')
      .lean();
    if (!product) {
      return NextResponse.json({ error: 'No se pudo registrar la práctica.' }, { status: 500 });
    }

    const saved = await PracticeLog.create({
      userId: loaded.user._id,
      productId: product._id,
      escuelaId: loaded.school._id,
      kind: 'guiada',
      blockId: found.block.id,
      sessionId: found.clase.id,
      sessionCode: found.clase.codigo,
      status: 'completed',
      completedAt: new Date(),
      note: found.clase.prueba ? 'prueba' : '',
      exercises: [],
    });

    return NextResponse.json({
      ok: true,
      id: String(saved._id),
      completedAt: saved.completedAt ? new Date(saved.completedAt).toISOString() : null,
    });
  } catch (error) {
    console.error('[escuela entrenar POST]', error);
    return NextResponse.json({ error: 'No se pudo registrar la práctica' }, { status: 500 });
  }
}
