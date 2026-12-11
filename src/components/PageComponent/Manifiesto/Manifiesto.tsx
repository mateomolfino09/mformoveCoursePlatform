'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { CldImage } from 'next-cloudinary';
import { motion, useReducedMotion } from 'framer-motion';
import FooterProfile from '../Profile/FooterProfile';
import { getSiteWhatsappUrl } from '../../../lib/siteContact';
import { landingEyebrowDark } from '../../../constants/landingSectionDesign';

/** Solo en local: notas entre corchetes para Mateo. Nunca en producción. */
const SHOW_DEV_NOTES =
  process.env.NODE_ENV === 'development' ||
  process.env.NEXT_PUBLIC_SHOW_MANIFIESTO_NOTES === '1';

/**
 * Fotos elegidas (Cloudinary public IDs):
 * - Hero: my_uploads/fondos/DSC00708_copy_k9gwfn.jpg → /eventos (hero)
 * - Bio:  my_uploads/plaza/IMG_0333_mheawa → mentoría / bio (retrato Mateo)
 */
const HERO_IMAGE = 'my_uploads/fondos/DSC00708_copy_k9gwfn.jpg';
const BIO_IMAGE = 'my_uploads/plaza/IMG_0333_mheawa';

const PAGE_SHELL = 'mx-auto w-full max-w-6xl px-5 md:px-8';
const TEXT_COL = 'max-w-[640px]';
const ACCENT = 'text-palette-sage';
const BODY_MUTED = 'text-palette-stone';
const DIVIDER = 'border-white/10';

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

const homePrimaryCta =
  'inline-flex items-center justify-center rounded-full bg-white px-8 py-3.5 text-center font-montserrat text-sm font-semibold text-black shadow-[0_8px_24px_-8px_rgba(0,0,0,0.45)] transition-all duration-300 hover:bg-gray-100 active:scale-[0.98] md:text-base md:font-medium';

function SectionFade({
  children,
  className = '',
  eager = false,
}: {
  children: ReactNode;
  className?: string;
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

function DevNote({ children }: { children: ReactNode }) {
  if (!SHOW_DEV_NOTES) return null;
  return (
    <p className="mt-3 rounded-sm border border-dashed border-palette-sage/40 bg-palette-sage/10 px-3 py-2 font-montserrat text-[13px] leading-relaxed text-palette-sage">
      {children}
    </p>
  );
}

export default function Manifiesto() {
  const whatsappUrl = getSiteWhatsappUrl();

  return (
    <div className="min-h-screen bg-palette-ink font-montserrat text-palette-cream">
      {/* Hero full-bleed */}
      <section className="relative min-h-[100svh] overflow-hidden bg-palette-ink text-palette-cream md:min-h-screen">
        <div className="absolute inset-0">
          <CldImage
            src={HERO_IMAGE}
            alt="Mateo Molfino en práctica de movimiento"
            fill
            priority
            className="object-cover object-[center_30%]"
            sizes="100vw"
            format="auto"
            quality="auto"
          />
          <div className="absolute inset-0 bg-palette-ink/40" />
          <div className="absolute inset-0 bg-gradient-to-r from-palette-ink/85 via-palette-ink/45 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-palette-ink via-palette-ink/20 to-palette-ink/35" />
        </div>

        <div className={`relative z-10 flex min-h-[100svh] items-end pb-20 pt-28 md:min-h-screen md:pb-28 md:pt-36`}>
          <SectionFade eager className={`${PAGE_SHELL}`}>
            <div className="max-w-3xl">
              <p className={landingEyebrowDark}>Manifiesto</p>
              <h1 className="mt-5 text-[2.5rem] font-bold leading-[1.05] tracking-tight sm:text-[2.85rem] md:text-[4.25rem] md:leading-[1.02] lg:text-[4.75rem]">
                <span className="block text-palette-stone">
                  Tu cuerpo no necesita otra rutina.
                </span>
                <span className="mt-1 block text-white md:mt-2">Necesita que lo entiendas.</span>
              </h1>
              <p className="mt-6 max-w-[640px] text-[17px] font-normal leading-[1.6] text-white/75 md:text-[18px]">
                MMOVE existe para que dejes de seguir ejercicios a ciegas y aprendas a leer, ordenar
                y construir tu propio movimiento.
              </p>
            </div>
          </SectionFade>
        </div>
      </section>

      {/* Por qué existe */}
      <section className={`border-t ${DIVIDER} py-16 md:py-28`}>
        <SectionFade className={`${PAGE_SHELL}`}>
          <div className={TEXT_COL}>
            <p className={landingEyebrowDark}>Por qué existe</p>
            <div className={`mt-6 space-y-5 text-[17px] font-normal leading-[1.6] ${BODY_MUTED} md:text-[18px]`}>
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
          </div>
        </SectionFade>
      </section>

      {/* Lo que creemos */}
      <section className={`border-t ${DIVIDER} py-16 md:py-28`}>
        <SectionFade className={`${PAGE_SHELL}`}>
          <div className={TEXT_COL}>
            <p className={landingEyebrowDark}>Lo que creemos</p>
            <ol className={`mt-8 divide-y ${DIVIDER} border-y ${DIVIDER}`}>
              {PRINCIPLES.map((item, index) => (
                <li
                  key={item.title}
                  className="grid grid-cols-[auto_1fr] gap-4 py-6 md:gap-6 md:py-7"
                >
                  <span
                    className={`pt-1 font-montserrat text-sm font-semibold tabular-nums ${ACCENT} md:text-base`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div>
                    <p className="text-[22px] font-semibold leading-snug text-white md:text-[24px]">
                      {item.title}
                    </p>
                    <p
                      className={`mt-2 text-[17px] font-normal leading-[1.6] ${BODY_MUTED} md:text-[18px]`}
                    >
                      {item.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </SectionFade>
      </section>

      {/* El método */}
      <section className={`border-t ${DIVIDER} py-16 md:py-28`}>
        <SectionFade className={`${PAGE_SHELL}`}>
          <div className={TEXT_COL}>
            <p className={landingEyebrowDark}>El método</p>
            <h2 className="mt-4 text-[2.15rem] font-bold leading-[1.1] tracking-tight text-white md:text-[3rem]">
              Cuerpo Autónomo
            </h2>
            <DevNote>
              [Mateo: confirmar que estas tres descripciones reflejan los módulos]
            </DevNote>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-0">
            {METHOD_STEPS.map((step, index) => (
              <div
                key={step.title}
                className={`relative md:px-6 ${
                  index > 0
                    ? 'border-t border-palette-sage/25 pt-8 md:border-l md:border-t-0 md:pt-0'
                    : 'md:pl-0'
                } ${index === METHOD_STEPS.length - 1 ? 'md:pr-0' : ''}`}
              >
                <p className={`text-[11px] font-semibold uppercase tracking-[0.2em] ${ACCENT}`}>
                  {String(index + 1).padStart(2, '0')}
                </p>
                <p className="mt-3 text-[24px] font-semibold leading-tight text-white md:text-[28px]">
                  {step.title}
                </p>
                <p
                  className={`mt-3 text-[17px] font-normal leading-[1.6] ${BODY_MUTED} md:text-[18px]`}
                >
                  {step.body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10">
            <Link
              href="/cuerpo-autonomo"
              className={`inline-flex items-center gap-2 font-montserrat text-[15px] font-medium ${ACCENT} transition hover:text-palette-cream`}
            >
              Conocer Cuerpo Autónomo →
            </Link>
          </div>
        </SectionFade>
      </section>

      {/* Quién está detrás */}
      <section className={`border-t ${DIVIDER} py-16 md:py-28`}>
        <SectionFade
          className={`${PAGE_SHELL} grid gap-10 md:grid-cols-2 md:items-center md:gap-12 lg:gap-16`}
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm">
            <CldImage
              src={BIO_IMAGE}
              alt="Mateo Molfino"
              fill
              className="object-cover object-[center_15%]"
              sizes="(min-width: 768px) 40vw, 100vw"
              format="auto"
              quality="auto"
            />
          </div>
          <div className={TEXT_COL}>
            <p className={landingEyebrowDark}>Quién está detrás</p>
            <div
              className={`mt-6 space-y-5 text-[17px] font-normal leading-[1.6] text-white/75 md:text-[18px]`}
            >
              <p>
                Soy Mateo Molfino, profesor de movimiento en Uruguay.
                {SHOW_DEV_NOTES ? (
                  <>
                    {' '}
                    <span className={BODY_MUTED}>
                      [Desde cuándo enseñás y de dónde viene tu práctica: completar en 1–2 frases].
                    </span>
                  </>
                ) : null}
              </p>
              <p>
                Doy clases en Montevideo y acompaño a alumnos online con Cuerpo Autónomo y la
                mentoría 1:1.
              </p>
              {SHOW_DEV_NOTES ? (
                <p className={BODY_MUTED}>
                  [Por qué creaste MMOVE, en una frase tuya: completar].
                </p>
              ) : null}
            </div>
            <a
              href="https://www.instagram.com/mateo.move/"
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-8 inline-flex items-center gap-2 font-montserrat text-[15px] font-medium ${ACCENT} transition hover:text-palette-cream`}
            >
              @mateo.move en Instagram →
            </a>
          </div>
        </SectionFade>
      </section>

      {/* Dónde practicar */}
      <section className={`border-t ${DIVIDER} py-16 md:py-28`}>
        <SectionFade className={`${PAGE_SHELL}`}>
          <div className={TEXT_COL}>
            <p className={landingEyebrowDark}>Dónde practicar</p>
            <ul className={`mt-8 divide-y ${DIVIDER} border-y ${DIVIDER}`}>
              {PRACTICE_LINKS.map((item) => {
                const href = item.href === 'whatsapp' ? whatsappUrl : item.href;
                const className =
                  'group flex items-start justify-between gap-4 py-5 transition-colors hover:bg-white/[0.04]';
                const content = (
                  <>
                    <span className="min-w-0">
                      <span className="block text-[17px] font-semibold text-white md:text-[18px]">
                        {item.title}
                      </span>
                      <span
                        className={`mt-1.5 block text-[16px] leading-[1.55] ${BODY_MUTED} md:text-[17px]`}
                      >
                        {item.body}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 pt-1 ${ACCENT} transition-transform duration-200 group-hover:translate-x-1`}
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
          </div>
        </SectionFade>
      </section>

      {/* Cierre */}
      <section className={`border-t ${DIVIDER} py-20 md:py-32`}>
        <SectionFade className={`${PAGE_SHELL} flex flex-col items-center text-center`}>
          <p className="max-w-[640px] text-[2.35rem] font-bold leading-[1.1] tracking-tight text-white md:text-[3.5rem]">
            Empezá por entender.
          </p>
          <Link href="/cuerpo-autonomo" className={`${homePrimaryCta} mt-8`}>
            Conocer Cuerpo Autónomo
          </Link>
          <a
            href="https://www.instagram.com/mateo.move/"
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-5 font-montserrat text-[15px] ${ACCENT} underline decoration-palette-sage/50 underline-offset-4 transition hover:text-palette-cream hover:decoration-palette-cream`}
          >
            o escribime por Instagram
          </a>
        </SectionFade>
      </section>

      <FooterProfile />
    </div>
  );
}
