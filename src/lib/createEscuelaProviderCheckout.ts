import { stripe } from '../app/api/payments/stripe/stripeConfig';
import mercadoPagoApi from '../app/api/payments/mercadoPagoConfig';
import dLocalApi from '../app/api/payments/dlocalConfig';
import { resolveMercadoPagoLocalAmount } from './mercadoPagoLocalAmount';
import { resolveDlocalLocalizedAmount } from './dlocalLocalCurrency';
import { buildEscuelaCheckoutRef } from './escuelaPaymentRefs';
import {
  buildEscuelaStripeSuccessUrl,
  buildEscuelaSuccessUrl,
  resolveEscuelaDlocalWebhookUrl,
  resolveEscuelaMercadoPagoWebhookUrl,
  resolveEscuelaPaymentOrigin,
} from './escuelaPaymentUrls';

export type EscuelaCheckoutPlan = 'pago_unico' | 'cuotas';
export type EscuelaCheckoutProvider = 'stripe' | 'dlocalgo' | 'mercadopago';

type CreateInput = {
  checkoutId: string;
  escuelaId: string;
  userId: string;
  email: string;
  plan: EscuelaCheckoutPlan;
  provider: EscuelaCheckoutProvider;
  pagoUnicoUsd: number;
  cuotaUsd: number;
  cuotas: number;
  totalFinanciadoUsd: number;
  origin?: string;
  country?: string | null;
};

function addMonthsUnix(from: Date, months: number): number {
  const next = new Date(from.getTime());
  next.setMonth(next.getMonth() + months);
  return Math.floor(next.getTime() / 1000);
}

export async function createEscuelaProviderCheckout(input: CreateInput): Promise<{
  redirectUrl: string;
  providerCheckoutId: string;
  chargedAmount?: number;
  chargedCurrency?: string;
  modalidad: string;
}> {
  const origin = resolveEscuelaPaymentOrigin(input.origin);
  const metadata = {
    purchaseType: input.plan === 'cuotas' ? 'escuela_cuotas' : 'escuela_pago_unico',
    checkoutId: input.checkoutId,
    escuelaId: input.escuelaId,
    userId: input.userId,
    plan: input.plan,
  };

  if (input.provider === 'stripe') {
    if (input.plan === 'pago_unico') {
      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        customer_email: input.email,
        success_url: buildEscuelaStripeSuccessUrl(origin, input.checkoutId),
        cancel_url: `${origin}/escuela/empezar`,
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: Math.round(input.pagoUnicoUsd * 100),
              product_data: { name: 'Escuela Online de Movimiento — pago único' },
            },
          },
        ],
        metadata,
        payment_intent_data: { metadata },
      });
      if (!session.url) throw new Error('Stripe no devolvió URL de checkout');
      return {
        redirectUrl: session.url,
        providerCheckoutId: session.id,
        chargedAmount: input.pagoUnicoUsd,
        chargedCurrency: 'USD',
        modalidad: 'pago_unico',
      };
    }

    const cancelAt = addMonthsUnix(new Date(), input.cuotas);
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: input.email,
      success_url: buildEscuelaStripeSuccessUrl(origin, input.checkoutId),
      cancel_url: `${origin}/escuela/empezar`,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: Math.round(input.cuotaUsd * 100),
            recurring: { interval: 'month', interval_count: 1 },
            product_data: { name: 'Escuela Online de Movimiento — 4 cuotas' },
          },
        },
      ],
      subscription_data: {
        metadata,
        cancel_at: cancelAt,
      },
      metadata,
    });
    if (!session.url) throw new Error('Stripe no devolvió URL de checkout');
    const subscriptionId =
      typeof session.subscription === 'string' ? session.subscription : session.id;
    return {
      redirectUrl: session.url,
      providerCheckoutId: subscriptionId || session.id,
      chargedAmount: input.cuotaUsd,
      chargedCurrency: 'USD',
      modalidad: 'cuatro_cobros_mensuales_con_cancelacion',
    };
  }

  if (input.provider === 'mercadopago') {
    const usdAmount = input.plan === 'cuotas' ? input.totalFinanciadoUsd : input.pagoUnicoUsd;
    const local = await resolveMercadoPagoLocalAmount(usdAmount, 'USD');
    const externalReference = buildEscuelaCheckoutRef(input.checkoutId);
    const successUrl = buildEscuelaSuccessUrl(origin, input.checkoutId, 'mercadopago');
    const response = await mercadoPagoApi.post('/checkout/preferences', {
      items: [
        {
          id: input.checkoutId,
          title:
            input.plan === 'cuotas'
              ? 'Escuela Online — financiación del recorrido'
              : 'Escuela Online — pago único',
          quantity: 1,
          currency_id: local.currency,
          unit_price: local.amount,
        },
      ],
      external_reference: externalReference,
      notification_url: resolveEscuelaMercadoPagoWebhookUrl(origin),
      back_urls: {
        success: successUrl,
        failure: `${origin}/pago/error?tipo=escuela&checkoutId=${input.checkoutId}`,
        pending: successUrl,
      },
      auto_return: 'approved',
      payment_methods: {
        installments: input.plan === 'cuotas' ? input.cuotas : 1,
        default_installments: input.plan === 'cuotas' ? input.cuotas : 1,
      },
      metadata: {
        ...metadata,
        sourceAmountUsd: usdAmount,
      },
      payer: { email: input.email.slice(0, 100) },
    });
    const data = response.data as { id?: string; init_point?: string; sandbox_init_point?: string };
    const redirectUrl =
      process.env.NODE_ENV !== 'production' && data.sandbox_init_point
        ? data.sandbox_init_point
        : data.init_point || data.sandbox_init_point;
    if (!redirectUrl) throw new Error('Mercado Pago no devolvió URL de checkout');
    return {
      redirectUrl,
      providerCheckoutId: data.id || externalReference,
      chargedAmount: local.amount,
      chargedCurrency: local.currency,
      modalidad:
        input.plan === 'cuotas'
          ? 'financiacion_en_tarjeta_un_solo_cobro'
          : 'pago_unico',
    };
  }

  const usdAmount = input.plan === 'cuotas' ? input.totalFinanciadoUsd : input.pagoUnicoUsd;
  const localized = await resolveDlocalLocalizedAmount({
    amount: usdAmount,
    sourceCurrency: 'USD',
    country: input.country,
  });
  const orderId = buildEscuelaCheckoutRef(input.checkoutId, Date.now().toString(36));
  const response = await dLocalApi.post('/payments', {
    name:
      input.plan === 'cuotas'
        ? 'Escuela Online — financiación del recorrido'
        : 'Escuela Online — pago único',
    currency: localized.currency,
    amount: localized.amount,
    order_id: orderId,
    description: 'Inscripción a la Escuela Online de Movimiento',
    success_url: buildEscuelaSuccessUrl(origin, input.checkoutId, 'dlocalgo'),
    back_url: `${origin}/escuela/empezar`,
    notification_url: resolveEscuelaDlocalWebhookUrl(origin),
    error_url: `${origin}/pago/error?tipo=escuela&checkoutId=${input.checkoutId}`,
    ...(localized.countryCode || input.country
      ? { country: localized.countryCode || input.country }
      : {}),
    ...(input.plan === 'cuotas' ? { max_installments: input.cuotas } : { max_installments: 1 }),
  });
  const data = response.data as { id?: string; redirect_url?: string };
  if (!data.redirect_url) throw new Error('dLocal no devolvió URL de checkout');
  return {
    redirectUrl: data.redirect_url,
    providerCheckoutId: data.id || orderId,
    chargedAmount: localized.amount,
    chargedCurrency: localized.currency,
    modalidad:
      input.plan === 'cuotas' ? 'cuotas_de_tarjeta_segun_pais' : 'pago_unico',
  };
}
