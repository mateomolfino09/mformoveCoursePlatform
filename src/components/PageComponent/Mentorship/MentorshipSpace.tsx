'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { CURSO_APP_CONTENT_CLASS } from '../../../lib/cursoAppNav';
import CursoAppShell from '../Course/CursoAppShell';
import ProfileMentorshipSection from '../Profile/ProfileMentorshipSection';
import { useAuth } from '../../../hooks/useAuth';
import { hasActiveMentorship } from '../../../lib/mentorshipUser';
import { MENTORSHIP_APPLY_CTA, MENTORSHIP_LANDING_CTA } from '../../../constants/mentorshipCta';
import { routes } from '../../../constants/routes';
import { saveRedirectUrl } from '../../../utils/redirectQueue';

export default function MentorshipSpace() {
  const auth = useAuth();
  const router = useRouter();
  const active = hasActiveMentorship(auth.user);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (auth.user) return;
      const result = await auth.fetchUser();
      if (cancelled) return;
      if (!result?.user) {
        if (typeof window !== 'undefined') {
          saveRedirectUrl(window.location.pathname);
        }
        router.push('/iniciar-sesion');
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [auth.user, router]);

  if (!auth.user) {
    return (
      <MainSideBar where="mentorship" flowLayout>
        <div className="flex min-h-screen items-center justify-center bg-palette-cream">
          <p className="font-montserrat text-[15px] text-palette-ink/60">Cargando…</p>
        </div>
      </MainSideBar>
    );
  }

  if (!active) {
    return (
      <MainSideBar where="mentorship" flowLayout>
        <CursoAppShell theme="light" hasMentorshipAccess={false}>
          <div className="min-h-screen bg-palette-cream font-montserrat text-palette-ink">
            <main className={`${CURSO_APP_CONTENT_CLASS} pb-36 pt-24 md:pb-28 md:pt-28`}>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
              >
                <h1 className="font-montserrat text-[clamp(1.85rem,4.5vw,2.5rem)] font-medium leading-tight tracking-tight">
                  Mentoría
                </h1>
                <p className="mt-4 text-[16px] leading-relaxed text-palette-ink/75">
                  Un acompañamiento 1 a 1 para ordenar tu práctica, resolver dudas y avanzar con
                  dirección. Independiente de Cuerpo Autónomo: podés tener mentoría aunque todavía
                  no estés en el programa.
                </p>
                <p className="mt-3 text-[16px] leading-relaxed text-palette-ink/75">
                  Si te interesa, aplicá y conversamos. La relación viene antes que la
                  transacción.
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <Link
                    href={MENTORSHIP_APPLY_CTA.href}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-palette-ink px-6 text-[14px] font-semibold text-palette-cream transition hover:bg-palette-ink/90"
                  >
                    {MENTORSHIP_APPLY_CTA.label}
                  </Link>
                  <Link
                    href={MENTORSHIP_LANDING_CTA.href}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-palette-ink/20 px-6 text-[14px] font-semibold text-palette-ink transition hover:border-palette-ink/40"
                  >
                    {MENTORSHIP_LANDING_CTA.label}
                  </Link>
                </div>
              </motion.div>
            </main>
          </div>
        </CursoAppShell>
      </MainSideBar>
    );
  }

  return (
    <MainSideBar where="mentorship" flowLayout>
      <CursoAppShell theme="light" hasMentorshipAccess>
        <div className="min-h-screen bg-palette-cream font-montserrat text-palette-ink">
          <main className={`${CURSO_APP_CONTENT_CLASS} pb-36 pt-24 md:pb-28 md:pt-28`}>
            <h1 className="font-montserrat text-[clamp(1.85rem,4.5vw,2.5rem)] font-medium leading-tight tracking-tight">
              Tu mentoría
            </h1>
            <p className="mt-3 text-[16px] text-palette-ink/70">
              Acá ves el estado de tu acompañamiento. Si necesitás algo, escribime.
            </p>
            <div className="mt-8">
              <ProfileMentorshipSection itemVariants={{}} />
            </div>
            <div className="mt-6">
              <Link
                href={routes.navegation.contact}
                className="inline-flex min-h-[44px] items-center text-[14px] font-semibold text-palette-ink underline-offset-4 hover:underline"
              >
                Contactar a Mateo
              </Link>
            </div>
          </main>
        </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
