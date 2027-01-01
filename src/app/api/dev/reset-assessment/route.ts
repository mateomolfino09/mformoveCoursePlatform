import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import Users from '../../../../models/userModel';
import Product from '../../../../models/productModel';
import PhysicalAssessment from '../../../../models/physicalAssessmentModel';
import PhysicalAssessmentNotice from '../../../../models/physicalAssessmentNoticeModel';
import PhysicalAssessmentWindow from '../../../../models/physicalAssessmentWindowModel';
import PhysicalAssessmentStudentMail from '../../../../models/physicalAssessmentStudentMailModel';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../../constants/mentorshipCuerpoAutonomoDiscount';
import { requireUser } from '../../../../lib/physicalAssessment/requireUser';
import {
  ASSESSMENT_TEST_EMAIL,
  assessmentDevResetAllowed,
  isAssessmentTestEmail,
} from '../../../../lib/physicalAssessment/devReset.mjs';
import { enableEscuelaInitialAssessment } from '../../../../lib/physicalAssessment/enableEscuelaAssessment';
import { productionBlockedResponse } from '../../../../lib/adminApiGuard';

export const dynamic = 'force-dynamic';

function blocked() {
  return NextResponse.json({ error: 'No disponible' }, { status: 404 });
}

export async function GET(req: Request) {
  const productionBlocked = productionBlockedResponse();
  if (productionBlocked) return productionBlocked;

  if (!assessmentDevResetAllowed()) return blocked();
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    await connectDB();
    const user = await Users.findById(auth.userId).select('email rol').lean();
    const allowed = Boolean(user && (user.rol === 'Admin' || isAssessmentTestEmail(user.email)));
    return NextResponse.json({
      allowed,
      email: ASSESSMENT_TEST_EMAIL,
    });
  } catch (error) {
    console.error('[dev/reset-assessment GET]', error);
    return NextResponse.json({ error: 'No se pudo consultar el reinicio de prueba' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const productionBlocked = productionBlockedResponse();
  if (productionBlocked) return productionBlocked;

  if (!assessmentDevResetAllowed()) return blocked();
  const auth = requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    await connectDB();
    const actor = await Users.findById(auth.userId).select('email rol').lean();
    if (!actor || (actor.rol !== 'Admin' && !isAssessmentTestEmail(actor.email))) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 403 });
    }
    const body = await req.json().catch(() => ({}));
    const email = String(
      body?.email || (actor.rol === 'Admin' ? ASSESSMENT_TEST_EMAIL : actor.email) || ''
    ).trim().toLowerCase();
    if (!isAssessmentTestEmail(email)) {
      return NextResponse.json(
        { error: 'Solo se puede reiniciar la cuenta de prueba de evaluaciones.' },
        { status: 400 }
      );
    }
    const user = await Users.findOne({ email }).select('_id email').lean();
    if (!user) return NextResponse.json({ error: 'La cuenta de prueba no existe.' }, { status: 404 });
    const product = await Product.findOne({
      tipo: 'curso',
      'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
    }).select('_id').lean();
    if (!product) return NextResponse.json({ error: 'No se encontró el curso.' }, { status: 404 });
    const filter = { userId: user._id, productId: product._id };
    const attempts = await PhysicalAssessment.deleteMany(filter);
    const notices = await PhysicalAssessmentNotice.deleteMany(filter);
    const windows = await PhysicalAssessmentWindow.deleteMany(filter);
    const mails = await PhysicalAssessmentStudentMail.deleteMany({ userId: user._id, productId: product._id });
    await enableEscuelaInitialAssessment(user._id);
    return NextResponse.json({
      ok: true,
      email,
      attempts: attempts.deletedCount || 0,
      notices: notices.deletedCount || 0,
      windows: windows.deletedCount || 0,
      mails: mails.deletedCount || 0,
      reopened: true,
    });
  } catch (error) {
    console.error('[dev/reset-assessment]', error);
    return NextResponse.json({ error: 'No se pudo reiniciar la evaluación de prueba' }, { status: 500 });
  }
}
