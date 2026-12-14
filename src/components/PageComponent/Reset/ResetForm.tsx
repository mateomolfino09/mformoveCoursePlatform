'use client';

import { routes } from '../../../constants/routes';
import { useAuth } from '../../../hooks/useAuth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { alertTypes } from '../../../constants/alertTypes';
import AlertComponent from '../../AlertComponent';
import AuthSkeleton from '../../AuthSkeleton';
import AuthPageShell from '../../auth/AuthPageShell';
import CourseDarkSectionBackground from '../Course/CourseDarkSectionBackground';
import {
  authBtnGhostClass,
  authBtnPrimaryClass,
  authFormCardInnerClass,
  authFormCardShellClass,
  authFormEyebrowClass,
  authFormInputClass,
  authFormSubtitleClass,
  authFormTitleClass,
} from '../../../constants/authFormDesign';

interface Props {
  token: string;
}

function ResetForm({ token }: Props) {
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<any>([]);
  const auth = useAuth();
  const router = useRouter();
  const [capsLock, setCapsLock] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window != 'undefined' && document != undefined) {
      document.addEventListener('keydown', testCapsLock);
      document.addEventListener('keyup', testCapsLock);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, []);

  function testCapsLock(event: any) {
    if (event.code === 'CapsLock') {
      setCapsLock(event.getModifierState('CapsLock'));
    }
  }

  useEffect(() => {
    setTimeout(() => {
      setLoading(false);
      message.some((mes: any) => mes.type === alertTypes.success.type) &&
        router.push('/iniciar-sesion');
    }, 3000);
    setTimeout(() => {
      const copy = [...message];
      if (message.some((mes: any) => mes.type === alertTypes.error.type)) {
        setMessage((c: any) =>
          copy.filter((mes) => mes.type != alertTypes.error.type)
        );
      }
    }, 5000);
  }, [message, router]);

  const changePassword = async (data: FormData) => {
    setLoading(true);
    const password = data.get('password') as string;
    const passwordCheck = data.get('passwordCheck') as string;

    try {
      // Orden histórico del helper: confirmación, password, token
      const dataRes = await auth.resetPassword(passwordCheck, password, token);
      if (dataRes?.error) {
        setMessage((current: any) => [
          ...current,
          { message: dataRes?.error, type: alertTypes.error.type },
        ]);
        setLoading(false);
        return;
      }
      setMessage((current: any) => [
        ...current,
        { message: dataRes?.message, type: alertTypes.success.type },
      ]);
    } catch (error: any) {
      setMessage((current: any) => [
        ...current,
        {
          message: error?.response?.data?.error,
          type: alertTypes.error.type,
        },
      ]);
    }
    setLoading(false);
  };

  if (initialLoading) {
    return <AuthSkeleton />;
  }

  return (
    <AuthPageShell>
      <div className={`${authFormCardShellClass} max-w-md`}>
        <CourseDarkSectionBackground />
        <div className={authFormCardInnerClass}>
          <div className="space-y-2 text-center">
            <p className={authFormEyebrowClass}>Restablecer acceso</p>
            <h1 className={authFormTitleClass}>Cambiá tu contraseña</h1>
            <p className={authFormSubtitleClass}>
              Ingresá tu nueva contraseña y confirmala para continuar.
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changePassword(new FormData(e.currentTarget));
            }}
          >
            <div className="space-y-3">
              <input
                id="password"
                className={authFormInputClass}
                type="password"
                name="password"
                placeholder="Contraseña"
                required
              />
              <input
                id="passwordCheck"
                className={authFormInputClass}
                type="password"
                name="passwordCheck"
                placeholder="Confirmar contraseña"
                required
              />
            </div>

            {capsLock ? (
              <p className="text-center text-xs text-amber-200">Bloq Mayús activado</p>
            ) : null}

            <button type="submit" disabled={loading} className={authBtnPrimaryClass}>
              {loading ? 'Procesando…' : 'Cambiar contraseña'}
            </button>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
              <Link href={routes.user.login} className={`${authBtnGhostClass} !py-2.5 text-sm`}>
                Ingresar a mi cuenta
              </Link>
              <Link href={routes.user.register} className={`${authBtnGhostClass} !py-2.5 text-sm`}>
                Crear cuenta
              </Link>
            </div>
          </form>

          {message?.map((mes: any) => (
            <AlertComponent key={mes.message} type={mes.type} message={mes.message} />
          ))}
        </div>
      </div>
    </AuthPageShell>
  );
}

export default ResetForm;
