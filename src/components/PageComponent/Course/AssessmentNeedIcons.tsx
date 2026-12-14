export function IconSilla({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden className={className}>
      <path d="M18 28h28v8H18z" fill="currentColor" opacity="0.18" />
      <path d="M20 14h24v16H20z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M16 30h32v6H16z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M20 36v14M44 36v14M16 50h8M40 50h8" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function IconPared({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden className={className}>
      <rect x="14" y="12" width="36" height="40" rx="3" stroke="currentColor" strokeWidth="2.4" />
      <path d="M14 28h36M14 40h36M32 12v40" stroke="currentColor" strokeWidth="2" opacity="0.45" />
      <circle cx="26" cy="22" r="1.6" fill="currentColor" opacity="0.55" />
      <circle cx="38" cy="34" r="1.6" fill="currentColor" opacity="0.55" />
      <circle cx="26" cy="46" r="1.6" fill="currentColor" opacity="0.55" />
      <circle cx="38" cy="22" r="1.6" fill="currentColor" opacity="0.35" />
    </svg>
  );
}

export function IconCronometro({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden className={className}>
      <circle cx="32" cy="36" r="18" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="32" cy="36" r="13" fill="currentColor" opacity="0.12" />
      <path d="M32 36V26M32 36l8 5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M26 12h12M32 12v5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M46 22l4-4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export const ASSESSMENT_NEEDS = [
  { label: 'Silla', note: 'Sin apoyabrazos', Icon: IconSilla },
  { label: 'Pared', note: 'Un tramo libre', Icon: IconPared },
  { label: 'Cronómetro', note: 'El del celular', Icon: IconCronometro },
] as const;
