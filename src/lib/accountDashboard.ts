/**
 * Payload de /cuenta: identidad, servicios, fechas y pagos reales del usuario.
 * No inventa accesos ni trata una compra única como suscripción.
 */
import Bills from '../models/billModel';
import {
  canCancelMentorshipStripe,
  hasActiveMentorship,
  hasMentorshipRecord,
  mentorshipIntervalDisplay,
  mentorshipProviderLabel,
  mentorshipStatusLabel,
} from './mentorshipUser';
import {
  cursoContenidoPath,
  cursoLandingPath,
} from './cursoPaths';
import {
  escuelaHomePath,
  escuelaOnlinePath,
} from './escuelaPaths';
import {
  caPurchaseGrantsEscuelaCompat,
  userHasEscuelaMembership,
} from './escuelaAccessRules.mjs';
import { formatTitleCaseWords } from './formatDisplayTitle';
import { buildAccountProgramsPayload } from './accountPrograms';
import { consentForProduct } from './physicalAssessment/store.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;

export type AccountAccessStatus = 'active' | 'scheduled' | 'expired' | 'revoked';

export type AccountService = {
  id: string;
  kind: 'escuela' | 'curso' | 'producto' | 'mentoria';
  name: string;
  slug?: string | null;
  status: AccountAccessStatus;
  statusLabel: string;
  accessLabel: string;
  paymentLabel: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  amountLabel: string | null;
  href: string | null;
  cta: string | null;
  secondaryHref?: string | null;
  secondaryCta?: string | null;
  note?: string | null;
  isSubscription: boolean;
  canCancelRenewal: boolean;
  cancelHint?: string | null;
};

export type AccountPayment = {
  id: string;
  concept: string;
  amountLabel: string | null;
  currency: string | null;
  date: string | null;
  methodLabel: string;
  statusLabel: string;
  reference: string | null;
  receiptUrl: string | null;
  kind: 'compra' | 'cuotas' | 'suscripcion' | 'mentoria' | 'factura' | 'otro';
};

export type AccountUpcomingDate = {
  id: string;
  label: string;
  date: string;
  href?: string | null;
};

export type AccountDiscoverLink = {
  id: string;
  label: string;
  href: string;
};

function iso(value: Date | string | null | undefined) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function splitName(fullName?: string | null) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return {
    firstName: parts[0] || '',
    lastName: parts.slice(1).join(' '),
  };
}

function entryStatus(
  entry: { status?: string; expiresAt?: Date | string | null; startsAt?: Date | string | null; accessStartsAt?: Date | string | null },
  now: Date
): AccountAccessStatus {
  const status = entry?.status ?? 'active';
  if (status === 'revoked') return 'revoked';
  if (status === 'expired') return 'expired';
  if (entry?.expiresAt && new Date(entry.expiresAt).getTime() <= now.getTime()) return 'expired';
  const starts = entry?.accessStartsAt || entry?.startsAt;
  if (starts && new Date(starts).getTime() > now.getTime()) return 'scheduled';
  return 'active';
}

function statusLabel(status: AccountAccessStatus) {
  if (status === 'active') return 'Activo';
  if (status === 'scheduled') return 'Programado';
  if (status === 'expired') return 'Vencido';
  return 'Revocado';
}

export function paymentMethodLabel(method?: string | null) {
  if (method === 'stripe') return 'Stripe';
  if (method === 'dlocalgo') return 'dLocal GO';
  if (method === 'mercadopago') return 'Mercado Pago';
  if (method === 'transferencia') return 'Transferencia';
  if (method === 'gratis') return 'Sin cargo';
  return method ? String(method) : 'No informado';
}

function courseAccessLabel(entry: any) {
  const source = entry?.source || 'compra_unica';
  if (source === 'suscripcion') return 'Suscripción';
  if (source === 'manual') return 'Acceso otorgado por administración';
  if (source === 'beta') return 'Invitación';
  if (entry?.metodoPago === 'gratis') return 'Acceso gratuito';
  return 'Compra única';
}

function escuelaAccessLabel(entry: any) {
  const source = entry?.source || 'compra_unica';
  if (source === 'cuotas' || entry?.planPago === 'cuotas') return 'Compra en cuotas';
  if (source === 'manual') return 'Acceso otorgado por administración';
  if (source === 'acuerdo_historico') return 'Acuerdo histórico';
  if (source === 'compat_cuerpo_autonomo') return 'Acceso por Cuerpo Autónomo';
  if (entry?.metodoPago === 'gratis') return 'Acceso gratuito';
  return 'Compra única';
}

function amountLabel(amount?: number | null, currency?: string | null) {
  if (amount == null || Number.isNaN(Number(amount))) return null;
  const code = String(currency || 'USD').toUpperCase();
  try {
    return new Intl.NumberFormat('es-UY', {
      style: 'currency',
      currency: code.length === 3 ? code : 'USD',
      maximumFractionDigits: 2,
    }).format(Number(amount));
  } catch {
    return `${amount} ${currency || ''}`.trim();
  }
}

function productHref(product: any, active: boolean) {
  const slug = product?.cursoConfig?.slug || '';
  if (!active) return slug ? cursoLandingPath(slug) : null;
  if (product?.tipo === 'curso' && slug) return cursoContenidoPath(slug);
  if (slug) return cursoLandingPath(slug);
  return null;
}

function latestEscuelaEntry(entries: any[]) {
  if (!entries.length) return null;
  return [...entries].sort((a, b) => {
    const aTime = new Date(a?.fechaInscripcion || a?.startsAt || 0).getTime();
    const bTime = new Date(b?.fechaInscripcion || b?.startsAt || 0).getTime();
    return bTime - aTime;
  })[0];
}

export async function buildAccountDashboard(user: any, now = new Date()) {
  const names = splitName(user?.name);
  const programsPayload = await buildAccountProgramsPayload(user, now);

  const services: AccountService[] = [];
  const payments: AccountPayment[] = [];
  const upcoming: AccountUpcomingDate[] = [];
  const discover: AccountDiscoverLink[] = [];

  const escuelaEntries = user?.escuelasAdquiridas || [];
  const latestEscuela = latestEscuelaEntry(escuelaEntries);
  const escuelaActive = userHasEscuelaMembership(user, now);
  const caCompat = caPurchaseGrantsEscuelaCompat(user, null, now);

  if (latestEscuela) {
    const escuela = latestEscuela.escuelaId;
    const status = entryStatus(latestEscuela, now);
    const name =
      (typeof escuela === 'object' && escuela?.nombre) || 'Escuela Online de Movimiento';
    services.push({
      id: `escuela:${typeof escuela === 'object' ? escuela?._id : latestEscuela.escuelaId}`,
      kind: 'escuela',
      name: formatTitleCaseWords(name),
      slug: typeof escuela === 'object' ? escuela?.slug || 'escuela-online' : 'escuela-online',
      status,
      statusLabel: statusLabel(status),
      accessLabel: escuelaAccessLabel(latestEscuela),
      paymentLabel: latestEscuela.metodoPago ? paymentMethodLabel(latestEscuela.metodoPago) : null,
      startsAt: iso(latestEscuela.accessStartsAt || latestEscuela.startsAt || latestEscuela.fechaInscripcion),
      expiresAt: iso(latestEscuela.expiresAt),
      amountLabel: amountLabel(latestEscuela.monto, latestEscuela.moneda),
      href: status === 'active' ? escuelaHomePath() : escuelaOnlinePath(),
      cta: status === 'active' ? 'Entrar a la Escuela' : 'Conocer la Escuela',
      isSubscription: false,
      canCancelRenewal: false,
      cancelHint:
        latestEscuela.planPago === 'cuotas' || latestEscuela.source === 'cuotas'
          ? 'Las cuotas no son una suscripción. Si necesitás gestionar un cobro pendiente, escribinos.'
          : null,
      note:
        status === 'scheduled'
          ? 'Tu acceso a la Escuela ya está asignado y se habilita en la fecha de inicio.'
          : null,
    });

    if (latestEscuela.monto != null || latestEscuela.transaccionId || latestEscuela.metodoPago) {
      payments.push({
        id: `escuela-pay:${latestEscuela.transaccionId || latestEscuela.fechaInscripcion || 'escuela'}`,
        concept: formatTitleCaseWords(name),
        amountLabel: amountLabel(latestEscuela.monto, latestEscuela.moneda),
        currency: latestEscuela.moneda || null,
        date: iso(latestEscuela.fechaInscripcion || latestEscuela.startsAt),
        methodLabel: paymentMethodLabel(latestEscuela.metodoPago),
        statusLabel: status === 'revoked' ? 'Acceso revocado' : 'Registrado',
        reference: latestEscuela.transaccionId || null,
        receiptUrl: null,
        kind: latestEscuela.planPago === 'cuotas' || latestEscuela.source === 'cuotas' ? 'cuotas' : 'compra',
      });
    }

    if (latestEscuela.expiresAt && status === 'active') {
      upcoming.push({
        id: 'escuela-vence',
        label: 'Vencimiento de la Escuela',
        date: iso(latestEscuela.expiresAt) as string,
        href: '/cuenta/programas',
      });
    }
    if (status === 'scheduled' && (latestEscuela.accessStartsAt || latestEscuela.startsAt)) {
      upcoming.push({
        id: 'escuela-inicio',
        label: 'Inicio de acceso a la Escuela',
        date: iso(latestEscuela.accessStartsAt || latestEscuela.startsAt) as string,
        href: escuelaHomePath(),
      });
    }
  } else if (caCompat) {
    services.push({
      id: 'escuela:compat-cuerpo-autonomo',
      kind: 'escuela',
      name: 'Escuela Online de Movimiento',
      slug: 'escuela-online',
      status: 'active',
      statusLabel: 'Activo',
      accessLabel: 'Acceso por Cuerpo Autónomo',
      paymentLabel: null,
      startsAt: null,
      expiresAt: null,
      amountLabel: null,
      href: escuelaHomePath(),
      cta: 'Entrar a la Escuela',
      isSubscription: false,
      canCancelRenewal: false,
      note: 'Tu compra de Cuerpo Autónomo mantiene el acceso a la Escuela.',
    });
  } else {
    discover.push({
      id: 'discover-escuela',
      label: 'Conocer la Escuela Online',
      href: escuelaOnlinePath(),
    });
  }

  const courseEntries = user?.cursosAdquiridos || [];
  let hasCuerpoAutonomo = false;
  let hasAnyCourse = false;

  for (const entry of courseEntries) {
    const product = entry?.productoId;
    if (!product || typeof product !== 'object' || !product._id) continue;
    hasAnyCourse = true;
    const slug = product?.cursoConfig?.slug || '';
    if (slug === 'cuerpo-autonomo') hasCuerpoAutonomo = true;
    const status = entryStatus(
      { status: entry.status, expiresAt: entry.expiresAt, startsAt: entry.fechaCompra },
      now
    );
    const isSubscription = entry?.source === 'suscripcion';
    const name = formatTitleCaseWords(product?.nombre || 'Programa');
    const active = status === 'active';
    const href = productHref(product, active);
    const programMeta = programsPayload.programs.find(
      (program: any) => String(program.productId) === String(product._id)
    );

    services.push({
      id: `curso:${product._id}`,
      kind: product?.tipo === 'curso' ? 'curso' : 'producto',
      name,
      slug: slug || null,
      status,
      statusLabel: statusLabel(status),
      accessLabel: courseAccessLabel(entry),
      paymentLabel: entry?.metodoPago ? paymentMethodLabel(entry.metodoPago) : null,
      startsAt: iso(entry?.fechaCompra),
      expiresAt: iso(entry?.expiresAt),
      amountLabel: amountLabel(entry?.monto, entry?.moneda),
      href,
      cta: active ? `Entrar a ${slug === 'cuerpo-autonomo' ? 'Cuerpo Autónomo' : name}` : `Ver ${name}`,
      secondaryHref: active && programMeta?.hrefProgreso ? programMeta.hrefProgreso : null,
      secondaryCta: active && programMeta?.hrefProgreso ? 'Ver progreso' : null,
      note: programMeta?.statusLabel || null,
      isSubscription,
      canCancelRenewal: false,
      cancelHint: isSubscription
        ? 'Esta suscripción todavía no se puede cancelar desde Mi cuenta. Escribinos y la gestionamos sin cortar el período ya pago.'
        : null,
    });

    if (entry?.monto != null || entry?.transaccionId || entry?.metodoPago) {
      payments.push({
        id: `curso-pay:${entry.transaccionId || product._id}`,
        concept: name,
        amountLabel: amountLabel(entry?.monto, entry?.moneda),
        currency: entry?.moneda || null,
        date: iso(entry?.fechaCompra),
        methodLabel: paymentMethodLabel(entry?.metodoPago),
        statusLabel: status === 'revoked' ? 'Acceso revocado' : 'Registrado',
        reference: entry?.transaccionId || entry?.stripeSubscriptionId || null,
        receiptUrl: null,
        kind: isSubscription ? 'suscripcion' : 'compra',
      });
    }

    if (entry?.expiresAt && status === 'active') {
      upcoming.push({
        id: `curso-vence:${product._id}`,
        label: `Vencimiento de ${name}`,
        date: iso(entry.expiresAt) as string,
        href: '/cuenta/programas',
      });
    }
  }

  if (!hasCuerpoAutonomo) {
    discover.push({
      id: 'discover-ca',
      label: 'Conocer Cuerpo Autónomo',
      href: cursoLandingPath('cuerpo-autonomo'),
    });
  }

  if (hasMentorshipRecord(user)) {
    const mentorship = user.mentorship;
    const active = hasActiveMentorship(user);
    const status: AccountAccessStatus = active
      ? 'active'
      : String(mentorship?.status || '').toLowerCase().includes('cancel')
        ? 'expired'
        : 'expired';
    const canCancel = canCancelMentorshipStripe(mentorship);
    services.push({
      id: 'mentoria',
      kind: 'mentoria',
      name: mentorship?.planName || 'Mentoría',
      status,
      statusLabel: mentorshipStatusLabel(mentorship?.status),
      accessLabel:
        mentorship?.modalidad === 'personalizada_en_vivo'
          ? 'Mentoría personalizada en vivo'
          : `Mentoría ${mentorshipIntervalDisplay(mentorship?.interval)}`,
      paymentLabel: mentorship?.provider ? mentorshipProviderLabel(mentorship.provider) : null,
      startsAt: iso(mentorship?.startDate),
      expiresAt: iso(mentorship?.endDate),
      amountLabel: amountLabel(mentorship?.amount, mentorship?.moneda),
      href: active ? '/mentoria/espacio' : '/mentoria',
      cta: active ? 'Entrar a mentoría' : 'Ver mentoría',
      isSubscription: mentorship?.provider === 'stripe' && Boolean(mentorship?.subscriptionId),
      canCancelRenewal: canCancel,
      cancelHint: canCancel
        ? 'Cancelar la renovación mantiene la mentoría hasta el fin del período ya pago.'
        : mentorship?.provider === 'dlocalgo' && active
          ? 'Con dLocal cada ciclo se abona por separado. Para no continuar, no renueves el próximo pago o escribinos.'
          : active
            ? 'Esta mentoría no admite cancelación automática desde acá. Escribinos para gestionarla.'
            : null,
    });

    if (mentorship?.amount != null || mentorship?.lastPaymentDate) {
      payments.push({
        id: `mentoria-pay:${mentorship.subscriptionId || mentorship.lastPaymentDate || 'mentoria'}`,
        concept: mentorship?.planName || 'Mentoría',
        amountLabel: amountLabel(mentorship?.amount, mentorship?.moneda),
        currency: mentorship?.moneda || null,
        date: iso(mentorship?.lastPaymentDate || mentorship?.startDate),
        methodLabel: mentorshipProviderLabel(mentorship?.provider),
        statusLabel: mentorshipStatusLabel(mentorship?.status),
        reference: mentorship?.subscriptionId || null,
        receiptUrl: null,
        kind: 'mentoria',
      });
    }

    if (mentorship?.endDate && active) {
      upcoming.push({
        id: 'mentoria-fin',
        label:
          String(mentorship?.status || '').toLowerCase() === 'cancel_at_period_end'
            ? 'Fin del período pago de mentoría'
            : 'Próximo cierre de ciclo de mentoría',
        date: iso(mentorship.endDate) as string,
        href: '/cuenta/programas',
      });
    }
  } else {
    discover.push({
      id: 'discover-mentoria',
      label: 'Conocer la mentoría',
      href: '/mentoria',
    });
  }

  try {
    const bills = await Bills.find({ user: user._id }).sort({ createdAt: -1 }).lean();
    for (const bill of bills || []) {
      payments.push({
        id: `bill:${bill._id}`,
        concept: bill.payment_type || 'Pago',
        amountLabel: amountLabel(bill.price, bill.currency === '$' ? 'USD' : bill.currency),
        currency: bill.currency || null,
        date: iso(bill.createdAt),
        methodLabel: bill.payment_type || 'No informado',
        statusLabel: bill.status || 'Registrado',
        reference: bill.payment_id != null ? String(bill.payment_id) : bill.collection_id || null,
        receiptUrl: null,
        kind: 'factura',
      });
    }
  } catch {
    // El historial de programas sigue disponible aunque falle la colección de facturas.
  }

  payments.sort((a, b) => {
    const aTime = a.date ? new Date(a.date).getTime() : 0;
    const bTime = b.date ? new Date(b.date).getTime() : 0;
    return bTime - aTime;
  });

  const consents = (user?.cursosAdquiridos || [])
    .map((entry: any) => {
      const product = entry?.productoId;
      if (!product?._id) return null;
      const consent = consentForProduct(user, product._id);
      if (!consent.privacyAcceptedAt && !consent.declinedAt && !consent.researchAcceptedAt) {
        return null;
      }
      return {
        productId: String(product._id),
        productName: formatTitleCaseWords(product?.nombre || 'Programa'),
        slug: product?.cursoConfig?.slug || null,
        privacyAcceptedAt: iso(consent.privacyAcceptedAt),
        researchAcceptedAt: iso(consent.researchAcceptedAt),
        declinedAt: iso(consent.declinedAt),
      };
    })
    .filter(Boolean);

  const activeServices = services.filter((service) => service.status === 'active');
  const oauthProviders = (user?.oauthAccounts || [])
    .map((account: any) => account?.provider)
    .filter(Boolean);

  upcoming.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return {
    profile: {
      name: user?.name || '',
      firstName: names.firstName,
      lastName: names.lastName,
      email: user?.email || '',
      gender: user?.gender || '',
      country: user?.country || '',
      createdAt: iso(user?.createdAt),
      validEmail: user?.validEmail === 'yes',
      hasPassword: Boolean(user?.password),
      oauthProviders,
      role: user?.rol || 'User',
    },
    accountStatus: {
      emailVerified: user?.validEmail === 'yes',
      activeServices: activeServices.length,
      hasEscuela: escuelaActive || caCompat,
      hasMentorship: hasActiveMentorship(user),
    },
    services,
    payments,
    upcoming: upcoming.filter((item, index, list) => list.findIndex((other) => other.id === item.id) === index),
    pending: programsPayload.pending,
    discover: services.length ? discover.slice(0, 2) : discover,
    consents,
    hasAnyCourse,
    generatedAt: now.toISOString(),
    staleAfterMs: DAY_MS,
  };
}
