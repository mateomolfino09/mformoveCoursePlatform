import mongoose from 'mongoose';

const inviteSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    durationKind: {
      type: String,
      enum: ['mensual', 'formacion', 'anual', 'personalizada', 'indefinida'],
      required: true,
    },
    startsAt: { type: Date, default: null },
    accessStartsAt: { type: Date, default: null },
    assessmentOpensAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    source: {
      type: String,
      enum: ['manual', 'acuerdo_historico'],
      default: 'manual',
    },
    status: {
      type: String,
      enum: ['pending', 'applied', 'cancelled'],
      default: 'pending',
    },
    grantedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    appliedUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    appliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inviteSchema.index({ email: 1, escuelaId: 1, status: 1 });

const existingInvite = mongoose.models.EscuelaAccessInvite;
if (existingInvite && !existingInvite.schema.path('accessStartsAt')) {
  mongoose.deleteModel('EscuelaAccessInvite');
}

const EscuelaAccessInvite =
  mongoose.models.EscuelaAccessInvite
  || mongoose.model('EscuelaAccessInvite', inviteSchema);

export default EscuelaAccessInvite;
