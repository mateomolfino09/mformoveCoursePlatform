'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CldImage } from 'next-cloudinary';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import EscuelaShell from './EscuelaShell';
import ModuleLibrarySkeleton from '../../ModuleLibrarySkeleton';
import { hubBodyMuted, hubBody, hubSectionTitle } from '../Course/courseHubTypography';
import { ESCUELA_NAV_LABELS } from '../../../constants/escuelaNavCopy';
import imageLoader from '../../../../imageLoader';

type Producto = {
  slug: string;
  nombre: string;
  href: string;
  desbloqueado: boolean;
  incluidoPorDefecto?: boolean;
  descripcion?: string;
  portada?: string;
  modulos: string[];
  clases?: number;
  estado?: 'incluido' | 'disponible' | 'bloqueado';
};

function estadoLabel(producto: Producto) {
  if (producto.estado === 'incluido' || producto.incluidoPorDefecto) return 'Incluido';
  if (producto.desbloqueado) return 'Disponible';
  return 'Bloqueado';
}

export default function EscuelaAprender() {
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/escuela/aprender', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir Formación');
        return json.productos as Producto[];
      })
      .then((list) => {
        if (!cancelled) setProductos(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!error && !productos) {
    return <ModuleLibrarySkeleton />;
  }

  return (
    <EscuelaShell>
      <h1 className={hubSectionTitle}>{ESCUELA_NAV_LABELS.aprender}</h1>
      <p className={`mt-3 max-w-2xl ${hubBody}`}>
        Los recorridos educativos de la Escuela. Cada producto tiene su propio camino.
      </p>
      {error ? <p className="mt-6 text-sm text-red-300">{error}</p> : null}
      {productos && productos.length === 0 ? (
        <p className={`mt-6 ${hubBodyMuted}`}>Todavía no hay productos educativos publicados.</p>
      ) : null}
      <ul className="mt-10 grid gap-8">
        {(productos || []).map((producto) => {
          const locked = !producto.desbloqueado;
          const estado = estadoLabel(producto);
          return (
            <li
              key={producto.slug}
              className="overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.03]"
            >
              <div className="grid md:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
                <div className="relative min-h-[220px] bg-[#1a1a17] md:min-h-[320px]">
                  {producto.portada ? (
                    <CldImage
                      src={producto.portada}
                      alt={producto.nombre}
                      fill
                      className="object-cover"
                      sizes="(min-width: 768px) 42vw, 100vw"
                      loader={imageLoader}
                    />
                  ) : (
                    <div className="h-full w-full bg-gradient-to-br from-[#2a2a24] via-[#1a1a16] to-[#0e0e0c]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-black/20" />
                </div>
                <div className="flex flex-col justify-center p-6 md:p-8">
                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={
                        locked
                          ? 'inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70'
                          : 'rounded-full bg-palette-sage-cream/20 px-3 py-1 text-xs font-medium text-palette-sage-cream'
                      }
                    >
                      {locked ? <LockClosedIcon className="h-3.5 w-3.5" aria-hidden /> : null}
                      {estado}
                    </span>
                    {producto.modulos.length > 0 ? (
                      <span className={hubBodyMuted}>
                        {producto.modulos.length} {producto.modulos.length === 1 ? 'módulo' : 'módulos'}
                      </span>
                    ) : null}
                    {producto.clases ? (
                      <span className={hubBodyMuted}>
                        {producto.clases} {producto.clases === 1 ? 'clase' : 'clases'}
                      </span>
                    ) : null}
                  </div>
                  <h2 className="mt-4 font-montserrat text-[clamp(1.6rem,3vw,2.15rem)] font-medium tracking-tight text-white">
                    {producto.nombre}
                  </h2>
                  {producto.descripcion ? <p className={`mt-3 ${hubBody}`}>{producto.descripcion}</p> : null}
                  {producto.modulos.length > 0 ? (
                    <p className={`mt-4 text-sm tracking-wide text-palette-sage-cream`}>
                      {producto.modulos.join(' · ')}
                    </p>
                  ) : null}
                  {locked ? (
                    <p className={`mt-6 ${hubBodyMuted}`}>Este producto no está incluido en tu acceso actual.</p>
                  ) : (
                    <Link
                      href={producto.href}
                      className="mt-6 inline-flex min-h-[44px] w-fit items-center rounded-full bg-palette-sage-cream px-5 text-sm font-semibold text-palette-ink"
                    >
                      {producto.incluidoPorDefecto ? 'Comenzar' : 'Continuar'}
                    </Link>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </EscuelaShell>
  );
}
