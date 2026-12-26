import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import { requireAdminFromCookie } from '../../../../lib/requireAdminFromCookie';
import {
  latestEscuelaWelcomeMail,
  renderEscuelaWelcomeHtml,
  resendEscuelaWelcomeByEmail,
  type EscuelaWelcomeKind,
} from '../../../../lib/escuelaWelcomeMail';

export const dynamic = 'force-dynamic';

function readKind(value: unknown): EscuelaWelcomeKind {
  return value === 'invite' || value === 'renewal' ? value : 'welcome';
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
    if (email) {
      const mail = await latestEscuelaWelcomeMail(email);
      return NextResponse.json({ mail });
    }

    const kind = readKind(url.searchParams.get('kind'));
    const html = renderEscuelaWelcomeHtml({
      kind,
      email: 'alumna@correo.com',
      name: 'Ana',
      dates: {
        accessStartsAt: url.searchParams.get('accessStartsAt') || new Date(),
        startsAt: url.searchParams.get('startsAt') || new Date(),
        assessmentOpensAt: url.searchParams.get('assessmentOpensAt') || new Date(),
        expiresAt: url.searchParams.get('expiresAt') || null,
      },
    });
    return new NextResponse(html, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  } catch (error) {
    console.error('[admin/escuela-welcome-mail GET]', error);
    return NextResponse.json({ error: 'No se pudo armar la vista previa' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const email = String(body?.email || '')
      .trim()
      .toLowerCase();
    if (!email) {
      return NextResponse.json({ error: 'Email requerido' }, { status: 400 });
    }

    const result = await resendEscuelaWelcomeByEmail(email);
    if (!result.ok) {
      if (result.code === 'no_access') {
        return NextResponse.json(
          { error: 'Ese usuario no tiene un acceso activo a la Escuela. No se reenvía el mail.' },
          { status: 409 }
        );
      }
      if (result.code === 'not_found') {
        return NextResponse.json(
          { error: 'No hay acceso ni invitación pendiente para ese email.' },
          { status: 404 }
        );
      }
      return NextResponse.json({ error: 'No se pudo reenviar el mail' }, { status: 400 });
    }

    const status = 'status' in result ? result.status : null;
    return NextResponse.json({
      ok: true,
      status,
      message:
        status === 'dry_run'
          ? `Mail de ${email} registrado en modo prueba, sin envío real.`
          : status === 'sent'
            ? `Mail reenviado a ${email}.`
            : status === 'failed'
              ? `No se pudo enviar el mail a ${email}. Se puede reintentar.`
              : `Mail de ${email} actualizado.`,
    });
  } catch (error) {
    console.error('[admin/escuela-welcome-mail POST]', error);
    return NextResponse.json({ error: 'Error al reenviar el mail' }, { status: 500 });
  }
}
