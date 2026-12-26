import PhysicalAssessment from '../../models/physicalAssessmentModel.js';
import PhysicalAssessmentStudentMail from '../../models/physicalAssessmentStudentMailModel.js';
import PhysicalAssessmentWindow from '../../models/physicalAssessmentWindowModel.js';
import Users from '../../models/userModel';
import Product from '../../models/productModel';
import { EmailService, EmailType } from '../../services/email/emailService';
import { PROTOCOL_V2_ANGLES, PROTOCOL_V2_TESTS, normalizeTests } from './catalog.mjs';
import { describeResult } from './compare.mjs';
import { listWindows, momentLabel } from './schedule.mjs';
import { escuelaAssessmentSchedule } from '../escuelaAccessRules.mjs';
import { assessmentOwnerFilter, escuelaIdForAssessmentProduct } from './escuelaScope.mjs';
import { ensureDefinition, hasActiveAccess } from './store.mjs';
import { reviewStatusOf, studentSeesReviewedMeasurement } from './review.mjs';
import { isAssessmentTestEmail } from './devReset.mjs';

export type StudentAssessmentMailKind = 'completed' | 'reviewed';

type ResultRow = {
  testId?: string;
  couldNotDo?: boolean;
  reps?: number | null;
  variant?: string;
  seconds?: number | null;
  secondsLeft?: number | null;
  secondsRight?: number | null;
  degrees?: number | null;
  description?: string;
  photoKey?: string;
  photos?: { key?: string }[];
  videoKey?: string;
  angles?: Record<string, unknown> | null;
  optionsSnapshot?: { value: string; label: string }[];
  level?: string;
};

type TestDef = {
  id: string;
  name: string;
  block?: string;
  resultType?: string;
  options?: { value: string; label: string }[];
  angles?: { id: string; name: string; unit?: string }[];
};

const PRODUCTION_PROGRESS_URL = 'https://mateomove.com/escuela/progreso';

function firstName(name?: string) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

function greeting(name?: string) {
  const first = firstName(name);
  return first ? `Hola ${first}.` : 'Hola.';
}

function formatDate(value?: Date | string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** En desarrollo nunca sale un correo real. En producción hace falta activarlo a mano. */
export function studentAssessmentMailLive() {
  return (
    process.env.ESCUELA_ASSESSMENT_MAIL_SEND === 'true'
    && process.env.NODE_ENV === 'production'
    && process.env.VERCEL_ENV === 'production'
  );
}

/** Solo para probar en local el envío real de la cuenta TEST y de mformovers. Nunca corre en producción. */
export function studentAssessmentMailDevSend() {
  return (
    process.env.ESCUELA_ASSESSMENT_MAIL_DEV_SEND === 'true'
    && process.env.NODE_ENV !== 'production'
    && process.env.VERCEL_ENV !== 'production'
    && String(process.env.MONGODB_URI || '').includes('clustertest')
  );
}

function isLocalAssessmentMailAccount(email: string) {
  const value = String(email || '').trim().toLowerCase();
  return isAssessmentTestEmail(value) || value === 'mformovers@gmail.com';
}

function studentAssessmentMailShouldSend(email: string) {
  if (studentAssessmentMailLive()) return true;
  return studentAssessmentMailDevSend() && isLocalAssessmentMailAccount(email);
}

function studentAssessmentMailRecipient(email: string) {
  if (studentAssessmentMailDevSend() && isLocalAssessmentMailAccount(email)) {
    return String(process.env.ESCUELA_ASSESSMENT_MAIL_TEST_TO || 'mformovers@gmail.com').trim().toLowerCase();
  }
  return email;
}

function hasPhoto(result?: ResultRow | null) {
  return Boolean(result?.photoKey || (result?.photos || []).some((photo) => photo?.key));
}

function resultOf(results: ResultRow[] | undefined, testId: string) {
  return (results || []).find((item) => item.testId === testId) || null;
}

function angleDefs(test: TestDef) {
  if (Array.isArray(test.angles) && test.angles.length) return test.angles;
  return (PROTOCOL_V2_ANGLES as Record<string, { id: string; name: string; unit?: string }[]>)[test.id] || [];
}

function formatReviewedAngles(test: TestDef, result: ResultRow) {
  const angles = result.angles && typeof result.angles === 'object' ? result.angles : null;
  if (!angles) return '';
  return angleDefs(test)
    .map((angle) => {
      const raw = angles[angle.id];
      if (raw == null || raw === '') return '';
      if (angle.unit === 'boolean') {
        const yes = raw === true || raw === 1 || raw === '1' || raw === 'true';
        return `${angle.name}: ${yes ? 'sí' : 'no'}`;
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) return '';
      return `${angle.name}: ${Math.round(value)}°`;
    })
    .filter(Boolean)
    .join(' · ');
}

function numericText(test: TestDef, result: ResultRow) {
  if (test.resultType === 'photo_measure' || test.resultType === 'degrees') return '';
  const snapshot = Array.isArray(result.optionsSnapshot) && result.optionsSnapshot.length
    ? result.optionsSnapshot
    : test.options;
  return describeResult(test, { ...result, optionsSnapshot: snapshot });
}

export function assessmentNeedsMeasurementReview(assessment: { results?: ResultRow[]; status?: string; reviewStatus?: string }) {
  if (studentSeesReviewedMeasurement(assessment)) return false;
  return (assessment.results || []).some((result) => hasPhoto(result));
}

function evaluationTitle(moment: string, sequence = 0) {
  if (moment === 'week_12') return 'evaluación de la semana 12';
  if (moment === 'follow_up') return `seguimiento ${sequence || 1}`;
  return 'evaluación inicial';
}

function completedSubject(moment: string, sequence = 0) {
  if (moment === 'week_12') return 'Tu evaluación de la semana 12';
  if (moment === 'follow_up') return sequence > 1 ? `Tu seguimiento ${sequence}` : 'Tu seguimiento';
  return 'Ya está tu evaluación inicial';
}

function reviewedSubject(moment: string, sequence = 0) {
  if (moment === 'week_12') return 'Ya medí las fotos de la semana 12';
  if (moment === 'follow_up') return sequence > 1 ? `Ya medí las fotos del seguimiento ${sequence}` : 'Ya medí las fotos del seguimiento';
  return 'Ya medí tus fotos';
}

function optionLabel(test: TestDef, value?: string, snapshot?: { value: string; label: string }[]) {
  const options = Array.isArray(snapshot) && snapshot.length ? snapshot : test.options || [];
  return options.find((option) => option.value === value)?.label || '';
}

function optionShortLabel(test: TestDef, value?: string, snapshot?: { value: string; label: string }[]) {
  const options = Array.isArray(snapshot) && snapshot.length ? snapshot : test.options || [];
  const found = options.find((option) => option.value === value);
  return String((found as { shortLabel?: string; label?: string } | undefined)?.shortLabel || found?.label || '').toLowerCase();
}

function shortTestName(test: TestDef) {
  if (test.id === 'flexiones') return 'Flexiones';
  if (test.id === 'barra') return 'Barra';
  if (test.id === 'silla') return 'Silla';
  if (test.id === 'saltos') return 'Saltos';
  if (test.id === 'equilibrio') return 'Equilibrio';
  if (test.id === 'secuencia') return 'Secuencia';
  if (test.id === 'plegado') return 'Plegado';
  if (test.id === 'sentadilla') return 'Sentadilla';
  if (test.id === 'hombros') return 'Hombros';
  if (test.id === 'cadera') return 'Cadera';
  return test.name;
}

function currentResultLine(test: TestDef, result: ResultRow, reviewed: boolean) {
  if (!result || result.couldNotDo) return '';
  if (test.resultType === 'photo_measure') {
    if (!reviewed) return '';
    const angles = formatReviewedAngles(test, result);
    return angles ? `${shortTestName(test)}: ${angles}` : '';
  }
  if (test.resultType === 'variant_reps') {
    const variant = optionLabel(test, result.variant, result.optionsSnapshot);
    if (result.reps == null) return '';
    return variant ? `${shortTestName(test)}: ${result.reps}, ${variant.toLowerCase()}` : `${shortTestName(test)}: ${result.reps}`;
  }
  if (test.resultType === 'reps') {
    if (result.reps == null) return '';
    return `${shortTestName(test)}: ${result.reps} ${result.reps === 1 ? 'repetición' : 'repeticiones'}`;
  }
  if (test.resultType === 'seconds') return result.seconds == null ? '' : `${shortTestName(test)}: ${result.seconds} segundos`;
  if (test.resultType === 'seconds_bilateral') {
    if (result.secondsRight == null && result.secondsLeft == null) return '';
    const right = result.secondsRight == null ? '' : `${result.secondsRight} segundos con la derecha`;
    const left = result.secondsLeft == null ? '' : `${result.secondsLeft} con la izquierda`;
    return `${shortTestName(test)}: ${[right, left].filter(Boolean).join(' y ')}`;
  }
  if (test.resultType === 'descriptive') {
    return result.description ? `${shortTestName(test)}: ${result.description}` : '';
  }
  return numericText(test, result);
}

function comparisonForTest(
  test: TestDef,
  before: ResultRow | null,
  after: ResultRow | null,
  previousReviewed: boolean,
  currentReviewed: boolean
) {
  if (!before || !after || before.couldNotDo || after.couldNotDo) return { line: '', note: '' };
  if (test.resultType === 'variant_reps') {
    if (before.variant && after.variant && before.variant !== after.variant) {
      const from = optionShortLabel(test, before.variant, before.optionsSnapshot);
      const to = optionShortLabel(test, after.variant, after.optionsSnapshot);
      const now = after.reps == null ? '' : ` Esta vez hiciste ${after.reps}.`;
      return {
        line: '',
        note: `En ${shortTestName(test).toLowerCase()} pasaste de ${from} a ${to}. Son variantes distintas, así que no las comparo como un mismo número.${now}`,
      };
    }
    if (before.reps == null || after.reps == null) return { line: '', note: '' };
    const variant = optionLabel(test, after.variant || before.variant, after.optionsSnapshot || before.optionsSnapshot).toLowerCase();
    return {
      line: variant
        ? `${shortTestName(test)}, ${variant}: de ${before.reps} a ${after.reps}`
        : `${shortTestName(test)}: de ${before.reps} a ${after.reps}`,
      note: '',
    };
  }
  if (test.resultType === 'reps') {
    if (before.reps == null || after.reps == null) return { line: '', note: '' };
    return { line: `${shortTestName(test)}: de ${before.reps} a ${after.reps} repeticiones`, note: '' };
  }
  if (test.resultType === 'seconds') {
    if (before.seconds == null || after.seconds == null) return { line: '', note: '' };
    return { line: `${shortTestName(test)}: de ${before.seconds} a ${after.seconds} segundos`, note: '' };
  }
  if (test.resultType === 'seconds_bilateral') {
    const parts = [];
    if (before.secondsRight != null && after.secondsRight != null) {
      parts.push(`derecha de ${before.secondsRight} a ${after.secondsRight}`);
    }
    if (before.secondsLeft != null && after.secondsLeft != null) {
      parts.push(`izquierda de ${before.secondsLeft} a ${after.secondsLeft}`);
    }
    return { line: parts.length ? `${shortTestName(test)}: ${parts.join(', ')}` : '', note: '' };
  }
  if (test.resultType === 'photo_measure') {
    if (!previousReviewed || !currentReviewed) return { line: '', note: '' };
    const beforeAngles = before.angles && typeof before.angles === 'object' ? before.angles : {};
    const afterAngles = after.angles && typeof after.angles === 'object' ? after.angles : {};
    const parts = angleDefs(test)
      .filter((angle) => angle.unit !== 'boolean')
      .map((angle) => {
        const from = Number(beforeAngles[angle.id]);
        const to = Number(afterAngles[angle.id]);
        if (!Number.isFinite(from) || !Number.isFinite(to)) return '';
        return `${angle.name.toLowerCase()} de ${Math.round(from)}° a ${Math.round(to)}°`;
      })
      .filter(Boolean);
    return { line: parts.length ? `${shortTestName(test)}: ${parts.join(', ')}` : '', note: '' };
  }
  return { line: '', note: '' };
}

function nextDateCopy({
  next,
  formationStartsAt,
}: {
  next: { moment?: string; sequence?: number; opensAt?: Date | string | null } | null;
  formationStartsAt?: Date | string | null;
}) {
  if (!next?.opensAt) {
    return 'La fecha de la próxima evaluación todavía no está definida. Te aviso cuando la tenga.';
  }
  const when = formatDate(next.opensAt);
  if (next.moment === 'week_12') {
    return formationStartsAt
      ? `La de la semana 12 está prevista para el ${when}. Sale del inicio oficial de la formación.`
      : `La de la semana 12 está prevista para el ${when}.`;
  }
  if (next.moment === 'follow_up') {
    return `El próximo seguimiento está previsto para el ${when}.`;
  }
  const label = momentLabel(next.moment, next.sequence).toLowerCase();
  return `El próximo ${label} está previsto para el ${when}.`;
}

export function buildStudentAssessmentSummary(input: {
  name?: string;
  email: string;
  moment: string;
  sequence?: number;
  completedAt?: Date | string | null;
  reviewStatus?: string;
  results?: ResultRow[];
  previousResults?: ResultRow[];
  previousReviewStatus?: string;
  tests?: TestDef[];
  nextWindow?: { moment?: string; sequence?: number; opensAt?: Date | string | null } | null;
  formationStartsAt?: Date | string | null;
}) {
  const tests = normalizeTests(input.tests && input.tests.length ? input.tests : PROTOCOL_V2_TESTS) as TestDef[];
  const reviewed = studentSeesReviewedMeasurement({
    status: 'completed',
    reviewStatus: input.reviewStatus,
  });
  const previousReviewed = studentSeesReviewedMeasurement({
    status: 'completed',
    reviewStatus: input.previousReviewStatus,
  });
  const results = input.results || [];
  const previous = input.previousResults || [];
  const hasPrevious = previous.length > 0;
  const skipped = tests
    .filter((test) => {
      const result = resultOf(results, test.id);
      if (!result || result.couldNotDo) return true;
      if (test.resultType === 'photo_measure') return !hasPhoto(result) && !formatReviewedAngles(test, result);
      return !currentResultLine(test, result, true);
    })
    .map((test) => shortTestName(test).toLowerCase());
  const pendingReview = !reviewed && tests.some((test) => hasPhoto(resultOf(results, test.id)));
  const paragraphs = [greeting(input.name)];

  if (input.moment === 'week_12') {
    paragraphs.push('¡Qué bueno! Ya está la evaluación de la semana 12. 💪🏻');
    paragraphs.push('Ahora podemos comparar cómo te movías al principio y cómo te movés ahora. Además de los números, está bueno mirar qué fuiste aprendiendo en este tiempo.');
  } else if (input.moment === 'follow_up') {
    paragraphs.push('¡Una evaluación más completada! 👌🏻');
    paragraphs.push('Está bueno seguir tomando estas referencias cada tanto para ver cómo van cambiando tus capacidades.');
  } else {
    paragraphs.push('¡Qué bueno! Completaste la evaluación inicial. 🙌🏻');
    paragraphs.push('Ahora tenemos un punto de partida para observar cómo van cambiando tus capacidades durante la práctica.');
  }

  if (hasPrevious) {
    const lines: string[] = [];
    const notes: string[] = [];
    tests.forEach((test) => {
      const compared = comparisonForTest(
        test,
        resultOf(previous, test.id),
        resultOf(results, test.id),
        previousReviewed,
        reviewed
      );
      if (compared.line) lines.push(compared.line);
      if (compared.note) notes.push(compared.note);
    });
    if (lines.length) {
      paragraphs.push(`Esto es lo que se puede comparar con la vez anterior:\n${lines.join('\n')}`);
    } else {
      const currentLines = tests
        .filter((test) => test.resultType !== 'photo_measure')
        .map((test) => currentResultLine(test, resultOf(results, test.id) as ResultRow, reviewed))
        .filter(Boolean);
      if (currentLines.length) paragraphs.push(`Esta vez quedó así:\n${currentLines.join('\n')}`);
    }
    notes.forEach((note) => paragraphs.push(note));
  } else {
    const currentLines = tests
      .filter((test) => test.resultType !== 'photo_measure')
      .map((test) => currentResultLine(test, resultOf(results, test.id) as ResultRow, reviewed))
      .filter(Boolean);
    if (currentLines.length) paragraphs.push(`Esto es lo que quedó:\n${currentLines.join('\n')}`);
  }

  if (reviewed) {
    const angleLines = tests
      .filter((test) => test.resultType === 'photo_measure')
      .map((test) => {
        const result = resultOf(results, test.id);
        const angles = result ? formatReviewedAngles(test, result) : '';
        return angles ? `${shortTestName(test)}: ${angles}` : '';
      })
      .filter(Boolean);
    const mobilityAlreadyCompared = hasPrevious && previousReviewed && tests.some((test) => {
      if (test.resultType !== 'photo_measure') return false;
      return Boolean(comparisonForTest(
        test,
        resultOf(previous, test.id),
        resultOf(results, test.id),
        previousReviewed,
        reviewed
      ).line);
    });
    if (angleLines.length && !mobilityAlreadyCompared) {
      paragraphs.push(`Estuve revisando tus fotos y ya quedaron las mediciones de movilidad:\n${angleLines.join('\n')}`);
    }
  } else if (pendingReview) {
    paragraphs.push('Las fotos de movilidad todavía las tengo que medir. Cuando estén, te escribo.');
  }

  if (skipped.length) {
    const list = skipped.length === 1
      ? skipped[0]
      : `${skipped.slice(0, -1).join(', ')} y ${skipped[skipped.length - 1]}`;
    paragraphs.push(`${list.charAt(0).toUpperCase()}${list.slice(1)} ${skipped.length === 1 ? 'quedó' : 'quedaron'} sin hacer.`);
  }

  paragraphs.push(nextDateCopy({
    next: input.nextWindow || null,
    formationStartsAt: input.formationStartsAt,
  }));
  paragraphs.push('Si querés verlo con más detalle, está en Mi evolución:');
  paragraphs.push(PRODUCTION_PROGRESS_URL);
  paragraphs.push('Nos vemos en la práctica.');

  return {
    kind: 'completed' as const,
    email: input.email,
    name: input.name || '',
    subject: completedSubject(input.moment, input.sequence || 0),
    paragraphs,
    progresoUrl: PRODUCTION_PROGRESS_URL,
  };
}

export function buildStudentReviewedSummary(input: {
  name?: string;
  email: string;
  moment: string;
  sequence?: number;
  completedAt?: Date | string | null;
}) {
  return {
    kind: 'reviewed' as const,
    email: input.email,
    name: input.name || '',
    subject: reviewedSubject(input.moment, input.sequence || 0),
    paragraphs: [
      greeting(input.name),
      'Estuve revisando tus fotos y ya quedaron cargadas las mediciones de movilidad. 🙏🏻',
      `Las de tu ${evaluationTitle(input.moment, input.sequence || 0)} ya están en Mi evolución:`,
      PRODUCTION_PROGRESS_URL,
      'Nos vemos en la práctica.',
    ],
    progresoUrl: PRODUCTION_PROGRESS_URL,
  };
}

export function renderStudentAssessmentHtml(payload: ReturnType<typeof buildStudentAssessmentSummary> | ReturnType<typeof buildStudentReviewedSummary>) {
  const type = payload.kind === 'reviewed'
    ? EmailType.ASSESSMENT_MEASUREMENTS_READY
    : EmailType.ASSESSMENT_COMPLETED;
  return EmailService.renderTemplate(type, payload);
}

async function loadContext(assessmentId: unknown) {
  const assessment = await PhysicalAssessment.findById(assessmentId).lean();
  if (!assessment || assessment.status !== 'completed') return null;
  const user = await Users.findById(assessment.userId).select('_id name email rol cursosAdquiridos escuelasAdquiridas').lean();
  const product = await Product.findById(assessment.productId).select('_id nombre cursoConfig').lean();
  if (!user || !product) return null;
  return { assessment, user, product };
}

async function nextWindowFor(user: any, product: any, assessment: any) {
  const definition = await ensureDefinition(product);
  const escuelaId = await escuelaIdForAssessmentProduct(product);
  const owner = assessmentOwnerFilter(user._id, product._id, escuelaId) as Record<string, unknown>;
  const attempts = (await PhysicalAssessment.find(owner).lean()) as any[];
  const manuals = (await PhysicalAssessmentWindow.find(owner).lean()) as any[];
  const schedule = escuelaAssessmentSchedule(user);
  const windows = listWindows({
    attempts,
    week12AfterDays: definition?.week12AfterDays,
    followUpAfterDays: definition?.followUpAfterDays,
    manuals,
    hasAccess: hasActiveAccess(user, product._id),
    week0Activated: true,
    ...schedule,
  });
  const currentIndex = windows.findIndex((window) => (
    window.moment === assessment.moment && Number(window.sequence || 0) === Number(assessment.sequence || 0)
  ));
  const next = windows.slice(Math.max(0, currentIndex) + 1).find((window) => !window.completed) || null;
  return {
    next,
    formationStartsAt: schedule.formationStartsAt,
    tests: normalizeTests(definition?.tests || PROTOCOL_V2_TESTS),
    attempts,
  };
}

function attemptOrder(attempt: { moment?: string; sequence?: number }) {
  if (attempt.moment === 'week_0') return 0;
  if (attempt.moment === 'week_12') return 1;
  return 1 + Number(attempt.sequence || 1);
}

function previousCompleted(attempts: any[], assessment: { _id?: unknown; moment?: string; sequence?: number }) {
  const currentOrder = attemptOrder(assessment);
  return (attempts || [])
    .filter((item) => item.status === 'completed' && String(item._id) !== String(assessment._id) && attemptOrder(item) < currentOrder)
    .sort((left, right) => attemptOrder(right) - attemptOrder(left))[0] || null;
}

async function claimMail(input: {
  assessmentId: unknown;
  userId: unknown;
  productId: unknown;
  email: string;
  kind: StudentAssessmentMailKind;
  moment: string;
  sequence: number;
}) {
  try {
    const created = await PhysicalAssessmentStudentMail.create({
      ...input,
      status: 'pending',
    });
    return created;
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
    const existing = await PhysicalAssessmentStudentMail.findOne({
      assessmentId: input.assessmentId,
      kind: input.kind,
    });
    if (!existing) return null;
    if (existing.status === 'failed') return existing;
    if (existing.status === 'dry_run' && studentAssessmentMailShouldSend(input.email)) return existing;
    return null;
  }
}

async function deliver(mailId: unknown, payload: ReturnType<typeof buildStudentAssessmentSummary> | ReturnType<typeof buildStudentReviewedSummary>) {
  const html = renderStudentAssessmentHtml(payload);
  const subject = payload.subject;
  const now = new Date();

  if (!studentAssessmentMailShouldSend(payload.email)) {
    await PhysicalAssessmentStudentMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'dry_run',
          subject,
          html,
          error: '',
          sentAt: now,
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    console.info('[evaluacion alumno dry-run]', { to: payload.email, kind: payload.kind, subject });
    return { ok: true as const, status: 'dry_run' as const, html, subject, duplicate: false };
  }

  const to = studentAssessmentMailRecipient(payload.email);
  const sendSubject = studentAssessmentMailDevSend() ? `[PRUEBA] ${subject}` : subject;
  const sendPayload = { ...payload, email: to, subject: sendSubject };

  try {
    const send = payload.kind === 'reviewed'
      ? EmailService.getInstance().sendAssessmentMeasurementsReady(sendPayload)
      : EmailService.getInstance().sendAssessmentCompleted(sendPayload);
    const result = await send;
    if (!result.success) {
      await PhysicalAssessmentStudentMail.updateOne(
        { _id: mailId },
        {
          $set: {
            status: 'failed',
            subject: sendSubject,
            html,
            error: result.error || result.message || 'No se pudo enviar',
            lastAttemptAt: now,
          },
          $inc: { attempts: 1 },
        }
      );
      return { ok: false as const, status: 'failed' as const, html, subject, duplicate: false };
    }
    await PhysicalAssessmentStudentMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'sent',
          subject: sendSubject,
          html,
          error: '',
          sentAt: now,
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    return { ok: true as const, status: 'sent' as const, html, subject, duplicate: false };
  } catch (error) {
    await PhysicalAssessmentStudentMail.updateOne(
      { _id: mailId },
      {
        $set: {
          status: 'failed',
          subject,
          html,
          error: error instanceof Error ? error.message : 'No se pudo enviar',
          lastAttemptAt: now,
        },
        $inc: { attempts: 1 },
      }
    );
    return { ok: false as const, status: 'failed' as const, html, subject, duplicate: false };
  }
}

export async function notifyStudentAssessmentCompleted(assessmentId: unknown) {
  const context = await loadContext(assessmentId);
  if (!context) return { sent: false, skipped: true, duplicate: false };
  const email = String(context.user.email || '').trim().toLowerCase();
  if (!email) {
    return { sent: false, skipped: true, duplicate: false, missingEmail: true };
  }
  const mail = await claimMail({
    assessmentId: context.assessment._id,
    userId: context.user._id,
    productId: context.product._id,
    email,
    kind: 'completed',
    moment: context.assessment.moment,
    sequence: Number(context.assessment.sequence || 0),
  });
  if (!mail) return { sent: false, skipped: false, duplicate: true };
  const schedule = await nextWindowFor(context.user, context.product, context.assessment);
  const previous = previousCompleted(schedule.attempts, context.assessment);
  const payload = buildStudentAssessmentSummary({
    name: context.user.name,
    email,
    moment: context.assessment.moment,
    sequence: context.assessment.sequence,
    completedAt: context.assessment.completedAt,
    reviewStatus: reviewStatusOf(context.assessment),
    results: context.assessment.results,
    previousResults: previous?.results,
    previousReviewStatus: previous ? reviewStatusOf(previous) : undefined,
    tests: schedule.tests,
    nextWindow: schedule.next,
    formationStartsAt: schedule.formationStartsAt,
  });
  const delivered = await deliver(mail._id, payload);
  return { ...delivered, skipped: false };
}

export async function notifyStudentAssessmentReviewed(assessmentId: unknown) {
  const context = await loadContext(assessmentId);
  if (!context) return { sent: false, skipped: true, duplicate: false };
  if (reviewStatusOf(context.assessment) !== 'reviewed') {
    return { sent: false, skipped: true, duplicate: false };
  }
  const hadPhotos = (context.assessment.results || []).some((result: ResultRow) => hasPhoto(result));
  if (!hadPhotos) return { sent: false, skipped: true, duplicate: false };
  const email = String(context.user.email || '').trim().toLowerCase();
  if (!email) return { sent: false, skipped: true, duplicate: false, missingEmail: true };
  const mail = await claimMail({
    assessmentId: context.assessment._id,
    userId: context.user._id,
    productId: context.product._id,
    email,
    kind: 'reviewed',
    moment: context.assessment.moment,
    sequence: Number(context.assessment.sequence || 0),
  });
  if (!mail) return { sent: false, skipped: false, duplicate: true };
  const payload = buildStudentReviewedSummary({
    name: context.user.name,
    email,
    moment: context.assessment.moment,
    sequence: context.assessment.sequence,
    completedAt: context.assessment.completedAt,
  });
  const delivered = await deliver(mail._id, payload);
  return { ...delivered, skipped: false };
}

export async function latestStudentAssessmentMail(email: string, kind?: StudentAssessmentMailKind) {
  const query: Record<string, unknown> = { email: email.trim().toLowerCase() };
  if (kind) query.kind = kind;
  return PhysicalAssessmentStudentMail.findOne(query).sort({ createdAt: -1 }).lean();
}

const TEST_STUDENT_EMAIL = 'evaluacion.test@example.com';

function fixtureResults(scenario: string) {
  const photos = { photoKey: 'assessment/preview/foto.jpg' };
  const base = [
    { testId: 'plegado', ...photos, angles: { hip_flexion: 72 } },
    { testId: 'sentadilla', ...photos, angles: { knee_angle: 48, hip_angle: 62, heel_raised: 0 } },
    { testId: 'hombros', ...photos, angles: { shoulder_flexion: 171 } },
    { testId: 'cadera', photos: [
      { key: 'assessment/preview/cadera-1.jpg' },
      { key: 'assessment/preview/cadera-2.jpg' },
      { key: 'assessment/preview/cadera-3.jpg' },
      { key: 'assessment/preview/cadera-4.jpg' },
    ], angles: { hip_ir_left: 34, hip_er_left: 41, hip_ir_right: 32, hip_er_right: 39 } },
    { testId: 'flexiones', reps: 8, variant: 'rodillas', videoKey: 'assessment/preview/flexiones.mp4' },
    { testId: 'barra', seconds: 12, videoKey: 'assessment/preview/barra.mp4' },
    { testId: 'silla', reps: 14, videoKey: 'assessment/preview/silla.mp4' },
    { testId: 'saltos', reps: 18 },
    { testId: 'equilibrio', secondsLeft: 18, secondsRight: 20 },
    { testId: 'secuencia', description: 'Me sentí estable, con un poco de esfuerzo al cambiar de lado.', videoKey: 'assessment/preview/secuencia.mp4' },
  ];
  if (scenario === 'skipped') {
    return base.map((item) => (
      item.testId === 'saltos' || item.testId === 'cadera'
        ? { testId: item.testId, couldNotDo: true }
        : item
    ));
  }
  return base;
}

function fixtureLater(moment: string) {
  const photos = { photoKey: 'assessment/preview/foto.jpg' };
  if (moment === 'week_12') {
    return [
      { testId: 'plegado', ...photos, angles: { hip_flexion: 78 } },
      { testId: 'sentadilla', ...photos, angles: { knee_angle: 52, hip_angle: 66, heel_raised: 0 } },
      { testId: 'hombros', ...photos, angles: { shoulder_flexion: 176 } },
      { testId: 'cadera', photos: [
        { key: 'assessment/preview/cadera-1.jpg' },
        { key: 'assessment/preview/cadera-2.jpg' },
        { key: 'assessment/preview/cadera-3.jpg' },
        { key: 'assessment/preview/cadera-4.jpg' },
      ], angles: { hip_ir_left: 38, hip_er_left: 44, hip_ir_right: 35, hip_er_right: 42 } },
      { testId: 'flexiones', reps: 6, variant: 'completas', videoKey: 'assessment/preview/flexiones.mp4' },
      { testId: 'barra', seconds: 20, videoKey: 'assessment/preview/barra.mp4' },
      { testId: 'silla', reps: 16, videoKey: 'assessment/preview/silla.mp4' },
      { testId: 'saltos', reps: 22 },
      { testId: 'equilibrio', secondsLeft: 28, secondsRight: 30 },
      { testId: 'secuencia', description: 'Me sentí más estable al cambiar de lado.', videoKey: 'assessment/preview/secuencia.mp4' },
    ];
  }
  return [
    { testId: 'plegado', ...photos, angles: { hip_flexion: 80 } },
    { testId: 'sentadilla', ...photos, angles: { knee_angle: 54, hip_angle: 68, heel_raised: 0 } },
    { testId: 'hombros', ...photos, angles: { shoulder_flexion: 178 } },
    { testId: 'cadera', photos: [
      { key: 'assessment/preview/cadera-1.jpg' },
      { key: 'assessment/preview/cadera-2.jpg' },
      { key: 'assessment/preview/cadera-3.jpg' },
      { key: 'assessment/preview/cadera-4.jpg' },
    ], angles: { hip_ir_left: 40, hip_er_left: 46, hip_ir_right: 37, hip_er_right: 43 } },
    { testId: 'flexiones', reps: 8, variant: 'completas', videoKey: 'assessment/preview/flexiones.mp4' },
    { testId: 'barra', seconds: 24, videoKey: 'assessment/preview/barra.mp4' },
    { testId: 'silla', reps: 18, videoKey: 'assessment/preview/silla.mp4' },
    { testId: 'saltos', reps: 24 },
    { testId: 'equilibrio', secondsLeft: 32, secondsRight: 34 },
    { testId: 'secuencia', description: 'Pude sostener el ritmo de las tres vueltas.', videoKey: 'assessment/preview/secuencia.mp4' },
  ];
}

export async function previewStudentAssessmentMail(input: {
  kind?: StudentAssessmentMailKind;
  moment?: string;
  sequence?: number;
  scenario?: string;
  email?: string;
}) {
  const kind = input.kind === 'reviewed' ? 'reviewed' : 'completed';
  const moment = input.moment === 'week_12' || input.moment === 'follow_up' ? input.moment : 'week_0';
  const sequence = moment === 'follow_up' ? Number(input.sequence || 1) : 0;
  const scenario = input.scenario || (kind === 'reviewed' ? 'reviewed' : 'pending');
  const email = String(input.email || TEST_STUDENT_EMAIL).trim().toLowerCase();
  const user = await Users.findOne({ email }).select('_id name email rol cursosAdquiridos escuelasAdquiridas').lean();
  const product = await Product.findOne({ tipo: 'curso', 'cursoConfig.slug': 'cuerpo-autonomo' }).select('_id nombre cursoConfig').lean();
  const name = user?.name || 'Alumno evaluación TEST';
  const recipient = user?.email || email;
  const completedAt = moment === 'week_0'
    ? new Date('2026-12-24T15:00:00.000Z')
    : moment === 'week_12'
      ? new Date('2027-03-30T15:00:00.000Z')
      : new Date('2027-06-22T15:00:00.000Z');
  const reviewStatus = scenario === 'reviewed' || kind === 'reviewed' ? 'reviewed' : 'pending';
  const results = moment === 'week_0'
    ? fixtureResults(scenario === 'reviewed' ? 'full' : scenario)
    : fixtureLater(moment);
  const previousResults = moment === 'week_0'
    ? []
    : moment === 'week_12'
      ? fixtureResults('full')
      : fixtureLater('week_12');

  if (kind === 'reviewed') {
    const payload = buildStudentReviewedSummary({
      name,
      email: recipient,
      moment,
      sequence,
      completedAt,
    });
    return {
      from: 'Mateo Molfino <mateo@mateomove.com>',
      to: recipient,
      subject: payload.subject,
      html: renderStudentAssessmentHtml(payload),
      payload,
    };
  }

  let nextWindow = null;
  let formationStartsAt = user ? escuelaAssessmentSchedule(user).formationStartsAt : new Date('2027-01-05T03:00:00.000Z');
  if (user && product) {
    const definition = await ensureDefinition(product);
    const escuelaId = await escuelaIdForAssessmentProduct(product);
    const owner = assessmentOwnerFilter(user._id, product._id, escuelaId) as Record<string, unknown>;
    const stored = (await PhysicalAssessment.find(owner).lean()) as any[];
    const manuals = (await PhysicalAssessmentWindow.find(owner).lean()) as any[];
    const attempts = [
      ...stored.filter((item) => !(item.moment === moment && Number(item.sequence || 0) === sequence)),
      { moment, sequence, status: 'completed', completedAt },
    ];
    if (moment !== 'week_0' && !attempts.some((item) => item.moment === 'week_0' && item.status === 'completed')) {
      attempts.push({ moment: 'week_0', sequence: 0, status: 'completed', completedAt: new Date('2026-12-24T15:00:00.000Z') });
    }
    if (moment === 'follow_up' && !attempts.some((item) => item.moment === 'week_12' && item.status === 'completed')) {
      attempts.push({ moment: 'week_12', sequence: 0, status: 'completed', completedAt: new Date('2027-03-30T15:00:00.000Z') });
    }
    const windows = listWindows({
      attempts,
      week12AfterDays: definition?.week12AfterDays,
      followUpAfterDays: definition?.followUpAfterDays,
      manuals,
      hasAccess: hasActiveAccess(user, product._id),
      week0Activated: true,
      ...escuelaAssessmentSchedule(user),
    });
    const currentIndex = windows.findIndex((window) => window.moment === moment && Number(window.sequence || 0) === sequence);
    nextWindow = windows.slice(Math.max(0, currentIndex) + 1).find((window) => !window.completed) || null;
    formationStartsAt = escuelaAssessmentSchedule(user).formationStartsAt;
  } else {
    const attempts = [
      { moment: 'week_0', sequence: 0, status: 'completed', completedAt: new Date('2026-12-24T15:00:00.000Z') },
    ];
    if (moment !== 'week_0') attempts.push({ moment: 'week_12', sequence: 0, status: 'completed', completedAt: new Date('2027-03-30T15:00:00.000Z') });
    if (moment === 'follow_up') attempts.push({ moment: 'follow_up', sequence, status: 'completed', completedAt });
    const windows = listWindows({
      attempts,
      formationStartsAt,
      hasAccess: true,
      week0Activated: true,
    });
    const currentIndex = windows.findIndex((window) => window.moment === moment && Number(window.sequence || 0) === sequence);
    nextWindow = windows.slice(Math.max(0, currentIndex) + 1).find((window) => !window.completed) || null;
  }

  const payload = buildStudentAssessmentSummary({
    name,
    email: recipient,
    moment,
    sequence,
    completedAt,
    reviewStatus,
    results,
    previousResults,
    previousReviewStatus: previousResults.length ? 'reviewed' : undefined,
    nextWindow,
    formationStartsAt,
  });
  return {
    from: 'Mateo Molfino <mateo@mateomove.com>',
    to: recipient,
    subject: payload.subject,
    html: renderStudentAssessmentHtml(payload),
    payload,
  };
}
