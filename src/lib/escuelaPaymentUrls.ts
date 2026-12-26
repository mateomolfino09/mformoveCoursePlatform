const stripTrailingSlash = (url: string) => url.replace(/\/$/, '');

export function resolveEscuelaPaymentOrigin(origin?: string): string {
  return (
    process.env.NEXT_PUBLIC_BASE_URL?.replace(/\/$/, '') ||
    origin?.replace(/\/$/, '') ||
    'http://localhost:3000'
  );
}

export function buildEscuelaSuccessUrl(
  origin: string,
  checkoutId: string,
  provider: string
): string {
  const base = stripTrailingSlash(origin);
  return `${base}/pago/exito?tipo=escuela&checkoutId=${checkoutId}&provider=${provider}`;
}

export function buildEscuelaStripeSuccessUrl(origin: string, checkoutId: string): string {
  return `${buildEscuelaSuccessUrl(origin, checkoutId, 'stripe')}&session_id={CHECKOUT_SESSION_ID}`;
}

export function resolveEscuelaMercadoPagoWebhookUrl(origin?: string): string {
  return `${resolveEscuelaPaymentOrigin(origin)}/api/payments/escuela/mercadoPagoWebhook`;
}

export function resolveEscuelaDlocalWebhookUrl(origin?: string): string {
  return `${resolveEscuelaPaymentOrigin(origin)}/api/payments/escuela/dlocalWebhook`;
}
