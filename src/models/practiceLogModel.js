import mongoose from 'mongoose';

/** Práctica registrada. La prescripción queda copiada para que editar la plantilla no la cambie. */
const practiceLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    programRevision: { type: Number, default: 0 },
    blockId: { type: String, default: '' },
    sessionId: { type: String, default: '' },
    sessionCode: { type: String, default: '' },
    /** Vacío en el historial de ejercicios. `guiada` marca una clase de Escuela. */
    kind: { type: String, default: '' },
    status: { type: String, enum: ['completed', 'partial', 'not_done'], default: 'completed' },
    completedAt: { type: Date, default: null },
    note: { type: String, default: '' },
    exercises: {
      type: [
        {
          exerciseId: { type: String, default: '' },
          variantId: { type: String, default: '' },
          variantName: { type: String, default: '' },
          prescription: { type: String, default: '' },
          reps: { type: Number, default: null },
          seconds: { type: Number, default: null },
          loadOrAssistance: { type: String, default: '' },
          effort: { type: Number, default: null },
          skipped: { type: Boolean, default: false },
          confirmed: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

practiceLogSchema.index({ userId: 1, productId: 1, completedAt: -1 });

if (mongoose.models.PracticeLog && !mongoose.models.PracticeLog.schema.path('kind')) {
  delete mongoose.models.PracticeLog;
}

const PracticeLog =
  mongoose.models.PracticeLog || mongoose.model('PracticeLog', practiceLogSchema);
export default PracticeLog;
