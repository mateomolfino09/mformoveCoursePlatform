import connectDB from '../../../../config/connectDB';
import School from '../../../../models/schoolModel';
import { NextResponse } from 'next/server';
import { normalizeCursoLandingConfig } from '../../../../types/cursoLanding';
import { ESCUELA_ONLINE_SLUG } from '../../../../constants/escuelaAccess';

connectDB();

export async function GET() {
  try {
    const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG }).lean();
    if (!school) {
      return NextResponse.json({ error: 'Escuela no encontrada' }, { status: 404 });
    }

    if (!school.publicado && process.env.NODE_ENV !== 'development') {
      return NextResponse.json({ error: 'La Escuela aún no está publicada' }, { status: 404 });
    }

    const cursoConfig = normalizeCursoLandingConfig(
      school.landingConfig,
      school.nombre || 'Escuela Online de Movimiento'
    );

    const storedOferta = school.oferta || {};
    const { enlacesPago: _enlacesPago, paymentLinks: _paymentLinks, ...ofertaPublica } =
      storedOferta as Record<string, unknown>;

    return NextResponse.json(
      {
        product: {
          nombre: school.nombre,
          esSuscripcion: false,
        },
        cursoConfig,
        opcionesPago: [],
        oferta: ofertaPublica,
        cobroActivo: Boolean(school.oferta?.cobroActivo),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'No se pudo obtener la Escuela' },
      { status: 500 }
    );
  }
}
