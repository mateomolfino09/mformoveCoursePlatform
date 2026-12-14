import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import jwt from 'jsonwebtoken';
import connectDB from '../../../../../../config/connectDB';
import Users from '../../../../../../models/userModel';
import { authOptions } from '../../../../../../lib/auth/authOptions';

export async function POST() {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);
    const platformUserId = session?.user?.platformUserId;
    const email = String(session?.user?.email || '').trim().toLowerCase();

    if (!platformUserId || !email) {
      return NextResponse.json(
        { error: 'No hay una sesión de Google o Apple activa.' },
        { status: 401 }
      );
    }

    const user = await Users.findById(platformUserId);
    if (!user || String(user.email || '').toLowerCase() !== email) {
      return NextResponse.json({ error: 'No pudimos vincular la cuenta.' }, { status: 401 });
    }

    if (!user.oauthAccounts?.length) {
      return NextResponse.json(
        { error: 'Esta cuenta no ingresó con Google o Apple.' },
        { status: 403 }
      );
    }

    const token = jwt.sign({ userId: user._id }, process.env.NEXTAUTH_SECRET, {
      expiresIn: '30d',
    });
    user.token = token;
    await user.save();

    return NextResponse.json({
      token,
      isNewUser: Boolean(session.user.isNewUser),
      user: {
        _id: user._id,
        email: user.email,
        name: user.name,
        rol: user.rol,
      },
    });
  } catch (error) {
    console.error('oauth complete error', error);
    return NextResponse.json({ error: 'No pudimos completar el ingreso.' }, { status: 500 });
  }
}
