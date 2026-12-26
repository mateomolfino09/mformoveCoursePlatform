'use client';

import { useEffect } from 'react';
import Cookies from 'js-cookie';
import { useRouter } from 'next13-progressbar';
import { useAuth } from '../../../../../hooks/useAuth';
import TrainingProgramEditor from '../../../../../components/PageComponent/Products/TrainingProgramEditor';

export default function Page({ params }: { params: { id: string } }) {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!Cookies.get('userToken')) {
      router.push('/iniciar-sesion');
      return;
    }
    if (!auth.user) {
      auth.fetchUser();
    } else if (auth.user.rol !== 'Admin') {
      router.push('/iniciar-sesion');
    }
  }, [auth.user]);

  if (!auth.user || auth.user.rol !== 'Admin') return null;

  return <TrainingProgramEditor productId={params.id} />;
}
