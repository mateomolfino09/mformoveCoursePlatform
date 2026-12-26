'use client';

import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import GoniometerOverlay, { type GoniometerPoint } from '../Course/goniometer/GoniometerOverlay';
import {
  POINT_LABELS,
  angleFromNormalized,
  measurementFromManual,
  pointerToNormalized,
} from '../../../lib/physicalAssessment/goniometer.mjs';

type AngleDef = { id: string; name: string; points: string[] };
type SavedLandmarks = Record<string, {
  points?: GoniometerPoint[];
  side?: string;
  confidence?: number;
  imageWidth?: number;
  imageHeight?: number;
} | undefined>;

export default function AssessmentGoniometer({
  imageUrl,
  testId,
  angleDef,
  bodySide = '',
  saved,
  savedLandmarks,
  persistKey,
  onSave,
}: {
  imageUrl: string;
  testId: string;
  angleDef: AngleDef;
  bodySide?: string;
  saved?: Record<string, number> | null;
  savedLandmarks?: SavedLandmarks | null;
  persistKey?: string;
  onSave: (payload: {
    angles: Record<string, number>;
    landmarks: SavedLandmarks;
    angleSource: 'manual';
    imageWidth: number;
    imageHeight: number;
    angleId: string;
  }) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [media, setMedia] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const [points, setPoints] = useState<GoniometerPoint[]>([]);
  const [zoom, setZoom] = useState(1);
  const [status, setStatus] = useState('');
  const pointIds = angleDef.points;
  const labels = pointIds.map((id) => POINT_LABELS[id as keyof typeof POINT_LABELS] || id);

  const angle = useMemo(() => {
    if (points.length < 3 || !media.width || !media.height) return null;
    return angleFromNormalized(points, media.width, media.height);
  }, [points, media]);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      setFrame({ width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [imageUrl, zoom]);

  useEffect(() => {
    const savedPoints = savedLandmarks?.[angleDef.id]?.points;
    if (Array.isArray(savedPoints) && savedPoints.length === 3) {
      setPoints(savedPoints.map((point) => ({ id: point.id, x: point.x, y: point.y })));
      setStatus(saved?.[angleDef.id] != null ? `Medición guardada: ${saved[angleDef.id]}°.` : 'Puntos guardados.');
      return;
    }
    if (persistKey && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(persistKey);
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed?.points) && parsed.points.length === 3) {
          setPoints(parsed.points);
          setStatus(parsed.angle != null ? `Medición de prueba guardada: ${parsed.angle}°.` : 'Puntos de prueba recuperados.');
          return;
        }
      } catch {
        /* la prueba local no debe romper el goniómetro */
      }
    }
    setPoints([]);
    setStatus('');
  }, [imageUrl, saved, savedLandmarks, angleDef.id, persistKey]);

  function placeOrIgnore(event: PointerEvent<HTMLDivElement>) {
    if (points.length >= 3 || !media.width || !media.height) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const next = pointerToNormalized(event.clientX, event.clientY, rect, media.width, media.height);
    if (!next) return;
    setPoints((current) => [...current, { id: pointIds[current.length], x: next.x, y: next.y }]);
    setStatus('');
  }

  return (
    <div className="space-y-2 rounded-xl border border-gray-200 p-3">
      <p className="text-sm font-medium text-gray-900">Goniómetro · {angleDef.name}</p>
      <p className="text-xs text-gray-600">
        Foto original. Marcá {labels.join(', ')}. El ángulo se calcula en píxeles de esa imagen.
        Un número matemáticamente correcto no alcanza: los puntos tienen que coincidir con esas referencias.
        Un valor mayor o menor no se interpreta solo como mejora.
      </p>
      <div className="flex flex-wrap gap-2">
        {[1, 1.5, 2].map((value) => (
          <button
            key={value}
            type="button"
            className={`rounded-full border px-3 py-1 text-xs ${zoom === value ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-900 text-gray-900'}`}
            onClick={() => setZoom(value)}
          >
            Zoom {Math.round(value * 100)}%
          </button>
        ))}
      </div>
      <div className="overflow-auto rounded-lg bg-gray-100">
        <div
          ref={frameRef}
          className="relative"
          style={{ width: `${zoom * 100}%` }}
          onPointerDown={placeOrIgnore}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imageRef}
            src={imageUrl}
            alt={`Foto de ${testId}`}
            className="block w-full object-contain"
            draggable={false}
            onLoad={(event) => {
              setMedia({
                width: event.currentTarget.naturalWidth,
                height: event.currentTarget.naturalHeight,
              });
              const rect = frameRef.current?.getBoundingClientRect();
              if (rect) setFrame({ width: rect.width, height: rect.height });
            }}
          />
          <GoniometerOverlay
            points={points}
            mediaWidth={media.width}
            mediaHeight={media.height}
            frameWidth={frame.width}
            frameHeight={frame.height}
            angle={angle}
            interactive={points.length === 3}
            onPointMove={(index, point) => {
              setPoints((current) => current.map((item, itemIndex) => (
                itemIndex === index ? { ...item, x: point.x, y: point.y } : item
              )));
            }}
          />
        </div>
      </div>
      <p className="text-xs text-gray-700">
        {angle != null
          ? `Ángulo medido: ${angle}°`
          : `Puntos: ${points.length} / 3${points.length < 3 ? ` · siguiente: ${labels[points.length]}` : ''}`}
      </p>
      {media.width && media.height ? (
        <p className="text-xs text-gray-600">
          Imagen original: {media.width} × {media.height}
          {media.height > media.width ? ' · vertical' : ' · horizontal'}
        </p>
      ) : null}
      {status ? <p className="text-xs text-gray-600">{status}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-full border border-gray-900 px-3 py-1 text-xs text-gray-900"
          onClick={() => {
            setPoints([]);
            setStatus(`Marcá ${labels.join(', ')}.`);
          }}
        >
          Reiniciar medición
        </button>
        <button
          type="button"
          disabled={angle == null || !media.width || !media.height}
          className="rounded-full bg-gray-900 px-3 py-1 text-xs text-white disabled:opacity-50"
          onClick={() => {
            const measured = measurementFromManual({
              angleSource: 'manual',
              landmarks: {
                [angleDef.id]: { points, side: bodySide === 'right' ? 'right' : 'left', confidence: 0 },
              },
            }, media.width, media.height, angleDef.id, pointIds);
            if (!measured) return;
            if (persistKey && typeof window !== 'undefined') {
              window.localStorage.setItem(persistKey, JSON.stringify({
                points: measured.landmarks[angleDef.id].points,
                angle: measured.angles[angleDef.id],
                imageWidth: media.width,
                imageHeight: media.height,
              }));
            }
            onSave({
              angles: measured.angles,
              landmarks: measured.landmarks,
              angleSource: 'manual',
              imageWidth: media.width,
              imageHeight: media.height,
              angleId: angleDef.id,
            });
            setStatus(`Medición guardada: ${measured.angles[angleDef.id]}°.`);
          }}
        >
          Guardar medición
        </button>
      </div>
    </div>
  );
}
