import mongoose from 'mongoose';

const windowSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    moment: { type: String, enum: ['week_12', 'follow_up'], required: true },
    sequence: { type: Number, default: 0 },
    opensAt: { type: Date, required: true },
    manual: { type: Boolean, default: true },
  },
  { timestamps: true }
);

windowSchema.index({ userId: 1, productId: 1, moment: 1, sequence: 1 }, { unique: true });

if (
  mongoose.models.PhysicalAssessmentWindow &&
  !mongoose.models.PhysicalAssessmentWindow.schema.path('escuelaId')
) {
  delete mongoose.models.PhysicalAssessmentWindow;
}

const PhysicalAssessmentWindow =
  mongoose.models.PhysicalAssessmentWindow
  || mongoose.model('PhysicalAssessmentWindow', windowSchema);

export default PhysicalAssessmentWindow;
