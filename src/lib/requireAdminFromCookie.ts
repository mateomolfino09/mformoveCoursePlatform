import { cookies } from 'next/headers';
import { verify } from 'jsonwebtoken';
import Users from '../models/userModel';

export async function requireAdminFromCookie(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get('userToken')?.value;
  if (!token) return null;
  try {
    const decoded = verify(token, process.env.NEXTAUTH_SECRET!) as {
      userId?: string;
      _id?: string;
      id?: string;
    };
    const userId = decoded?.userId || decoded?._id || decoded?.id;
    if (!userId) return null;
    const user = await Users.findById(userId).select('rol').lean();
    if (!user || user.rol !== 'Admin') return null;
    return String(userId);
  } catch {
    return null;
  }
}
