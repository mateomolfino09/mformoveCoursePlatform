import mongoose from 'mongoose';

const mailSchema = new mongoose.Schema(
  {
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'PhysicalAssessment', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    kind: {
      type: String,
      enum: ['completed', 'reviewed'],
      required: true,
    },
    moment: { type: String, enum: ['week_0', 'week_12', 'follow_up'], default: 'week_0' },
    sequence: { type: Number, default: 0 },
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

mailSchema.index({ assessmentId: 1, kind: 1 }, { unique: true });
mailSchema.index({ email: 1, createdAt: -1 });

const PhysicalAssessmentStudentMail =
  mongoose.models.PhysicalAssessmentStudentMail
  || mongoose.model('PhysicalAssessmentStudentMail', mailSchema);

export default PhysicalAssessmentStudentMail;
