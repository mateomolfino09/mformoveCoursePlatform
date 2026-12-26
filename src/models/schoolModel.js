import mongoose from 'mongoose';

/**
 * Escuela Online de Movimiento.
 * Entidad independiente de Product: landing, oferta, alumnos y productos incluidos.
 */
const schoolProductSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    slug: { type: String, trim: true, lowercase: true, required: true },
    visible: { type: Boolean, default: true },
    incluidoPorDefecto: { type: Boolean, default: false },
    desbloqueoIndividual: { type: Boolean, default: true },
    disponible: { type: Boolean, default: true },
    ubicacion: { type: String, enum: ['aprender', ''], default: 'aprender' },
  },
  { _id: false }
);

const schoolProviderLinksSchema = new mongoose.Schema(
  {
    pagoUnico: { type: String, default: '' },
    cuotas: { type: String, default: '' },
    pagoUnicoId: { type: String, default: '' },
    cuotasId: { type: String, default: '' },
    cuotasModalidad: { type: String, default: '' },
    cuotasLimitacion: { type: String, default: '' },
  },
  { _id: false }
);

const schoolOfferSchema = new mongoose.Schema(
  {
    etiqueta: { type: String, default: '' },
    inicio: { type: String, default: '' },
    cupo: { type: String, default: '' },
    /** Precio de lista anterior. Solo se muestra si `ultimosLugares` está activo. */
    precioAnteriorUsd: { type: Number, default: 145 },
    pagoUnicoUsd: { type: Number, default: 175 },
    cuotas: { type: Number, default: 4 },
    cuotaUsd: { type: Number, default: 48 },
    totalFinanciadoUsd: { type: Number, default: 192 },
    cuotasNota: { type: String, default: '' },
    confirmacion: { type: String, default: '' },
    uruguay: { type: String, default: '' },
    cta: { type: String, default: 'Quiero sumarme' },
    /** Etiqueta de escasez. Solo se usa cuando la disponibilidad real lo justifica. */
    ultimosLugares: { type: Boolean, default: false },
    etiquetaUltimosLugares: { type: String, default: 'Últimos lugares' },
    cohorte: { type: String, default: 'enero-2027' },
    /** Fin exacto del acceso pago. Independiente del calendario de cuotas. */
    accesoHasta: { type: Date, default: null },
    accesoDuracionMeses: { type: Number, default: 3 },
    /** Enlaces de pago existentes. Vacío hasta autorización para cobrar. */
    paymentLinks: {
      pagoUnico: { type: String, default: '' },
      cuotas: { type: String, default: '' },
    },
    enlacesPago: {
      stripe: { type: schoolProviderLinksSchema, default: () => ({}) },
      mercadopago: { type: schoolProviderLinksSchema, default: () => ({}) },
      dlocalgo: { type: schoolProviderLinksSchema, default: () => ({}) },
    },
    cobroActivo: { type: Boolean, default: false },
  },
  { _id: false }
);

const schoolSchema = new mongoose.Schema(
  {
    slug: { type: String, trim: true, lowercase: true, required: true, unique: true },
    nombre: { type: String, required: true },
    descripcion: { type: String, default: '' },
    publicado: { type: Boolean, default: false },
    landingConfig: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
    oferta: { type: schoolOfferSchema, default: () => ({}) },
    productos: { type: [schoolProductSchema], default: [] },
    /** Producto cuyo programa de entrenamiento usa la Escuela. El historial viejo sigue en ese productId. */
    trainingProductSlug: { type: String, default: 'cuerpo-autonomo' },
  },
  { timestamps: true }
);

const School = mongoose.models.School || mongoose.model('School', schoolSchema);
export default School;
