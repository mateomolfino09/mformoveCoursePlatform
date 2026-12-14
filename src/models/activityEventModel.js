import mongoose from 'mongoose';

/**
 * Evento de actividad del alumno. Solo se agrega; no se edita.
 * Idempotencia: índice único parcial por (userId, productId, type, refId, dayKey)
 * para tipos que no deben duplicarse el mismo día (ej. class_completed).
 */
export const ACTIVITY_EVENT_TYPES = [
  'class_started',
  'class_progress',
  'class_completed',
  'assessment_started',
  'assessment_completed',
  'assessment_photo_added',
  'live_attended',
  'community_post',
  'quest_completed',
  // Reservados para el sistema de entrenamiento (no implementar ahora).
  'training_session_started',
  'training_session_completed',
  'exercise_variant_changed',
];

const activityEventSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: ACTIVITY_EVENT_TYPES, required: true },
    /** Clase, evaluación, encuentro, desafío, etc. */
    refId: { type: String, default: '' },
    occurredAt: { type: Date, default: () => new Date() },
    /**
     * Día civil en America/Montevideo (YYYY-MM-DD) para idempotencia diaria.
     * Vacío en latidos (class_progress) que sí pueden repetirse.
     */
    dayKey: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    source: {
      type: String,
      enum: ['web', 'admin', 'system'],
      default: 'web',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityEventSchema.index({ userId: 1, productId: 1, occurredAt: -1 });
activityEventSchema.index({ userId: 1, type: 1, occurredAt: -1 });
activityEventSchema.index({ productId: 1, type: 1, occurredAt: -1 });
/** Idempotencia: un class_completed (u otro tipo con dayKey) por refId y día. */
activityEventSchema.index(
  { userId: 1, productId: 1, type: 1, refId: 1, dayKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dayKey: { $type: 'string', $gt: '' } },
  }
);

const ActivityEvent =
  mongoose.models.ActivityEvent || mongoose.model('ActivityEvent', activityEventSchema);

export default ActivityEvent;
