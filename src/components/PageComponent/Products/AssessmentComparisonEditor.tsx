'use client';

import { useEffect, useRef, useState } from 'react';
import AssessmentGoniometer from './AssessmentGoniometer';
import AssessmentFramePicker from './AssessmentFramePicker';
import GoniometerOverlay, { type GoniometerPoint } from '../Course/goniometer/GoniometerOverlay';
import { angleFromNormalized, describeAngleDelta } from '../../../lib/physicalAssessment/goniometer.mjs';
import {
  jpegFromFile,
  resolveAdminComparisonSrc,
  resolveAdminExampleSrc,
  storedExampleImage,
  uploadAssessmentJpeg,
} from '../../../lib/physicalAssessment/comparisonImage';

type AngleDef = { id: string; name: string; points: string[]; unit?: string };
type Landmarks = Record<string, { points?: { id: string; x: number; y: number }[]; side?: string; confidence?: number; imageWidth?: number; imageHeight?: number } | undefined>;

const fileField = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';

function firstAngleValue(angles?: Record<string, number> | null, landmarks?: Landmarks | null) {
  const value = Object.values(angles || {}).find((item) => Number.isFinite(Number(item)));
  if (value != null) return Number(value);
  const entry = Object.values(landmarks || {}).find((item) => Array.isArray(item?.points) && item.points.length === 3);
  if (!entry?.points || !entry.imageWidth || !entry.imageHeight) return null;
  return angleFromNormalized(entry.points, entry.imageWidth, entry.imageHeight);
}

function firstPoints(landmarks?: Landmarks | null): GoniometerPoint[] {
  const entry = Object.values(landmarks || {}).find((item) => Array.isArray(item?.points) && item.points.length === 3);
  return (entry?.points || []) as GoniometerPoint[];
}

function MeasuredPhoto({ src, alt, points }: { src: string; alt: string; points: GoniometerPoint[] }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [media, setMedia] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const angle = points.length === 3 && media.width && media.height
    ? angleFromNormalized(points, media.width, media.height)
    : null;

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
    return () => observer.disconnect();
  }, [src]);

  return (
    <div ref={frameRef} className="relative overflow-hidden rounded-xl bg-gray-100">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        className="block w-full object-contain"
        onLoad={(event) => {
          setMedia({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          });
          const rect = frameRef.current?.getBoundingClientRect();
          if (rect) setFrame({ width: rect.width, height: rect.height });
        }}
      />
      {points.length === 3 ? (
        <GoniometerOverlay
          points={points}
          mediaWidth={media.width}
          mediaHeight={media.height}
          frameWidth={frame.width}
          frameHeight={frame.height}
          angle={angle}
        />
      ) : null}
    </div>
  );
}

export default function AssessmentComparisonEditor({
  title,
  hint,
  productId,
  scope,
  assessmentId,
  testId,
  clip,
  videos,
  beforeKey,
  afterKey,
  beforeLandmarks,
  afterLandmarks,
  beforeAngles,
  afterAngles,
  angleDef,
  onChanged,
  onError,
}: {
  title: string;
  hint: string;
  productId: string;
  scope: 'example' | 'comparison';
  assessmentId?: string;
  testId: string;
  clip?: 'alt';
  videos: { key: string; label: string }[];
  beforeKey?: string;
  afterKey?: string;
  beforeLandmarks?: Landmarks;
  afterLandmarks?: Landmarks;
  beforeAngles?: Record<string, number>;
  afterAngles?: Record<string, number>;
  angleDef?: AngleDef | null;
  onChanged: () => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [beforeSrc, setBeforeSrc] = useState('');
  const [afterSrc, setAfterSrc] = useState('');
  const [open, setOpen] = useState<'before' | 'after' | ''>('');
  const [picker, setPicker] = useState<'before' | 'after' | ''>('');
  const [busy, setBusy] = useState('');
  const beforeStored = storedExampleImage(beforeKey);
  const afterStored = storedExampleImage(afterKey);
  const beforeAngle = firstAngleValue(beforeAngles, beforeLandmarks);
  const afterAngle = firstAngleValue(afterAngles, afterLandmarks);

  useEffect(() => {
    let cancelled = false;
    const resolve = scope === 'example' ? resolveAdminExampleSrc : resolveAdminComparisonSrc;
    Promise.all([resolve(beforeStored), resolve(afterStored)]).then(([before, after]) => {
      if (cancelled) return;
      setBeforeSrc(before);
      setAfterSrc(after);
    }).catch(() => {
      if (!cancelled) onError('No se pudieron abrir las imágenes de comparación');
    });
    return () => {
      cancelled = true;
    };
  }, [beforeStored, afterStored, scope]);

  async function persistImage(side: 'before' | 'after', payload: { key?: string; clear?: boolean; source?: 'upload' | 'frame'; width?: number; height?: number; size?: number }) {
    const res = await fetch('/api/admin/physical-assessment', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scope === 'example'
        ? {
            productId,
            action: 'save-example-image',
            testId,
            side,
            clip,
            image: payload.key,
            clear: payload.clear === true,
          }
        : {
            productId,
            action: 'save-comparison-image',
            assessmentId,
            testId,
            side,
            key: payload.key,
            clear: payload.clear === true,
            source: payload.source,
            width: payload.width,
            height: payload.height,
            size: payload.size,
          }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'No se pudo guardar la imagen');
    await onChanged();
  }

  async function saveBlob(side: 'before' | 'after', blob: Blob, width: number, height: number, source: 'upload' | 'frame') {
    setBusy(side);
    try {
      const key = await uploadAssessmentJpeg({
        productId,
        scope,
        assessmentId,
        testId,
        side,
        blob,
      });
      await persistImage(side, { key, source, width, height, size: blob.size });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo guardar la imagen');
    } finally {
      setBusy('');
      setPicker('');
    }
  }

  async function onFile(side: 'before' | 'after', file?: File | null) {
    if (!file) return;
    setBusy(side);
    try {
      const jpeg = await jpegFromFile(file);
      await saveBlob(side, jpeg.blob, jpeg.width, jpeg.height, 'upload');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'No se pudo leer la imagen');
      setBusy('');
    }
  }

  async function saveMeasure(side: 'before' | 'after', payload: {
    angles: Record<string, number>;
    landmarks: Landmarks;
    angleSource: 'manual';
    imageWidth: number;
    imageHeight: number;
    angleId: string;
  }) {
    const res = await fetch('/api/admin/physical-assessment', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scope === 'example'
        ? {
            productId,
            action: 'save-example-measure',
            testId,
            side,
            clip,
            image: side === 'after' ? afterStored : beforeStored,
            ...payload,
          }
        : {
            productId,
            action: 'save-comparison-measure',
            assessmentId,
            testId,
            side,
            ...payload,
          }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      onError(json.error || 'No se pudo guardar la medición');
      return;
    }
    await onChanged();
  }

  function slot(side: 'before' | 'after') {
    const label = side === 'after' ? 'Después' : 'Antes';
    const src = side === 'after' ? afterSrc : beforeSrc;
    const stored = side === 'after' ? afterStored : beforeStored;
    const landmarks = side === 'after' ? afterLandmarks : beforeLandmarks;
    const angles = side === 'after' ? afterAngles : beforeAngles;
    return (
      <div className="space-y-2 rounded-xl border border-gray-200 p-3">
        <p className="text-sm font-medium text-gray-900">{label}</p>
        {src ? <MeasuredPhoto src={src} alt={`${title} ${label}`} points={firstPoints(landmarks)} /> : (
          <p className="text-sm text-gray-600">Todavía no hay imagen.</p>
        )}
        <label className="block text-sm text-gray-900">
          Subir fotografía
          <input
            className={`${fileField} mt-1`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={Boolean(busy)}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              onFile(side, file);
            }}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rounded-full border border-gray-900 px-3 py-2 text-sm text-gray-900" onClick={() => setPicker(side)}>
            Elegir fotograma
          </button>
          {stored ? (
            <button
              type="button"
              className="rounded-full border border-gray-900 px-3 py-2 text-sm text-gray-900"
              onClick={() => persistImage(side, { clear: true }).catch((err) => onError(err instanceof Error ? err.message : 'No se pudo quitar la imagen'))}
            >
              Eliminar
            </button>
          ) : null}
          {src && angleDef ? (
            <button type="button" className="rounded-full border border-gray-900 px-3 py-2 text-sm text-gray-900" onClick={() => setOpen(side)}>
              Medir
            </button>
          ) : null}
        </div>
        {picker === side ? (
          <AssessmentFramePicker
            videos={videos}
            onCancel={() => setPicker('')}
            onCapture={(frame) => saveBlob(side, frame.blob, frame.width, frame.height, 'frame')}
          />
        ) : null}
        {open === side && src && angleDef ? (
          <AssessmentGoniometer
            imageUrl={src}
            testId={testId}
            angleDef={angleDef}
            saved={angles || null}
            savedLandmarks={landmarks || null}
            onSave={(payload) => saveMeasure(side, payload)}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 p-3">
      <p className="text-sm font-medium text-gray-900">{title}</p>
      <p className="text-xs text-gray-600">{hint}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {slot('before')}
        {slot('after')}
      </div>
      {beforeAngle != null || afterAngle != null ? (
        <p className="text-sm text-gray-800">
          Antes: {beforeAngle != null ? `${beforeAngle}°` : 'sin medición'} · Después: {afterAngle != null ? `${afterAngle}°` : 'sin medición'}
          {beforeAngle != null && afterAngle != null ? ` · ${describeAngleDelta(beforeAngle, afterAngle)}` : ''}
        </p>
      ) : null}
    </div>
  );
}
