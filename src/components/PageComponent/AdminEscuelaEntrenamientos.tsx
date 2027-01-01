'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Cookies from 'js-cookie';
import { useRouter } from 'next/navigation';
import AdmimDashboardLayout from '../AdmimDashboardLayout';
import { useAuth } from '../../hooks/useAuth';
import { toast } from '../../hooks/useToast';
import {
  AdminButton,
  AdminPage,
  AdminPageHeader,
  adminFormFieldClass,
  adminFormFieldHeightClass,
  adminFormLabelClass,
} from '../admin';

const fieldClass = `${adminFormFieldHeightClass} text-gray-900 bg-white placeholder:text-gray-500`;
const areaClass = `${adminFormFieldClass} min-h-[4.5rem] py-2 text-gray-900 bg-white placeholder:text-gray-500`;

type Clase = {
  id: string;
  orden: number;
  codigo: string;
  categoria: string;
  titulo: string;
  descripcion: string;
  duracionMinutos: number;
  publicada: boolean;
  disponibleDesde: string | null;
  videoUrl: string;
  videoId: string;
  videoThumbnail: string;
  fuenteClaseId: string;
  fuenteProductoSlug: string;
  prueba: boolean;
};

type Periodo = {
  id: string;
  orden: number;
  titulo: string;
  semanaDesde: number;
  semanaHasta: number;
  publicado: boolean;
  disponibleDesde: string | null;
  clases: Clase[];
};

type Cohorte = {
  id: string;
  slug: string;
  nombre: string;
  empieza: string | null;
  activa: boolean;
};

type VideoOption = {
  id: string;
  nombre: string;
  duracionMinutos: number;
  videoId: string;
  videoUrl: string;
  videoThumbnail: string;
  fuenteProductoSlug: string;
};

function uid() {
  return crypto.randomUUID();
}

function toDateInput(value?: string | Date | null) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  if (
    date.getUTCHours() === 0 &&
    date.getUTCMinutes() === 0 &&
    date.getUTCSeconds() === 0 &&
    date.getUTCMilliseconds() === 0
  ) {
    return date.toISOString().slice(0, 10);
  }
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Montevideo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function emptyClase(orden: number): Clase {
  return {
    id: uid(),
    orden,
    codigo: '',
    categoria: '',
    titulo: '',
    descripcion: '',
    duracionMinutos: 0,
    publicada: false,
    disponibleDesde: null,
    videoUrl: '',
    videoId: '',
    videoThumbnail: '',
    fuenteClaseId: '',
    fuenteProductoSlug: '',
    prueba: false,
  };
}

export default function AdminEscuelaEntrenamientos() {
  const router = useRouter();
  const auth = useAuth();
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [cohortes, setCohortes] = useState<Cohorte[]>([]);
  const [videos, setVideos] = useState<VideoOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!Cookies.get('userToken')) {
      router.push('/iniciar-sesion');
      return;
    }
    if (!auth.user) {
      auth.fetchUser();
      return;
    }
    if (auth.user.rol !== 'Admin') {
      router.push('/iniciar-sesion');
    }
  }, [auth.user, router]);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/escuela-entrenamientos', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'No se pudo abrir el programa');
        return json;
      })
      .then((json) => {
        if (cancelled) return;
        setPeriodos(json.programa?.periodos || json.programa?.bloques || []);
        setCohortes(json.programa?.cohortes || []);
        setVideos(json.videos || []);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Error'))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function updatePeriodo(id: string, patch: Partial<Periodo>) {
    setPeriodos((current) => current.map((block) => (block.id === id ? { ...block, ...patch } : block)));
  }

  function updateClase(blockId: string, classId: string, patch: Partial<Clase>) {
    setPeriodos((current) =>
      current.map((block) =>
        block.id !== blockId
          ? block
          : {
              ...block,
              clases: block.clases.map((clase) => (clase.id === classId ? { ...clase, ...patch } : clase)),
            }
      )
    );
  }

  function moveClase(blockId: string, classId: string, direction: -1 | 1) {
    setPeriodos((current) =>
      current.map((block) => {
        if (block.id !== blockId) return block;
        const index = block.clases.findIndex((clase) => clase.id === classId);
        const next = index + direction;
        if (index < 0 || next < 0 || next >= block.clases.length) return block;
        const clases = [...block.clases];
        const [item] = clases.splice(index, 1);
        clases.splice(next, 0, item);
        return { ...block, clases: clases.map((clase, orden) => ({ ...clase, orden })) };
      })
    );
  }

  async function save() {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/escuela-entrenamientos', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programa: { periodos, cohortes } }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      setPeriodos(json.programa?.periodos || json.programa?.bloques || []);
      setCohortes(json.programa?.cohortes || []);
      toast.success('Programa guardado');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error');
    } finally {
      setSaving(false);
    }
  }

  if (!auth.user || auth.user.rol !== 'Admin') return null;

  return (
    <AdmimDashboardLayout>
      <AdminPage wide>
        <AdminPageHeader
          title="Entrenamientos de Escuela"
          description="Períodos de tres semanas, clases guiadas y cohortes. Los videos se reutilizan; no se mueven del producto original."
          actions={
            <>
              <Link href="/escuela/entrenar?preview=1" className="text-[13px] underline">
                Previsualizar alumno
              </Link>
              <AdminButton variant="primary" onClick={save} loading={saving} disabled={loading}>
                Guardar
              </AdminButton>
            </>
          }
        />

        {loading ? <p className="text-[13px] text-[var(--admin-muted)]">Cargando…</p> : null}

        <section className="mb-8 space-y-3">
          <h2 className="text-[15px] font-medium text-[var(--admin-fg)]">Cohortes</h2>
          {cohortes.map((cohort) => (
            <div key={cohort.id} className="grid gap-3 rounded-lg border border-[var(--admin-border)] p-4 md:grid-cols-4">
              <label>
                <span className={adminFormLabelClass}>Nombre</span>
                <input
                  className={fieldClass}
                  value={cohort.nombre}
                  onChange={(event) =>
                    setCohortes((current) =>
                      current.map((item) => (item.id === cohort.id ? { ...item, nombre: event.target.value } : item))
                    )
                  }
                />
              </label>
              <label>
                <span className={adminFormLabelClass}>Slug</span>
                <input
                  className={fieldClass}
                  value={cohort.slug}
                  onChange={(event) =>
                    setCohortes((current) =>
                      current.map((item) => (item.id === cohort.id ? { ...item, slug: event.target.value } : item))
                    )
                  }
                />
              </label>
              <label>
                <span className={adminFormLabelClass}>Inicio</span>
                <input
                  type="date"
                  className={fieldClass}
                  value={toDateInput(cohort.empieza)}
                  onChange={(event) =>
                    setCohortes((current) =>
                      current.map((item) =>
                        item.id === cohort.id ? { ...item, empieza: event.target.value || null } : item
                      )
                    )
                  }
                />
              </label>
              <label className="flex items-end gap-2 pb-1 text-[13px] text-[var(--admin-fg)]">
                <input
                  type="checkbox"
                  checked={cohort.activa}
                  onChange={(event) =>
                    setCohortes((current) =>
                      current.map((item) => (item.id === cohort.id ? { ...item, activa: event.target.checked } : item))
                    )
                  }
                />
                Activa
              </label>
            </div>
          ))}
          <AdminButton
            onClick={() =>
              setCohortes((current) => [
                ...current,
                { id: uid(), slug: '', nombre: '', empieza: null, activa: true },
              ])
            }
          >
            Agregar cohorte
          </AdminButton>
        </section>

        <section className="space-y-6">
          {periodos.map((block) => (
            <article key={block.id} className="space-y-4 rounded-lg border border-[var(--admin-border)] p-4">
              <div className="grid gap-3 md:grid-cols-4">
                <label className="md:col-span-2">
                  <span className={adminFormLabelClass}>Período</span>
                  <input
                    className={fieldClass}
                    value={block.titulo}
                    onChange={(event) => updatePeriodo(block.id, { titulo: event.target.value })}
                  />
                </label>
                <label>
                  <span className={adminFormLabelClass}>Semana desde</span>
                  <input
                    type="number"
                    className={fieldClass}
                    value={block.semanaDesde}
                    onChange={(event) => updatePeriodo(block.id, { semanaDesde: Number(event.target.value) })}
                  />
                </label>
                <label>
                  <span className={adminFormLabelClass}>Semana hasta</span>
                  <input
                    type="number"
                    className={fieldClass}
                    value={block.semanaHasta}
                    onChange={(event) => updatePeriodo(block.id, { semanaHasta: Number(event.target.value) })}
                  />
                </label>
                <label>
                  <span className={adminFormLabelClass}>Disponible desde</span>
                  <input
                    type="date"
                    className={fieldClass}
                    value={toDateInput(block.disponibleDesde)}
                    onChange={(event) => updatePeriodo(block.id, { disponibleDesde: event.target.value || null })}
                  />
                </label>
                <label className="flex items-end gap-2 pb-1 text-[13px] text-[var(--admin-fg)]">
                  <input
                    type="checkbox"
                    checked={block.publicado}
                    onChange={(event) => updatePeriodo(block.id, { publicado: event.target.checked })}
                  />
                  Publicado
                </label>
              </div>

              {block.clases.map((clase) => (
                <div key={clase.id} className="space-y-3 rounded-md border border-[var(--admin-border)] p-3">
                  <div className="grid gap-3 md:grid-cols-4">
                    <label>
                      <span className={adminFormLabelClass}>Código</span>
                      <input
                        className={fieldClass}
                        value={clase.codigo}
                        onChange={(event) => updateClase(block.id, clase.id, { codigo: event.target.value })}
                      />
                    </label>
                    <label>
                      <span className={adminFormLabelClass}>Categoría</span>
                      <select
                        className={`${fieldClass} [color-scheme:light]`}
                        value={clase.categoria || ''}
                        onChange={(event) => updateClase(block.id, clase.id, { categoria: event.target.value })}
                      >
                        <option value="">Elegir</option>
                        <option value="fuerza">Fuerza</option>
                        <option value="movilidad">Movilidad</option>
                        <option value="movimiento">Movimiento</option>
                      </select>
                    </label>
                    <label className="md:col-span-2">
                      <span className={adminFormLabelClass}>Nombre</span>
                      <input
                        className={fieldClass}
                        value={clase.titulo}
                        onChange={(event) => updateClase(block.id, clase.id, { titulo: event.target.value })}
                      />
                    </label>
                    <label>
                      <span className={adminFormLabelClass}>Duración (min)</span>
                      <input
                        type="number"
                        className={fieldClass}
                        value={clase.duracionMinutos}
                        onChange={(event) =>
                          updateClase(block.id, clase.id, { duracionMinutos: Number(event.target.value) })
                        }
                      />
                    </label>
                  </div>
                  <label>
                    <span className={adminFormLabelClass}>Descripción</span>
                    <textarea
                      className={areaClass}
                      value={clase.descripcion}
                      onChange={(event) => updateClase(block.id, clase.id, { descripcion: event.target.value })}
                    />
                  </label>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label>
                      <span className={adminFormLabelClass}>Reutilizar video existente</span>
                      <select
                        className={`${fieldClass} [color-scheme:light]`}
                        value={clase.fuenteClaseId}
                        onChange={(event) => {
                          const video = videos.find((item) => item.id === event.target.value);
                          if (!video) {
                            updateClase(block.id, clase.id, { fuenteClaseId: '' });
                            return;
                          }
                          updateClase(block.id, clase.id, {
                            fuenteClaseId: video.id,
                            fuenteProductoSlug: video.fuenteProductoSlug,
                            videoId: video.videoId,
                            videoUrl: video.videoUrl,
                            videoThumbnail: video.videoThumbnail,
                            duracionMinutos: clase.duracionMinutos || video.duracionMinutos,
                            titulo: clase.titulo || video.nombre,
                          });
                        }}
                      >
                        <option value="">Elegir una clase de Cuerpo Autónomo</option>
                        {videos.map((video) => (
                          <option key={video.id} value={video.id}>
                            {video.nombre} · {video.duracionMinutos} min
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <span className={adminFormLabelClass}>URL o ID de video</span>
                      <input
                        className={fieldClass}
                        value={clase.videoUrl || clase.videoId}
                        placeholder="https://vimeo.com/..."
                        onChange={(event) => {
                          const value = event.target.value;
                          const match = value.match(/vimeo\.com\/(\d+)/);
                          updateClase(block.id, clase.id, {
                            videoUrl: value,
                            videoId: match ? match[1] : value.replace(/\D/g, '') || clase.videoId,
                          });
                        }}
                      />
                    </label>
                    <label>
                      <span className={adminFormLabelClass}>Disponible desde</span>
                      <input
                        type="date"
                        className={fieldClass}
                        value={toDateInput(clase.disponibleDesde)}
                        onChange={(event) =>
                          updateClase(block.id, clase.id, { disponibleDesde: event.target.value || null })
                        }
                      />
                    </label>
                    <div className="flex flex-wrap items-end gap-3 pb-1 text-[13px] text-[var(--admin-fg)]">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={clase.publicada}
                          onChange={(event) => updateClase(block.id, clase.id, { publicada: event.target.checked })}
                        />
                        Publicada
                      </label>
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={clase.prueba}
                          onChange={(event) => updateClase(block.id, clase.id, { prueba: event.target.checked })}
                        />
                        Contenido de prueba
                      </label>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AdminButton size="sm" onClick={() => moveClase(block.id, clase.id, -1)}>
                      Subir
                    </AdminButton>
                    <AdminButton size="sm" onClick={() => moveClase(block.id, clase.id, 1)}>
                      Bajar
                    </AdminButton>
                    <AdminButton
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        updatePeriodo(block.id, { clases: block.clases.filter((item) => item.id !== clase.id) })
                      }
                    >
                      Quitar clase
                    </AdminButton>
                  </div>
                </div>
              ))}

              <AdminButton
                onClick={() => updatePeriodo(block.id, { clases: [...block.clases, emptyClase(block.clases.length)] })}
              >
                Agregar clase
              </AdminButton>
            </article>
          ))}
          <AdminButton
            onClick={() =>
              setPeriodos((current) => [
                ...current,
                {
                  id: uid(),
                  orden: current.length,
                  titulo: `Período ${current.length + 1}`,
                  semanaDesde: current.length * 3 + 1,
                  semanaHasta: current.length * 3 + 3,
                  publicado: false,
                  disponibleDesde: null,
                  clases: [],
                },
              ])
            }
          >
            Agregar período
          </AdminButton>
        </section>
      </AdminPage>
    </AdmimDashboardLayout>
  );
}
