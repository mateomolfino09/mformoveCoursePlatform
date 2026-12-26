import mongoose from 'mongoose';

/**
 * Programa de entrenamiento.
 * El historial interactivo sigue en draft / publishedSnapshot, identificado por productId.
 * Las clases guiadas de Escuela viven en periodos y cohortes, asociadas a escuelaId.
 */
const guidedClassSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    orden: { type: Number, default: 0 },
    codigo: { type: String, default: '' },
    /** fuerza | movilidad | movimiento. Vacío en clases anteriores. */
    categoria: { type: String, default: '' },
    titulo: { type: String, default: '' },
    descripcion: { type: String, default: '' },
    duracionMinutos: { type: Number, default: 0 },
    publicada: { type: Boolean, default: false },
    disponibleDesde: { type: Date, default: null },
    videoUrl: { type: String, default: '' },
    videoId: { type: String, default: '' },
    videoThumbnail: { type: String, default: '' },
    fuenteClaseId: { type: String, default: '' },
    fuenteProductoSlug: { type: String, default: '' },
    prueba: { type: Boolean, default: false },
  },
  { _id: false }
);

const guidedPeriodSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    orden: { type: Number, default: 0 },
    titulo: { type: String, default: '' },
    semanaDesde: { type: Number, default: 1 },
    semanaHasta: { type: Number, default: 3 },
    publicado: { type: Boolean, default: false },
    disponibleDesde: { type: Date, default: null },
    clases: { type: [guidedClassSchema], default: [] },
  },
  { _id: false }
);

const guidedCohortSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    slug: { type: String, default: '' },
    nombre: { type: String, default: '' },
    empieza: { type: Date, default: null },
    activa: { type: Boolean, default: true },
  },
  { _id: false }
);

const trainingProgramSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      unique: true,
    },
    /** Programa de Escuela. El historial existente sigue identificado por productId. */
    escuelaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      default: null,
    },
    /** `clases-guiadas` cuando el alumno entrena con videos completos. */
    modelo: { type: String, default: '' },
    periodos: { type: [guidedPeriodSchema], default: [] },
    cohortes: { type: [guidedCohortSchema], default: [] },
    status: { type: String, enum: ['draft', 'published'], default: 'draft' },
    revision: { type: Number, default: 0 },
    draft: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    publishedSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    revisionLog: {
      type: [
        {
          revision: { type: Number, required: true },
          publishedAt: { type: Date, required: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

if (
  mongoose.models.TrainingProgram &&
  (!mongoose.models.TrainingProgram.schema.path('periodos') ||
    !mongoose.models.TrainingProgram.schema.path('periodos.clases.categoria'))
) {
  delete mongoose.models.TrainingProgram;
}

const TrainingProgram =
  mongoose.models.TrainingProgram || mongoose.model('TrainingProgram', trainingProgramSchema);
export default TrainingProgram;
