/** Copy de la landing de venta de la Escuela Online de Movimiento. */

export const ESCUELA_PAGO_UNICO_USD = 175;
export const ESCUELA_CUOTA_USD = 48;
export const ESCUELA_CUOTAS = 4;
export const ESCUELA_TOTAL_FINANCIADO_USD = 192;

export const ESCUELA_LANDING_ENTRENAMIENTO = {
  titulo: 'Tu entrenamiento, semana a semana',
  cuerpo:
    'El recorrido inicial está organizado en cuatro bloques de tres semanas.',
  incluyeTitulo: 'En cada bloque vas a encontrar:',
  items: [
    'Una clase guiada de fuerza.',
    'Una clase guiada de movilidad.',
    'Una clase guiada de movimiento.',
    'Alternativas de dificultad para cada práctica.',
    'Recomendaciones semanales para organizar tu entrenamiento.',
  ],
  cierre:
    'Durante las tres semanas podés repetir las clases, familiarizarte con los movimientos y avanzar progresivamente.',
  revision:
    'Al terminar el bloque revisamos cómo venís y seguimos con nuevos desafíos.',
  destacado:
    'No necesitás entrenar igual que los demás. Necesitás encontrar una práctica que tenga sentido para vos.',
} as const;

export const ESCUELA_LANDING_PROGRESO = {
  titulo: 'Tu progreso también forma parte del entrenamiento',
  parrafos: [
    'Dentro de la Escuela vas a encontrar un espacio para registrar tus evaluaciones y prácticas.',
    'Podés reconocer tu punto de partida, observar cambios en tus capacidades y seguir tu recorrido a lo largo del tiempo.',
    'Porque mejorar no es simplemente mirar más videos o completar más clases.',
  ],
  cierre:
    'Es desarrollar capacidades que antes no tenías y aprender a utilizarlas.',
} as const;

export const ESCUELA_LANDING_COMUNIDAD = {
  titulo: 'Una escuela donde no entrenás solo',
  parrafos: [
    'Durante el recorrido vas a contar con encuentros semanales, acompañamiento y una comunidad de personas que también están desarrollando sus capacidades.',
    'Podés compartir tus prácticas, preguntar, encontrar nuevos desafíos y aprender de las experiencias de otros.',
    'La Escuela no se termina necesariamente al completar las primeras 12 semanas. Es un espacio pensado para continuar entrenando y aprendiendo movimiento.',
  ],
} as const;

export const ESCUELA_LANDING_INSCRIPCION = {
  etiqueta: 'Inscripción — Enero 2027',
  inicio: 'Comenzamos el 5 de enero.',
  cupo:
    'El grupo tiene un máximo de 12 participantes para poder acompañar de cerca el proceso de cada persona.',
  pagoUnico: `Pago único: USD ${ESCUELA_PAGO_UNICO_USD}`,
  cuotas: `O podés realizarlo en ${ESCUELA_CUOTAS} cuotas mensuales de USD ${ESCUELA_CUOTA_USD}, con un total de USD ${ESCUELA_TOTAL_FINANCIADO_USD}.`,
  cuotasNota:
    'Las cuotas son una forma de financiar el recorrido completo, no una suscripción mensual cancelable.',
  confirmacion: 'El lugar se confirma cuando se acredita el pago correspondiente.',
  cta: 'Quiero sumarme',
  uruguay: 'Si estás en Uruguay también podemos coordinar el pago en pesos uruguayos.',
} as const;

export const ESCUELA_PRECIO_ANTERIOR_USD = 145;

export type EscuelaOfertaStored = {
  etiqueta?: string | null;
  inicio?: string | null;
  cupo?: string | null;
  precioAnteriorUsd?: number | null;
  pagoUnicoUsd?: number | null;
  cuotas?: number | null;
  cuotaUsd?: number | null;
  totalFinanciadoUsd?: number | null;
  cuotasNota?: string | null;
  confirmacion?: string | null;
  uruguay?: string | null;
  cta?: string | null;
  cobroActivo?: boolean | null;
  ultimosLugares?: boolean | null;
  etiquetaUltimosLugares?: string | null;
  cohorte?: string | null;
};

export type EscuelaOfertaView = {
  etiqueta: string;
  inicio: string;
  cupo: string;
  pagoUnico: string;
  cuotas: string;
  cuotasNota: string;
  confirmacion: string;
  cta: string;
  uruguay: string;
  pagoUnicoUsd: number;
  precioAnteriorUsd: number;
  cuotaUsd: number;
  cuotasCount: number;
  totalFinanciadoUsd: number;
  cobroActivo: boolean;
  ultimosLugares: boolean;
  etiquetaUltimosLugares: string;
  aumentoUsd: number;
  aumentoPorcentaje: number;
  financiacionExtraPorcentaje: number;
  cohorte: string;
};

/** Arma el bloque comercial visible a partir de `School.oferta`. */
export function formatEscuelaOferta(oferta?: EscuelaOfertaStored | null): EscuelaOfertaView {
  const pagoUnicoUsd = Number(oferta?.pagoUnicoUsd ?? ESCUELA_PAGO_UNICO_USD);
  const precioAnteriorUsd = Number(oferta?.precioAnteriorUsd ?? ESCUELA_PRECIO_ANTERIOR_USD);
  const cuotaUsd = Number(oferta?.cuotaUsd ?? ESCUELA_CUOTA_USD);
  const cuotasCount = Number(oferta?.cuotas ?? ESCUELA_CUOTAS);
  const totalFinanciadoUsd = Number(oferta?.totalFinanciadoUsd ?? ESCUELA_TOTAL_FINANCIADO_USD);
  const ultimosLugares = oferta?.ultimosLugares === true;
  const aumentoUsd = Math.max(0, pagoUnicoUsd - precioAnteriorUsd);
  const aumentoPorcentaje =
    precioAnteriorUsd > 0 ? Math.round((aumentoUsd / precioAnteriorUsd) * 1000) / 10 : 0;
  const financiacionExtraPorcentaje =
    pagoUnicoUsd > 0
      ? Math.round(((totalFinanciadoUsd - pagoUnicoUsd) / pagoUnicoUsd) * 1000) / 10
      : 0;

  return {
    etiqueta: oferta?.etiqueta?.trim() || ESCUELA_LANDING_INSCRIPCION.etiqueta,
    inicio: oferta?.inicio?.trim() || ESCUELA_LANDING_INSCRIPCION.inicio,
    cupo: oferta?.cupo?.trim() || ESCUELA_LANDING_INSCRIPCION.cupo,
    pagoUnico: `Pago único: USD ${pagoUnicoUsd}`,
    cuotas: `O podés realizarlo en ${cuotasCount} cuotas mensuales de USD ${cuotaUsd}, con un total de USD ${totalFinanciadoUsd}.`,
    cuotasNota: oferta?.cuotasNota?.trim() || ESCUELA_LANDING_INSCRIPCION.cuotasNota,
    confirmacion: oferta?.confirmacion?.trim() || ESCUELA_LANDING_INSCRIPCION.confirmacion,
    cta: oferta?.cta?.trim() || ESCUELA_LANDING_INSCRIPCION.cta,
    uruguay: oferta?.uruguay?.trim() || ESCUELA_LANDING_INSCRIPCION.uruguay,
    pagoUnicoUsd,
    precioAnteriorUsd,
    cuotaUsd,
    cuotasCount,
    totalFinanciadoUsd,
    cobroActivo: oferta?.cobroActivo === true,
    ultimosLugares,
    etiquetaUltimosLugares: oferta?.etiquetaUltimosLugares?.trim() || 'Últimos lugares',
    aumentoUsd,
    aumentoPorcentaje,
    financiacionExtraPorcentaje,
    cohorte: oferta?.cohorte?.trim() || '',
  };
}
