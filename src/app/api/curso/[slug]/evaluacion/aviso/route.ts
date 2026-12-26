import { NextResponse } from 'next/server';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import { dismissAssessmentNotice } from '../../../../../../lib/physicalAssessment/store.mjs';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../types/cursoLanding';
import { requireUser } from '../../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const userId = auth.userId;
    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': params.slug?.trim().toLowerCase() }).select('nombre cursoConfig escuela').lean();
    if (!product) return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });
    const cursoConfig = normalizeCursoLandingConfig(product.cursoConfig, product.nombre || 'Curso');
    const access = canUserAccessCursoContenido(
      user,
      String(product._id),
      cursoConfig,
      new Date(),
      await escuelaAccessOptions(user, product)
    );
    if (!access.ok) {
      const launchDate = parseCursoPublicationDate(cursoConfig.fechaPublicacion);
      return NextResponse.json({ error: cursoContenidoBlockedMessage(access.reason, launchDate) }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const moment = ['week_0', 'week_12', 'follow_up'].includes(body?.moment) ? body.moment : '';
    if (!moment) return NextResponse.json({ error: 'Falta el aviso.' }, { status: 400 });
    await dismissAssessmentNotice(user._id, product._id, moment, Number(body?.sequence || 0));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[evaluacion aviso]', error);
    return NextResponse.json({ error: 'No se pudo guardar el aviso' }, { status: 500 });
  }
}
