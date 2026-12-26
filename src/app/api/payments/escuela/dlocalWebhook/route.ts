import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import dLocalApi from '../../dlocalConfig';
import { applyEscuelaPaymentEvent } from '../../../../../lib/fulfillEscuelaPurchase';
import { resolveEscuelaCheckoutIdFromRef } from '../../../../../lib/escuelaPaymentRefs';
import { resolveEscuelaDlocalWebhookUrl } from '../../../../../lib/escuelaPaymentUrls';

export const runtime = 'nodejs';

const PAID_DLOCAL_STATUSES = new Set(['PAID', 'COMPLETED', 'APPROVED', 'SUCCESS']);
const REJECTED_DLOCAL_STATUSES = new Set(['REJECTED', 'CANCELLED', 'EXPIRED', 'FAILED']);
const REFUNDED_DLOCAL_STATUSES = new Set(['REFUNDED', 'CHARGED_BACK']);

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: 'escuela-dlocal-webhook',
    notificationUrl: resolveEscuelaDlocalWebhookUrl(),
  });
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const payload = await req.json().catch(() => ({}));
    const paymentId = payload?.id || payload?.payment_id || payload?.paymentId;
    const orderId = payload?.order_id || payload?.orderId;

    if (!paymentId && !orderId) {
      return NextResponse.json({ error: 'Notificación inválida' }, { status: 400 });
    }

    const paymentResponse = paymentId
      ? await dLocalApi.get(`/payments/${paymentId}`)
      : await dLocalApi.get(`/payments`, { params: { order_id: orderId } });

    const payment = paymentResponse.data?.data || paymentResponse.data;
    const status = String(payment?.status || payment?.payment_status || '').toUpperCase();
    const resolvedOrderId = String(payment?.order_id || orderId || '');

    const result = await applyEscuelaPaymentEvent({
      checkoutId: resolveEscuelaCheckoutIdFromRef(resolvedOrderId),
      providerRef: payment?.id ? String(payment.id) : resolvedOrderId,
      provider: 'dlocalgo',
      providerPaymentId: String(payment?.id || paymentId || resolvedOrderId),
      providerStatus: status,
      paid: PAID_DLOCAL_STATUSES.has(status),
      refunded: REFUNDED_DLOCAL_STATUSES.has(status),
      rejected: REJECTED_DLOCAL_STATUSES.has(status),
      amount: payment?.amount,
      currency: payment?.currency,
      email: payment?.payer?.email || payment?.email,
    });

    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (error) {
    console.error('[escuela/dlocalWebhook]', error);
    return NextResponse.json({ error: 'No se pudo procesar la notificación' }, { status: 500 });
  }
}
