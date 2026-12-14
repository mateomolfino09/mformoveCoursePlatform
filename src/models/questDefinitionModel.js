import mongoose from 'mongoose';

/**
 * Definición de un desafío (editable desde admin / seed).
 * kind: one_off | count | weekly
 * condition: { eventType, count, moduleKey?, moment?, window? }
 * availableFrom/Until: semana del proceso (1–12).
 */
const questDefinitionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    /** Clave estable para seed idempotente. */
    key: { type: String, required: true, trim: true },
    kind: {
      type: String,
      enum: ['one_off', 'count', 'weekly'],
      default: 'one_off',
    },
    condition: {
      eventType: { type: String, required: true },
      count: { type: Number, default: 1 },
      moduleKey: { type: String, default: '' },
      moment: { type: String, default: '' },
      window: { type: String, default: '' },
    },
    availableFrom: { type: Number, default: 1, min: 1, max: 12 },
    availableUntil: { type: Number, default: 12, min: 1, max: 12 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    completionMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

questDefinitionSchema.index({ productId: 1, key: 1 }, { unique: true });
questDefinitionSchema.index({ productId: 1, active: 1, order: 1 });

const QuestDefinition =
  mongoose.models.QuestDefinition ||
  mongoose.model('QuestDefinition', questDefinitionSchema);

export default QuestDefinition;
