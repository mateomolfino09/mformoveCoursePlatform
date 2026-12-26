import { NextRequest, NextResponse } from 'next/server';
import connectDB from '../../../../../config/connectDB';
import mercadoPagoApi, { isMercadoPagoPaidStatus } from '../../mercadoPagoConfig';
import { applyEscuelaPaymentEvent } from '../../../../../lib/fulfillEscuelaPurchase';
import { resolveEscuelaCheckoutIdFromRef } from '../../../../../lib/escuelaPaymentRefs';
import { getMercadoPagoMetadataValue } from '../../../../../lib/mercadoPagoMetadata';
import { resolveEscuelaMercadoPagoWebhookUrl } from '../../../../../lib/escuelaPaymentUrls';

export const runtime = 'nodejs';

const resolvePaymentId = (req: NextRequest, payload: Record<string, unknown>) => {
  const fromQuery =
    req.nextUrl.searchParams.get('data.id') ||
    req.nextUrl.searchParams.get('id') ||
    req.nextUrl.searchParams.get('data_id');
  if (fromQuery) return fromQuery;
  const data = payload?.data as { id?: string | number } | undefined;
  if (data?.id != null) return String(data.id);
  if (payload?.id != null) return String(payload.id);
  return null;
};

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: 'escuela-mercadopago-webhook',
    notificationUrl: resolveEscuelaMercadoPagoWebhookUrl(),
  });
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const payload = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const paymentId = resolvePaymentId(req, payload);
    if (!paymentId) {
      return NextResponse.json({ received: true, ignored: true }, { status: 200 });
    }

    const paymentResponse = await mercadoPagoApi.get(`/v1/payments/${paymentId}`);
    const payment = paymentResponse.data as {
      id?: string | number;
      status?: string;
      external_reference?: string;
      transaction_amount?: number;
      currency_id?: string;
      payer?: { email?: string };
      metadata?: Record<string, unknown>;
    };

    const status = String(payment?.status || '');
    const checkoutId =
      getMercadoPagoMetadataValue(payment?.metadata, 'checkoutId') ||
      resolveEscuelaCheckoutIdFromRef(payment?.external_reference);

    const result = await applyEscuelaPaymentEvent({
      checkoutId,
      providerRef: payment?.external_reference,
      provider: 'mercadopago',
      providerPaymentId: String(payment?.id || paymentId),
      providerStatus: status,
      paid: isMercadoPagoPaidStatus(status),
      refunded: status === 'refunded' || status === 'charged_back',
      rejected: status === 'rejected' || status === 'cancelled',
      failedInstallment: false,
      amount: payment?.transaction_amount,
      currency: payment?.currency_id,
      email: payment?.payer?.email,
    });

    return NextResponse.json({ received: true, ...result }, { status: 200 });
  } catch (error) {
    console.error('[escuela/mercadoPagoWebhook]', error);
    return NextResponse.json({ error: 'No se pudo procesar la notificación' }, { status: 500 });
  }
}
