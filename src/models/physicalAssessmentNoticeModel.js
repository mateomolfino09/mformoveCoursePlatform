import mongoose from 'mongoose';

const noticeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    moment: { type: String, enum: ['week_0', 'week_12', 'follow_up'], required: true },
    sequence: { type: Number, default: 0 },
    activatedAt: { type: Date, default: Date.now },
    dismissedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

noticeSchema.index({ userId: 1, productId: 1, moment: 1, sequence: 1 }, { unique: true });

const PhysicalAssessmentNotice =
  mongoose.models.PhysicalAssessmentNotice
  || mongoose.model('PhysicalAssessmentNotice', noticeSchema);

export default PhysicalAssessmentNotice;
