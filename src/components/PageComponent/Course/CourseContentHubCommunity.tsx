'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  hubBlockTitle,
  hubBodyMuted,
  hubEyebrow,
  hubMeta,
  hubPrimaryCta,
  hubSecondaryCta,
  hubSectionTitle,
} from './courseHubTypography';
import { capturePostHog } from '../../../lib/analytics/posthogClient';
import { PH } from '../../../lib/analytics/events';

export type CourseHubComunidad = {
  whatsappGrupo: {
    url: string | null;
    titulo: string;
    descripcion: string;
    ctaTexto: string;
  };
  proximoEncuentro: {
    eventId: string;
    titulo: string;
    descripcion: string;
    zoomLink: string;
    fechaFormateada: string;
    horaFormateada: string;
    calendarUrl: string | null;
  } | null;
  contactoMateo: {
    url: string;
    titulo: string;
    descripcion: string;
    ctaTexto: string;
    mentoriaUrl: string;
  };
};

type Props = {
  comunidad: CourseHubComunidad;
  /** Si true, omití el título de sección (útil cuando la página ya tiene H1). */
  hideSectionHeading?: boolean;
};

function Block({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.35, delay, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-[1.5rem] border border-white/[0.08] bg-white/[0.04] px-5 py-6 md:px-6 md:py-7"
    >
      {children}
    </motion.div>
  );
}

export default function CourseContentHubCommunity({
  comunidad,
  hideSectionHeading = false,
}: Props) {
  const { whatsappGrupo, proximoEncuentro, contactoMateo } = comunidad;
  const hasWhatsapp = Boolean(whatsappGrupo?.url || whatsappGrupo?.titulo);
  const hasEncuentro = Boolean(proximoEncuentro);
  const hasContacto = Boolean(
    contactoMateo?.titulo || contactoMateo?.url || contactoMateo?.mentoriaUrl
  );

  if (!hasWhatsapp && !hasEncuentro && !hasContacto) return null;

  return (
    <section className="max-w-3xl space-y-5 md:space-y-6" aria-label="Comunidad">
      {!hideSectionHeading ? (
        <div className="mb-2 md:mb-4">
          <p className={`${hubEyebrow} mb-2`}>Comunidad</p>
          <h2 className={`${hubSectionTitle} max-w-xl`}>Conectá con el grupo</h2>
        </div>
      ) : null}

      {hasWhatsapp ? (
        <Block>
          <h3 className={`${hubBlockTitle} mb-2`}>{whatsappGrupo.titulo}</h3>
          <p className={`${hubBodyMuted} mb-5`}>{whatsappGrupo.descripcion}</p>
          {whatsappGrupo.url ? (
            <a
              href={whatsappGrupo.url}
              target="_blank"
              rel="noopener noreferrer"
              className={hubPrimaryCta}
            >
              {whatsappGrupo.ctaTexto || 'Unirme al grupo'}
            </a>
          ) : null}
        </Block>
      ) : null}

      {proximoEncuentro ? (
        <Block delay={0.05}>
          <p className={`${hubEyebrow} mb-2`}>Próximo encuentro</p>
          <h3 className={`${hubBlockTitle} mb-2`}>{proximoEncuentro.titulo}</h3>
          {proximoEncuentro.descripcion ? (
            <p className={`${hubBodyMuted} mb-3`}>{proximoEncuentro.descripcion}</p>
          ) : null}
          <p className={`${hubMeta} mb-5`}>
            {[proximoEncuentro.fechaFormateada, proximoEncuentro.horaFormateada]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div className="flex flex-wrap gap-3">
            {proximoEncuentro.zoomLink ? (
              <a
                href={proximoEncuentro.zoomLink}
                target="_blank"
                rel="noopener noreferrer"
                className={hubPrimaryCta}
              >
                Entrar al Zoom
              </a>
            ) : null}
            {proximoEncuentro.calendarUrl ? (
              <a
                href={proximoEncuentro.calendarUrl}
                className={hubSecondaryCta}
              >
                Agregar al calendario
              </a>
            ) : null}
          </div>
        </Block>
      ) : null}

      {hasContacto ? (
        <Block delay={0.1}>
          <h3 className={`${hubBlockTitle} mb-2`}>
            {contactoMateo.titulo || 'Escribirle a Mateo'}
          </h3>
          {contactoMateo.descripcion ? (
            <p className={`${hubBodyMuted} mb-5`}>{contactoMateo.descripcion}</p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            {contactoMateo.url ? (
              <a
                href={contactoMateo.url}
                target="_blank"
                rel="noopener noreferrer"
                className={hubPrimaryCta}
              >
                {contactoMateo.ctaTexto || 'Escribirme por WhatsApp'}
              </a>
            ) : null}
            {contactoMateo.mentoriaUrl ? (
              <Link
                href={contactoMateo.mentoriaUrl}
                onClick={() =>
                  capturePostHog(PH.mentoriaCtaClicked, {
                    source: 'comunidad',
                  })
                }
                className={hubSecondaryCta}
              >
                Ver mentoría
              </Link>
            ) : null}
          </div>
        </Block>
      ) : null}
    </section>
  );
}
