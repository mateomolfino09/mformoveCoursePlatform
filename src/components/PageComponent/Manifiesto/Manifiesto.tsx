'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import FooterProfile from '../Profile/FooterProfile';
import { getSiteWhatsappUrl } from '../../../lib/siteContact';
import { landingCtaInverted, landingEyebrowDark } from '../../../constants/landingSectionDesign';

const PRINCIPLES = [
  {
    title: 'Entender antes que repetir.',
    body: 'Un ejercicio que entendés lo podés adaptar. Uno que copiás, no.',
  },
  {
    title: 'Movilidad es fuerza en todo el rango.',
    body: 'Estirar no alcanza: el rango que no controlás, no lo usás.',
  },
  {
    title: 'Poco y seguido.',
    body: 'Diez minutos todos los días cambian más que dos horas cada tanto.',
  },
  {
    title: 'El cuerpo se adapta a lo que le pedís.',
    body: 'Si le pedís con orden, responde.',
  },
  {
    title: 'La meta es que no me necesites.',
    body: 'Enseño para que puedas armarte tu propio entrenamiento.',
  },
] as const;

const METHOD_STEPS = [
  {
    title: 'Percibir',
    body: 'Aprender a notar cómo te movés hoy, dónde hay rango, dónde falta y qué compensa.',
  },
  {
    title: 'Ordenar',
    body: 'Darle a cada articulación el rango y el control que le faltan, en el orden correcto.',
  },
  {
    title: 'Construir',
    body: 'Sumar fuerza y habilidades sobre esa base, hasta armar tu propia práctica.',
  },
] as const;

const PRACTICE_LINKS = [
  {
    title: 'Cuerpo Autónomo · online',
    body: 'Proceso de 12 semanas de fuerza y movilidad, con encuentro en vivo cada semana.',
    href: '/cuerpo-autonomo',
    external: false,
  },
  {
    title: 'Mentoría 1:1 · online',
    body: 'Para quien ya entrena y tiene un objetivo concreto.',
    href: '/mentoria',
    external: false,
  },
  {
    title: 'Encuentros',
    body: 'Eventos y experiencias en persona.',
    href: '/eventos',
    external: false,
  },
  {
    title: 'Clases presenciales · Montevideo y Ciudad de la Costa',
    body: 'Movilidad, fuerza y handbalance en grupo.',
    href: 'whatsapp',
    external: true,
  },
] as const;

function PhotoPlaceholder({
  label,
  className = '',
  ratio = 'aspect-[16/10]',
}: {
  label: string;
  className?: string;
  ratio?: string;
}) {
  return (
    <div
      className={`flex w-full items-end justify-start overflow-hidden rounded-sm border border-white/10 bg-[#0c0c0a] ${ratio} ${className}`}
      role="img"
      aria-label={label}
    >
      <p className="max-w-xl p-5 font-montserrat text-[13px] leading-relaxed text-white/45 md:p-6 md:text-sm">
        {label}
      </p>
    </div>
  );
}

function SectionFade({
  children,
  className = '',
  eager = false,
}: {
  children: ReactNode;
  className?: string;
  /** Primera pintura (hero): anima al montar, no espera scroll. */
  eager?: boolean;
}) {
  const reduce = useReducedMotion();
  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  const transition = { duration: 0.25, ease: [0.16, 1, 0.3, 1] as const };

  if (eager) {
    return (
      <motion.div
        className={className}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={transition}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      className={className}
      initial={{ y: 12 }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 0.08, margin: '0px' }}
      transition={transition}
      style={{ opacity: 1 }}
    >
      {children}
    </motion.div>
  );
}

export default function Manifiesto() {
  const whatsappUrl = getSiteWhatsappUrl();

  return (
    <div className="min-h-screen bg-palette-ink font-montserrat text-palette-cream">
      {/* 2.1 Hero */}
      <section className="px-5 pb-16 pt-28 md:px-8 md:pb-24 md:pt-36">
        <SectionFade eager className="mx-auto max-w-[640px]">
          <p className={landingEyebrowDark}>Manifiesto</p>
          <h1 className="mt-5 text-[2.5rem] font-bold leading-[1.05] tracking-tight text-white sm:text-[2.75rem] md:text-[4.5rem] md:leading-[1.02] lg:text-[5.5rem]">
            Tu cuerpo no necesita otra rutina. Necesita que lo entiendas.
          </h1>
          <p className="mt-6 text-[17px] font-normal leading-[1.6] text-white/75 md:text-[18px]">
            MMOVE existe para que dejes de seguir ejercicios a ciegas y aprendas a leer, ordenar y
            construir tu propio movimiento.
          </p>
        </SectionFade>
        <SectionFade eager className="mx-auto mt-10 max-w-6xl md:mt-14">
          <PhotoPlaceholder label="[Foto: la elige Mateo — práctica en piso o invertida, a todo el ancho]" />
        </SectionFade>
      </section>

      {/* 2.2 Por qué existe */}
      <section className="border-t border-white/10 px-5 py-16 md:px-8 md:py-28">
        <SectionFade className="mx-auto max-w-[640px]">
          <p className={landingEyebrowDark}>Por qué existe</p>
          <div className="mt-6 space-y-5 text-[17px] font-normal leading-[1.6] text-white/75 md:text-[18px]">
            <p>
              Con los años, la mayoría aprendió a moverse menos. Nos convencieron de que la
              rigidez y los dolores son parte de crecer, y de que entrenar es repetir una rutina
              que armó otro.
            </p>
            <p>
              El fitness de siempre vende cuerpos para mirar. MMOVE trabaja con lo que el cuerpo
              puede hacer: moverse con rango, con fuerza y con criterio propio.
            </p>
          </div>
          <p className="mt-10 text-[1.65rem] font-bold leading-[1.2] tracking-tight text-white md:text-[2.35rem] md:leading-[1.15]">
            De &ldquo;no entiendo mi cuerpo&rdquo; a &ldquo;entiendo mi cuerpo y sé responder&rdquo;.
          </p>
        </SectionFade>
      </section>

      {/* 2.3 Lo que creemos */}
      <section className="border-t border-white/10 px-5 py-16 md:px-8 md:py-28">
        <SectionFade className="mx-auto max-w-[640px]">
          <p className={landingEyebrowDark}>Lo que creemos</p>
          <ol className="mt-8 divide-y divide-white/10 border-y border-white/10">
            {PRINCIPLES.map((item, index) => (
              <li key={item.title} className="grid grid-cols-[auto_1fr] gap-4 py-6 md:gap-6 md:py-7">
                <span className="pt-0.5 font-montserrat text-sm font-semibold tabular-nums text-palette-sage-vivid md:text-base">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <p className="text-[17px] font-semibold leading-snug text-white md:text-[18px]">
                    {item.title}
                  </p>
                  <p className="mt-2 text-[17px] font-normal leading-[1.6] text-white/65 md:text-[18px]">
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </SectionFade>
      </section>

      {/* 2.4 El método */}
      <section className="border-t border-white/10 px-5 py-16 md:px-8 md:py-28">
        <SectionFade className="mx-auto max-w-5xl">
          <div className="max-w-[640px]">
            <p className={landingEyebrowDark}>El método</p>
            <h2 className="mt-4 text-[2.15rem] font-bold leading-[1.1] tracking-tight text-white md:text-[3rem]">
              Cuerpo Autónomo
            </h2>
            <p className="mt-3 text-[13px] leading-relaxed text-white/40">
              [Mateo: confirmar que estas tres descripciones reflejan los módulos]
            </p>
          </div>
          <div className="mt-10 grid gap-0 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-stretch">
            {METHOD_STEPS.map((step, index) => (
              <div key={step.title} className="contents">
                <div className="border-t border-white/10 py-6 md:border-t-0 md:py-0">
                  <p className="text-sm font-semibold text-palette-sage-vivid">{step.title}</p>
                  <p className="mt-3 text-[17px] font-normal leading-[1.6] text-white/70 md:text-[18px]">
                    {step.body}
                  </p>
                </div>
                {index < METHOD_STEPS.length - 1 ? (
                  <div
                    className="hidden items-center px-3 text-white/25 md:flex"
                    aria-hidden
                  >
                    →
                  </div>
                ) : null}
              </div>
            ))}
          </div>
          <div className="mt-10">
            <Link
              href="/cuerpo-autonomo"
              className="inline-flex items-center gap-2 font-montserrat text-[15px] font-medium text-palette-sage-vivid transition hover:text-palette-sage-ring"
            >
              Conocer Cuerpo Autónomo →
            </Link>
          </div>
        </SectionFade>
      </section>

      {/* 2.5 Quién está detrás */}
      <section className="border-t border-white/10 px-5 py-16 md:px-8 md:py-28">
        <SectionFade className="mx-auto grid max-w-5xl gap-10 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:items-start md:gap-14">
          <PhotoPlaceholder
            label="[Foto: Mateo en práctica o dando clase — la elige Mateo]"
            ratio="aspect-[4/5]"
            className="md:sticky md:top-28"
          />
          <div className="max-w-[640px]">
            <p className={landingEyebrowDark}>Quién está detrás</p>
            <div className="mt-6 space-y-5 text-[17px] font-normal leading-[1.6] text-white/75 md:text-[18px]">
              <p>
                Soy Mateo Molfino, profesor de movimiento en Uruguay.{' '}
                <span className="text-white/45">
                  [Desde cuándo enseñás y de dónde viene tu práctica: completar en 1–2 frases].
                </span>
              </p>
              <p>
                Doy clases en Montevideo y acompaño a alumnos online con Cuerpo Autónomo y la
                mentoría 1:1.
              </p>
              <p className="text-white/45">
                [Por qué creaste MMOVE, en una frase tuya: completar].
              </p>
            </div>
            <a
              href="https://www.instagram.com/mateo.move/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex items-center gap-2 font-montserrat text-[15px] font-medium text-palette-sage-vivid transition hover:text-palette-sage-ring"
            >
              @mateo.move en Instagram →
            </a>
          </div>
        </SectionFade>
      </section>

      {/* 2.6 Dónde practicar */}
      <section className="border-t border-white/10 px-5 py-16 md:px-8 md:py-28">
        <SectionFade className="mx-auto max-w-[640px]">
          <p className={landingEyebrowDark}>Dónde practicar</p>
          <ul className="mt-8 divide-y divide-white/10 border-y border-white/10">
            {PRACTICE_LINKS.map((item) => {
              const href = item.href === 'whatsapp' ? whatsappUrl : item.href;
              const className =
                'group flex items-start justify-between gap-4 py-5 transition hover:bg-white/[0.03]';
              const content = (
                <>
                  <span className="min-w-0">
                    <span className="block text-[17px] font-semibold text-white md:text-[18px]">
                      {item.title}
                    </span>
                    <span className="mt-1.5 block text-[16px] leading-[1.55] text-white/60 md:text-[17px]">
                      {item.body}
                    </span>
                  </span>
                  <span
                    className="shrink-0 pt-1 text-palette-sage-vivid transition group-hover:translate-x-0.5"
                    aria-hidden
                  >
                    →
                  </span>
                </>
              );
              return (
                <li key={item.title}>
                  {item.external ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={className}
                    >
                      {content}
                    </a>
                  ) : (
                    <Link href={href} className={className}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </SectionFade>
      </section>

      {/* 2.7 Cierre */}
      <section className="border-t border-white/10 px-5 py-20 md:px-8 md:py-32">
        <SectionFade className="mx-auto flex max-w-[640px] flex-col items-center text-center">
          <p className="text-[2.35rem] font-bold leading-[1.1] tracking-tight text-white md:text-[3.5rem]">
            Empezá por entender.
          </p>
          <Link href="/cuerpo-autonomo" className={`${landingCtaInverted} mt-8`}>
            Conocer Cuerpo Autónomo
          </Link>
          <a
            href="https://www.instagram.com/mateo.move/"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 font-montserrat text-[15px] text-white/55 underline-offset-4 transition hover:text-white hover:underline"
          >
            o escribime por Instagram
          </a>
        </SectionFade>
      </section>

      <FooterProfile />
    </div>
  );
}
