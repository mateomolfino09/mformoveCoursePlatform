'use client';

import { useAuth } from '../../../hooks/useAuth';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import './loginStyle.css';
import { alertTypes } from '../../../constants/alertTypes';
import AlertComponent from '../../AlertComponent';
import LoginModalForm from './AccountForm';
import { getAndClearRedirectUrl, getCourseCheckoutIntent } from '../../../utils/redirectQueue';
import { executePlanIntent } from '../../../utils/executePlanIntent';
import AuthSkeleton from '../../AuthSkeleton';
import { resolveAppNavSlug } from '../../../lib/cursoAppNav';
import { cursoInicioPath } from '../../../lib/cursoPaths';
import OAuthButtons from '../../auth/OAuthButtons';
import { isOAuthHandoff } from '../../../utils/oauthHandoff';
import AuthPageShell from '../../auth/AuthPageShell';
import CourseDarkSectionBackground from '../Course/CourseDarkSectionBackground';
import {
  authFormCardInnerClass,
  authFormCardShellClass,
  authFormEyebrowClass,
  authFormSubtitleClass,
  authFormTitleClass,
} from '../../../constants/authFormDesign';

function safeCallbackPath(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    if (!decoded.startsWith('/') || decoded.startsWith('//')) return null;
    return decoded;
  } catch {
    return null;
  }
}

function LoginForm() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<any>([]);
  const [verifyInfo, setVerifyInfo] = useState<{ email: string; message?: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const auth = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [capsLock, setCapsLock] = useState<boolean>(false);

  const defaultAlumnoInicio = (user?: any) =>
    cursoInicioPath(resolveAppNavSlug(user));

  useEffect(() => {
    if (typeof window != 'undefined' && document != undefined) {
      document.addEventListener('keydown', testCapsLock);
      document.addEventListener('keyup', testCapsLock);
    }
  }, []);

  useEffect(() => {
    // Mostrar skeleton al inicio y luego ocultarlo
    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 800);
    
    return () => clearTimeout(timer);
  }, []);

  // Si ya está logueado, redirigir (callbackUrl > inicio alumno; Admin → panel)
  useEffect(() => {
    if (isOAuthHandoff()) return;
    if (!auth.user) {
      auth.fetchUser();
      return;
    }
    if (auth.user.rol === 'Admin') {
      router.replace('/admin');
      return;
    }
    const callback = safeCallbackPath(searchParams?.get('callbackUrl') || null);
    router.replace(callback || defaultAlumnoInicio(auth.user));
  }, [auth, auth.user, router, searchParams]);

  function testCapsLock(event: any) {
    if (event.code === 'CapsLock') {
      let isCapsLockOn = event.getModifierState('CapsLock');
      if (isCapsLockOn) {
        setCapsLock(true);
      } else {
        setCapsLock(false);
      }
    }
  }

  const signinUser = async (data: FormData) => {
    setLoading(true);

    const email = data.get('email') as string;
    const password = data.get('password') as string;

    try {
      const res = await auth.signIn(email, password);
      
      if (res.type != 'error') {
        // Mostrar mensaje de éxito
        setMessage((current: any) => [
          ...current,
          {
            message: '¡Login exitoso! Redirigiendo...',
            type: alertTypes.success.type
          }
        ]);
        setLoading(false);

        // Verificar estado de onboarding solo si el usuario tiene suscripción activa
        try {
          const onboardingRes = await fetch('/api/onboarding/status', {
            credentials: 'include'
          });
          
          if (onboardingRes.ok) {
            const onboardingData = await onboardingRes.json();
            
            // Si el usuario no tiene suscripción, no necesita onboarding
            if (onboardingData.sinSuscripcion) {
              setTimeout(() => {
                router.push(
                  safeCallbackPath(searchParams?.get('callbackUrl') || null) ||
                    defaultAlumnoInicio(res?.user || auth.user)
                );
              }, 1000);
              return;
            }
            
            // Si necesita onboarding (tiene suscripción activa pero no completó el onboarding)
            if (onboardingData.necesitaOnboarding) {
              // Si no aceptó el contrato, ir a la pantalla de bienvenida
              if (!onboardingData.contratoAceptado) {
                setTimeout(() => {
                  router.push('/incorporacion/bienvenida');
                }, 1000);
                return;
              }
            }
          }
        } catch (error) {
          console.error('Error verificando onboarding:', error);
          // Si hay error, continuar con el flujo normal de login
        }

        // Verificar si hay una intención de plan guardada para ejecutarla
        const userEmail = res?.user?.email || auth.user?.email;
        const userId = res?.user?._id || auth.user?._id;
        
        if (userEmail && userId) {
          const planIntentExecuted = await executePlanIntent(userEmail, userId, router);
          
          if (planIntentExecuted) {
            // Si se ejecutó una intención de plan, no hacer nada más (ya redirigió)
            return;
          }
        }

        if (getCourseCheckoutIntent()) {
          const checkoutRedirect = getAndClearRedirectUrl();
          if (checkoutRedirect) {
            setTimeout(() => {
              router.push(checkoutRedirect);
            }, 1000);
          }
          return;
        }
        
        // URL guardada (checkout) > callbackUrl de query > inicio alumno
        const redirectUrl = getAndClearRedirectUrl();
        const callback = safeCallbackPath(searchParams?.get('callbackUrl') || null);
        const destination =
          redirectUrl ||
          callback ||
          defaultAlumnoInicio(res?.user || auth.user);

        setTimeout(() => {
          router.push(destination);
        }, 1000);
      } else {
        if (res.validate) {
          setVerifyInfo({ email, message: res.message });
          setMessage([]);
        } else {
          setMessage((current: any) => [
            ...current,
            {
              message: res.message,
              type: alertTypes.error.type
            }
          ]);
        }
        setLoading(false);
      }
    } catch (error: any) {
      console.error('Error en login:', error);
      setMessage((current: any) => [
        ...current,
        {
          message: error?.message || 'Error al iniciar sesión',
          type: alertTypes.error.type
        }
      ]);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);

  const handleResendVerification = async () => {
    if (!verifyInfo?.email || cooldown > 0) return;
    try {
      setLoading(true);
      const res = await fetch('/api/user/auth/register/resendEmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: verifyInfo.email })
      });
      const data = await res.json();
      if (res.ok) {
        setCooldown(10);
        setMessage([]);
      } else {
        setMessage([{ message: data?.error || 'No pudimos reenviar el correo.', type: alertTypes.error.type }]);
      }
    } catch (error: any) {
      setMessage([{ message: error?.response?.data?.error || 'Error al reenviar.', type: alertTypes.error.type }]);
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
            <p className={authFormEyebrowClass}>Acceso seguro</p>
            <h1 className={authFormTitleClass}>Ingresá a tu cuenta</h1>
            <p className={authFormSubtitleClass}>
              Si no tenés cuenta, registrate para empezar.
            </p>
          </div>

          <OAuthButtons variant="dark" />

          <LoginModalForm
            submitFunction={signinUser}
            buttonTitle={'Ingresar'}
            showEmail={true}
            showPassword={true}
            title=""
            showForget={true}
            showLogIn={false}
            isLoading={loading}
          />

          {message?.map((mes: any) => (
            <AlertComponent key={mes.message} type={mes.type} message={mes.message} />
          ))}

          {verifyInfo ? (
            <div className="rounded-2xl border border-amber-300/30 bg-amber-500/10 p-4 text-amber-50 space-y-2">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-amber-300/40 bg-amber-500/20 text-sm font-bold text-amber-100">
                  !
                </span>
                <div className="flex-1 text-sm leading-snug">
                  <p className="font-semibold">Confirmá tu cuenta</p>
                  <p className="text-amber-100/80">
                    {verifyInfo.message ||
                      'Necesitás validar tu email antes de ingresar.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-3 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={handleResendVerification}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-amber-300/60 px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {cooldown > 0 ? `Reenviar en ${cooldown}s` : 'Reenviar verificación'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerifyInfo(null);
                    setMessage([]);
                    setCooldown(0);
                  }}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-white/90"
                >
                  Cambiar correo
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </AuthPageShell>
  );
}

export default LoginForm;
