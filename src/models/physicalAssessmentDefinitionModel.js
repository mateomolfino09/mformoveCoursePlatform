import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema(
  { value: { type: String, default: '' }, label: { type: String, default: '' }, shortLabel: { type: String, default: '' } },
  { _id: false }
);

const angleSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    name: { type: String, default: '' },
    /** Tres puntos del cuerpo; el del medio es el vértice (ej. hombro–cadera–rodilla). */
    points: { type: [String], default: [] },
    unit: { type: String, enum: ['degrees', 'boolean', ''], default: 'degrees' },
  },
  { _id: false }
);

const testSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    block: { type: String, default: '' },
    order: { type: Number, default: 0 },
    name: { type: String, default: '' },
    instruction: { type: String, default: '' },
    resultType: {
      type: String,
      enum: ['level', 'reps', 'variant_reps', 'seconds_bilateral', 'seconds', 'degrees', 'photo_measure', 'descriptive', 'rubric'],
      default: 'level',
    },
    max: { type: Number, default: 10 },
    options: { type: [optionSchema], default: [] },
    demoVideoKey: { type: String, default: '' },
    previewVideoKey: { type: String, default: '' },
    demoVideoKeyAlt: { type: String, default: '' },
    previewVideoKeyAlt: { type: String, default: '' },
    photoEnabled: { type: Boolean, default: false },
    photoRequired: { type: Boolean, default: false },
    photoSlots: { type: [String], default: [] },
    videoEnabled: { type: Boolean, default: false },
    videoRequired: { type: Boolean, default: false },
    cameraGuide: { type: String, default: '' },
    exampleImage: { type: String, default: '' },
    exampleBeforeImage: { type: String, default: '' },
    exampleAfterImage: { type: String, default: '' },
    exampleBeforeImageAlt: { type: String, default: '' },
    exampleAfterImageAlt: { type: String, default: '' },
    exampleBeforeLandmarks: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleAfterLandmarks: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleBeforeLandmarksAlt: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleAfterLandmarksAlt: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleBeforeAngles: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleAfterAngles: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleBeforeAnglesAlt: { type: mongoose.Schema.Types.Mixed, default: {} },
    exampleAfterAnglesAlt: { type: mongoose.Schema.Types.Mixed, default: {} },
    rubric: {
      type: [{ id: String, name: String, max: Number }],
      default: [],
    },
    angles: { type: [angleSchema], default: [] },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const definitionSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, unique: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    enabled: { type: Boolean, default: true },
    week12AfterDays: { type: Number, default: 84 },
    followUpAfterDays: { type: Number, default: 84 },
    introVideoKey: { type: String, default: '' },
    /** 1 = fotos opcionales + definiciones de ángulos sembradas. */
    photoFeatureVersion: { type: Number, default: 0 },
    /** 1 = seis pruebas originales. 2 = batería de diez pruebas de Escuela. */
    protocolVersion: { type: Number, default: 1 },
    legacyTests: { type: [testSchema], default: [] },
    tests: { type: [testSchema], default: [] },
    questions: {
      type: [{
        id: { type: String, default: '' },
        group: { type: String, default: 'context' },
        order: { type: Number, default: 0 },
        prompt: { type: String, default: '' },
        shortLabel: { type: String, default: '' },
        inputType: { type: String, default: 'long' },
        required: { type: Boolean, default: false },
        moments: { type: [String], default: [] },
        active: { type: Boolean, default: true },
      }],
      default: [],
    },
  },
  { timestamps: true }
);

if (
  mongoose.models.PhysicalAssessmentDefinition &&
  (!mongoose.models.PhysicalAssessmentDefinition.schema.path('escuelaId')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('protocolVersion')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('tests.block')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('tests.exampleImage')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('tests.exampleBeforeImage')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('tests.demoVideoKeyAlt')
    || !mongoose.models.PhysicalAssessmentDefinition.schema.path('tests.exampleBeforeImageAlt'))
) {
  delete mongoose.models.PhysicalAssessmentDefinition;
}

const PhysicalAssessmentDefinition =
  mongoose.models.PhysicalAssessmentDefinition
  || mongoose.model('PhysicalAssessmentDefinition', definitionSchema);

export default PhysicalAssessmentDefinition;
