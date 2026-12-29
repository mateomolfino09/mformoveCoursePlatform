export const ADMIN_USER_LIST_FIELDS = '_id name email rol createdAt subscription';

type AdminUserSource = {
  _id?: { toString(): string } | string;
  name?: string;
  email?: string;
  rol?: string;
  createdAt?: Date | string | null;
  subscription?: unknown;
};

/** Campos que usa AdminUsers. Nunca incluye password, token ni códigos. */
export function projectAdminUser(user: AdminUserSource) {
  return {
    _id: user?._id ? String(user._id) : '',
    name: user?.name || '',
    email: user?.email || '',
    rol: user?.rol || '',
    createdAt: user?.createdAt || null,
    subscription: user?.subscription ? { active: true } : null,
  };
}
