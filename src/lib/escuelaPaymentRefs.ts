const ESCUELA_REF_PREFIX = 'escuela-';

export function buildEscuelaCheckoutRef(checkoutId: string, suffix?: string | null): string {
  const base = `${ESCUELA_REF_PREFIX}${checkoutId}`;
  if (!suffix?.trim()) return base;
  return `${base}-r${suffix.trim()}`;
}

export function resolveEscuelaCheckoutIdFromRef(ref?: string | null): string | null {
  if (!ref?.startsWith(ESCUELA_REF_PREFIX)) return null;
  const rest = ref.slice(ESCUELA_REF_PREFIX.length);
  const match = rest.match(/^([a-f0-9]{24})/i);
  return match ? match[1] : null;
}

export function isEscuelaPurchaseMetadata(metadata?: Record<string, unknown> | null): boolean {
  const purchaseType = String(metadata?.purchaseType || '');
  return purchaseType.startsWith('escuela_');
}
