'use client';

import { motion } from 'framer-motion';
import { ESCUELA_LANDING_COMUNIDAD } from '../../../constants/escuelaLandingCopy';
import {
  landingSectionBody,
  landingSectionContainer,
  landingSectionShell,
  landingSectionTitle,
} from '../../../constants/landingSectionDesign';

export default function CourseEscuelaComunidad() {
  const copy = ESCUELA_LANDING_COMUNIDAD;

  return (
    <section
      id="comunidad"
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
          {copy.parrafos.map((parrafo) => (
            <p key={parrafo} className={landingSectionBody}>
              {parrafo}
            </p>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
