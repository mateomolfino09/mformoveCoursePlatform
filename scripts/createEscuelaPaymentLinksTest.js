/**
 * Crea enlaces de cobro de la Escuela en las cuentas de prueba/sandbox.
 * No activa cobroActivo. No escribe producción. No ejecuta cobros.
 *
 * Uso:
 *   node scripts/createEscuelaPaymentLinksTest.js
 *   node scripts/createEscuelaPaymentLinksTest.js --confirm
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Stripe = require('stripe');
const axios = require('axios');

const CONFIRM = process.argv.includes('--confirm');
const URI = process.env.MONGODB_URI;

if (!URI) {
  console.error('Falta MONGODB_URI');
  process.exit(1);
}
if (!URI.includes('clustertest')) {
  console.error('MONGODB_URI no apunta a clustertest (dev). Abortando.');
  process.exit(1);
}

const ORIGIN = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';

function summarizeError(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    String(error)
  );
}

async function createStripeLinks() {
  const key = process.env.STRIPE_SECRET_KEY || '';
  if (!key.startsWith('sk_test_')) {
    return {
      ok: false,
      limitation: 'La clave de Stripe no es de prueba. No se crearon enlaces.',
    };
  }

  const stripe = new Stripe(key, { apiVersion: '2025-02-24.acacia' });
  const product = await stripe.products.create({
    name: 'Escuela Online de Movimiento',
    description: 'Inscripción. Enlaces de prueba, cobro público inactivo.',
    metadata: { purchaseType: 'escuela_pago_unico' },
  });

  const oneTimePrice = await stripe.prices.create({
    unit_amount: 17500,
    currency: 'usd',
    product: product.id,
  });
  const oneTimeLink = await stripe.paymentLinks.create({
    line_items: [{ price: oneTimePrice.id, quantity: 1 }],
    after_completion: {
      type: 'redirect',
      redirect: { url: `${ORIGIN}/pago/exito?tipo=escuela&provider=stripe` },
    },
    metadata: { purchaseType: 'escuela_pago_unico' },
  });

  let cuotasLink = '';
  let cuotasId = '';
  let cuotasLimitacion =
    'Stripe Payment Links de suscripción no pueden cortarse solos a las 4 cuotas. La alternativa compatible es un Checkout de suscripción con cancel_at a 4 meses, creado al iniciar el pago. No se publicó un link indefinido.';

  try {
    const cuotaPrice = await stripe.prices.create({
      unit_amount: 4800,
      currency: 'usd',
      product: product.id,
      recurring: { interval: 'month', interval_count: 1 },
    });
    cuotasId = cuotaPrice.id;
    cuotasLimitacion =
      'Se creó el precio recurrente de USD 48 en modo test, pero no un Payment Link indefinido. Las 4 cuotas se arman al checkout con cancel_at.';
  } catch (error) {
    cuotasLimitacion = `No se pudo crear el precio de cuotas en Stripe: ${summarizeError(error)}`;
  }

  return {
    ok: true,
    pagoUnico: oneTimeLink.url,
    pagoUnicoId: oneTimeLink.id,
    cuotas: cuotasLink,
    cuotasId,
    cuotasModalidad: 'cuatro_cobros_mensuales_con_cancelacion',
    cuotasLimitacion,
    productId: product.id,
  };
}

async function createMercadoPagoLinks() {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN || '';
  if (!token.startsWith('TEST-')) {
    return {
      ok: false,
      limitation: 'El token de Mercado Pago no es de prueba. No se crearon enlaces.',
    };
  }

  const api = axios.create({
    baseURL: 'https://api.mercadopago.com',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });

  const createPref = async (title, amount, installments) => {
    const response = await api.post('/checkout/preferences', {
      items: [
        {
          title,
          quantity: 1,
          currency_id: 'UYU',
          unit_price: amount,
        },
      ],
      payment_methods: { installments, default_installments: 1 },
      metadata: { purchaseType: installments > 1 ? 'escuela_cuotas' : 'escuela_pago_unico' },
    });
    return response.data;
  };

  // Cuenta MLU: montos de prueba en UYU equivalentes aproximados, solo para generar el link sandbox.
  const oneTime = await createPref('Escuela Online — pago único USD 175', 7350, 1);
  let cuotas = null;
  let cuotasLimitacion = '';
  try {
    cuotas = await createPref('Escuela Online — financiación USD 192', 8064, 4);
    cuotasLimitacion =
      'Mercado Pago Checkout permite hasta 4 cuotas de tarjeta sobre un único cobro del total financiado. Eso es financiación en tarjeta, no cuatro cobros programados de USD 48. Un plan con repetitions=4 sería la alternativa de cobros programados; no se creó una suscripción indefinida.';
  } catch (error) {
    cuotasLimitacion = `No se pudo crear la preferencia de cuotas: ${summarizeError(error)}`;
  }

  try {
    await api.post('/preapproval_plan', {
      reason: 'Escuela Online — 4 cobros de USD 48',
      auto_recurring: {
        frequency: 1,
        frequency_type: 'months',
        repetitions: 4,
        transaction_amount: 48,
        currency_id: 'USD',
      },
      back_url: `${ORIGIN}/escuela/empezar`,
    });
  } catch (error) {
    cuotasLimitacion += ` Preapproval plan: ${summarizeError(error)}.`;
  }

  return {
    ok: true,
    pagoUnico: oneTime.sandbox_init_point || oneTime.init_point || '',
    pagoUnicoId: oneTime.id || '',
    cuotas: cuotas?.sandbox_init_point || cuotas?.init_point || '',
    cuotasId: cuotas?.id || '',
    cuotasModalidad: 'financiacion_en_tarjeta_un_solo_cobro',
    cuotasLimitacion,
  };
}

async function createDlocalLinks() {
  const apiKey = process.env.DLOCAL_API_KEY;
  const secret = process.env.DLOCAL_SECRET_KEY;
  if (!apiKey || !secret) {
    return { ok: false, limitation: 'Faltan credenciales de dLocal.' };
  }

  const api = axios.create({
    baseURL: 'https://api-sbx.dlocalgo.com/v1',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}:${secret}`,
    },
  });

  const createPayment = async (name, amount, maxInstallments, suffix) => {
    const response = await api.post('/payments', {
      name,
      currency: 'USD',
      amount,
      order_id: `escuela-link-${suffix}-${Date.now().toString(36)}`,
      description: name,
      success_url: `${ORIGIN}/pago/exito?tipo=escuela&provider=dlocalgo`,
      back_url: `${ORIGIN}/escuela/empezar`,
      notification_url: `${ORIGIN}/api/payments/escuela/dlocalWebhook`,
      max_installments: maxInstallments,
    });
    return response.data;
  };

  let oneTime = null;
  let cuotas = null;
  let limitation = '';
  try {
    oneTime = await createPayment('Escuela Online — pago único USD 175', 175, 1, 'unico');
  } catch (error) {
    limitation += `Pago único: ${summarizeError(error)}. `;
  }
  try {
    cuotas = await createPayment('Escuela Online — financiación USD 192', 192, 4, 'cuotas');
    limitation +=
      'dLocal Go ofrece cuotas de tarjeta según país sobre el total; no crea cuatro cobros programados de USD 48. Los links de dLocal son de checkout y vencen: hay que regenerarlos al iniciar el pago.';
  } catch (error) {
    limitation += `Cuotas: ${summarizeError(error)}.`;
  }

  return {
    ok: Boolean(oneTime?.redirect_url || cuotas?.redirect_url),
    pagoUnico: oneTime?.redirect_url || '',
    pagoUnicoId: oneTime?.id || '',
    cuotas: cuotas?.redirect_url || '',
    cuotasId: cuotas?.id || '',
    cuotasModalidad: 'cuotas_de_tarjeta_segun_pais',
    cuotasLimitacion: limitation.trim(),
  };
}

async function main() {
  const conn = await mongoose.createConnection(URI).asPromise();
  const schools = conn.collection('schools');
  const school = await schools.findOne({ slug: 'escuela-online' });
  if (!school) throw new Error('No está la Escuela en TEST');

  console.log(`${CONFIRM ? 'ESCRIBE' : 'DRY-RUN'} TEST db=${conn.name}`);
  console.log('cobroActivo se mantiene en false');

  const stripe = await createStripeLinks().catch((error) => ({
    ok: false,
    limitation: summarizeError(error),
  }));
  const mercadopago = await createMercadoPagoLinks().catch((error) => ({
    ok: false,
    limitation: summarizeError(error),
  }));
  const dlocalgo = await createDlocalLinks().catch((error) => ({
    ok: false,
    limitation: summarizeError(error),
  }));

  const report = { stripe, mercadopago, dlocalgo };
  console.log(JSON.stringify(report, null, 2));

  if (CONFIRM) {
    await schools.updateOne(
      { slug: 'escuela-online' },
      {
        $set: {
          'oferta.precioAnteriorUsd': 145,
          'oferta.pagoUnicoUsd': 175,
          'oferta.cuotas': 4,
          'oferta.cuotaUsd': 48,
          'oferta.totalFinanciadoUsd': 192,
          'oferta.ultimosLugares': false,
          'oferta.etiquetaUltimosLugares': 'Últimos lugares',
          'oferta.cohorte': school.oferta?.cohorte || 'enero-2027',
          'oferta.accesoDuracionMeses': school.oferta?.accesoDuracionMeses || 3,
          'oferta.cobroActivo': false,
          'oferta.enlacesPago': {
            stripe: {
              pagoUnico: stripe.pagoUnico || '',
              cuotas: stripe.cuotas || '',
              pagoUnicoId: stripe.pagoUnicoId || '',
              cuotasId: stripe.cuotasId || '',
              cuotasModalidad: stripe.cuotasModalidad || '',
              cuotasLimitacion: stripe.cuotasLimitacion || stripe.limitation || '',
            },
            mercadopago: {
              pagoUnico: mercadopago.pagoUnico || '',
              cuotas: mercadopago.cuotas || '',
              pagoUnicoId: mercadopago.pagoUnicoId || '',
              cuotasId: mercadopago.cuotasId || '',
              cuotasModalidad: mercadopago.cuotasModalidad || '',
              cuotasLimitacion: mercadopago.cuotasLimitacion || mercadopago.limitation || '',
            },
            dlocalgo: {
              pagoUnico: dlocalgo.pagoUnico || '',
              cuotas: dlocalgo.cuotas || '',
              pagoUnicoId: dlocalgo.pagoUnicoId || '',
              cuotasId: dlocalgo.cuotasId || '',
              cuotasModalidad: dlocalgo.cuotasModalidad || '',
              cuotasLimitacion: dlocalgo.cuotasLimitacion || dlocalgo.limitation || '',
            },
          },
          updatedAt: new Date(),
        },
      }
    );
    console.log('TEST: oferta y enlaces guardados. cobroActivo=false');
  } else {
    console.log('Dry-run. Pasá --confirm para guardar solo en TEST.');
  }

  await conn.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
