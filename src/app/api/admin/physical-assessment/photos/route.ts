import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Users from '../../../../../models/userModel';
import Product from '../../../../../models/productModel';
import PhysicalAssessment from '../../../../../models/physicalAssessmentModel';
import {
  assessmentComparisonPhotoKey,
  assessmentExamplePhotoKey,
  parseAssessmentComparisonPhotoKey,
  validateAssessmentPhotoUpload,
} from '../../../../../lib/physicalAssessment/keys.mjs';
import {
  headAssessmentObject,
  readAssessmentStoredObject,
  signAssessmentComparisonPhotoUpload,
  signAssessmentExamplePhotoUpload,
  signAssessmentStoredPhotoRead,
} from '../../../../../lib/physicalAssessment/r2.mjs';
import { escuelaIdForAssessmentProduct } from '../../../../../lib/physicalAssessment/escuelaScope.mjs';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = (await cookies()).get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as { userId?: string; _id?: string; id?: string };
    const userId = decoded?.userId || decoded?._id || decoded?.id;
    if (!userId) return null;
    await connectDB();
    const user = await Users.findById(userId).select('_id rol').lean();
    if (!user || user.rol !== 'Admin') return null;
    return user;
  } catch {
    return null;
  }
}

async function assessmentForProduct(product: { _id: unknown }, assessmentId: string) {
  const assessment = await PhysicalAssessment.findById(assessmentId);
  if (!assessment) return null;
  if (String(assessment.productId) === String(product._id)) return assessment;
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  if (escuelaId && String(assessment.escuelaId || '') === String(escuelaId)) return assessment;
  return null;
}

export async function GET(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const search = new URL(req.url).searchParams;
    const key = assessmentExamplePhotoKey(search.get('key')) || assessmentComparisonPhotoKey(search.get('key'));
    if (!key) return NextResponse.json({ error: 'Foto no disponible' }, { status: 400 });
    if (search.get('raw') === '1') {
      const photo = await readAssessmentStoredObject(key);
      if (!photo.ok) return NextResponse.json({ error: photo.error }, { status: 400 });
      return new NextResponse(Buffer.from(photo.bytes), {
        headers: {
          'Content-Type': photo.contentType || 'image/jpeg',
          'Cache-Control': 'no-store',
        },
      });
    }
    const signed = await signAssessmentStoredPhotoRead(key);
    if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
    return NextResponse.json({ url: signed.url }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[assessment-photos GET]', error);
    return NextResponse.json({ error: 'No se pudo abrir la foto' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    const scope = body?.scope === 'comparison' ? 'comparison' : 'example';
    const product = await Product.findById(body?.productId).select('nombre cursoConfig tipo escuela').lean();
    if (!product || product.tipo !== 'curso') return NextResponse.json({ error: 'Curso no encontrado' }, { status: 404 });

    if (action === 'sign') {
      const check = validateAssessmentPhotoUpload({ size: body?.size, contentType: body?.contentType });
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      if (scope === 'example') {
        const signed = await signAssessmentExamplePhotoUpload({ size: check.size, contentType: check.contentType });
        if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
        return NextResponse.json({ key: signed.key, uploadUrl: signed.uploadUrl, contentType: signed.contentType });
      }
      const assessment = await assessmentForProduct(product, String(body?.assessmentId || ''));
      if (!assessment) return NextResponse.json({ error: 'Evaluación no encontrada' }, { status: 404 });
      const signed = await signAssessmentComparisonPhotoUpload({
        userId: assessment.userId,
        assessmentId: assessment._id,
        testId: String(body?.testId || ''),
        side: body?.side === 'after' ? 'after' : 'before',
        size: check.size,
        contentType: check.contentType,
      });
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ key: signed.key, uploadUrl: signed.uploadUrl, contentType: signed.contentType });
    }

    if (action === 'confirm') {
      const check = validateAssessmentPhotoUpload({ size: body?.size, contentType: 'image/jpeg' });
      if (!check.ok) return NextResponse.json({ error: check.error }, { status: 400 });
      if (scope === 'example') {
        const key = assessmentExamplePhotoKey(body?.key);
        if (!key) return NextResponse.json({ error: 'La clave de la foto no es válida.' }, { status: 400 });
        const stored = await headAssessmentObject(key);
        if (!stored || stored.size <= 0 || stored.size > check.size + 2048) {
          return NextResponse.json({ error: 'La foto no llegó al almacenamiento.' }, { status: 400 });
        }
        return NextResponse.json({ key, size: stored.size });
      }
      const key = assessmentComparisonPhotoKey(body?.key);
      const parsed = parseAssessmentComparisonPhotoKey(key);
      const assessment = parsed ? await assessmentForProduct(product, parsed.assessmentId) : null;
      if (!parsed || !assessment || String(assessment.userId) !== parsed.userId) {
        return NextResponse.json({ error: 'La clave de la foto no es válida.' }, { status: 400 });
      }
      if (parsed.testId !== String(body?.testId || '') || parsed.side !== (body?.side === 'after' ? 'after' : 'before')) {
        return NextResponse.json({ error: 'La clave de la foto no es válida.' }, { status: 400 });
      }
      const stored = await headAssessmentObject(key);
      if (!stored || stored.size <= 0 || stored.size > check.size + 2048) {
        return NextResponse.json({ error: 'La foto no llegó al almacenamiento.' }, { status: 400 });
      }
      return NextResponse.json({ key, size: stored.size });
    }

    if (action === 'read') {
      const exampleKey = assessmentExamplePhotoKey(body?.key);
      if (exampleKey) {
        const signed = await signAssessmentStoredPhotoRead(exampleKey);
        if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
        return NextResponse.json({ url: signed.url });
      }
      const comparisonKey = assessmentComparisonPhotoKey(body?.key);
      const parsed = parseAssessmentComparisonPhotoKey(comparisonKey);
      const assessment = parsed ? await assessmentForProduct(product, parsed.assessmentId) : null;
      if (!parsed || !assessment || String(assessment.userId) !== parsed.userId) {
        return NextResponse.json({ error: 'Foto no encontrada' }, { status: 404 });
      }
      const signed = await signAssessmentStoredPhotoRead(comparisonKey);
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ url: signed.url });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    console.error('[assessment-photos POST]', error);
    return NextResponse.json({ error: 'No se pudo preparar la foto' }, { status: 500 });
  }
}
