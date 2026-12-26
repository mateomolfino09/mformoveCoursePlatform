import mongoose from 'mongoose';

const mailSchema = new mongoose.Schema(
  {
    activationKey: { type: String, required: true, unique: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    inviteId: { type: mongoose.Schema.Types.ObjectId, ref: 'EscuelaAccessInvite', default: null },
    kind: {
      type: String,
      enum: ['invite', 'welcome', 'renewal'],
      required: true,
    },
    trigger: {
      type: String,
      enum: ['purchase', 'grant', 'bulk', 'invite_applied', 'manual_resend'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'dry_run', 'skipped'],
      default: 'pending',
    },
    subject: { type: String, default: '' },
    html: { type: String, default: '' },
    error: { type: String, default: '' },
    attempts: { type: Number, default: 0 },
    sentAt: { type: Date, default: null },
    lastAttemptAt: { type: Date, default: null },
  },
  { timestamps: true }
);

mailSchema.index({ email: 1, escuelaId: 1, createdAt: -1 });

const EscuelaWelcomeMail =
  mongoose.models.EscuelaWelcomeMail
  || mongoose.model('EscuelaWelcomeMail', mailSchema);

export default EscuelaWelcomeMail;
