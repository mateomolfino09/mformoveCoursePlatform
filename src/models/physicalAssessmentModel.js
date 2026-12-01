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

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: String, default: '' },
    group: { type: String, default: '' },
    promptSnapshot: { type: String, default: '' },
    value: { type: String, default: '' },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    moment: { type: String, enum: ['week_0', 'week_12', 'follow_up'], required: true },
    sequence: { type: Number, default: 0 },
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
    reflection: { type: String, default: '' },
    answers: { type: [answerSchema], default: [] },
    results: { type: [resultSchema], default: [] },
  },
  { timestamps: true }
);

assessmentSchema.index({ userId: 1, productId: 1, moment: 1, sequence: 1 }, { unique: true });

const PhysicalAssessment =
  mongoose.models.PhysicalAssessment || mongoose.model('PhysicalAssessment', assessmentSchema);

export default PhysicalAssessment;
