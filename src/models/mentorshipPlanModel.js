const mongoose = require('mongoose');

const mentorshipPlanPagoSchema = new mongoose.Schema({
  proveedor: { type: String, enum: ['stripe', 'dlocalgo', 'mercadopago'], required: true },
  etiqueta: { type: String, default: '' },
  descripcion: { type: String, default: '' },
  monto: { type: Number, default: 0 },
  moneda: { type: String, default: 'USD' },
  paymentLink: { type: String, default: '' },
  activo: { type: Boolean, default: true },
  stripePriceId: { type: String },
  stripeProductId: { type: String },
  dlocalOrderId: { type: String },
  dlocalPaymentId: { type: String },
  merchantCheckoutToken: { type: String },
  mercadoPagoPreferenceId: { type: String },
  mercadoPagoExternalReference: { type: String },
  originBase: { type: String },
}, { _id: false });

const PriceSchema = new mongoose.Schema({
  interval: { type: String, enum: ['mensual', 'anual', 'trimestral'], required: true },
  price: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  stripePriceId: { type: String, required: true },
  /** Meses del contrato de esa opción. Vacío en planes habituales ya cargados. */
  duracionMeses: { type: Number },
  /** Llamadas de seguimiento. Distintas de los entrenamientos en vivo. */
  llamadasSeguimiento: { type: Number },
  /** Entrenamientos personalizados en vivo contratados en esa opción. */
  entrenamientosEnVivo: { type: Number },
  duracionEntrenamientoMinutos: { type: Number },
  opcionesPago: [mentorshipPlanPagoSchema],
}, { _id: false });

const mentorshipPlanSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  features: [{ type: String }],
  level: { type: String, enum: ['explorer', 'practitioner', 'student'], required: true },
  /** habitual: mentoría actual. personalizada_en_vivo: entrenamientos por videollamada. */
  modalidad: {
    type: String,
    enum: ['habitual', 'personalizada_en_vivo'],
    default: 'habitual',
  },
  prices: [PriceSchema],
  active: { type: Boolean, default: true },
  /** Métodos de pago habilitados: stripe | dlocalgo | mercadopago */
  proveedoresHabilitados: {
    type: [{ type: String, enum: ['stripe', 'dlocalgo', 'mercadopago'] }],
    default: undefined,
  },
  /** Descuento alumni Cuerpo Autónomo (15% corto / 25% anual). */
  descuentoCuerpoAutonomo: {
    activo: { type: Boolean, default: true },
    porcentajeCorto: { type: Number, default: 15 },
    porcentajeAnual: { type: Number, default: 25 },
    codigoCorto: { type: String },
    codigoAnual: { type: String },
    stripeCouponIdCorto: { type: String },
    stripePromotionCodeIdCorto: { type: String },
    stripeCouponIdAnual: { type: String },
    stripePromotionCodeIdAnual: { type: String },
  },
  // Campos legacy para compatibilidad/migración
  price: { type: Number },
  currency: { type: String },
  interval: { type: String },
  stripePriceId: { type: String },
  dlocalPriceId: { type: String },
}, { timestamps: true });

module.exports = mongoose.models.MentorshipPlan || mongoose.model('MentorshipPlan', mentorshipPlanSchema); 