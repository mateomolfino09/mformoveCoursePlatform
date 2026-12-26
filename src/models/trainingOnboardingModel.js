import mongoose from 'mongoose';

/**
 * Recorrido inicial de un alumno nuevo.
 * Los alumnos que ya tenían el curso no reciben un documento y no quedan bloqueados.
 * completedAt conserva el cierre; las evaluaciones viven en AssessmentAttempt y no se pisan.
 */
const trainingOnboardingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    programRevision: { type: Number, default: 0 },
    step: {
      type: String,
      enum: ['evaluaciones', 'variantes', 'confirmacion', 'completo'],
      default: 'evaluaciones',
    },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

trainingOnboardingSchema.index({ userId: 1, productId: 1 }, { unique: true });

const TrainingOnboarding =
  mongoose.models.TrainingOnboarding ||
  mongoose.model('TrainingOnboarding', trainingOnboardingSchema);
export default TrainingOnboarding;
