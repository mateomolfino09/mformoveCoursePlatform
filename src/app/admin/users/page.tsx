// app/admin/users/page.tsx

import { redirect } from 'next/navigation';
import ShowUsers from '../../../components/PageComponent/AdminUsers';
import { getConfirmedUsers } from '../../api/user/getConfirmedUsers';
import { requireAdminFromCookie } from '../../../lib/requireAdminFromCookie';
import connectDB from '../../../config/connectDB';

interface InitialData {
  users: any[];
  total: number;
  totalPages?: number;
  currentPage?: number;
}

interface PageProps {
  searchParams: {
    page?: string;
    limit?: string;
  };
}

export default async function Page({ searchParams }: PageProps) {
  await connectDB();
  const adminId = await requireAdminFromCookie();
  if (!adminId) {
    redirect('/iniciar-sesion');
  }

  const page = searchParams.page ? parseInt(searchParams.page, 10) : 1;
  const limit = searchParams.limit ? parseInt(searchParams.limit, 10) : 10;

  const initialData: InitialData = await getConfirmedUsers(page, limit);

  return <ShowUsers initialData={JSON.parse(JSON.stringify(initialData))} />;
}
