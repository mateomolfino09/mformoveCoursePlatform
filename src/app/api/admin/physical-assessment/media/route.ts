import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../../config/connectDB';
import Users from '../../../../../models/userModel';
import PhysicalAssessmentMedia from '../../../../../models/physicalAssessmentMediaModel';
import { assessmentEvidenceVideoKey, assessmentMediaKey, validateAssessmentUpload } from '../../../../../lib/physicalAssessment/keys.mjs';
import { headAssessmentObject, readAssessmentStoredObject, signAssessmentRead, signAssessmentUpload } from '../../../../../lib/physicalAssessment/r2.mjs';
import PhysicalAssessment from '../../../../../models/physicalAssessmentModel';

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

export async function GET(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const search = new URL(req.url).searchParams;
    const rawKey = search.get('key') || '';
    if (search.get('raw') === '1') {
      const videoKey = assessmentMediaKey(rawKey) || assessmentEvidenceVideoKey(rawKey);
      if (!videoKey) return NextResponse.json({ error: 'Video no disponible' }, { status: 400 });
      if (assessmentMediaKey(videoKey)) {
        const known = await PhysicalAssessmentMedia.findOne({ key: videoKey }).select('key').lean();
        if (!known) return NextResponse.json({ error: 'Ese video no está en la biblioteca.' }, { status: 404 });
      } else {
        const parsed = videoKey.split('/');
        const assessment = await PhysicalAssessment.findById(parsed[3]).select('userId results').lean();
        const owned = assessment && String(assessment.userId) === parsed[2]
          && (assessment.results || []).some((item: { videoKey?: string }) => item.videoKey === videoKey);
        if (!owned) return NextResponse.json({ error: 'Video no encontrado' }, { status: 404 });
      }
      const file = await readAssessmentStoredObject(videoKey);
      if (!file.ok) return NextResponse.json({ error: file.error }, { status: 400 });
      return new NextResponse(Buffer.from(file.bytes), {
        headers: {
          'Content-Type': file.contentType || 'video/mp4',
          'Cache-Control': 'no-store',
        },
      });
    }
    const kind = search.get('kind') || '';
    const filter = kind === 'demo' || kind === 'preview'
      ? { $or: [{ kind }, { placeholder: true }] }
      : {};
    const items = await PhysicalAssessmentMedia.find(filter).sort({ createdAt: -1 }).limit(80).lean();
    return NextResponse.json({
      items: items.map((item) => ({
        key: item.key,
        kind: item.kind,
        fileName: item.fileName || '',
        size: item.size || 0,
        placeholder: item.placeholder === true,
      })),
    });
  } catch (error) {
    console.error('[assessment-media]', error);
    return NextResponse.json({ error: 'No se pudo listar los videos' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdmin();
    if (!admin) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');
    if (action === 'sign') {
      const signed = await signAssessmentUpload({
        kind: body?.kind,
        size: body?.size,
        contentType: body?.contentType,
        fileName: body?.fileName,
      });
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ key: signed.key, uploadUrl: signed.uploadUrl, contentType: signed.contentType });
    }
    if (action === 'confirm') {
      const key = assessmentMediaKey(body?.key);
      const check = validateAssessmentUpload({
        kind: body?.kind,
        size: body?.size,
        contentType: 'video/mp4',
        fileName: body?.fileName || 'video.mp4',
      });
      if (!key || !check.ok || key.split('/')[1] !== check.kind) {
        return NextResponse.json({ error: check.ok ? 'La clave no es válida.' : check.error }, { status: 400 });
      }
      const stored = await headAssessmentObject(key);
      if (!stored || stored.size <= 0 || stored.size > check.size + 1024) {
        return NextResponse.json({ error: 'El archivo no llegó al almacenamiento.' }, { status: 400 });
      }
      const fileName = String(body?.fileName || '').trim().slice(0, 180);
      await PhysicalAssessmentMedia.updateOne(
        { key },
        { $setOnInsert: { key, kind: check.kind, fileName, size: stored.size, contentType: 'video/mp4', placeholder: false, createdBy: admin._id } },
        { upsert: true }
      );
      return NextResponse.json({ key, kind: check.kind, fileName, size: stored.size });
    }
    if (action === 'read') {
      const key = assessmentMediaKey(body?.key);
      const known = key ? await PhysicalAssessmentMedia.findOne({ key }).select('key').lean() : null;
      if (!known) return NextResponse.json({ error: 'Ese video no está en la biblioteca.' }, { status: 404 });
      const signed = await signAssessmentRead(key);
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ url: signed.url });
    }
    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    console.error('[assessment-media]', error);
    return NextResponse.json({ error: 'No se pudo preparar el video' }, { status: 500 });
  }
}
