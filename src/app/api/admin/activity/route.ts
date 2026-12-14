import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import mongoose from 'mongoose';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import {
  exportStatsCsv,
  getGroupActivityPanel,
  getStudentActivityTimeline,
} from '../../../../lib/activity/adminStats';
import { recordActivity } from '../../../../lib/activity/recordActivity';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';

export const dynamic = 'force-dynamic';

async function requireAdmin() {
  const token = cookies().get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET as string) as {
      userId?: string;
      _id?: string;
    };
    const userId = decoded.userId || decoded._id;
    if (!userId) return null;
    await connectDB();
    const user = await Users.findById(userId).select('rol').lean();
    if (!user || user.rol !== 'Admin') return null;
    return userId;
  } catch {
    return null;
  }
}

async function resolveProductId(slugOrId?: string | null) {
  if (slugOrId && mongoose.Types.ObjectId.isValid(slugOrId)) {
    return String(slugOrId);
  }
  const slug = (slugOrId || CUERPO_AUTONOMO_COURSE_SLUG).trim().toLowerCase();
  const product = await Product.findOne({
    tipo: 'curso',
    'cursoConfig.slug': slug,
  })
    .select('_id')
    .lean();
  return product?._id ? String(product._id) : null;
}

/** GET ?view=group|student|csv&productId|slug=&userId= */
export async function GET(req: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    const url = new URL(req.url);
    const view = url.searchParams.get('view') || 'group';
    const productId = await resolveProductId(
      url.searchParams.get('productId') || url.searchParams.get('slug')
    );
    if (!productId) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }

    if (view === 'csv') {
      const csv = await exportStatsCsv(productId);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="actividad-${productId}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    if (view === 'student') {
      const userId = url.searchParams.get('userId');
      if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
        return NextResponse.json({ error: 'userId inválido' }, { status: 400 });
      }
      const data = await getStudentActivityTimeline(userId, productId);
      return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
    }

    const panel = await getGroupActivityPanel(productId);
    return NextResponse.json(
      { productId, ...panel },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('[admin activity GET]', error);
    return NextResponse.json({ error: 'No se pudo cargar' }, { status: 500 });
  }
}

/**
 * POST: marcar asistencia live
 * { action: 'live_attended', productId|slug, userIds: string[], refId: encounterId }
 */
export async function POST(req: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    if (body.action !== 'live_attended') {
      return NextResponse.json({ error: 'action inválida' }, { status: 400 });
    }
    const productId = await resolveProductId(body.productId || body.slug);
    if (!productId) {
      return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 });
    }
    const refId = String(body.refId || body.encounterId || '').trim();
    if (!refId) {
      return NextResponse.json({ error: 'refId del encuentro requerido' }, { status: 400 });
    }
    const userIds: string[] = Array.isArray(body.userIds)
      ? body.userIds.map(String)
      : [];
    if (!userIds.length) {
      return NextResponse.json({ error: 'userIds vacío' }, { status: 400 });
    }

    const results = [];
    for (const userId of userIds) {
      if (!mongoose.Types.ObjectId.isValid(userId)) continue;
      const result = await recordActivity({
        userId,
        productId,
        type: 'live_attended',
        refId,
        source: 'admin',
        metadata: { encounterId: refId },
      });
      results.push({ userId, created: result.created });
    }

    return NextResponse.json({ ok: true, results });
  } catch (error) {
    console.error('[admin activity POST]', error);
    return NextResponse.json({ error: 'No se pudo marcar asistencia' }, { status: 500 });
  }
}
