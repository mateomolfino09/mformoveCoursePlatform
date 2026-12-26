import { NextResponse } from 'next/server';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import { canUserAccessCursoContenido, cursoContenidoBlockedMessage } from '../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../types/cursoLanding';
import { assessmentMediaKey } from '../../../../../../lib/physicalAssessment/keys.mjs';
import { signAssessmentRead } from '../../../../../../lib/physicalAssessment/r2.mjs';
import PhysicalAssessmentDefinition from '../../../../../../models/physicalAssessmentDefinitionModel';
import { definitionUsesKey } from '../../../../../../lib/physicalAssessment/store.mjs';
import { requireUser } from '../../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    const key = assessmentMediaKey(new URL(req.url).searchParams.get('key'));
    if (!key) return NextResponse.json({ error: 'Video no disponible' }, { status: 400 });
    const userId = auth.userId;
    await connectDB();
    const user = await Users.findById(userId).select('_id rol cursosAdquiridos escuelasAdquiridas').lean();
    const slug = params.slug?.trim().toLowerCase();
    const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': slug }).select('nombre cursoConfig escuela').lean();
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
      return NextResponse.json(
        { error: cursoContenidoBlockedMessage(access.reason, launchDate) },
        { status: access.reason === 'no_auth' ? 401 : 403 }
      );
    }
    const definition = await PhysicalAssessmentDefinition.findOne({ productId: product._id })
      .select('introVideoKey tests.demoVideoKey tests.previewVideoKey tests.demoVideoKeyAlt tests.previewVideoKeyAlt')
      .lean();
    if (!definitionUsesKey(definition, key)) {
      return NextResponse.json({ error: 'Ese video no pertenece a esta evaluación.' }, { status: 403 });
    }
    const signed = await signAssessmentRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion video]', error);
    return NextResponse.json({ error: 'No se pudo abrir el video' }, { status: 500 });
  }
}
