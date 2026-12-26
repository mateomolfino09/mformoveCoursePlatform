'use client';

import CursoHome from '../Course/CursoHome';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';

export default function EscuelaInicio() {
  return <CursoHome slug={CUERPO_AUTONOMO_COURSE_SLUG} homeEndpoint="/api/escuela/inicio" />;
}
