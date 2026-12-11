'use client';

import { useAuth } from '../../../hooks/useAuth';
import React, { useEffect, useState } from 'react';
import './forgetStyle.css';
import { alertTypes } from '../../../constants/alertTypes';
import AlertComponent from '../../AlertComponent';
import LoginModalForm from '../Login/AccountForm';
import AuthSkeleton from '../../AuthSkeleton';
import AuthPageShell from '../../auth/AuthPageShell';
import CourseDarkSectionBackground from '../Course/CourseDarkSectionBackground';
import {
  authFormCardInnerClass,
  authFormCardShellClass,
  authFormEyebrowClass,
  authFormSubtitleClass,
  authFormTitleClass,
} from '../../../constants/authFormDesign';

function ForgetForm() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [message, setMessage] = useState<any>([]);
  const [loading, setLoading] = useState(false);
  const auth = useAuth();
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
    }, 3000);
    setTimeout(() => {
      const copy = [...message];
      if (message.some((mes: any) => mes.type === alertTypes.error.type)) {
        setMessage((c: any) =>
          copy.filter((mes) => mes.type != alertTypes.error.type)
        );
      }
    }, 5000);
  }, [message]);

  const forget = async (data: FormData) => {
    setLoading(true);
    const email = data.get('email') as string;

    try {
      const data = await auth.resetPasswordSendMailchamp(email);

      if (data?.error) {
        setMessage((current: any) => [
          ...current,
          {
            message: data.error,
            type: alertTypes.error.type,
          },
        ]);
        setLoading(false);
        return;
      }
      setMessage((current: any) => [
        ...current,
        {
          message: data?.message,
          type: alertTypes.success.type,
        },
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
            <p className={authFormEyebrowClass}>Acceso seguro</p>
            <h1 className={authFormTitleClass}>Recuperá tu contraseña</h1>
            <p className={authFormSubtitleClass}>
              Ingresá tu correo y te enviamos el enlace de recuperación.
            </p>
          </div>

          <LoginModalForm
            submitFunction={forget}
            buttonTitle={'Recuperar'}
            showEmail={true}
            showPassword={false}
            title=""
            showForget={false}
            showLogIn={true}
            isLoading={loading}
          />

          {capsLock ? (
            <p className="text-center text-sm text-amber-200">Bloq Mayús activado</p>
          ) : null}

          {message?.map((mes: any) => (
            <AlertComponent key={mes.message} type={mes.type} message={mes.message} />
          ))}
        </div>
      </div>
    </AuthPageShell>
  );
}

export default ForgetForm;
