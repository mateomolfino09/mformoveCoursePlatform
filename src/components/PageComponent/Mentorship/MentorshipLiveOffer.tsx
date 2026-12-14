'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  landingCardBody,
  landingEyebrow,
  landingSectionBody,
  landingSectionTitle,
} from '../../../constants/landingSectionDesign';
import {
  formatLiveMentorshipMoney,
  LIVE_MENTORSHIP_AUDIENCE,
  LIVE_MENTORSHIP_BENEFITS,
  LIVE_MENTORSHIP_CALLS_NOTE,
  LIVE_MENTORSHIP_DISTRIBUTION_NOTE,
  LIVE_MENTORSHIP_NAME,
  LIVE_MENTORSHIP_PRICES,
  LIVE_MENTORSHIP_SUMMARY,
  liveMentorshipApplyHref,
  liveMentorshipMonthlyEquivalent,
  liveMentorshipPrice,
  liveMentorshipQuarterlySavings,
} from '../../../lib/mentorshipLiveOffer';

const MentorshipLiveOffer = () => {
  const quarterly = liveMentorshipPrice('trimestral');
  const savings = liveMentorshipQuarterlySavings();
  const quarterlyMonthly = liveMentorshipMonthlyEquivalent(quarterly);

  return (
    <section
      id="mentoria-en-vivo"
      className="border-t border-palette-stone/20 bg-palette-cream py-16 font-montserrat md:py-24"
    >
      <div className="mx-auto w-[92%] max-w-6xl px-3 sm:px-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true, margin: '-36px' }}
          className="max-w-3xl"
        >
          <p className={landingEyebrow}>Otra modalidad</p>
          <h2 className={landingSectionTitle}>{LIVE_MENTORSHIP_NAME}</h2>
          <p className={landingSectionBody}>{LIVE_MENTORSHIP_SUMMARY}</p>
          <p className={`${landingCardBody} mt-4`}>{LIVE_MENTORSHIP_AUDIENCE}</p>
          <p className="mt-4 text-[15px] font-medium leading-relaxed text-palette-ink md:text-[16px]">
            {LIVE_MENTORSHIP_CALLS_NOTE}
          </p>
        </motion.div>

        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {LIVE_MENTORSHIP_BENEFITS.map((benefit) => (
            <li
              key={benefit}
              className="rounded-2xl border border-palette-stone/20 bg-white/70 px-4 py-3 text-[14px] font-light leading-snug text-palette-ink md:text-[15px]"
            >
              {benefit}
            </li>
          ))}
        </ul>

        <p className="mt-6 max-w-3xl text-[14px] font-light leading-relaxed text-palette-stone md:text-[15px]">
          {LIVE_MENTORSHIP_DISTRIBUTION_NOTE}
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-2 md:gap-6">
          {LIVE_MENTORSHIP_PRICES.map((price) => {
            const isQuarter = price.interval === 'trimestral';
            return (
              <article
                key={price.interval}
                className={`flex flex-col rounded-3xl border bg-white/75 p-5 shadow-[0_16px_40px_-24px_rgba(20,20,17,0.18)] md:p-6 ${
                  isQuarter ? 'border-palette-sage/50' : 'border-palette-stone/25'
                }`}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-palette-stone">
                  {isQuarter ? 'Trimestral' : 'Mensual'}
                </p>
                <p className="mt-3 font-montserrat text-[2.4rem] font-bold leading-none tracking-tight text-palette-ink tabular-nums md:text-[2.8rem]">
                  {formatLiveMentorshipMoney(price.price, price.currency)}
                </p>
                <p className="mt-2 text-sm font-medium text-palette-ink">
                  {price.duracionMeses} {price.duracionMeses === 1 ? 'mes' : 'meses'} · precio total
                </p>
                <p className="mt-4 text-[15px] font-medium leading-snug text-palette-ink">
                  {price.entrenamientosEnVivo} encuentros individuales de {price.duracionEntrenamientoMinutos} minutos
                </p>
                <p className="mt-2 text-sm font-light leading-relaxed text-palette-stone">
                  {price.llamadasSeguimiento > 0
                    ? `${price.llamadasSeguimiento} llamadas de seguimiento.`
                    : 'Sin llamadas de seguimiento.'}{' '}
                  Los encuentros de esta modalidad son entrenamientos en vivo.
                </p>
                {isQuarter ? (
                  <p className="mt-3 text-sm font-light leading-relaxed text-palette-ink/80">
                    Equivale a {formatLiveMentorshipMoney(quarterlyMonthly, price.currency)} por mes. Ahorrás{' '}
                    {formatLiveMentorshipMoney(savings, price.currency)} respecto de la modalidad mensual.
                  </p>
                ) : (
                  <p className="mt-3 text-sm font-light leading-relaxed text-palette-ink/80">
                    Un mes, con los 8 encuentros contratados.
                  </p>
                )}
                <Link
                  href={liveMentorshipApplyHref(price.interval)}
                  className="mt-6 inline-flex items-center justify-center rounded-full border-2 border-palette-ink bg-palette-ink px-5 py-3 text-center text-[11px] font-semibold uppercase tracking-[0.16em] text-palette-cream transition-colors hover:border-palette-sage hover:bg-palette-sage hover:text-palette-ink"
                >
                  Aplicar a esta modalidad
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default MentorshipLiveOffer;
