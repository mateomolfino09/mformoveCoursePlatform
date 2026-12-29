import connectDB from '../../../../config/connectDB';
import User from '../../../../models/userModel';
import { NextResponse } from 'next/server';
import { adminOnlyResponse } from '../../../../lib/adminApiGuard';
import { ADMIN_USER_LIST_FIELDS, projectAdminUser } from '../../../../lib/adminUserProjection';

export async function GET(request: Request) {
  const denied = await adminOnlyResponse();
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '10', 10);
  const isVipParam = searchParams.get('isVip');
  const isVip = isVipParam === 'true';

  const skip = (page - 1) * limit;

  try {
    await connectDB();
    const users = await User.find({ isVip }).select(ADMIN_USER_LIST_FIELDS).skip(skip).limit(limit).lean();
    const serializedUsers = users.map((user) => projectAdminUser(user));
    const total = await User.countDocuments({ isVip });

    return NextResponse.json({
      users: serializedUsers,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page
    });
  } catch (error) {
    console.error('Error al cargar usuarios:', error);
    return NextResponse.json(
      { message: 'Error al cargar usuarios' },
      { status: 500 }
    );
  }
}
