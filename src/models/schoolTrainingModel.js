import mongoose from 'mongoose';

/**
 * Programa de clases guiadas de la Escuela.
 * Vive en School, no en el producto Cuerpo Autónomo.
 * Los videos se referencian; no se copian ni se mueven.
 */
const guidedClassSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    orden: { type: Number, default: 0 },
    codigo: { type: String, default: '' },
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

const guidedBlockSchema = new mongoose.Schema(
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

const schoolTrainingSchema = new mongoose.Schema(
  {
    escuelaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'School',
      required: true,
      unique: true,
    },
    bloques: { type: [guidedBlockSchema], default: [] },
    cohortes: { type: [guidedCohortSchema], default: [] },
  },
  { timestamps: true }
);

const SchoolTraining =
  mongoose.models.SchoolTraining || mongoose.model('SchoolTraining', schoolTrainingSchema);
export default SchoolTraining;
