import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import TrainingMedia from '../../../../models/trainingMediaModel';
import { adminGate } from '../../../../lib/training/trainingAccess.mjs';
import { trainingMediaKey, validateTrainingUpload } from '../../../../lib/training/trainingMediaKey.mjs';
import { headTrainingObject, signTrainingRead, signTrainingUpload } from '../../../../lib/training/r2Media.mjs';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = (await cookies()).get('userToken')?.value;
  if (!token) return adminGate(null);
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
      id?: string;
    };
    const userId = decoded?.userId || decoded?._id || decoded?.id;
    if (!userId) return adminGate(null);
    await connectDB();
    const user = await Users.findById(userId).select('_id rol').lean();
    return { ...adminGate(user), user };
  } catch {
    return adminGate(null);
  }
}

export async function GET(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
    const kind = new URL(req.url).searchParams.get('kind') || '';
    const filter = kind === 'demo' || kind === 'preview' ? { kind } : {};
    const items = await TrainingMedia.find(filter).sort({ createdAt: -1 }).limit(80).lean();
    return NextResponse.json({
      items: items.map((item) => ({
        key: item.key,
        kind: item.kind,
        fileName: item.fileName || '',
        size: item.size || 0,
      })),
    });
  } catch (error) {
    console.error('[training-media]', error);
    return NextResponse.json({ error: 'No se pudo listar los videos' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok || !('user' in gate) || !gate.user) {
      return NextResponse.json({ error: gate.error || 'No autorizado' }, { status: gate.status || 401 });
    }
    const body = await req.json().catch(() => ({}));
    const action = String(body?.action || '');

    if (action === 'sign') {
      const signed = await signTrainingUpload({
        kind: body?.kind,
        size: body?.size,
        contentType: body?.contentType,
        fileName: body?.fileName,
      });
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ key: signed.key, uploadUrl: signed.uploadUrl, contentType: signed.contentType });
    }

    if (action === 'confirm') {
      const key = trainingMediaKey(body?.key);
      const check = validateTrainingUpload({
        kind: body?.kind,
        size: body?.size,
        contentType: 'video/mp4',
        fileName: body?.fileName || 'video.mp4',
      });
      if (!key || !check.ok || key.split('/')[1] !== check.kind) {
        return NextResponse.json({ error: check.ok ? 'La clave no es válida.' : check.error }, { status: 400 });
      }
      const stored = await headTrainingObject(key);
      if (!stored || stored.size <= 0 || stored.size > check.size + 1024) {
        return NextResponse.json({ error: 'El archivo no llegó al almacenamiento.' }, { status: 400 });
      }
      const fileName = String(body?.fileName || '').trim().slice(0, 180);
      await TrainingMedia.updateOne(
        { key },
        { $setOnInsert: { key, kind: check.kind, fileName, size: stored.size, contentType: 'video/mp4', createdBy: gate.user._id } },
        { upsert: true }
      );
      return NextResponse.json({ key, kind: check.kind, fileName, size: stored.size });
    }

    if (action === 'read') {
      const key = trainingMediaKey(body?.key);
      const known = key ? await TrainingMedia.findOne({ key }).select('key').lean() : null;
      if (!known) return NextResponse.json({ error: 'Ese video no está en la biblioteca.' }, { status: 404 });
      const signed = await signTrainingRead(key);
      if (!signed.ok) return NextResponse.json({ error: signed.error }, { status: 400 });
      return NextResponse.json({ url: signed.url });
    }

    return NextResponse.json({ error: 'Acción no reconocida' }, { status: 400 });
  } catch (error) {
    console.error('[training-media]', error);
    return NextResponse.json({ error: 'No se pudo preparar el video' }, { status: 500 });
  }
}
