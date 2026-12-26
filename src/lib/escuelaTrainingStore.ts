import Product from '../models/productModel';
import School from '../models/schoolModel';
import SchoolTraining from '../models/schoolTrainingModel';
import TrainingProgram from '../models/trainingProgramModel';
import { ESCUELA_ONLINE_SLUG } from '../constants/escuelaAccess';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../constants/mentorshipCuerpoAutonomoDiscount';
import { defaultPrograma, normalizePrograma } from './escuelaTraining.mjs';
import { ensureTrainingProgram } from './training/trainingStore';

export async function loadEscuelaOnline() {
  return School.findOne({ slug: ESCUELA_ONLINE_SLUG }).lean();
}

async function loadCuerpoAutonomo() {
  return Product.findOne({
    tipo: 'curso',
    'cursoConfig.slug': CUERPO_AUTONOMO_COURSE_SLUG,
  })
    .select('_id')
    .lean();
}

function periodosVacios(program: { periodos?: unknown } | null) {
  return !Array.isArray(program?.periodos) || program.periodos.length === 0;
}

/**
 * El programa guiado vive en TrainingProgram.
 * Si todavía no tiene períodos, copia el programa temporal de SchoolTraining
 * y deja intactos draft y publishedSnapshot.
 */
export async function ensureEscuelaTrainingProgram(escuelaId: string) {
  const product = await loadCuerpoAutonomo();
  if (!product) {
    throw new Error('Cuerpo Autónomo no encontrado');
  }

  let program =
    (await TrainingProgram.findOne({ escuelaId })) ||
    (await TrainingProgram.findOne({ productId: product._id }));
  if (!program) {
    program = await ensureTrainingProgram(String(product._id));
  }

  const current = await TrainingProgram.findById(program._id).lean();
  const needsSchool = String(current?.escuelaId || '') !== String(escuelaId);
  const needsModel = current?.modelo !== 'clases-guiadas';
  if (periodosVacios(current) || needsSchool || needsModel) {
    const patch: Record<string, unknown> = {
      escuelaId,
      modelo: 'clases-guiadas',
    };
    if (periodosVacios(current)) {
      const legacy = await SchoolTraining.findOne({ escuelaId }).lean();
      const source = legacy
        ? { periodos: legacy.bloques, cohortes: legacy.cohortes }
        : defaultPrograma();
      const normalized = normalizePrograma(source);
      patch.periodos = normalized.periodos;
      patch.cohortes = normalized.cohortes;
    }
    await TrainingProgram.updateOne({ _id: program._id }, { $set: patch });
  }

  const stored = await TrainingProgram.findById(program._id);
  if (!stored) {
    throw new Error('No se pudo abrir el programa de Escuela');
  }
  return stored;
}

export function serializePrograma(
  doc: { periodos?: unknown; bloques?: unknown; cohortes?: unknown; updatedAt?: Date } | null
) {
  const normalized = normalizePrograma(doc || defaultPrograma());
  return {
    periodos: normalized.periodos,
    cohortes: normalized.cohortes,
    updatedAt: doc?.updatedAt || null,
  };
}
