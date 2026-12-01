import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import { runAssessmentMails } from '../../../../lib/physicalAssessment/notify';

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

export async function GET(req: NextRequest) {
  try {
    if (!isAuthorizedCron(req)) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }
    await connectDB();
    const result = await runAssessmentMails();
    return NextResponse.json({ success: true, ...result, checkedAt: new Date().toISOString() });
  } catch (error) {
    console.error('[cron physical-assessment]', error);
    return NextResponse.json({ error: 'No se pudieron procesar los recordatorios' }, { status: 500 });
  }
}
