'use client';

import { routes } from '../../../constants/routes';
import { useAuth } from '../../../hooks/useAuth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import './resetStyle.css';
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

function ResetEmailForm({ token }: Props) {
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

  const changeEmail = async (data: FormData) => {
    setLoading(true);
    const email = data.get('email') as string;
    const confEmail = data.get('emailCheck') as string;

    if (email !== confEmail) {
      setMessage((current: any) => [
        ...current,
        { message: 'Los emails deben ser iguales', type: alertTypes.error.type },
      ]);
      setLoading(false);
      return;
    }

    try {
      const dataRes = await auth.resetMail(email, token);
      if (dataRes?.type === alertTypes.error.type) {
        setMessage((current: any) => [
          ...current,
          { message: dataRes?.message, type: alertTypes.error.type },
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
            <p className={authFormEyebrowClass}>Cuenta</p>
            <h1 className={authFormTitleClass}>Cambiar email</h1>
            <p className={authFormSubtitleClass}>Elegí tu nuevo correo.</p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changeEmail(new FormData(e.currentTarget));
            }}
          >
            <div className="space-y-3">
              <input
                id="email"
                className={authFormInputClass}
                type="email"
                name="email"
                placeholder="Nuevo email"
                required
              />
              <input
                id="emailCheck"
                className={authFormInputClass}
                type="email"
                name="emailCheck"
                placeholder="Confirmar email"
                required
              />
            </div>

            {capsLock ? (
              <p className="text-center text-xs text-amber-200">Bloq Mayús activado</p>
            ) : null}

            <button type="submit" disabled={loading} className={authBtnPrimaryClass}>
              {loading ? 'Enviando…' : 'Enviar'}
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

export default ResetEmailForm;
