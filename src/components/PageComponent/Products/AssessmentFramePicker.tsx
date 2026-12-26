'use client';

import { useEffect, useRef, useState } from 'react';
import { jpegFromVideo } from '../../../lib/physicalAssessment/comparisonImage';

const field = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';

export default function AssessmentFramePicker({
  videos,
  onCapture,
  onCancel,
}: {
  videos: { key: string; label: string }[];
  onCapture: (frame: { blob: Blob; width: number; height: number; size: number }) => Promise<void> | void;
  onCancel: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [selected, setSelected] = useState(videos[0]?.key || '');
  const [src, setSrc] = useState('');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selected) {
      setSrc('');
      return undefined;
    }
    let objectUrl = '';
    let cancelled = false;
    fetch(`/api/admin/physical-assessment/media?raw=1&key=${encodeURIComponent(selected)}`, {
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudo abrir el video');
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
        setError('');
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudo abrir el video');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selected]);

  async function capture() {
    const video = videoRef.current;
    if (!video) return;
    setBusy(true);
    setError('');
    try {
      video.pause();
      const frame = await jpegFromVideo(video);
      await onCapture(frame);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo capturar el fotograma');
    } finally {
      setBusy(false);
    }
  }

  if (!videos.length) {
    return (
      <div className="space-y-2 rounded-xl border border-gray-200 p-3">
        <p className="text-sm text-gray-800">No hay un video de evaluación disponible para capturar un fotograma.</p>
        <button type="button" className="text-sm text-gray-900 underline" onClick={onCancel}>Cerrar</button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-xl border border-gray-200 p-3">
      <p className="text-sm font-medium text-gray-900">Elegir fotograma</p>
      <label className="block text-sm text-gray-900">
        Video
        <select className={`${field} mt-1`} value={selected} onChange={(event) => setSelected(event.target.value)}>
          {videos.map((video) => (
            <option key={video.key} value={video.key}>{video.label}</option>
          ))}
        </select>
      </label>
      {src ? (
        <video
          ref={videoRef}
          src={src}
          controls
          playsInline
          className="max-h-72 w-full rounded-lg bg-black"
          onLoadedMetadata={(event) => {
            setDuration(event.currentTarget.duration || 0);
            setTime(event.currentTarget.currentTime || 0);
          }}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime || 0)}
        />
      ) : (
        <p className="text-sm text-gray-600">Cargando video…</p>
      )}
      <label className="block text-sm text-gray-900">
        Momento
        <input
          className={`${field} mt-1`}
          type="range"
          min={0}
          max={duration || 0}
          step={0.04}
          value={Math.min(time, duration || 0)}
          onChange={(event) => {
            const next = Number(event.target.value);
            setTime(next);
            if (videoRef.current) videoRef.current.currentTime = next;
          }}
        />
      </label>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-full bg-gray-900 px-3 py-2 text-sm text-white" disabled={busy || !src} onClick={capture}>
          Usar este fotograma
        </button>
        <button type="button" className="rounded-full border border-gray-900 px-3 py-2 text-sm text-gray-900" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </div>
  );
}
