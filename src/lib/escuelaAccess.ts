import School from '../models/schoolModel';
import { resolveCuerpoAutonomoProductId } from './userHasCuerpoAutonomo';
import {
  placementFromSchoolProduct,
  resolveEscuelaPlacement,
  type EscuelaPlacement,
  type EscuelaStored,
} from './escuelaCatalog';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';
import { ESCUELA_CA_COMPAT_CUTOFF, ESCUELA_ONLINE_SLUG } from '../constants/escuelaAccess';
import {
  caPurchaseGrantsEscuelaCompat,
  userHasEscuelaMembership as membershipFromRules,
} from './escuelaAccessRules.mjs';

export { ESCUELA_CA_COMPAT_CUTOFF, ESCUELA_ONLINE_SLUG };

type EscuelaAdquirida = {
  escuelaId?: { toString(): string } | string;
  status?: 'active' | 'expired' | 'revoked';
  expiresAt?: Date | string | null;
};

type CursoAdquirido = {
  productoId?: { toString(): string } | string | { _id?: { toString(): string }; cursoConfig?: { slug?: string } };
  status?: 'active' | 'expired' | 'revoked';
  expiresAt?: Date | string | null;
  fechaCompra?: Date | string | null;
};

export type EscuelaUser = {
  rol?: string;
  cursosAdquiridos?: CursoAdquirido[];
  escuelasAdquiridas?: EscuelaAdquirida[];
};

type SchoolProduct = {
  slug?: string;
  visible?: boolean;
  incluidoPorDefecto?: boolean;
  disponible?: boolean;
  ubicacion?: string;
};

type SchoolContext = {
  _id: { toString(): string };
  trainingProductSlug?: string;
  productos?: SchoolProduct[];
} | null;

export function userHasEscuelaMembership(
  user: EscuelaUser | null | undefined,
  now = new Date()
): boolean {
  return membershipFromRules(user, now);
}

export async function loadEscuelaContext(): Promise<SchoolContext> {
  const school = await School.findOne({ slug: ESCUELA_ONLINE_SLUG })
    .select('_id trainingProductSlug productos')
    .lean();
  return school;
}

export async function resolveEscuelaId(): Promise<string | null> {
  const school = await loadEscuelaContext();
  return school?._id ? String(school._id) : null;
}

export async function isEscuelaTrainingSlug(slug: string | null | undefined): Promise<boolean> {
  const normalized = (slug || '').trim().toLowerCase();
  if (!normalized) return false;
  const school = await loadEscuelaContext();
  const expected = (school?.trainingProductSlug || CUERPO_AUTONOMO_COURSE_SLUG).trim().toLowerCase();
  return normalized === expected;
}

export async function resolveEscuelaPlacementForSlug(
  slug: string | null | undefined,
  stored?: EscuelaStored | null
): Promise<EscuelaPlacement> {
  const normalized = (slug || '').trim().toLowerCase();
  const school = await loadEscuelaContext();
  const fromSchool = (school?.productos || []).find(
    (item) => (item.slug || '').trim().toLowerCase() === normalized
  );
  if (fromSchool) return placementFromSchoolProduct(fromSchool);
  return resolveEscuelaPlacement(slug, stored);
}

/** Compatibilidad de lectura: alumnos actuales de CA anteriores al corte. */
export async function userHasCuerpoAutonomoEscuelaCompat(
  user: EscuelaUser | null | undefined,
  now = new Date()
): Promise<boolean> {
  if (!user) return false;
  const caProductId = await resolveCuerpoAutonomoProductId();
  return caPurchaseGrantsEscuelaCompat(user, caProductId, now);
}

/**
 * Pertenencia a la Escuela.
 * Independiente de la compra de Cuerpo Autónomo, con puente de lectura para alumnos actuales.
 */
export async function userBelongsToEscuela(
  user: EscuelaUser | null | undefined
): Promise<boolean> {
  if (!user) return false;
  if (user.rol === 'Admin') return true;
  if (userHasEscuelaMembership(user)) return true;
  return userHasCuerpoAutonomoEscuelaCompat(user);
}

/** Desbloqueo por pertenencia. Falso si el producto no está incluido o la persona no es de la Escuela. */
export async function productIncludedForEscuelaMember(
  user: EscuelaUser | null | undefined,
  slug: string | null | undefined,
  stored?: EscuelaStored | null
): Promise<boolean> {
  const placement = await resolveEscuelaPlacementForSlug(slug, stored);
  if (!placement.incluidoPorDefecto) return false;
  return userBelongsToEscuela(user);
}

export async function escuelaAccessOptions(
  user: EscuelaUser | null | undefined,
  product: { cursoConfig?: { slug?: string | null } | null; escuela?: EscuelaStored | null } | null | undefined
): Promise<{ escuelaUnlock: boolean }> {
  return {
    escuelaUnlock: await productIncludedForEscuelaMember(
      user,
      product?.cursoConfig?.slug,
      product?.escuela
    ),
  };
}
