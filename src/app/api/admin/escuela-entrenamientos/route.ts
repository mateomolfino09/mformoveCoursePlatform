import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import CourseClass from '../../../../models/courseClassModel';
import { adminGate } from '../../../../lib/training/trainingAccess.mjs';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';
import { normalizePrograma } from '../../../../lib/escuelaTraining.mjs';
import {
  ensureEscuelaTrainingProgram,
  loadEscuelaOnline,
  serializePrograma,
} from '../../../../lib/escuelaTrainingStore';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = cookies().get('userToken')?.value;
  if (!token) return adminGate(null);
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return adminGate(null);
    await connectDB();
    const user = await Users.findById(userId).select('rol').lean();
    return adminGate(user);
  } catch {
    return adminGate(null);
  }
}

async function catalogoVideos() {
  const product = await Product.findOne({
    tipo: 'curso',
    'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
  })
    .select('_id')
    .lean();
  if (!product) return [];
  const classes = await CourseClass.find({ productId: product._id })
    .select('name duration videoId videoUrl videoThumbnail')
    .sort({ timelineIndex: 1, order: 1 })
    .lean();
  return classes
    .filter((item) => item.videoId || item.videoUrl)
    .map((item) => ({
      id: String(item._id),
      nombre: item.name || '',
      duracionMinutos: item.duration ? Math.max(1, Math.round(Number(item.duration) / 60)) : 0,
      videoId: item.videoId || '',
      videoUrl: item.videoUrl || '',
      videoThumbnail: item.videoThumbnail || '',
      fuenteProductoSlug: CUERPO_AUTONOMO_COURSE_SLUG,
    }));
}

export async function GET() {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

    await connectDB();
    const school = await loadEscuelaOnline();
    if (!school) return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });

    const program = await ensureEscuelaTrainingProgram(String(school._id));
    const videos = await catalogoVideos();
    return NextResponse.json({
      escuela: { id: String(school._id), nombre: school.nombre },
      programa: serializePrograma(program),
      videos,
    });
  } catch (error) {
    console.error('[admin escuela-entrenamientos GET]', error);
    return NextResponse.json({ error: 'No se pudo leer el programa' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

    const body = await req.json().catch(() => null);
    await connectDB();
    const school = await loadEscuelaOnline();
    if (!school) return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });

    const program = await ensureEscuelaTrainingProgram(String(school._id));
    const normalized = normalizePrograma(body?.programa);
    await program.updateOne({
      $set: {
        periodos: normalized.periodos,
        cohortes: normalized.cohortes,
        modelo: 'clases-guiadas',
      },
    });
    const saved = await ensureEscuelaTrainingProgram(String(school._id));

    return NextResponse.json({
      message: 'Programa guardado',
      programa: serializePrograma(saved),
    });
  } catch (error) {
    console.error('[admin escuela-entrenamientos PUT]', error);
    return NextResponse.json({ error: 'No se pudo guardar el programa' }, { status: 500 });
  }
}
