'use client';

import { motion } from 'framer-motion';
import CourseDarkSectionBackground from './CourseDarkSectionBackground';
import { ESCUELA_LANDING_PROGRESO } from '../../../constants/escuelaLandingCopy';
import {
  landingSectionBodyDark,
  landingSectionContainer,
  landingSectionTitleDark,
} from '../../../constants/landingSectionDesign';

export default function CourseEscuelaProgreso() {
  const copy = ESCUELA_LANDING_PROGRESO;

  return (
    <section
      id="progreso"
      className="relative isolate scroll-mt-28 overflow-hidden border-t border-white/10 bg-palette-ink py-14 font-montserrat md:py-20"
    >
      <CourseDarkSectionBackground />
      <div className={`relative z-20 ${landingSectionContainer} max-w-3xl`}>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
          viewport={{ once: true, margin: '-36px' }}
        >
          <h2 className={landingSectionTitleDark}>{copy.titulo}</h2>
          {copy.parrafos.map((parrafo) => (
            <p key={parrafo} className={landingSectionBodyDark}>
              {parrafo}
            </p>
          ))}
          <p className="mt-5 text-[18px] font-semibold leading-relaxed text-palette-cream md:text-[20px]">
            {copy.cierre}
          </p>
        </motion.div>
      </div>
    </section>
  );
}
