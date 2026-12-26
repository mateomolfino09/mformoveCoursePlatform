import mongoose from 'mongoose';

/**
 * Resultado de una evaluación. Se compara solo si coinciden prueba, versión del protocolo,
 * unidad y condiciones. assessmentId queda para filas anteriores al modelo de pruebas.
 */
const assessmentAttemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    programRevision: { type: Number, default: 0 },
    assessmentId: { type: String, default: '' },
    testId: { type: String, default: '' },
    batteryId: { type: String, default: '' },
    momentId: { type: String, default: '' },
    protocolVersion: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'completed', 'not_performed'], default: 'draft' },
    testName: { type: String, default: '' },
    notes: { type: String, default: '' },
    recordedAt: { type: Date, default: null },
    unit: { type: String, default: '' },
    conditions: { type: String, default: '' },
    laterality: { type: String, enum: ['none', 'bilateral'], default: 'none' },
    resultType: { type: String, enum: ['number', 'text', 'count', 'scale'], default: 'number' },
    values: {
      type: [
        {
          side: { type: String, enum: ['none', 'left', 'right'], default: 'none' },
          numericValue: { type: Number, default: null },
          textValue: { type: String, default: '' },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

assessmentAttemptSchema.index({ userId: 1, productId: 1, assessmentId: 1, recordedAt: -1 });
assessmentAttemptSchema.index({ userId: 1, productId: 1, testId: 1, recordedAt: -1 });

const AssessmentAttempt =
  mongoose.models.AssessmentAttempt ||
  mongoose.model('AssessmentAttempt', assessmentAttemptSchema);
export default AssessmentAttempt;
