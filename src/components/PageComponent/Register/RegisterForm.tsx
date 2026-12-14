'use client';

import { LoadingSpinner } from '../../LoadingSpinner';
import React, { MouseEvent, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { toast } from '../../../hooks/useToast';
import Cookies from 'js-cookie';
import endpoints from '../../../services/api';
import { useAppSelector } from '../../../redux/hooks';
import RegisterStepCero from './RegisterStepCero';
import RegisterStepOne from './RegisterStepOne';
import RegisterStepTwo from './RegisterStepTwo';
import RegisterStepThree from './RegisterStepThree';
import { AnimatePresence, motion as m } from 'framer-motion';
import './registerStyle.css';
import ResendEmail from './ResendEmail';
import { useAuth } from '../../../hooks/useAuth';
import AuthSkeleton from '../../AuthSkeleton';
import AuthPageShell from '../../auth/AuthPageShell';
import CourseDarkSectionBackground from '../Course/CourseDarkSectionBackground';
import {
  authBtnGhostClass,
  authBtnPrimaryClass,
  authFormCardInnerClass,
  authFormCardShellClass,
} from '../../../constants/authFormDesign';
import { isOAuthHandoff } from '../../../utils/oauthHandoff';

type RegisterStepId = 'cero' | 'one' | 'two' | 'three' | 'resend';

const stepVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 56 : -56,
    opacity: 0,
    scale: 0.98,
  }),
  center: {
    x: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -56 : 56,
    opacity: 0,
    scale: 0.98,
  }),
};

function Register() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const auth = useAuth();

  const [activeStep, setActiveStep] = useState<RegisterStepId>('cero');
  const [direction, setDirection] = useState(1);

  const [registered, setRegistered] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const router = useRouter();
  const recaptchaRef = useRef<any>();
  const register = useAppSelector((state) => state.registerReducer.value);

  const goToStep = (next: RegisterStepId, dir: number) => {
    setDirection(dir);
    setActiveStep(next);
  };

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setInterval(() => {
      setResendCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [resendCooldown]);

  useEffect(() => {
    const timer = setTimeout(() => setInitialLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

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
    if (auth.user.subscription?.active || auth.user.isVip) {
      router.replace('/biblioteca');
      return;
    }
    router.replace('/');
  }, [auth, auth.user, router]);

  const step0ToStep1 = () => goToStep('one', 1);
  const step0ToResend = () => goToStep('resend', 1);
  const step1ToStep0 = () => goToStep('cero', -1);
  const step2ToStep3 = () => goToStep('three', 1);
  const step3ToStep2 = () => goToStep('two', -1);
  const step1ToStep2 = () => goToStep('two', 1);
  const step2ToStep1 = () => goToStep('one', -1);

  const signupUser = async (
    e: MouseEvent<HTMLButtonElement>,
    password: string,
    confirmPassword: string
  ) => {
    const { email, firstname, lastname, gender, country } = register;
    try {
      e.preventDefault();
      setLoading(true);

      if (password !== confirmPassword) {
        toast.error('Las contraseñas no coinciden');
        setLoading(false);
        setTimeout(() => window.location.reload(), 4000);
        return;
      }

      const res = await fetch(endpoints.auth.register, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, firstname, lastname, gender, country }),
      });

      const data = await res.json();
      if (res.ok) {
        toast.success('¡Cuenta creada! Revisa tu correo para confirmar tu cuenta.');
        setRegistered(true);
      } else if (data?.error) {
        toast.error(data.error);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error);
    }
    setLoading(false);
  };

  const resendEmail = async (e: MouseEvent<HTMLButtonElement>) => {
    const { email } = register;
    try {
      e.preventDefault();
      setLoading(true);

      const res = await fetch(endpoints.auth.resend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (res.ok) {
        setRegistered(true);
        toast.success('¡Cuenta creada con éxito!');
      } else if (data?.error) {
        toast.error(data.error);
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error);
    }
    setLoading(false);
  };

  const handleResendFromSummary = async () => {
    if (resendCooldown > 0 || loading) return;
    try {
      setLoading(true);
      const res = await fetch(endpoints.auth.resend, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: register.email }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('Reenviamos el correo de verificación.');
        setResendCooldown(10);
      } else {
        toast.error(data?.error || 'No pudimos reenviar el correo.');
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.error || 'Error al reenviar.');
    }
    setLoading(false);
  };

  useEffect(() => {
    const cookies: any = Cookies.get('userToken');
    if (cookies) {
      router.push('/mentoria');
    }
  }, [router]);

  useForm<{ email: string; password: string }>();

  const renderStep = () => {
    switch (activeStep) {
      case 'cero':
        return (
          <RegisterStepCero step0ToStep1={step0ToStep1} step0ToResend={step0ToResend} />
        );
      case 'one':
        return (
          <RegisterStepOne step1ToStep2={step1ToStep2} step1ToStep0={step1ToStep0} />
        );
      case 'two':
        return (
          <RegisterStepTwo
            step2ToStep3={step2ToStep3}
            step2ToStep1={step2ToStep1}
            signUp={signupUser}
          />
        );
      case 'three':
        return (
          <RegisterStepThree
            signUp={signupUser}
            recaptchaRef={recaptchaRef}
            step3ToStep2={step3ToStep2}
          />
        );
      case 'resend':
        return (
          <ResendEmail
            resendEmail={resendEmail}
            recaptchaRef={recaptchaRef}
            step3ToStep2={step3ToStep2}
          />
        );
      default:
        return null;
    }
  };

  if (initialLoading) {
    return <AuthSkeleton />;
  }

  return (
    <AuthPageShell>
      {loading ? <LoadingSpinner /> : null}

      {!registered && !loading ? (
        <div className={authFormCardShellClass}>
          <CourseDarkSectionBackground />
          <div className={authFormCardInnerClass}>
            <AnimatePresence mode="wait" custom={direction}>
              <m.div
                key={activeStep}
                custom={direction}
                variants={stepVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="w-full"
              >
                {renderStep()}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      ) : null}

      {registered && !loading ? (
        <div className={authFormCardShellClass}>
          <CourseDarkSectionBackground />
          <div className={`${authFormCardInnerClass} space-y-6`}>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-palette-cream/55">
                Paso final
              </p>
              <h1 className="mt-2 text-2xl font-bold leading-tight text-palette-cream md:text-3xl">
                Revisá tu correo
              </h1>
            </div>

            <p className="text-sm leading-relaxed text-palette-cream/80 md:text-base">
              Te enviamos un correo para confirmar tu cuenta. Abrilo y seguí el enlace para
              activar tu acceso.
            </p>

            <div className="space-y-2 rounded-2xl border border-palette-cream/15 bg-palette-cream/5 p-4">
              <p className="text-sm font-semibold text-palette-cream/90">¿No lo ves?</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-palette-cream/70">
                <li>Chequeá tu carpeta de spam o promociones.</li>
                <li>Esperá unos segundos y volvé a actualizar.</li>
                <li>Si no llega, podés reenviarlo desde abajo.</li>
              </ul>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <a href="/iniciar-sesion" className={authBtnPrimaryClass}>
                Volver al inicio
              </a>
              <button
                type="button"
                onClick={handleResendFromSummary}
                disabled={resendCooldown > 0 || loading}
                className={`${authBtnGhostClass} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : 'Reenviar verificación'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </AuthPageShell>
  );
}

export default Register;
