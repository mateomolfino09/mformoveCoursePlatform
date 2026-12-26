import { NextResponse } from 'next/server';
// bcryptjs no incluye tipos en este repo; el login existente lo usa desde JS.
// @ts-expect-error -- missing bcryptjs declaration file
import bcrypt from 'bcryptjs';
import connectDB from '../../../../../config/connectDB';
import User from '../../../../../models/userModel';
import { resolveAuthUserIdFromCookies } from '../../../../../lib/resolveAuthUserIdFromCookies';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const userId = resolveAuthUserIdFromCookies();
    if (!userId) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'La nueva contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }
    if (newPassword !== confirmPassword) {
      return NextResponse.json({ error: 'Las contraseñas no coinciden' }, { status: 400 });
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });

    if (user.password) {
      if (!currentPassword) {
        return NextResponse.json({ error: 'Ingresá tu contraseña actual' }, { status: 400 });
      }
      const matches = await bcrypt.compare(currentPassword, user.password);
      if (!matches) {
        return NextResponse.json({ error: 'La contraseña actual no es correcta' }, { status: 400 });
      }
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return NextResponse.json({ message: 'Contraseña actualizada' });
  } catch (error) {
    console.error('[cuenta password]', error);
    return NextResponse.json({ error: 'No se pudo cambiar la contraseña' }, { status: 500 });
  }
}
