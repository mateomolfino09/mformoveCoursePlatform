import mongoose from 'mongoose';

const windowSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    moment: { type: String, enum: ['week_12', 'follow_up'], required: true },
    sequence: { type: Number, default: 0 },
    opensAt: { type: Date, required: true },
    manual: { type: Boolean, default: true },
  },
  { timestamps: true }
);

windowSchema.index({ userId: 1, productId: 1, moment: 1, sequence: 1 }, { unique: true });

const PhysicalAssessmentWindow =
  mongoose.models.PhysicalAssessmentWindow
  || mongoose.model('PhysicalAssessmentWindow', windowSchema);

export default PhysicalAssessmentWindow;
