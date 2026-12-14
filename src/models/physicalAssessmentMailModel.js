import mongoose from 'mongoose';

const mailSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    email: { type: String, default: '' },
    kind: {
      type: String,
      enum: ['week_0_invite', 'week_0_reminder', 'week_12_open', 'week_12_reminder', 'follow_up_open', 'follow_up_reminder'],
      required: true,
    },
    sequence: { type: Number, default: 0 },
    sentAt: { type: Date, default: Date.now },
    anchorAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

mailSchema.index({ userId: 1, productId: 1, kind: 1, sequence: 1 }, { unique: true });

const PhysicalAssessmentMail =
  mongoose.models.PhysicalAssessmentMail
  || mongoose.model('PhysicalAssessmentMail', mailSchema);

export default PhysicalAssessmentMail;
