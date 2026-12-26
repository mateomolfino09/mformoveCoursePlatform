import { NextResponse } from 'next/server';
import connectDB from '../../../../config/connectDB';
import School from '../../../../models/schoolModel';
import { requireAdminFromCookie } from '../../../../lib/requireAdminFromCookie';
import { ESCUELA_ONLINE_SLUG } from '../../../../constants/escuelaAccess';

export const dynamic = 'force-dynamic';

const EDITABLE_FIELDS = [
  'etiqueta',
  'inicio',
  'cupo',
  'precioAnteriorUsd',
  'pagoUnicoUsd',
  'cuotas',
  'cuotaUsd',
  'totalFinanciadoUsd',
  'cuotasNota',
  'confirmacion',
  'uruguay',
  'cta',
  'ultimosLugares',
  'etiquetaUltimosLugares',
  'cohorte',
  'accesoHasta',
  'accesoDuracionMeses',
] as const;

export async function GET() {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG }).select('nombre oferta').lean();
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    return NextResponse.json({
      nombre: school.nombre,
      oferta: school.oferta || {},
      cobroActivo: Boolean(school.oferta?.cobroActivo),
    });
  } catch (error) {
    console.error('[admin/escuela-oferta GET]', error);
    return NextResponse.json({ error: 'Error al cargar la oferta' }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  try {
    await connectDB();
    const adminId = await requireAdminFromCookie();
    if (!adminId) {
      return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 });
    }

    const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG });
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    school.oferta = school.oferta || {};
    for (const field of EDITABLE_FIELDS) {
      if (body[field] === undefined) continue;
      if (field === 'ultimosLugares') {
        school.oferta.ultimosLugares = Boolean(body[field]);
        continue;
      }
      if (field === 'accesoHasta') {
        school.oferta.accesoHasta = body[field] ? new Date(body[field]) : null;
        continue;
      }
      if (
        field === 'precioAnteriorUsd' ||
        field === 'pagoUnicoUsd' ||
        field === 'cuotas' ||
        field === 'cuotaUsd' ||
        field === 'totalFinanciadoUsd' ||
        field === 'accesoDuracionMeses'
      ) {
        const parsed = Number(body[field]);
        if (!Number.isFinite(parsed) || parsed < 0) {
          return NextResponse.json({ error: `Valor inválido en ${field}` }, { status: 400 });
        }
        school.oferta[field] = parsed;
        continue;
      }
      school.oferta[field] = String(body[field] ?? '');
    }

    school.oferta.cobroActivo = false;
    await school.save();

    return NextResponse.json({
      ok: true,
      oferta: school.oferta,
      cobroActivo: false,
    });
  } catch (error) {
    console.error('[admin/escuela-oferta PUT]', error);
    return NextResponse.json({ error: 'Error al guardar la oferta' }, { status: 500 });
  }
}
