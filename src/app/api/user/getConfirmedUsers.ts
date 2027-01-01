import connectDB from '../../../config/connectDB';
import User from '../../../models/userModel';
import { ADMIN_USER_LIST_FIELDS, projectAdminUser } from '../../../lib/adminUserProjection';

/**
 * Obtiene usuarios confirmados con o sin paginación.
 * Solo campos de la tabla de AdminUsers.
 */
export async function getConfirmedUsers(page?: number, limit?: number) {
  try {
    await connectDB();
    const query = { validEmail: 'yes' };

    if (!page || !limit) {
      const users = await User.find(query).select(ADMIN_USER_LIST_FIELDS).lean().exec();
      const processedUsers = users.map((user) => projectAdminUser(user));
      return {
        users: processedUsers,
        total: processedUsers.length,
      };
    }

    const skip = (page - 1) * limit;

    const users = await User.find(query)
      .select(ADMIN_USER_LIST_FIELDS)
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();
    const processedUsers = users.map((user) => projectAdminUser(user));
    const total = await User.countDocuments(query);

    return {
      users: processedUsers,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
    };
  } catch (err) {
    console.error('Error en getConfirmedUsers:', err);
    return {
      users: [],
      total: 0,
      totalPages: 0,
      currentPage: 1,
    };
  }
}
