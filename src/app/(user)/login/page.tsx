import { Suspense } from 'react';
import LoginForm from '../../../components/PageComponent/Login/LoginForm';
import AuthSkeleton from '../../../components/AuthSkeleton';

export default function Page() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
