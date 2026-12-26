import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';

/**
 * Relación de un producto con la Escuela.
 * Cuerpo Autónomo está fijo en código para no depender de un backfill:
 * los documentos viejos siguen válidos aunque `product.escuela` no exista.
 * Un producto futuro se habilita guardando `product.escuela` (campos opcionales).
 */
export type EscuelaUbicacion = 'aprender' | '';

export type EscuelaPlacement = {
  disponible: boolean;
  incluidoPorDefecto: boolean;
  ubicacion: EscuelaUbicacion;
};

export type EscuelaStored = {
  disponible?: boolean | null;
  incluidoPorDefecto?: boolean | null;
  ubicacion?: string | null;
};

const CUERPO_AUTONOMO_EN_ESCUELA: EscuelaPlacement = {
  disponible: true,
  incluidoPorDefecto: true,
  ubicacion: 'aprender',
};

export function resolveEscuelaPlacement(
  slug: string | null | undefined,
  stored?: EscuelaStored | null
): EscuelaPlacement {
  const normalized = (slug || '').trim().toLowerCase();
  if (normalized === CUERPO_AUTONOMO_COURSE_SLUG) return CUERPO_AUTONOMO_EN_ESCUELA;

  const ubicacion: EscuelaUbicacion = stored?.ubicacion === 'aprender' ? 'aprender' : '';
  return {
    disponible: stored?.disponible === true && ubicacion === 'aprender',
    incluidoPorDefecto: stored?.incluidoPorDefecto === true,
    ubicacion,
  };
}

export function placementFromSchoolProduct(entry: {
  visible?: boolean | null;
  incluidoPorDefecto?: boolean | null;
  disponible?: boolean | null;
  ubicacion?: string | null;
}): EscuelaPlacement {
  const ubicacion: EscuelaUbicacion = entry?.ubicacion === 'aprender' ? 'aprender' : '';
  return {
    disponible: entry?.disponible !== false && entry?.visible !== false && ubicacion === 'aprender',
    incluidoPorDefecto: entry?.incluidoPorDefecto === true,
    ubicacion,
  };
}
