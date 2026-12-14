/**
 * Primera letra de cada palabra en mayúscula (es-ES).
 * Ej: "Cuerpo autónomo" → "Cuerpo Autónomo"
 */
export function formatTitleCaseWords(value: string | null | undefined): string {
  if (value == null) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';

  return trimmed
    .split(/\s+/)
    .map((word) => {
      if (!word) return word;
      const lower = word.toLocaleLowerCase('es');
      return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
    })
    .join(' ');
}

/**
 * Estilo de oración (es-UY): solo la primera letra en mayúscula.
 * Ej: "ANTES DE ESTIRAR" → "Antes de estirar"
 */
export function formatSentenceCase(value: string | null | undefined): string {
  if (value == null) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';
  const lower = trimmed.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
}

/** Nombre de pila con mayúscula inicial (saludos). */
export function formatDisplayFirstName(value: string | null | undefined): string {
  if (value == null) return '';
  const first = String(value).trim().split(/\s+/)[0] || '';
  if (!first) return '';
  const lower = first.toLocaleLowerCase('es');
  return lower.charAt(0).toLocaleUpperCase('es') + lower.slice(1);
}
