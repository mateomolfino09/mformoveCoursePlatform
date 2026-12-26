import Product from '../models/productModel';
import School from '../models/schoolModel';
import { ESCUELA_ONLINE_SLUG } from '../constants/escuelaAccess';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';
import { formatTitleCaseWords } from './formatDisplayTitle';
import { escuelaAprenderProductoPath } from './escuelaPaths';
import { placementFromSchoolProduct, resolveEscuelaPlacement } from './escuelaCatalog';
import { userBelongsToEscuela, type EscuelaUser } from './escuelaAccess';
import { userHasCourseAccess } from './courseAccess';

type SchoolProductEntry = {
  productId?: { toString(): string } | string | null;
  slug?: string;
  visible?: boolean;
  incluidoPorDefecto?: boolean;
  disponible?: boolean;
  ubicacion?: string;
};

export type EscuelaInicioProduct = {
  slug: string;
  nombre: string;
  href: string;
  desbloqueado: boolean;
  incluidoPorDefecto: boolean;
};

export async function loadEscuelaDocument() {
  return School.findOne({ slug: ESCUELA_ONLINE_SLUG }).lean();
}

function fallbackCaEntry(): SchoolProductEntry {
  return {
    slug: CUERPO_AUTONOMO_COURSE_SLUG,
    visible: true,
    incluidoPorDefecto: true,
    disponible: true,
    ubicacion: 'aprender',
  };
}

export async function listEscuelaInicioProductos(
  school: { productos?: SchoolProductEntry[] } | null,
  user: EscuelaUser | null,
  opts?: { includeLocked?: boolean }
): Promise<EscuelaInicioProduct[]> {
  const belongs = await userBelongsToEscuela(user);
  const includeLocked = Boolean(opts?.includeLocked);
  const entries =
    Array.isArray(school?.productos) && school.productos.length > 0
      ? school.productos
      : [fallbackCaEntry()];

  const slugs = entries
    .map((entry) => (entry.slug || '').trim().toLowerCase())
    .filter(Boolean);
  const products = slugs.length
    ? await Product.find({ tipo: 'curso', 'cursoConfig.slug': { $in: slugs } })
        .select('nombre cursoConfig.slug escuela')
        .lean()
    : [];
  const bySlug = new Map(
    products.map((product: any) => [String(product.cursoConfig?.slug || '').toLowerCase(), product])
  );

  const productos: EscuelaInicioProduct[] = [];
  for (const entry of entries) {
    const slug = (entry.slug || '').trim().toLowerCase();
    if (!slug) continue;
    if (entry.visible === false) continue;
    const placement =
      slug === CUERPO_AUTONOMO_COURSE_SLUG
        ? resolveEscuelaPlacement(slug)
        : placementFromSchoolProduct(entry);
    if (!includeLocked && !placement.disponible && slug !== CUERPO_AUTONOMO_COURSE_SLUG) continue;

    const product = bySlug.get(slug);
    const purchased = product ? userHasCourseAccess(user as any, String(product._id)) : false;
    const incluido = slug === CUERPO_AUTONOMO_COURSE_SLUG ? true : placement.incluidoPorDefecto;
    const disponible = slug === CUERPO_AUTONOMO_COURSE_SLUG ? true : placement.disponible;
    productos.push({
      slug,
      nombre: formatTitleCaseWords(product?.nombre || slug),
      href: escuelaAprenderProductoPath(slug),
      desbloqueado: Boolean(belongs && disponible && (incluido || purchased)),
      incluidoPorDefecto: incluido,
    });
  }
  return productos;
}

export function escuelaTrainingSlug(school: { trainingProductSlug?: string } | null): string {
  return (school?.trainingProductSlug || CUERPO_AUTONOMO_COURSE_SLUG).trim().toLowerCase();
}
