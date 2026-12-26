import mongoose from 'mongoose';

/**
 * Operación de cobro de la Escuela. El acceso se otorga solo cuando el proveedor
 * confirma el pago; volver de la página de éxito no alcanza.
 */
const escuelaCheckoutSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    escuelaId: { type: mongoose.Schema.Types.ObjectId, ref: 'School', required: true },
    cohorte: { type: String, default: '' },
    plan: { type: String, enum: ['pago_unico', 'cuotas'], required: true },
    provider: { type: String, enum: ['stripe', 'dlocalgo', 'mercadopago'], required: true },
    amountUsd: { type: Number, required: true },
    currency: { type: String, default: 'USD' },
    chargedAmount: { type: Number },
    chargedCurrency: { type: String },
    cuotasTotales: { type: Number, default: 1 },
    cuotasPagadas: { type: Number, default: 0 },
    status: {
      type: String,
      enum: [
        'pending',
        'paid',
        'rejected',
        'refunded',
        'failed_installment',
        'cancelled',
      ],
      default: 'pending',
    },
    providerCheckoutId: { type: String, default: '' },
    providerPaymentIds: { type: [String], default: [] },
    redirectUrl: { type: String, default: '' },
    accesoHasta: { type: Date, default: null },
    offerSnapshot: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    lastProviderStatus: { type: String, default: '' },
  },
  { timestamps: true }
);

escuelaCheckoutSchema.index({ userId: 1, createdAt: -1 });
escuelaCheckoutSchema.index({ providerCheckoutId: 1 });
escuelaCheckoutSchema.index({ providerPaymentIds: 1 });

const EscuelaCheckout =
  mongoose.models.EscuelaCheckout || mongoose.model('EscuelaCheckout', escuelaCheckoutSchema);

export default EscuelaCheckout;
