import { redirect } from 'next/navigation';

/** Alias legacy: la página canónica es /nosotros (Manifiesto). */
export default function AboutAliasPage() {
  redirect('/nosotros');
}
