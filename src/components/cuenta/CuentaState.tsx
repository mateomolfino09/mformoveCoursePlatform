'use client';

import { cuentaCardClass } from './cuentaUi';

export function CuentaLoading() {
  return (
    <div className={`${cuentaCardClass} py-10 text-[13px] text-[var(--admin-muted)]`}>
      Cargando tu cuenta…
    </div>
  );
}

export function CuentaError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className={`${cuentaCardClass} py-10`}>
      <p className="text-[13px] text-[var(--admin-fg)]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex min-h-[32px] items-center text-[13px] font-medium text-[var(--admin-fg)] underline underline-offset-4"
      >
        Reintentar
      </button>
    </div>
  );
}
