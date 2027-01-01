import { NextResponse } from 'next/server';
import connectDB from '../config/connectDB';
import { requireAdminFromCookie } from './requireAdminFromCookie';

/** Cierra la ruta si quien llama no es administrador con sesión válida. */
export async function adminOnlyResponse() {
  await connectDB();
  const adminId = await requireAdminFromCookie();
  if (!adminId) {
    return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });
  }
  return null;
}

/** Las rutas de prueba y depuración no responden en producción. */
export function productionBlockedResponse() {
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    return NextResponse.json({ error: 'No disponible' }, { status: 404 });
  }
  return null;
}
