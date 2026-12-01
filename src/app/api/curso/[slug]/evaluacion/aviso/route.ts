import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import PhysicalAssessmentNotice from '../../../../../../models/physicalAssessmentNoticeModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../types/cursoLanding';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  try {
    const token = cookies().get('userToken')?.value;
    if (!token) return NextResponse.json({ error: 'Iniciá sesión.' }, { status: 401 });
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string };
    const userId = decoded?.userId || decoded?._id;
    if (!userId) return NextResponse.json({ error: 'Iniciá sesión.' }, { status: 401 });
    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos').lean();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': params.slug?.trim().toLowerCase() }).select('nombre cursoConfig').lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
    const access = canUserAccessCursoContenido(user, String(product._id), cursoConfig);
    if (!access.ok) {
      const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
      return NextResponse.json({ error: cursoContenidoBlockedMessage(access.reason, launchDate) }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const moment = ['week_0', 'week_12', 'follow_up'].includes(body?.moment) ? body.moment : '';
    if (!moment) return NextResponse.json({ error: 'Falta el aviso.' }, { status: 400 });
    await PhysicalAssessmentNotice.updateOne(
      { userId: user._id, productId: product._id, moment, sequence: Number(body?.sequence || 0) },
      { $set: { dismissedAt: new Date() } }
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[evaluacion aviso]', error);
    return NextResponse.json({ error: 'No se pudo guardar el aviso' }, { status: 500 });
  }
}
