import type { ReactNode } from 'react';
import SitioShell from '../../components/sitio/SitioShell';

export default function SitioLayout({ children }: { children: ReactNode }) {
  return <SitioShell>{children}</SitioShell>;
}
