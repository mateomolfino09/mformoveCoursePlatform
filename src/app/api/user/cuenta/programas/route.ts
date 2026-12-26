import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import User from '../../../../../models/userModel';
import Product from '../../../../../models/productModel';
import School from '../../../../../models/schoolModel';
import { buildAccountProgramsPayload } from '../../../../../lib/accountPrograms';
import {
  hasActiveMentorship,
  hasMentorshipRecord,
  mentorshipIntervalDisplay,
  mentorshipStatusLabel,
} from '../../../../../lib/mentorshipUser';

export const dynamic = 'force-dynamic';

function iso(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function GET() {
  try {
    const token = cookies().get('userToken')?.value;
    if (!token) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    let decoded: { userId?: string; _id?: string };
    try {
      decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
    } catch {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    const userId = decoded.userId || decoded._id;
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    await connectDB();
    const user = await User.findById(userId)
      .select('_id name email rol cursosAdquiridos escuelasAdquiridas mentorship assessmentPhotoConsents')
      .populate({
        path: 'cursosAdquiridos.productoId',
        model: Product,
        select:
          'nombre descripcion tipo cursoConfig.slug cursoConfig.cuentaNota cursoConfig.fundador.imagenPublicId',
      })
      .populate({
        path: 'escuelasAdquiridas.escuelaId',
        model: School,
        select: 'slug nombre publicado trainingProductSlug productos',
      })
      .lean();
    if (!user) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });

    const payload = await buildAccountProgramsPayload(user);
    const programs = payload.programs.map((program: any) => ({
      ...program,
      fechaCompra: iso(program.fechaCompra),
      expiresAt: iso(program.expiresAt),
    }));

    const mentorship = hasMentorshipRecord(user)
      ? {
          active: hasActiveMentorship(user),
          planName: user.mentorship?.planName || 'Mentoría',
          status: user.mentorship?.status || '',
          statusLabel: mentorshipStatusLabel(user.mentorship?.status),
          intervalLabel: mentorshipIntervalDisplay(user.mentorship?.interval),
          startDate: iso(user.mentorship?.startDate),
          endDate: iso(user.mentorship?.endDate),
          modalidad: user.mentorship?.modalidad || 'habitual',
        }
      : null;

    return NextResponse.json(
      {
        pending: payload.pending,
        programs,
        mentorship,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[cuenta programas]', error);
    return NextResponse.json({ error: 'No se pudo cargar tu cuenta' }, { status: 500 });
  }
}
