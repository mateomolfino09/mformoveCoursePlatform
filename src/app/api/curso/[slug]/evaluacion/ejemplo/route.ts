import { NextResponse } from 'next/server';
import connectDB from '../../../../../../config/connectDB';
import Product from '../../../../../../models/productModel';
import Users from '../../../../../../models/userModel';
import PhysicalAssessmentDefinition from '../../../../../../models/physicalAssessmentDefinitionModel';
import {
  canUserAccessCursoContenido,
  cursoContenidoBlockedMessage,
} from '../../../../../../lib/courseAccess';
import { parseCursoPublicationDate } from '../../../../../../lib/cursoLandingPublication';
import { normalizeCursoLandingConfig } from '../../../../../../types/cursoLanding';
import { assessmentExamplePhotoKey } from '../../../../../../lib/physicalAssessment/keys.mjs';
import { signAssessmentStoredPhotoRead } from '../../../../../../lib/physicalAssessment/r2.mjs';
import { requireUser } from '../../../../../../lib/physicalAssessment/requireUser';
import { escuelaAccessOptions } from '../../../../../../lib/escuelaAccess';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: { slug: string } }) {
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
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
    const key = assessmentExamplePhotoKey(new URL(req.url).searchParams.get('key'));
    if (!key) return NextResponse.json({ error: 'Foto no disponible' }, { status: 400 });
    const definition = await PhysicalAssessmentDefinition.findOne({ productId: product._id })
      .select('tests.exampleImage tests.exampleBeforeImage tests.exampleAfterImage tests.exampleBeforeImageAlt tests.exampleAfterImageAlt')
      .lean();
    const used = (definition?.tests || []).some((test: { exampleImage?: string; exampleBeforeImage?: string; exampleAfterImage?: string; exampleBeforeImageAlt?: string; exampleAfterImageAlt?: string }) => (
      test.exampleImage === key
      || test.exampleBeforeImage === key
      || test.exampleAfterImage === key
      || test.exampleBeforeImageAlt === key
      || test.exampleAfterImageAlt === key
    ));
    if (!used) return NextResponse.json({ error: 'Esa foto no pertenece a esta evaluación.' }, { status: 403 });
    const signed = await signAssessmentStoredPhotoRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[evaluacion ejemplo]', error);
    return NextResponse.json({ error: 'No se pudo abrir la foto de ejemplo' }, { status: 500 });
  }
}
