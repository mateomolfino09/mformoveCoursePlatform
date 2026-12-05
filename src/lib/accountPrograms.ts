/**
 * Arma el dashboard de /cuenta: pendientes de evaluación + programas activos.
 * Recorre todos los cursos con evaluación habilitada (hoy: Cuerpo Autónomo).
 */
import { cursoContenidoPath, cursoEvaluacionPath, cursoProgresoPath } from './cursoPaths';
import { formatTitleCaseWords } from './formatDisplayTitle';
import { resolveCloudinaryOrHttpUrl } from './resolveMediaImageUrl';
import PhysicalAssessmentNotice from '../models/physicalAssessmentNoticeModel.js';
import {
  buildComparison,
  consentForProduct,
  hasActiveAccess,
  loadStudentState,
} from './physicalAssessment/store.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;

export function formatAccountDate(value: Date | string | null | undefined) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Montevideo',
  });
}

export function programWeekFromInitial(
  completedAt: Date | string | null | undefined,
  week12AfterDays = 84,
  now = new Date()
) {
  if (!completedAt) {
    return { phase: 'need_initial' as const, week: 0, total: 12, progress: 0 };
  }
  const start = new Date(completedAt);
  if (Number.isNaN(start.getTime())) {
    return { phase: 'need_initial' as const, week: 0, total: 12, progress: 0 };
  }
  const days = Math.max(0, Math.floor((now.getTime() - start.getTime()) / DAY_MS));
  const span = Math.max(1, Number(week12AfterDays) || 84);
  if (days >= span) {
    return { phase: 'completed_initial' as const, week: 12, total: 12, progress: 100 };
  }
  const week = Math.min(12, Math.max(1, Math.floor(days / 7) + 1));
  return {
    phase: 'in_progress' as const,
    week,
    total: 12,
    progress: Math.min(100, Math.round((week / 12) * 100)),
  };
}

function meaningfulChanges(definition: any, before: any, after: any) {
  if (!before || !after || before.id === after.id) return [];
  return buildComparison(definition?.tests || [], before, after)
    .map((item: { name: string; change: string }) => {
      const change = String(item.change || '').trim();
      if (!change) return '';
      if (change === item.name) return '';
      if (change.startsWith(item.name)) return change;
      return `${item.name}: ${change}`;
    })
    .filter((change: string) => {
      if (!change) return false;
      return change.includes('→') || change.includes('+') || change.includes('de ') || change.includes('antes');
    })
    .slice(0, 3);
}

function firstPhotoKey(attempt: any): string | null {
  for (const result of attempt?.results || []) {
    const key = String(result?.photoKey || '').trim();
    if (key) return key;
  }
  return null;
}

function mateoNoteFromProduct(product: any) {
  const mensaje = String(product?.cursoConfig?.cuentaNota?.mensaje || '').trim();
  if (!mensaje) return null;
  const fotoPublicId =
    String(product?.cursoConfig?.cuentaNota?.fotoPublicId || '').trim() ||
    String(product?.cursoConfig?.fundador?.imagenPublicId || '').trim();
  return {
    mensaje,
    fotoUrl: fotoPublicId ? resolveCloudinaryOrHttpUrl(fotoPublicId) : '',
  };
}

function pendingForProduct({
  product,
  slug,
  name,
  state,
}: {
  product: any;
  slug: string;
  name: string;
  state: any;
}) {
  if (!state?.definition?.enabled) return [];
  const items: any[] = [];
  const week0Done = state.week0?.status === 'completed';
  const inProgress = (state.attempts || []).find((attempt: any) => attempt.status === 'in_progress');

  if (!week0Done) {
    const href = cursoEvaluacionPath(slug, 'week_0', 0);
    if (inProgress && inProgress.moment === 'week_0') {
      items.push({
        id: `${product._id}:continue:week_0`,
        urgency: 10,
        productId: String(product._id),
        productName: name,
        kind: 'continue',
        moment: 'week_0',
        sequence: 0,
        title: 'Seguí con tu evaluación inicial, te queda poco',
        cta: 'Continuar evaluación',
        href,
      });
    } else {
      items.push({
        id: `${product._id}:week_0`,
        urgency: 20,
        productId: String(product._id),
        productName: name,
        kind: 'start',
        moment: 'week_0',
        sequence: 0,
        title: 'Empezá por tu evaluación inicial, son 15 minutos',
        cta: 'Hacer evaluación',
        href,
      });
    }
    return items;
  }

  const current = state.current;
  if (!current) return items;
  const href = cursoEvaluacionPath(slug, current.moment, current.sequence || 0);
  const continuing = inProgress
    && inProgress.moment === current.moment
    && Number(inProgress.sequence || 0) === Number(current.sequence || 0);

  if (continuing) {
    items.push({
      id: `${product._id}:continue:${current.moment}:${current.sequence || 0}`,
      urgency: 10,
      productId: String(product._id),
      productName: name,
      kind: 'continue',
      moment: current.moment,
      sequence: current.sequence || 0,
      title: 'Tu evaluación quedó a medio hacer, retomala cuando puedas',
      cta: 'Continuar evaluación',
      href,
    });
    return items;
  }

  if (current.moment === 'week_12') {
    items.push({
      id: `${product._id}:week_12`,
      urgency: 30,
      productId: String(product._id),
      productName: name,
      kind: 'open',
      moment: 'week_12',
      sequence: 0,
      title: 'Ya podés hacer tu evaluación de la semana 12',
      cta: 'Hacer evaluación',
      href,
    });
  } else if (current.moment === 'follow_up') {
    items.push({
      id: `${product._id}:follow_up:${current.sequence || 1}`,
      urgency: 40,
      productId: String(product._id),
      productName: name,
      kind: 'open',
      moment: 'follow_up',
      sequence: current.sequence || 1,
      title: 'Ya podés hacer tu evaluación de seguimiento',
      cta: 'Hacer evaluación',
      href,
    });
  }
  return items;
}

function nextAssessmentCard(state: any, slug: string) {
  if (!state) return null;
  const week12Window = (state.windows || []).find((window: any) => window.moment === 'week_12');
  const week12Attempt = state.week12;
  const week0Done = state.week0?.status === 'completed';
  const inProgress = (state.attempts || []).find((attempt: any) => attempt.status === 'in_progress');

  if (!week0Done) {
    const continuing = inProgress && inProgress.moment === 'week_0';
    return {
      label: 'Evaluación inicial',
      status: continuing ? 'continue' : 'pending',
      text: continuing
        ? 'Seguí con tu evaluación inicial, te queda poco'
        : 'Empezá por tu evaluación inicial, son 15 minutos',
      href: cursoEvaluacionPath(slug, 'week_0', 0),
      cta: continuing ? 'Continuar evaluación' : 'Hacer evaluación',
    };
  }

  if (week12Attempt?.status === 'completed' && week12Attempt.completedAt) {
    return {
      label: 'Semana 12',
      status: 'completed',
      text: `La completaste el ${formatAccountDate(week12Attempt.completedAt)}`,
      href: null,
      cta: null,
    };
  }

  if (week12Window?.open) {
    return {
      label: 'Semana 12',
      status: 'available',
      text: 'Ya podés hacer tu evaluación de la semana 12',
      href: cursoEvaluacionPath(slug, 'week_12', 0),
      cta: 'Hacer evaluación',
    };
  }

  if (week12Window?.opensAt) {
    return {
      label: 'Semana 12',
      status: 'scheduled',
      text: `La de la semana 12 abre el ${formatAccountDate(week12Window.opensAt)}`,
      href: null,
      cta: null,
    };
  }

  return null;
}

function assessmentProgramCard({ product, entry, state, user, now }: any) {
  const slug = product?.cursoConfig?.slug || '';
  const name = formatTitleCaseWords(product?.nombre || 'Curso');
  const week0Done = state?.week0?.status === 'completed' ? state.week0 : null;
  const weekInfo = programWeekFromInitial(
    week0Done?.completedAt,
    state?.definition?.week12AfterDays || 84,
    now
  );
  const completed = (state?.attempts || [])
    .filter((attempt: any) => attempt.status === 'completed' && attempt.completedAt)
    .sort((a: any, b: any) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());
  const highlights = completed.length >= 2
    ? meaningfulChanges(state.definition, completed[0], completed[completed.length - 1])
    : [];

  const consent = consentForProduct(user, product._id);
  const canShowPhotos = Boolean(consent.privacyAcceptedAt) && !consent.declinedAt;
  const photoBeforeKey = canShowPhotos && completed.length >= 2 ? firstPhotoKey(completed[0]) : null;
  const photoAfterKey = canShowPhotos && completed.length >= 2
    ? firstPhotoKey(completed[completed.length - 1])
    : null;

  let statusLabel: string | null = null;
  if (weekInfo.phase === 'need_initial') {
    statusLabel = null;
  } else if (weekInfo.phase === 'in_progress') {
    statusLabel = `Semana ${weekInfo.week} de ${weekInfo.total}`;
  } else if (weekInfo.phase === 'completed_initial') {
    statusLabel = 'Completaste el ciclo de 12 semanas';
  }

  return {
    kind: 'course',
    productId: String(product._id),
    slug,
    name,
    isCuerpoAutonomo: slug === 'cuerpo-autonomo',
    fechaCompra: entry?.fechaCompra || null,
    status: entry?.status || 'active',
    expiresAt: entry?.expiresAt || null,
    week: weekInfo,
    statusLabel,
    nextAssessment: nextAssessmentCard(state, slug),
    highlights,
    photos:
      photoBeforeKey || photoAfterKey
        ? { beforeKey: photoBeforeKey, afterKey: photoAfterKey }
        : null,
    mateoNote: mateoNoteFromProduct(product),
    hrefContenido: slug ? cursoContenidoPath(slug) : null,
    hrefProgreso: slug ? cursoProgresoPath(slug) : null,
    assessmentEnabled: Boolean(state?.definition?.enabled),
  };
}

function simpleCourseCard(product: any, entry: any) {
  const slug = product?.cursoConfig?.slug || '';
  return {
    kind: 'course',
    productId: String(product._id),
    slug,
    name: formatTitleCaseWords(product?.nombre || 'Curso'),
    isCuerpoAutonomo: slug === 'cuerpo-autonomo',
    fechaCompra: entry?.fechaCompra || null,
    status: entry?.status || 'active',
    expiresAt: entry?.expiresAt || null,
    week: null,
    statusLabel: null,
    nextAssessment: null,
    highlights: [],
    photos: null,
    mateoNote: null,
    hrefContenido: slug ? cursoContenidoPath(slug) : null,
    hrefProgreso: null,
    assessmentEnabled: false,
  };
}

export async function buildAccountProgramsPayload(user: any, now = new Date()) {
  const pending: any[] = [];
  const programs: any[] = [];
  const entries = (user?.cursosAdquiridos || []).filter((entry: any) => {
    const id = entry?.productoId?._id || entry?.productoId;
    if (!id) return false;
    return hasActiveAccess(user, id, now);
  });

  for (const entry of entries) {
    const product = entry.productoId;
    if (!product || typeof product !== 'object' || !product._id) continue;
    if (product.tipo && product.tipo !== 'curso') continue;
    const slug = product?.cursoConfig?.slug || '';
    const name = formatTitleCaseWords(product?.nombre || 'Curso');
    let state = null;
    try {
      state = await loadStudentState(user, product, now);
    } catch {
      state = null;
    }

    if (state?.definition?.enabled) {
      if (state.week0?.status !== 'completed') {
        try {
          await PhysicalAssessmentNotice.updateOne(
            { userId: user._id, productId: product._id, moment: 'week_0', sequence: 0 },
            { $setOnInsert: { activatedAt: now, dismissedAt: null } },
            { upsert: true }
          );
          state = await loadStudentState(user, product, now);
        } catch {
          // seguir con el estado ya cargado
        }
      }
      pending.push(...pendingForProduct({ product, slug, name, state }));
      programs.push(assessmentProgramCard({ product, entry, state, user, now }));
    } else {
      programs.push(simpleCourseCard(product, entry));
    }
  }

  programs.sort((a, b) => {
    if (a.isCuerpoAutonomo && !b.isCuerpoAutonomo) return -1;
    if (!a.isCuerpoAutonomo && b.isCuerpoAutonomo) return 1;
    return String(a.name).localeCompare(String(b.name), 'es');
  });

  pending.sort((a, b) => a.urgency - b.urgency || String(a.title).localeCompare(String(b.title), 'es'));

  return {
    pending: pending.map(({ urgency, ...rest }) => rest),
    programs,
  };
}
