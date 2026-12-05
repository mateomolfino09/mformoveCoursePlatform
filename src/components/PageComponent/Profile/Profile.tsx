'use client'
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import Cookies from 'js-cookie';
import FooterProfile from './FooterProfile';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { motion } from 'framer-motion';
import ProfileSkeleton from '../../ProfileSkeleton';
import ProfileCommunitySection from './ProfileCommunitySection';
import AccountPendingSection, { type PendingItem } from './AccountPendingSection';
import AccountProgramsSection, { type ProgramCard } from './AccountProgramsSection';
import { useLogout } from '../../../hooks/useLogout';
import { routes } from '../../../constants/routes';
import { hasMentorshipRecord } from '../../../lib/mentorshipUser';
import {
  hubBodyMutedOnLight,
  hubEyebrowOnLight,
  hubMetaOnLight,
  hubSectionTitleOnLight,
} from '../Course/courseHubTypography';

function Profile() {
  const router = useRouter();
  const auth = useAuth()
  const { performLogout } = useLogout(routes.navegation.index);
  const [initialLoading, setInitialLoading] = useState(true)
  const [pending, setPending] = useState<PendingItem[]>([])
  const [programs, setPrograms] = useState<ProgramCard[]>([])
  const [dashboardReady, setDashboardReady] = useState(false)

  useEffect(() => {
    const cookies: any = Cookies.get('userToken')
    
    if (!cookies) {
      router.push('/iniciar-sesion');
    }
    
    if(!auth.user) {
      auth.fetchUser()
    }
  }, [auth.user, router]);

  useEffect(() => {
    let cancelled = false;
    const loadDashboard = async () => {
      try {
        const response = await fetch('/api/user/cuenta/programas', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!response.ok) {
          if (!cancelled) {
            setPending([]);
            setPrograms([]);
          }
          return;
        }
        const data = await response.json();
        if (cancelled) return;
        setPending(Array.isArray(data.pending) ? data.pending : []);
        setPrograms(Array.isArray(data.programs) ? data.programs : []);
      } catch {
        if (!cancelled) {
          setPending([]);
          setPrograms([]);
        }
      } finally {
        if (!cancelled) setDashboardReady(true);
      }
    };
    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setInitialLoading(false);
    }, 800);
    
    return () => clearTimeout(timer);
  }, []);

  const logoutHandler = (e: React.MouseEvent) => {
    e.preventDefault();
    performLogout();
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.08
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 14 },
    visible: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.35 }
    }
  };

  const firstCourseSlug = programs.find((program) => program.slug?.trim())?.slug?.trim() || null;
  const hasCourses = programs.length > 0;
  const showMentorship = hasMentorshipRecord(auth.user);
  const firstName = (auth.user?.name || '').trim().split(/\s+/)[0] || null;

  if (initialLoading || !dashboardReady) {
    return <ProfileSkeleton />;
  }

  return (
    <div className='w-full min-h-screen bg-palette-cream font-montserrat'>
      <MainSideBar where={"index"} flowLayout>
        <div className='w-full min-h-screen bg-palette-cream'>
          <main className='mx-auto w-full max-w-3xl px-5 pb-16 pt-24 md:max-w-4xl md:px-8 md:pb-20 md:pt-28'>
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className='mb-10 md:mb-12'
            >
              <p className={`${hubEyebrowOnLight} mb-2`}>Tu cuenta</p>
              <h1 className={`${hubSectionTitleOnLight} mb-3 text-[clamp(1.75rem,4vw,2.25rem)]`}>
                {firstName ? `Hola, ${firstName}` : 'Mi cuenta'}
              </h1>
              <p className={`${hubBodyMutedOnLight} max-w-xl`}>
                Tu recorrido y lo que sigue
              </p>
            </motion.div>

            <motion.div
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              className='space-y-12 md:space-y-14'
            >
              <AccountPendingSection items={pending} itemVariants={itemVariants} />

              <AccountProgramsSection
                programs={programs}
                hasMentorship={showMentorship}
                itemVariants={itemVariants}
              />

              {!hasCourses && !showMentorship ? (
                <motion.p variants={itemVariants} className={hubBodyMutedOnLight}>
                  <Link
                    href='/cuerpo-autonomo'
                    className='font-medium text-palette-ink underline underline-offset-4 transition-colors hover:text-palette-ink/75'
                  >
                    Conocer Cuerpo Autónomo
                  </Link>
                </motion.p>
              ) : null}

              {(hasCourses || auth?.user?.isVip) ? (
                <ProfileCommunitySection itemVariants={itemVariants} preferredSlug={firstCourseSlug} />
              ) : null}

              <motion.section variants={itemVariants} className='space-y-5'>
                <div>
                  <p className={`${hubEyebrowOnLight} mb-2`}>Datos</p>
                  <h2 className={hubSectionTitleOnLight}>Información general</h2>
                </div>
                <div className='space-y-5'>
                  <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
                    <div>
                      <p className={hubMetaOnLight}>Email</p>
                      <p className='mt-1 text-[16px] text-palette-ink'>{auth.user?.email}</p>
                    </div>
                    <Link
                      href='/restablecer-correo'
                      className='inline-flex min-h-[44px] items-center text-[15px] font-medium text-palette-ink underline underline-offset-4'
                    >
                      Cambiar email
                    </Link>
                  </div>

                  <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
                    <div>
                      <p className={hubMetaOnLight}>Contraseña</p>
                      <p className='mt-1 text-[16px] text-palette-ink'>••••••••••••</p>
                    </div>
                    <Link
                      href='/olvide-contrasena'
                      className='inline-flex min-h-[44px] items-center text-[15px] font-medium text-palette-ink underline underline-offset-4'
                    >
                      Cambiar contraseña
                    </Link>
                  </div>

                  {auth.user?.createdAt ? (
                    <div>
                      <p className={hubMetaOnLight}>Cuenta creada</p>
                      <p className='mt-1 text-[16px] text-palette-ink'>
                        {new Date(auth.user.createdAt).toLocaleDateString('es-UY', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric',
                          timeZone: 'America/Montevideo',
                        })}
                      </p>
                    </div>
                  ) : null}
                </div>
              </motion.section>

              <motion.section variants={itemVariants} className='pt-2'>
                <button
                  onClick={(e) => logoutHandler(e)}
                  className='inline-flex min-h-[44px] items-center text-[15px] font-medium text-palette-ink underline underline-offset-4 transition-colors hover:text-palette-ink/70'
                >
                  Salir de todos los dispositivos
                </button>
              </motion.section>
            </motion.div>
          </main>

          <FooterProfile />
        </div>
      </MainSideBar>
    </div>
  );
}

export default Profile;
