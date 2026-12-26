/**
 * Arma el dashboard de /cuenta: pendientes de evaluación + programas activos.
 * Recorre todos los cursos con evaluación habilitada (hoy: Cuerpo Autónomo).
 */
import { MENTORSHIP_LANDING_CTA } from '../constants/mentorshipCta';
import CourseClass from '../models/courseClassModel.js';
import CourseClassProgress from '../models/courseClassProgressModel.js';
import PhysicalAssessmentNotice from '../models/physicalAssessmentNoticeModel.js';
import { hasActiveMentorship } from './mentorshipUser';
import {
  cursoClasePath,
  cursoContenidoPath,
  cursoEvaluacionPath,
  cursoLandingPath,
  cursoProgresoPath,
} from './cursoPaths';
import { escuelaOnlinePath } from './escuelaPaths';
import { formatSentenceCase, formatTitleCaseWords } from './formatDisplayTitle';
import {
  resolveCloudinaryOrHttpUrl,
  resolveCourseClassThumbnailUrl,
} from './resolveMediaImageUrl';
import {
  buildComparison,
  consentForProduct,
  hasActiveAccess,
  loadStudentState,
} from './physicalAssessment/store.mjs';
import UserProductStats from '../models/userProductStatsModel.js';
import {
  recomputeUserProductStats,
  serializeStats,
} from './activity/recordActivity';
import { getQuestsForUser } from './activity/quests';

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

function classThumb(cls: {
  videoThumbnail?: string | null;
  videoId?: string | null;
  videoUrl?: string | null;
}) {
  return resolveCourseClassThumbnailUrl({
    videoThumbnail: cls.videoThumbnail,
    videoId: cls.videoId,
    videoUrl: cls.videoUrl,
  });
}

const CLASS_THUMB_SELECT =
  'name videoThumbnail videoId videoUrl duration timelineIndex productId';

/** Home del alumno en /[slug]/inicio: continuar clase + llamado a mentoría. */
export async function buildCursoHomePayload(
  user: any,
  product: any,
  slug: string,
  opts?: { hasCourseAccess?: boolean }
) {
  const name = formatTitleCaseWords(product?.nombre || 'Curso');
  const productId = String(product._id);
  const hasCourseAccess = opts?.hasCourseAccess !== false;
  const activeMentorship = hasActiveMentorship(user);

  // Sin curso: invitación al programa. Con curso y sin mentoría: invitación a mentoría.
  const invite = !hasCourseAccess
    ? {
        kind: 'curso' as const,
        title: name,
        text: 'Un proceso de 12 semanas para practicar con dirección, a tu ritmo y con el grupo.',
        cta: slug === 'cuerpo-autonomo' ? 'Sumarme a Escuela online' : `Sumarme a ${name}`,
        href: slug === 'cuerpo-autonomo' ? escuelaOnlinePath() : cursoLandingPath(slug),
      }
    : activeMentorship
      ? null
      : {
          kind: 'mentoria' as const,
          title: 'Mentoría',
          text: 'Si querés un acompañamiento más cercano, podemos trabajar juntos 1 a 1.',
          cta: MENTORSHIP_LANDING_CTA.label,
          href: MENTORSHIP_LANDING_CTA.href,
        };

  let continueClass: {
    classId: string;
    name: string;
    programName: string;
    slug: string;
    href: string;
    thumbnail: string;
    durationMin: number | null;
    eyebrow: string;
  } | null = null;

  if (hasCourseAccess && user?._id) {
    try {
      const latest = await CourseClassProgress.findOne({
        userId: user._id,
        productId,
      })
        .sort({ updatedAt: -1 })
        .select('courseClassId productId updatedAt')
        .lean();

      if (latest?.courseClassId) {
        const courseClass = await CourseClass.findById(latest.courseClassId)
          .select(CLASS_THUMB_SELECT)
          .lean();
        if (courseClass) {
          const durationSec = Number(courseClass.duration || 0);
          continueClass = {
            classId: String(courseClass._id),
            name: formatSentenceCase(courseClass.name || 'Clase'),
            programName: name,
            slug,
            href: cursoClasePath(slug, String(courseClass._id), courseClass.timelineIndex),
            thumbnail: classThumb(courseClass),
            durationMin: durationSec > 0 ? Math.max(1, Math.round(durationSec / 60)) : null,
            eyebrow: 'Continuar',
          };
        }
      }
    } catch {
      continueClass = null;
    }
  }

  if (!continueClass && hasCourseAccess) {
    // Primera clase visible del programa como puerta de entrada.
    try {
      const firstClass = await CourseClass.findOne({
        productId: product._id,
        visibleInLibrary: { $ne: false },
      })
        .sort({ timelineIndex: 1, order: 1, createdAt: 1 })
        .select(CLASS_THUMB_SELECT)
        .lean();
      if (firstClass) {
        const durationSec = Number(firstClass.duration || 0);
        continueClass = {
          classId: String(firstClass._id),
          name: formatSentenceCase(firstClass.name || 'Clase'),
          programName: name,
          slug,
          href: cursoClasePath(slug, String(firstClass._id), firstClass.timelineIndex),
          thumbnail: classThumb(firstClass),
          durationMin: durationSec > 0 ? Math.max(1, Math.round(durationSec / 60)) : null,
          eyebrow: 'Tu primera clase',
        };
      } else {
        continueClass = {
          classId: '',
          name: 'Empezá a practicar',
          programName: name,
          slug,
          href: cursoContenidoPath(slug),
          thumbnail: '',
          durationMin: null,
          eyebrow: 'Práctica',
        };
      }
    } catch {
      continueClass = {
        classId: '',
        name: 'Empezá a practicar',
        programName: name,
        slug,
        href: cursoContenidoPath(slug),
        thumbnail: '',
        durationMin: null,
        eyebrow: 'Práctica',
      };
    }
  }

  if (!hasCourseAccess) {
    // Sin compra: primera clase visible como muestra (va a desbloquea/landing al practicar).
    try {
      const previewClass = await CourseClass.findOne({
        productId: product._id,
        visibleInLibrary: { $ne: false },
      })
        .sort({ timelineIndex: 1, order: 1, createdAt: 1 })
        .select(CLASS_THUMB_SELECT)
        .lean();
      if (previewClass) {
        const durationSec = Number(previewClass.duration || 0);
        continueClass = {
          classId: String(previewClass._id),
          name: formatSentenceCase(previewClass.name || 'Clase de muestra'),
          programName: name,
          slug,
          href: `${cursoLandingPath(slug)}/desbloquea/practica`,
          thumbnail: classThumb(previewClass),
          durationMin: durationSec > 0 ? Math.max(1, Math.round(durationSec / 60)) : null,
          eyebrow: 'Probá el programa',
        };
      }
    } catch {
      continueClass = null;
    }
  }

  let pending: any[] = [];
  if (hasCourseAccess) {
    try {
      const state = await loadStudentState(user, product);
      pending = pendingForProduct({ product, slug, name, state }).map(
        ({ urgency, ...rest }) => rest
      );
    } catch {
      pending = [];
    }
  }

  let activityStats = null;
  let quests = null;
  if (hasCourseAccess && user?._id) {
    try {
      const existing = await UserProductStats.findOne({
        userId: user._id,
        productId,
      }).lean();
      activityStats = existing
        ? serializeStats(existing)
        : await recomputeUserProductStats(user._id, productId);
    } catch {
      activityStats = null;
    }
    try {
      quests = await getQuestsForUser(user._id, productId);
    } catch {
      quests = null;
    }
  }

  const fechaPub = product?.cursoConfig?.fechaPublicacion
    ? String(product.cursoConfig.fechaPublicacion)
    : null;
  const nextGroupLabel =
    !hasCourseAccess && product?.cursoConfig?.planes?.cohorteUrgenciaTexto
      ? String(product.cursoConfig.planes.cohorteUrgenciaTexto).trim() || null
      : null;

  return {
    programName: name,
    hasCourseAccess,
    continueClass,
    invite,
    pending,
    nextGroupLabel,
    fechaPublicacion: fechaPub,
    activityStats,
    quests,
  };
}
