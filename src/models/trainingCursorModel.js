import mongoose from 'mongoose';

/**
 * Dónde va un alumno dentro de una revisión publicada.
 * Una migración futura puede actualizar programRevision.
 * Los registros de práctica y evaluación no se reescriben: cada uno guarda su revisión.
 */
const trainingCursorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    programRevision: { type: Number, default: 0 },
    pinnedAt: { type: Date, default: null },
    lastCompletedSessionId: { type: String, default: '' },
    currentBlockId: { type: String, default: '' },
    adminOverride: { type: Boolean, default: false },
  },
  { timestamps: true }
);

trainingCursorSchema.index({ userId: 1, productId: 1 }, { unique: true });

const TrainingCursor =
  mongoose.models.TrainingCursor || mongoose.model('TrainingCursor', trainingCursorSchema);
export default TrainingCursor;
