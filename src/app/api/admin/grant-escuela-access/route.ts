import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import { requireAdminFromCookie } from '../../../../lib/requireAdminFromCookie';
import {
  applyBulkEscuelaAccess,
  extendEscuelaAccessByEmail,
  grantEscuelaAccessToEmail,
  inviteEscuelaAccessByEmail,
  lookupEscuelaAccessByEmail,
  previewBulkEscuelaAccess,
  renewEscuelaAccessByEmail,
  revokeEscuelaAccessByEmail,
} from '../../../../lib/grantEscuelaAccess';
import { isEscuelaDurationKind } from '../../../../lib/escuelaAccessDuration';

export const dynamic = 'force-dynamic';

function readEmail(value: unknown) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

export async function GET(req: Request) {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const email = readEmail(new URL(req.url).searchParams.get('email'));
    if (!email) {
      const lookup = await lookupEscuelaAccessByEmail('');
      return NextResponse.json({ school: lookup.school });
    }

    const lookup = await lookupEscuelaAccessByEmail(email);
    return NextResponse.json(lookup);
  } catch (error) {
    console.error('[admin/grant-escuela-access GET]', error);
    return NextResponse.json({ error: 'Error al consultar el acceso' }, { status: 500 });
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
    const email = readEmail(body?.email);
    const action = String(body?.action || 'grant');
    const durationKind = body?.durationKind;
    const source: 'manual' | 'acuerdo_historico' =
      body?.source === 'acuerdo_historico' ? 'acuerdo_historico' : 'manual';

    if (action === 'bulk-preview' || action === 'bulk-apply') {
      if (!isEscuelaDurationKind(durationKind)) {
        return NextResponse.json({ error: 'Duración inválida' }, { status: 400 });
      }
      const payload = {
        emailsRaw: body?.emails,
        durationKind,
        startsAt: body?.startsAt,
        expiresAt: body?.expiresAt,
        accessStartsAt: body?.accessStartsAt,
        assessmentOpensAt: body?.assessmentOpensAt,
        source,
        grantedByAdminId: adminId,
        sendMail: body?.sendMail === true,
      };
      const result =
        action === 'bulk-preview'
          ? await previewBulkEscuelaAccess(payload)
          : await applyBulkEscuelaAccess(payload);
      if (!result.ok) {
        if (result.code === 'invalid_dates') {
          return NextResponse.json({ error: result.message }, { status: 400 });
        }
        return NextResponse.json({ error: 'No se pudo procesar el listado' }, { status: 400 });
      }
      return NextResponse.json(result);
    }

    if (!email) {
      return NextResponse.json({ error: 'Email requerido' }, { status: 400 });
    }

    if (action === 'extend') {
      const result = await extendEscuelaAccessByEmail({
        email,
        expiresAt: body?.expiresAt,
        durationKind: isEscuelaDurationKind(durationKind) ? durationKind : undefined,
      });
      if (!result.ok) {
        if (result.code === 'user_not_found') {
          return NextResponse.json({ error: 'No existe un usuario con ese email' }, { status: 404 });
        }
        if (result.code === 'no_access') {
          return NextResponse.json({ error: 'Ese usuario no tiene un acceso para extender' }, { status: 409 });
        }
        if (result.code === 'invalid_dates') {
          return NextResponse.json({ error: result.message }, { status: 400 });
        }
        return NextResponse.json({ error: 'No se pudo extender el acceso' }, { status: 400 });
      }
      return NextResponse.json({
        ok: true,
        message: `Acceso de ${result.email} extendido.`,
        expiresAt: result.expiresAt,
      });
    }

    if (!isEscuelaDurationKind(durationKind)) {
      return NextResponse.json({ error: 'Duración inválida' }, { status: 400 });
    }

    const payload = {
      email,
      durationKind,
      startsAt: body?.startsAt,
      expiresAt: body?.expiresAt,
      accessStartsAt: body?.accessStartsAt,
      assessmentOpensAt: body?.assessmentOpensAt,
      source,
      grantedByAdminId: adminId,
    };

    const result =
      action === 'renew'
        ? await renewEscuelaAccessByEmail(payload)
        : await grantEscuelaAccessToEmail(payload);

    if (!result.ok) {
      if (result.code === 'user_not_found' && action !== 'renew') {
        const invited = await inviteEscuelaAccessByEmail(payload);
        if (!invited.ok) {
          if (invited.code === 'invalid_dates') {
            return NextResponse.json({ error: invited.message }, { status: 400 });
          }
          return NextResponse.json({ error: 'No se pudo dejar la invitación pendiente' }, { status: 400 });
        }
        const mail = invited.mail;
        const mailNote =
          mail?.status === 'dry_run'
            ? ' Invitación registrada en modo prueba, sin envío real.'
            : mail?.status === 'sent'
              ? ' Se envió la invitación para registrarse.'
              : mail?.status === 'failed'
                ? ' La invitación quedó guardada, pero el mail no se pudo enviar. Se puede reintentar.'
                : mail?.duplicate
                  ? ' El mail de invitación ya estaba registrado; no se duplicó.'
                  : '';
        return NextResponse.json({
          ok: true,
          pendingInvite: true,
          mail,
          message: invited.created
            ? `No hay cuenta para ${invited.email}. Quedó una invitación pendiente, sin crear usuario ni compra.${mailNote}`
            : `No hay cuenta para ${invited.email}. Ya había una invitación pendiente. No se duplicó.${mailNote}`,
        });
      }
      if (result.code === 'user_not_found') {
        return NextResponse.json(
          { error: 'No existe un usuario registrado con ese email. Tiene que crear la cuenta antes.' },
          { status: 404 }
        );
      }
      if (result.code === 'invalid_dates') {
        return NextResponse.json({ error: result.message }, { status: 400 });
      }
      return NextResponse.json({ error: 'No se pudo otorgar el acceso a la Escuela' }, { status: 400 });
    }

    const mailNote =
      result.mail?.status === 'dry_run'
        ? ' Mail registrado en modo prueba, sin envío real.'
        : result.mail?.status === 'sent'
          ? ' Mail enviado.'
          : result.mail?.status === 'failed'
            ? ' El mail no se pudo enviar. Se puede reintentar.'
            : result.mail?.duplicate
              ? ' El mail ya estaba registrado; no se duplicó.'
              : '';

    if (result.alreadyHadAccess) {
      return NextResponse.json({
        ok: true,
        alreadyHadAccess: true,
        mail: result.mail,
        message: `${result.email} ya tiene acceso vigente a la Escuela.${mailNote}`,
      });
    }

    return NextResponse.json({
      ok: true,
      alreadyHadAccess: false,
      mail: result.mail,
      message:
        action === 'renew'
          ? `Acceso a la Escuela renovado para ${result.email}.${mailNote}`
          : `Acceso a la Escuela otorgado a ${result.email}.${mailNote}`,
      expiresAt: result.expiresAt,
    });
  } catch (error) {
    console.error('[admin/grant-escuela-access POST]', error);
    return NextResponse.json({ error: 'Error al otorgar acceso' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    const email = readEmail(body?.email);
    if (!email) {
      return NextResponse.json({ error: 'Email requerido' }, { status: 400 });
    }

    const result = await revokeEscuelaAccessByEmail(email);
    if (!result.ok) {
      if (result.code === 'user_not_found') {
        return NextResponse.json({ error: 'No existe un usuario con ese email' }, { status: 404 });
      }
      return NextResponse.json({ error: 'No se pudo revocar el acceso' }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      alreadyWithoutAccess: result.alreadyWithoutAccess,
      message: result.alreadyWithoutAccess
        ? `${result.email} no tiene acceso vigente a la Escuela.`
        : `Se revocó el acceso de ${result.email} a la Escuela.`,
    });
  } catch (error) {
    console.error('[admin/grant-escuela-access DELETE]', error);
    return NextResponse.json({ error: 'Error al revocar acceso' }, { status: 500 });
  }
}
