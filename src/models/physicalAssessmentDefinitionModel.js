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
    order: { type: Number, default: 0 },
    name: { type: String, default: '' },
    instruction: { type: String, default: '' },
    resultType: { type: String, enum: ['level', 'reps', 'variant_reps', 'seconds_bilateral'], default: 'level' },
    max: { type: Number, default: 10 },
    options: { type: [optionSchema], default: [] },
    demoVideoKey: { type: String, default: '' },
    previewVideoKey: { type: String, default: '' },
    /** Foto de costado opcional (Parte A). */
    photoEnabled: { type: Boolean, default: false },
    /** Definiciones de ángulos para Parte B (goniómetro). Se editan desde el admin. */
    angles: { type: [angleSchema], default: [] },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const definitionSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, unique: true },
    enabled: { type: Boolean, default: true },
    week12AfterDays: { type: Number, default: 84 },
    followUpAfterDays: { type: Number, default: 84 },
    introVideoKey: { type: String, default: '' },
    /** 1 = fotos opcionales + definiciones de ángulos sembradas. */
    photoFeatureVersion: { type: Number, default: 0 },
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

const PhysicalAssessmentDefinition =
  mongoose.models.PhysicalAssessmentDefinition
  || mongoose.model('PhysicalAssessmentDefinition', definitionSchema);

export default PhysicalAssessmentDefinition;
