import mongoose from 'mongoose';

const variantPreferenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', default: null },
    exerciseId: { type: String, required: true },
    variantId: { type: String, default: '' },
    programRevision: { type: Number, default: 0 },
  },
  { timestamps: true }
);

variantPreferenceSchema.index({ userId: 1, productId: 1, exerciseId: 1 }, { unique: true });

const VariantPreference =
  mongoose.models.VariantPreference ||
  mongoose.model('VariantPreference', variantPreferenceSchema);
export default VariantPreference;
