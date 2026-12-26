export function IconSilla({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <rect x="17" y="7" width="14" height="13" rx="2.5" fill="currentColor" />
      <rect x="11" y="20" width="26" height="5" rx="2" fill="currentColor" />
      <rect x="14" y="25" width="3.5" height="14" rx="1.75" fill="currentColor" />
      <rect x="30.5" y="25" width="3.5" height="14" rx="1.75" fill="currentColor" />
    </svg>
  );
}

export function IconPared({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <rect x="6" y="8" width="11" height="9" rx="1.4" fill="currentColor" />
      <rect x="19" y="8" width="10" height="9" rx="1.4" fill="currentColor" />
      <rect x="31" y="8" width="11" height="9" rx="1.4" fill="currentColor" />
      <rect x="6" y="19.5" width="17" height="9" rx="1.4" fill="currentColor" />
      <rect x="25" y="19.5" width="17" height="9" rx="1.4" fill="currentColor" />
      <rect x="6" y="31" width="11" height="9" rx="1.4" fill="currentColor" />
      <rect x="19" y="31" width="10" height="9" rx="1.4" fill="currentColor" />
      <rect x="31" y="31" width="11" height="9" rx="1.4" fill="currentColor" />
    </svg>
  );
}

export function IconCronometro({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden className={className}>
      <path d="M18 8h12" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 8v5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="28" r="12" stroke="currentColor" strokeWidth="2.6" />
      <path d="M24 28V18.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M24 28l7.5 4.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="24" cy="28" r="1.7" fill="currentColor" />
    </svg>
  );
}

export function IconBarra({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <rect x="5" y="16" width="38" height="5" rx="2.5" fill="currentColor" />
      <rect x="12" y="21" width="3.5" height="10" rx="1.75" fill="currentColor" />
      <rect x="32.5" y="21" width="3.5" height="10" rx="1.75" fill="currentColor" />
    </svg>
  );
}

export const ASSESSMENT_NEEDS = [
  { label: 'Silla', note: 'Sin apoyabrazos', Icon: IconSilla, optional: false },
  { label: 'Pared', note: 'Un tramo libre', Icon: IconPared, optional: false },
  { label: 'Cronómetro', note: 'El del celular', Icon: IconCronometro, optional: false },
  { label: 'Barra', note: 'Opcional', Icon: IconBarra, optional: true },
] as const;
