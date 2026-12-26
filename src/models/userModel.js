import mongoose from 'mongoose';
import validator from 'validator';

const adminUser = new mongoose.Schema({
  active: {
    type: Boolean,
    default: () => false
  },
  coursesAvailable: {
    type: Number,
    default: () => 3
  }
});

const classUser = new mongoose.Schema({
  id: {
    type: Number
  },
  class: {
    type: mongoose.Types.ObjectId,
    ref: 'Class'
  },
  like: {
    type: Boolean,
    default: () => false
  },
  actualTime: {
    type: Number,
    default: () => 0
  }
});

const mentorshipSchema = new mongoose.Schema(
  {
    active: {
      type: Boolean,
      default: () => false,
    },
    planId: {
      type: String,
    },
    planName: {
      type: String,
    },
    planLevel: {
      type: String,
    },
    interval: {
      type: String,
      enum: ['mensual', 'trimestral', 'anual'],
    },
    provider: {
      type: String,
      enum: ['stripe', 'dlocalgo', 'mercadopago'],
    },
    subscriptionId: {
      type: String,
    },
    startDate: {
      type: Date,
    },
    lastPaymentDate: {
      type: Date,
    },
    status: {
      type: String,
      default: () => 'active',
    },
    amount: {
      type: Number,
    },
    moneda: {
      type: String,
    },
    /** habitual en contratos viejos. personalizada_en_vivo cuando se contrata esa modalidad. */
    modalidad: {
      type: String,
      enum: ['habitual', 'personalizada_en_vivo'],
      default: 'habitual',
    },
    duracionMeses: {
      type: Number,
    },
    endDate: {
      type: Date,
    },
    llamadasSeguimientoContratadas: {
      type: Number,
    },
    entrenamientosEnVivoContratados: {
      type: Number,
    },
    duracionEntrenamientoMinutos: {
      type: Number,
    },
  },
  { _id: false },
);

const pendingMentorshipDlocalSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
    },
    planId: {
      type: String,
    },
    interval: {
      type: String,
    },
    createdAt: {
      type: Date,
      default: () => Date.now(),
    },
  },
  { _id: false },
);

const freeSubscriptionSchema = new mongoose.Schema(
  {
    email: {
        type: String,

    },
    createdAt: {
      type: Date,
      immutable: true,
      default: () => Date.now()
    },
    active: {
      type: Boolean,
      default: () => true
    },
  },
);


const notification = new mongoose.Schema({
  title: {
    type: String,
    default: () => ''
  },
  message: {
    type: String,
    default: () => ''
  },
  link: {
    type: String
  },
  status: {
    type: String,
    default: () => 'green'
  },
  read: {
    type: Boolean,
    default: () => false
  }
});

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      minLength: 10
    },
    gender: {
      type: String,
    },
    country: {
      type: String,
    },
    rol: {
      type: String,
      required: true,
      default: 'User'
    },
    password: {
      type: String,
      required: false,
    },
    isMember: {
      type: Boolean,
      default: () => false
    },
    isVip: {
      type: Boolean,
      default: () => false
    },
    notifications: [notification],
    admin: adminUser,
    token: { type: String },
    resetToken: { type: String },
    update: { type: String },
    validEmail: { type: String, default: 'not' },
    emailToken: { type: String },
    classesSeen: [{
      type: mongoose.Types.ObjectId,
      ref: 'IndividualClassUser'
    }],
    freeSubscription: freeSubscriptionSchema,
    memberShip: { token: String, productId: String },
    productToken: { token: String, productId: String },
    /**
     * Pertenencia a una Escuela. Independiente de cursosAdquiridos.
     * Los alumnos actuales de Cuerpo Autónomo siguen entrando por compatibilidad
     * hasta una migración verificada.
     */
    escuelasAdquiridas: [{
      escuelaId: { type: mongoose.Types.ObjectId, ref: 'School', required: true },
      fechaInscripcion: { type: Date, default: Date.now },
      startsAt: { type: Date, default: Date.now },
      accessStartsAt: { type: Date, default: null },
      assessmentOpensAt: { type: Date, default: null },
      metodoPago: { type: String, enum: ['stripe', 'dlocalgo', 'mercadopago', 'transferencia', 'gratis'] },
      transaccionId: { type: String },
      monto: { type: Number },
      moneda: { type: String, default: 'USD' },
      source: {
        type: String,
        enum: ['compra_unica', 'cuotas', 'manual', 'acuerdo_historico', 'compat_cuerpo_autonomo'],
        default: 'compra_unica',
      },
      durationKind: {
        type: String,
        enum: ['mensual', 'formacion', 'anual', 'personalizada', 'indefinida'],
      },
      cohorte: { type: String },
      planPago: { type: String, enum: ['pago_unico', 'cuotas'] },
      grantedByAdminId: { type: mongoose.Types.ObjectId, ref: 'User' },
      status: {
        type: String,
        enum: ['active', 'expired', 'revoked'],
        default: 'active',
      },
      expiresAt: { type: Date, default: null },
    }],
    cursosAdquiridos: [{
      productoId: { type: mongoose.Types.ObjectId, ref: 'Product', required: true },
      fechaCompra: { type: Date, default: Date.now },
      metodoPago: { type: String, enum: ['stripe', 'dlocalgo', 'mercadopago', 'transferencia', 'gratis'] },
      transaccionId: { type: String },
      monto: { type: Number },
      moneda: { type: String, default: 'USD' },
      /** Onboarding post-compra: redirige a /pago/exito hasta completar bienvenida. */
      bienvenidaPendiente: { type: Boolean, default: false },
      /** Origen del acceso: compra única (default), suscripción, otorgado a mano, o beta. */
      source: {
        type: String,
        enum: ['compra_unica', 'suscripcion', 'manual', 'beta'],
        default: 'compra_unica',
      },
      /** Vigencia del acceso. Las de source='compra_unica'/'manual'/'beta' quedan 'active' para siempre. */
      status: {
        type: String,
        enum: ['active', 'expired', 'revoked'],
        default: 'active',
      },
      /** Solo aplica a source='suscripcion': fin del período pago vigente. null = no expira. */
      expiresAt: { type: Date, default: null },
      /** Solo aplica a source='suscripcion': permite ubicar la entrada desde los webhooks de Stripe. */
      stripeSubscriptionId: { type: String },
    }],
    mentorship: mentorshipSchema,
    pendingMentorshipDlocal: pendingMentorshipDlocalSchema,
    /** Consentimiento de fotos de la evaluación física, por producto. */
    assessmentPhotoConsents: [{
      productId: { type: mongoose.Types.ObjectId, ref: 'Product', required: true },
      privacyAcceptedAt: { type: Date, default: null },
      researchAcceptedAt: { type: Date, default: null },
      declinedAt: { type: Date, default: null },
    }],
    /** Cuentas de Google o Apple ya vinculadas. No es required: los usuarios de email/contraseña no lo tienen. */
    oauthAccounts: [
      {
        provider: {
          type: String,
          enum: ['google', 'apple'],
        },
        providerAccountId: {
          type: String,
        },
      },
    ],
  },
  { timestamps: true }
);

/** Sparse: usuarios sin OAuth no tienen el campo y no deben chocar en el índice. */
userSchema.index(
  { 'oauthAccounts.providerAccountId': 1 },
  { sparse: true, name: 'oauthAccounts_providerAccountId_sparse' }
);

const existingUser = mongoose.models.User;
if (existingUser && !existingUser.schema.path('escuelasAdquiridas')?.schema?.path('accessStartsAt')) {
  mongoose.deleteModel('User');
}

let Dataset = mongoose.models.User || mongoose.model('User', userSchema);
export default Dataset;
