/** Nombres visibles del espacio del alumno en la Escuela. Las rutas internas no cambian. */
export const ESCUELA_NAV_LABELS = {
  inicio: 'Mi espacio',
  entrenar: 'Entrenar',
  aprender: 'Formación',
  progreso: 'Mi evolución',
  comunidad: 'Comunidad',
  encuentros: 'Encuentros',
} as const;

export const CLASE_CATEGORIAS = [
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'movilidad', label: 'Movilidad' },
  { id: 'movimiento', label: 'Movimiento' },
] as const;

export type ClaseCategoriaId = (typeof CLASE_CATEGORIAS)[number]['id'];

export function categoriaFromCodigo(codigo?: string | null): ClaseCategoriaId | '' {
  const value = String(codigo || '')
    .trim()
    .toUpperCase();
  if (value.startsWith('A')) return 'fuerza';
  if (value.startsWith('B')) return 'movilidad';
  if (value.startsWith('C')) return 'movimiento';
  return '';
}

export function categoriaLabel(categoria?: string | null, codigo?: string | null): string {
  const id = (categoria || categoriaFromCodigo(codigo) || '').toLowerCase();
  return CLASE_CATEGORIAS.find((item) => item.id === id)?.label || '';
}
