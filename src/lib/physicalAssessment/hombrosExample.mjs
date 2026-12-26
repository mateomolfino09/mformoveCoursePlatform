/**
 * Ejemplo de "Así se ve" para flexión activa de hombros.
 * Las fotos salen del video de la prueba. Los puntos los ubicó
 * Pose Landmarker sobre esas fotos; el ángulo se calcula al mostrarlas,
 * con el ancho y el alto reales de cada imagen.
 */
export const HOMBROS_EXAMPLE = {
  before: {
    src: '/assessment/ejemplo-hombros-antes.jpg',
    label: 'Antes',
    points: [
      { id: 'wrist', x: 0.6237992644309998, y: 0.698955774307251 },
      { id: 'shoulder', x: 0.3559176027774811, y: 0.6001121401786804 },
      { id: 'hip', x: 0.4034389555454254, y: 0.8610836863517761 },
    ],
  },
  after: {
    src: '/assessment/ejemplo-hombros-despues.jpg',
    label: 'Después',
    points: [
      { id: 'wrist', x: 0.37671753764152527, y: 0.2053518295288086 },
      { id: 'shoulder', x: 0.3438260853290558, y: 0.521020770072937 },
      { id: 'hip', x: 0.3825828731060028, y: 0.854017972946167 },
    ],
  },
};
