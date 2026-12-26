import mongoose from 'mongoose';

const trainingMediaSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    kind: { type: String, enum: ['demo', 'preview'], required: true },
    fileName: { type: String, default: '' },
    size: { type: Number, default: 0 },
    contentType: { type: String, default: 'video/mp4' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

const TrainingMedia =
  mongoose.models.TrainingMedia || mongoose.model('TrainingMedia', trainingMediaSchema);
export default TrainingMedia;
