import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import Product from '../../../../models/productModel';
import Users from '../../../../models/userModel';
import { recomputeUserProductStats } from '../../../../lib/activity/recordActivity';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(req: NextRequest): boolean {
  const tokenFromQuery = new URL(req.url).searchParams.get('token');
  const authHeader =
    req.headers.get('x-cron-secret') ||
    req.headers.get('Authorization') ||
    req.headers.get('authorization');
  const auth = tokenFromQuery ? `Bearer ${tokenFromQuery}` : authHeader;
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  return Boolean(auth && auth.trim() === expected.trim());
}

/** Recalcula UserProductStats para alumnos de Cuerpo Autónomo (respaldo diario). */
export async function GET(req: NextRequest) {
  try {
    if (!isAuthorizedCron(req)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    await connectDB();

    const product = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
    })
      .select('_id')
      .lean();
    if (!product) {
      return NextResponse.json({ success: true, updated: 0, reason: 'no_product' });
    }

    const students = await Users.find({
      'cursosAdquiridos.productoId': product._id,
    })
      .select('_id')
      .lean();

    let updated = 0;
    let errors = 0;
    for (const student of students) {
      try {
        await recomputeUserProductStats(student._id, product._id);
        updated += 1;
      } catch {
        errors += 1;
      }
    }

    return NextResponse.json({
      success: true,
      updated,
      errors,
      checkedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[cron activity-stats]', error);
    return NextResponse.json({ error: 'No se pudo recalcular' }, { status: 500 });
  }
}
