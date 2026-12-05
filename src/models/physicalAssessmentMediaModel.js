import mongoose from 'mongoose';

const mediaSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['demo', 'preview'], required: true },
    fileName: { type: String, default: '' },
    size: { type: Number, default: 0 },
    contentType: { type: String, default: 'video/mp4' },
    placeholder: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const PhysicalAssessmentMedia =
  mongoose.models.PhysicalAssessmentMedia
  || mongoose.model('PhysicalAssessmentMedia', mediaSchema);

export default PhysicalAssessmentMedia;
