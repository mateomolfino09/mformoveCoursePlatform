'use client';

import Link from 'next/link';
import { CUERPO_AUTONOMO_COURSE_SLUG } from '../../../constants/mentorshipCuerpoAutonomoDiscount';
import {
  escuelaAprenderPath,
  escuelaEncuentrosPath,
  escuelaEntrenarPath,
  escuelaHomePath,
  escuelaProgresoPath,
} from '../../../lib/escuelaPaths';
import { cursoContenidoPath, cursoCuerpoPath, cursoEntrenamientoPath } from '../../../lib/cursoPaths';
import { ESCUELA_NAV_LABELS } from '../../../constants/escuelaNavCopy';

export type EscuelaNavSection =
  | 'inicio'
  | 'entrenamiento'
  | 'progreso'
  | 'cuerpo'
  | 'aprender'
  | 'encuentros';

type Props = {
  slug?: string;
  nombre: string;
  current: EscuelaNavSection;
  preview?: boolean;
};

export default function CourseTrainingNav({ slug = '', nombre, current, preview = false }: Props) {
  const escuela = !slug || slug === CUERPO_AUTONOMO_COURSE_SLUG;
  const active = current === 'cuerpo' ? 'progreso' : current;
  const links = escuela
    ? [
        { id: 'inicio', label: ESCUELA_NAV_LABELS.inicio, href: escuelaHomePath() },
        { id: 'entrenamiento', label: ESCUELA_NAV_LABELS.entrenar, href: escuelaEntrenarPath() },
        { id: 'progreso', label: ESCUELA_NAV_LABELS.progreso, href: escuelaProgresoPath() },
        { id: 'aprender', label: ESCUELA_NAV_LABELS.aprender, href: escuelaAprenderPath() },
        { id: 'encuentros', label: ESCUELA_NAV_LABELS.encuentros, href: escuelaEncuentrosPath() },
      ]
    : [
        { id: 'entrenamiento', label: 'Mi entrenamiento', href: cursoEntrenamientoPath(slug) },
        { id: 'progreso', label: 'Mi cuerpo', href: cursoCuerpoPath(slug) },
        { id: 'aprender', label: 'Aprender', href: cursoContenidoPath(slug) },
      ];
  const title = escuela ? 'Escuela' : nombre;

  return (
    <nav className="sticky top-16 z-50 border-b border-palette-stone/20 bg-palette-cream font-montserrat">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-5 py-3 md:px-8">
        <p className="truncate text-sm font-semibold text-palette-ink">{title}</p>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {links.map((link) => {
            const isActive = link.id === active;
            return (
              <Link
                key={link.id}
                href={link.href}
                className={
                  isActive
                    ? 'shrink-0 rounded-full bg-palette-ink px-3 py-1.5 text-sm text-palette-cream'
                    : 'shrink-0 rounded-full border border-palette-stone/30 px-3 py-1.5 text-sm text-palette-ink'
                }
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        {preview ? (
          <p className="text-xs leading-relaxed text-palette-stone">
            Los alumnos no ven esta sección. El programa no está publicado. Esto es la última revisión guardada, no el borrador.
          </p>
        ) : null}
      </div>
    </nav>
  );
}
