export const cuentaInputClass =
  'w-full rounded-[var(--admin-radius)] border border-[var(--admin-input-border,#d4d4d4)] bg-white px-2.5 py-2 text-[13px] text-gray-900 outline-none transition-colors duration-[var(--admin-ease)] placeholder:text-gray-500 focus:border-[var(--admin-fg,#171717)] [color-scheme:light]';

export const cuentaSelectClass =
  'w-full rounded-[var(--admin-radius)] border border-[var(--admin-input-border,#d4d4d4)] bg-white px-2.5 py-2 text-[13px] text-gray-900 outline-none transition-colors duration-[var(--admin-ease)] focus:border-[var(--admin-fg,#171717)] [color-scheme:light]';

export const cuentaCardClass =
  'rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] p-4';

export const cuentaPrimaryBtn =
  'cuenta-btn cuenta-btn--primary inline-flex h-8 items-center justify-center gap-1.5 rounded-[var(--admin-radius)] bg-[var(--admin-accent)] px-3 text-[13px] font-medium text-[var(--admin-accent-fg)] transition-colors duration-[var(--admin-ease)] hover:opacity-90 disabled:opacity-40';

export const cuentaSecondaryBtn =
  'cuenta-btn cuenta-btn--secondary inline-flex h-8 items-center justify-center gap-1.5 rounded-[var(--admin-radius)] border border-[var(--admin-border)] bg-[var(--admin-surface)] px-3 text-[13px] font-medium text-[var(--admin-fg)] transition-colors duration-[var(--admin-ease)] hover:bg-[var(--admin-hover)] disabled:opacity-40';

export const cuentaMutedClass = 'text-[var(--admin-muted)]';
export const cuentaFgClass = 'text-[var(--admin-fg)]';
export const cuentaEyebrowClass =
  'text-[11px] font-medium uppercase tracking-wider text-[var(--admin-subtle)]';
export const cuentaTitleClass = 'text-[20px] font-medium tracking-tight text-[var(--admin-fg)]';
export const cuentaSectionTitleClass = 'text-[15px] font-medium tracking-tight text-[var(--admin-fg)]';
export const cuentaBodyClass = 'text-[13px] leading-relaxed text-[var(--admin-muted)]';
export const cuentaLinkClass =
  'inline-flex min-h-[32px] items-center text-[13px] font-medium text-[var(--admin-fg)] underline-offset-4 hover:underline';

export function formatCuentaDate(value?: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  });
}
