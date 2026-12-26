import { NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import User from '../../../../../models/userModel';
import { resolveAuthUserIdFromCookies } from '../../../../../lib/resolveAuthUserIdFromCookies';
import { genders } from '../../../../../constants/genders';

export const dynamic = 'force-dynamic';

const ALLOWED_GENDERS = new Set(genders.map((item) => item.value).concat(genders.map((item) => item.label)));

function cleanText(value: unknown, max = 80) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export async function PUT(req: Request) {
  try {
    const userId = resolveAuthUserIdFromCookies();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const firstName = cleanText(body.firstName, 60);
    const lastName = cleanText(body.lastName, 80);
    const gender = cleanText(body.gender, 40);
    const country = cleanText(body.country, 80);

    if (!firstName) {
      return NextResponse.json({ error: 'El nombre es obligatorio' }, { status: 400 });
    }
    if (gender && !ALLOWED_GENDERS.has(gender)) {
      return NextResponse.json({ error: 'El género indicado no es válido' }, { status: 400 });
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });

    user.name = lastName ? `${firstName} ${lastName}` : firstName;
    if (gender) user.gender = gender;
    if (country) user.country = country;
    await user.save();

    return NextResponse.json({
      message: 'Datos actualizados',
      profile: {
        name: user.name,
        firstName,
        lastName,
        gender: user.gender || '',
        country: user.country || '',
        email: user.email,
      },
    });
  } catch (error) {
    console.error('[cuenta perfil]', error);
    return NextResponse.json({ error: 'No se pudieron guardar los datos' }, { status: 500 });
  }
}
