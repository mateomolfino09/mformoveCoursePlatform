'use client';

import { motion } from 'framer-motion';
import { ESCUELA_LANDING_ENTRENAMIENTO } from '../../../constants/escuelaLandingCopy';
import {
  landingSectionBody,
  landingSectionContainer,
  landingSectionShell,
  landingSectionTitle,
} from '../../../constants/landingSectionDesign';

export default function CourseEscuelaEntrenamiento() {
  const copy = ESCUELA_LANDING_ENTRENAMIENTO;

  return (
    <section
      id="entrenamiento"
      className={`${landingSectionShell} relative scroll-mt-28 overflow-hidden`}
    >
      <div className={`${landingSectionContainer} max-w-3xl`}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true, margin: '-36px' }}
        >
          <h2 className={landingSectionTitle}>{copy.titulo}</h2>
          <p className={landingSectionBody}>{copy.cuerpo}</p>
          <p className="mt-6 font-montserrat text-base font-semibold text-palette-ink">
            {copy.incluyeTitulo}
          </p>
          <ul className="mt-3 space-y-2.5">
            {copy.items.map((item) => (
              <li key={item} className="flex gap-2.5 text-[16px] leading-relaxed text-palette-ink md:text-[18px]">
                <span aria-hidden className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-palette-sage" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <p className={`${landingSectionBody} mt-6`}>{copy.cierre}</p>
          <p className={landingSectionBody}>{copy.revision}</p>
          <p className="mt-6 text-[18px] font-semibold leading-relaxed text-palette-ink md:text-[20px]">
            {copy.destacado}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
