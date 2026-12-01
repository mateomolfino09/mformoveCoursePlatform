import mongoose from 'mongoose';

const resultSchema = new mongoose.Schema(
  {
    testId: { type: String, required: true },
    level: { type: String, default: '' },
    reps: { type: Number, default: null },
    variant: { type: String, default: '' },
    secondsRight: { type: Number, default: null },
    secondsLeft: { type: Number, default: null },
    couldNotDo: { type: Boolean, default: false },
    note: { type: String, default: '' },
    optionsSnapshot: {
      type: [{ value: String, label: String }],
      default: [],
    },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    moment: { type: String, enum: ['week_0', 'week_12'], required: true },
    status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
    step: { type: String, default: 'intro' },
    testIndex: { type: Number, default: 0 },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
    context: {
      trainsNow: { type: String, default: '' },
      goal: { type: String, default: '' },
      discomfort: { type: String, default: '' },
    },
    perception: {
      awareness: { type: Number, default: null },
      mobility: { type: Number, default: null },
      strength: { type: Number, default: null },
      autonomy: { type: Number, default: null },
    },
    results: { type: [resultSchema], default: [] },
  },
  { timestamps: true }
);

assessmentSchema.index({ userId: 1, productId: 1, moment: 1 }, { unique: true });

const PhysicalAssessment =
  mongoose.models.PhysicalAssessment || mongoose.model('PhysicalAssessment', assessmentSchema);

export default PhysicalAssessment;
