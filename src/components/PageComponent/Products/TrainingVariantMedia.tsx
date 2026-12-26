'use client';

import { useEffect, useState } from 'react';
import { adminFormLabelClass } from '../../admin/formClasses';

type Item = { key: string; kind: string; fileName: string; size: number };

function uploadPut(url: string, file: File, contentType: string, onProgress: (value: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    request.setRequestHeader('Content-Type', contentType);
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : reject(new Error('La carga no se completó')));
    request.onerror = () => reject(new Error('No se pudo subir el archivo'));
    request.send(file);
  });
}

function MediaSlot({
  label,
  kind,
  videoKey,
  onChange,
}: {
  label: string;
  kind: 'demo' | 'preview';
  videoKey: string;
  onChange: (key: string) => void;
}) {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [library, setLibrary] = useState<Item[] | null>(null);

  useEffect(() => {
    if (!videoKey) {
      setPreviewUrl('');
      return undefined;
    }
    let cancelled = false;
    fetch('/api/admin/training-media', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read', key: videoKey }),
    })
      .then(async (res) => (res.ok ? res.json().catch(() => null) : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.url) setPreviewUrl(data.url);
        else {
          setPreviewUrl('');
          setError('No se pudo reproducir el video.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewUrl('');
          setError('No se pudo reproducir el video.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [videoKey]);

  async function send(file: File) {
    setError('');
    setProgress(0);
    try {
      const signed = await fetch('/api/admin/training-media', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sign',
          kind,
          size: file.size,
          contentType: file.type || 'video/mp4',
          fileName: file.name,
        }),
      });
      const ticket = await signed.json();
      if (!signed.ok) throw new Error(ticket.error || 'No se pudo preparar la carga');
      await uploadPut(ticket.uploadUrl, file, ticket.contentType || 'video/mp4', setProgress);
      const confirmed = await fetch('/api/admin/training-media', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'confirm', key: ticket.key, kind, size: file.size, fileName: file.name }),
      });
      const saved = await confirmed.json();
      if (!confirmed.ok) throw new Error(saved.error || 'El archivo no quedó registrado');
      onChange(saved.key);
      setLibrary(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo subir el video');
    } finally {
      setProgress(null);
    }
  }

  async function openLibrary() {
    setError('');
    const res = await fetch(`/api/admin/training-media?kind=${kind}`, { credentials: 'include', cache: 'no-store' });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(json.error || 'No se pudo abrir la biblioteca');
      return;
    }
    setLibrary(Array.isArray(json.items) ? json.items : []);
  }

  return (
    <div className="space-y-2">
      <span className={adminFormLabelClass}>{label}</span>
      {previewUrl ? (
        <video
          src={previewUrl}
          controls
          muted={kind === 'preview'}
          loop={kind === 'preview'}
          playsInline
          className="aspect-video w-full max-w-xs rounded-lg bg-black"
          onError={() => {
            setPreviewUrl('');
            setError('No se pudo reproducir el video.');
          }}
        />
      ) : videoKey && !error ? (
        <p className="text-xs text-[var(--admin-muted)]">Video cargado</p>
      ) : null}
      {progress != null ? <p className="text-xs text-[var(--admin-fg)]">Subiendo {progress}%</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-full border border-[var(--admin-border)] px-3 py-1.5 text-xs text-[var(--admin-fg)]">
          {videoKey ? 'Reemplazar' : 'Subir MP4'}
          <input
            type="file"
            accept="video/mp4,.mp4"
            className="sr-only text-gray-900 bg-white"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) send(file);
            }}
          />
        </label>
        <button type="button" onClick={openLibrary} className="text-xs text-[var(--admin-fg)] underline">
          Usar uno ya subido
        </button>
        {videoKey ? (
          <button type="button" onClick={() => onChange('')} className="text-xs text-[var(--admin-muted)] underline">
            Quitar de esta variante
          </button>
        ) : null}
      </div>
      {library ? (
        <ul className="max-h-36 space-y-1 overflow-y-auto">
          {library.length === 0 ? <li className="text-xs text-[var(--admin-muted)]">Todavía no hay archivos de este tipo.</li> : null}
          {library.map((item) => (
            <li key={item.key}>
              <button type="button" onClick={() => { onChange(item.key); setLibrary(null); }} className="w-full truncate rounded px-2 py-1 text-left text-xs text-[var(--admin-fg)] hover:bg-[var(--admin-hover)]">
                {item.fileName || item.key}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? <p className="text-xs text-red-700">{error}</p> : null}
    </div>
  );
}

export default function TrainingVariantMedia({
  demoVideoKey,
  previewVideoKey,
  onChange,
}: {
  demoVideoKey: string;
  previewVideoKey: string;
  onChange: (patch: { demoVideoKey?: string; previewVideoKey?: string }) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <MediaSlot label="Video completo" kind="demo" videoKey={demoVideoKey} onChange={(key) => onChange({ demoVideoKey: key })} />
      <MediaSlot label="Preview de selección" kind="preview" videoKey={previewVideoKey} onChange={(key) => onChange({ previewVideoKey: key })} />
    </div>
  );
}
