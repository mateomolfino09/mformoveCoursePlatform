/** Comprime una imagen en el navegador: lado mayor 1600 px, JPEG ~80 %. */

const MAX_SIDE = 1600;
const QUALITY = 0.8;

function loadImage(file: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen'));
    };
    image.src = url;
  });
}

export async function compressAssessmentPhoto(file: File): Promise<{
  blob: Blob;
  width: number;
  height: number;
  orientation: 'portrait' | 'landscape';
  capturedAt: string;
}> {
  const image = await loadImage(file);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const scale = Math.min(1, MAX_SIDE / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo preparar la imagen');
  context.drawImage(image, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('No se pudo comprimir la foto'))),
      'image/jpeg',
      QUALITY
    );
  });
  return {
    blob,
    width,
    height,
    orientation: height >= width ? 'portrait' : 'landscape',
    capturedAt: new Date().toISOString(),
  };
}
