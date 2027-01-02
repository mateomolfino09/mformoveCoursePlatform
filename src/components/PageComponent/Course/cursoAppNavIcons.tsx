import type { ReactElement, SVGProps } from 'react';
import type { CursoAppNavId } from '../../../lib/cursoAppNav';

type IconProps = SVGProps<SVGSVGElement>;

function NavSvg({ children, className, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
      {...props}
    >
      {children}
    </svg>
  );
}

export function NavInicioIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <path d="M5.5 10.2 12 4.8l6.5 5.4" />
      <path d="M7.2 9.6V18a1 1 0 0 0 1 1h2.6v-4.1h2.4V19h2.6a1 1 0 0 0 1-1V9.6" />
    </NavSvg>
  );
}

export function NavFormacionIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <path d="M5 6.4c1.8-.9 3.7-1.3 5.6-1.3 1.2 0 2.3.2 3.4.6" />
      <path d="M19 6.4c-1.8-.9-3.7-1.3-5.6-1.3-1.2 0-2.3.2-3.4.6" />
      <path d="M5 6.4v11.1c1.8-.8 3.7-1.2 5.6-1.2 1.2 0 2.3.2 3.4.6" />
      <path d="M19 6.4v11.1c-1.8-.8-3.7-1.2-5.6-1.2-1.2 0-2.3.2-3.4.6" />
      <path d="M12 5.7v11.2" />
    </NavSvg>
  );
}

export function NavEntrenarIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <path d="M12.4 13c1.4-1.2 3.4-1.4 5.1-.4 1.8 1.1 2.6 3.2 2.1 5.2-.6 2.3-3.2 3.7-6.4 3.7-3.6 0-6.8-.7-8.6-2.1-.5-.4-.7-.9-.7-1.5.1-4.6.6-13.2 7.1-13.2 1.5 0 2.6 1.2 2.6 2.6 0 1-.8 1.8-1.8 1.8-.9 0-1.4-.4-1.7-.9" />
      <path d="M14.6 13.6a4.4 4.4 0 0 0-6.6 1.8" />
      <path d="M9.6 6.6C7.9 7.6 9.2 12.2 7.8 14" />
    </NavSvg>
  );
}

export function NavEvolucionIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <path d="M4.8 16.8c2.2-1.1 3.6-3.4 4.4-5.4.7-1.8 1.8-3.4 3.4-4.4" />
      <path d="M12.2 16.6c1.5-.4 2.8-1.5 3.8-3 .9-1.4 1.8-2.3 3.2-2.8" />
      <path d="M4.8 19.2h14.4" />
    </NavSvg>
  );
}

export function NavComunidadIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <circle cx="9" cy="9.2" r="2.3" />
      <circle cx="15.4" cy="9.6" r="1.9" />
      <path d="M4.8 17.6c.5-2.3 2.2-3.6 4.2-3.6s3.7 1.3 4.2 3.6" />
      <path d="M13.4 14.4c1.5.2 2.8 1.2 3.4 3.2" />
    </NavSvg>
  );
}

export function NavMentoriaIcon(props: IconProps) {
  return (
    <NavSvg {...props}>
      <path d="M12 4.8 19 8.2 12 11.6 5 8.2 12 4.8Z" />
      <path d="M7.2 10.1v3.4c0 1.6 2.1 2.9 4.8 2.9s4.8-1.3 4.8-2.9v-3.4" />
      <path d="M19 8.4v5.2" />
    </NavSvg>
  );
}

export function NavLockIcon({ strokeWidth = 1.8, ...props }: IconProps) {
  return (
    <NavSvg strokeWidth={strokeWidth} {...props}>
      <rect x="6.4" y="10.4" width="11.2" height="8.2" rx="1.6" />
      <path d="M8.6 10.4V8.2a3.4 3.4 0 0 1 6.8 0v2.2" />
    </NavSvg>
  );
}

export const CURSO_APP_NAV_ICONS: Record<CursoAppNavId, (props: IconProps) => ReactElement> = {
  inicio: NavInicioIcon,
  practica: NavFormacionIcon,
  aprender: NavFormacionIcon,
  entrenar: NavEntrenarIcon,
  progreso: NavEvolucionIcon,
  comunidad: NavComunidadIcon,
  mentoria: NavMentoriaIcon,
};
