import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import { requireAdminFromCookie } from '../../../../lib/requireAdminFromCookie';
import {
  latestStudentAssessmentMail,
  previewStudentAssessmentMail,
  type StudentAssessmentMailKind,
} from '../../../../lib/physicalAssessment/studentMail';

export const dynamic = 'force-dynamic';

function readKind(value: unknown): StudentAssessmentMailKind {
  return value === 'reviewed' ? 'reviewed' : 'completed';
}

function readMoment(value: unknown) {
  return value === 'week_12' || value === 'follow_up' ? value : 'week_0';
}

export async function GET(req: Request) {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const url = new URL(req.url);
    const email = String(url.searchParams.get('email') || '')
      .trim()
      .toLowerCase();
    if (email && url.searchParams.get('status') === '1') {
      const mail = await latestStudentAssessmentMail(email, readKind(url.searchParams.get('kind')));
      return NextResponse.json({ mail });
    }

    const preview = await previewStudentAssessmentMail({
      kind: readKind(url.searchParams.get('kind')),
      moment: readMoment(url.searchParams.get('moment')),
      sequence: Number(url.searchParams.get('sequence') || 1),
      scenario: String(url.searchParams.get('scenario') || ''),
      email: email || 'evaluacion.test@example.com',
    });

    if (url.searchParams.get('format') === 'json') {
      return NextResponse.json({
        from: preview.from,
        to: preview.to,
        subject: preview.subject,
        html: preview.html,
      });
    }

    return new NextResponse(preview.html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch (error) {
    console.error('[admin/escuela-assessment-mail GET]', error);
    return NextResponse.json({ error: 'No se pudo armar la vista previa' }, { status: 500 });
  }
}
