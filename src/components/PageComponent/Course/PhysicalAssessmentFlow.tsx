'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import MainSideBar from '../../MainSidebar/MainSideBar';
import { cursoContenidoPath, cursoEvaluacionPath, cursoProgresoPath } from '../../../lib/cursoPaths';
import { saveRedirectUrl } from '../../../utils/redirectQueue';
import AssessmentClip from './AssessmentClip';
import AssessmentPoseExample from './AssessmentPoseExample';
import { assessmentExamplePair, assessmentUsesPhotoExamples, assessmentVideoClips } from '../../../lib/physicalAssessment/catalog.mjs';
import AssessmentPhotoCapture, { type AssessmentPhotoCaptureHandle } from './AssessmentPhotoCapture';
import AssessmentVideoCapture from './AssessmentVideoCapture';
import { AssessmentSavedVideo } from './AssessmentEvidencePlayer';
import AssessmentPhotoConsent from './AssessmentPhotoConsent';
import {
  hubBody,
  hubBodyMuted,
  hubEyebrow,
  hubPrimaryCta,
  hubSecondaryCta,
  hubSectionTitle,
} from './courseHubTypography';
import CursoAppShell, { CURSO_APP_NAV_WIDTH_CLASS } from './CursoAppShell';
import { capturePostHog } from '../../../lib/analytics/posthogClient';
import { PH } from '../../../lib/analytics/events';

type Option = { value: string; label: string };
type AngleDef = { id: string; name: string; points: string[]; unit: string };
type Test = {
  id: string;
  block?: string;
  name: string;
  instruction: string;
  resultType: 'level' | 'reps' | 'variant_reps' | 'seconds_bilateral' | 'seconds' | 'degrees' | 'photo_measure' | 'descriptive' | 'rubric';
  max: number;
  options: Option[];
  demoVideoKey: string;
  previewVideoKey: string;
  demoVideoKeyAlt?: string;
  previewVideoKeyAlt?: string;
  photoEnabled?: boolean;
  photoRequired?: boolean;
  photoSlots?: string[];
  videoEnabled?: boolean;
  videoRequired?: boolean;
  cameraGuide?: string;
  exampleImage?: string;
  exampleBeforeImage?: string;
  exampleAfterImage?: string;
  exampleBeforeImageAlt?: string;
  exampleAfterImageAlt?: string;
  exampleBeforeLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[] } | undefined>;
  exampleAfterLandmarks?: Record<string, { points?: { id: string; x: number; y: number }[] } | undefined>;
  rubric?: { id: string; name: string; max: number }[];
  angles?: AngleDef[];
};
type Question = {
  id: string;
  group: 'context' | 'perception' | 'reflection';
  prompt: string;
  inputType: 'short' | 'long' | 'scale';
  required: boolean;
  moments: string[];
};
type PhotoMeta = {
  orientation?: 'portrait' | 'landscape' | '';
  width?: number | null;
  height?: number | null;
  capturedAt?: string | Date | null;
  bodySide?: 'left' | 'right' | '';
  researchAllowed?: boolean;
  contentType?: string;
  size?: number | null;
};
type Result = {
  testId: string;
  level: string;
  reps: number | null;
  variant: string;
  secondsRight: number | null;
  secondsLeft: number | null;
  seconds?: number | null;
  degrees?: number | null;
  description?: string;
  rubric?: Record<string, number> | null;
  couldNotDo: boolean;
  note: string;
  photoKey?: string;
  photoMeta?: PhotoMeta;
  photos?: { slot: string; key: string; meta?: PhotoMeta }[];
  videoKey?: string;
  angles?: Record<string, number> | null;
  landmarks?: unknown;
  angleSource?: '' | 'auto' | 'manual';
  modelVersion?: string;
};
type Attempt = {
  moment: string;
  sequence: number;
  status: string;
  step: string;
  testIndex: number;
  answers?: { questionId: string; value: string }[];
  context?: { trainsNow?: string; goal?: string; discomfort?: string };
  perception?: Record<string, number | null>;
  reflection?: string;
  results: Result[];
};
type Payload = {
  enabled: boolean;
  definition: { introVideoKey: string; tests: Test[]; questions: Question[]; week12AfterDays: number };
  current: { moment: string; sequence: number; label: string; opensAt: string | null; manual?: boolean } | null;
  windows?: { moment: string; sequence: number; label: string; opensAt: string | null; open: boolean; completed: boolean; manual?: boolean }[];
  history?: { moment: string; sequence: number; label: string; completedAt: string | null; highlights?: string[] }[];
  previousPhotoSides?: Record<string, 'left' | 'right'>;
  notice?: { moment: string; sequence: number } | null;
  attempt: Attempt | null;
  photoConsent?: {
    privacyAcceptedAt: string | null;
    researchAcceptedAt: string | null;
    declinedAt: string | null;
  };
  schedule: { week12Open: boolean; week12OpensAt: string | null };
};

const inputClass =
  'w-full rounded-2xl border border-palette-stone/30 bg-white px-4 py-3.5 text-base text-gray-900 placeholder:text-gray-500 shadow-[0_10px_28px_-22px_rgba(20,20,17,0.35)] transition focus:border-palette-ink/40 focus:outline-none';

const BLOCKS = [
  { id: 'movilidad', label: 'Movilidad' },
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'capacidad', label: 'Capacidad de movimiento' },
];

const SLOT_LABELS: Record<string, string> = {
  perfil: 'Perfil',
  izquierda: 'Lado izquierdo',
  derecha: 'Lado derecho',
  interna_izquierda: 'Rotación interna izquierda',
  externa_izquierda: 'Rotación externa izquierda',
  interna_derecha: 'Rotación interna derecha',
  externa_derecha: 'Rotación externa derecha',
};

function blockLabel(block?: string) {
  return BLOCKS.find((item) => item.id === block)?.label || '';
}

function slotLabel(slot: string) {
  return SLOT_LABELS[slot] || slot.replaceAll('_', ' ');
}

const stepEase = [0.16, 1, 0.3, 1] as const;

function answerText(test: Test, saved?: Result) {
  if (!saved) return 'Sin respuesta';
  if (saved.couldNotDo) return saved.note ? `No la pude hacer. ${saved.note}` : 'No la pude hacer';
  if (test.resultType === 'level') return test.options.find((option) => option.value === saved.level)?.label || 'Sin respuesta';
  if (test.resultType === 'reps') return saved.reps == null ? 'Sin respuesta' : `${saved.reps} repeticiones`;
  if (test.resultType === 'variant_reps') {
    const variant = test.options.find((option) => option.value === saved.variant)?.label || '';
    const reps = saved.reps == null ? '' : `${saved.reps} repeticiones`;
    return [variant, reps].filter(Boolean).join(' · ') || 'Sin respuesta';
  }
  if (test.resultType === 'seconds') return saved.seconds == null ? 'Sin respuesta' : `${saved.seconds} s`;
  if (test.resultType === 'photo_measure' || test.resultType === 'degrees') {
    const photos = (saved.photos || []).filter((photo) => photo.key).length || (saved.photoKey ? 1 : 0);
    return photos ? `${photos} foto${photos === 1 ? '' : 's'}` : 'Sin respuesta';
  }
  if (test.resultType === 'descriptive' || test.resultType === 'rubric') {
    return saved.description || (saved.videoKey ? 'Video registrado' : 'Sin respuesta');
  }
  if (saved.secondsRight == null || saved.secondsLeft == null) return 'Sin respuesta';
  return `${saved.secondsRight} s derecha · ${saved.secondsLeft} s izquierda`;
}

const emptyResult = (testId: string): Result => ({
  testId,
  level: '',
  reps: null,
  variant: '',
  secondsRight: null,
  secondsLeft: null,
  seconds: null,
  degrees: null,
  description: '',
  rubric: null,
  couldNotDo: false,
  note: '',
  photoKey: '',
  photoMeta: {},
  photos: [],
  videoKey: '',
  angles: null,
  landmarks: null,
  angleSource: '',
  modelVersion: '',
});

function testAnswered(test: Test, saved?: Result) {
  if (!saved) return false;
  if (saved.couldNotDo) return Boolean(saved.note?.trim());
  const slots = test.photoSlots?.length ? test.photoSlots : test.photoRequired ? ['perfil'] : [];
  const photosOk = !test.photoRequired || slots.every((slot) => (saved.photos || []).some((photo) => photo.slot === slot && photo.key) || (slots.length === 1 && saved.photoKey));
  const videoOk = !test.videoRequired || Boolean(saved.videoKey);
  if (!photosOk || !videoOk) return false;
  if (test.resultType === 'level') return Boolean(saved.level);
  if (test.resultType === 'reps') return saved.reps != null;
  if (test.resultType === 'variant_reps') return Boolean(saved.variant) && saved.reps != null;
  if (test.resultType === 'seconds') return saved.seconds != null;
  if (test.resultType === 'photo_measure' || test.resultType === 'degrees') return photosOk;
  if (test.resultType === 'descriptive' || test.resultType === 'rubric') return Boolean(saved.description?.trim()) && videoOk;
  return saved.secondsRight != null && saved.secondsLeft != null;
}

function testAnswerError(test: Test, saved?: Result) {
  if (saved?.couldNotDo && !saved.note?.trim()) return `Contá por qué no pudiste hacer ${test.name}.`;
  if (testAnswered(test, saved)) return '';
  if (test.photoRequired) return `Sacá las fotos de ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.videoRequired) return `Subí el video de ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.resultType === 'level') return `Elegí un nivel en ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.resultType === 'reps') return `Anotá las repeticiones de ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.resultType === 'variant_reps') return `Completá la variante y las repeticiones de ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.resultType === 'seconds') return `Anotá los segundos de ${test.name}, o marcá que no la pudiste hacer.`;
  if (test.resultType === 'descriptive' || test.resultType === 'rubric') return `Describí cómo te fue en ${test.name}, o marcá que no la pudiste hacer.`;
  return `Anotá los segundos de ${test.name} en cada pierna, o marcá que no la pudiste hacer.`;
}

function firstOpenTest(tests: Test[], results: Result[]) {
  return tests.findIndex((test) => !testAnswered(test, results.find((item) => item.testId === test.id)));
}

function hydrateAnswers(attempt: Attempt | null): Record<string, string> {
  const answers: Record<string, string> = {};
  (attempt?.answers || []).forEach((answer) => {
    answers[answer.questionId] = answer.value;
  });
  if (!answers.trains && attempt?.context?.trainsNow) answers.trains = attempt.context.trainsNow;
  if (!answers.goal && attempt?.context?.goal) answers.goal = attempt.context.goal;
  if (!answers.discomfort && attempt?.context?.discomfort) answers.discomfort = attempt.context.discomfort;
  if (!answers.reflection && attempt?.reflection) answers.reflection = attempt.reflection;
  (['awareness', 'mobility', 'strength', 'autonomy'] as const).forEach((key) => {
    if (!answers[key] && attempt?.perception?.[key] != null) answers[key] = String(attempt.perception[key]);
  });
  return answers;
}

const evaluationLoads = new Map<string, Promise<Payload>>();

function loadEvaluation(slug: string) {
  const cached = evaluationLoads.get(slug);
  if (cached) return cached;
  const request = fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, { credentials: 'include', cache: 'no-store' })
    .then(async (res) => {
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const error = new Error(json.error || 'No se pudo abrir la evaluación') as Error & { status?: number };
        error.status = res.status;
        throw error;
      }
      return json as Payload;
    })
    .finally(() => {
      setTimeout(() => evaluationLoads.delete(slug), 1500);
    });
  evaluationLoads.set(slug, request);
  return request;
}

function formatLongDate(value: string | null | undefined) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
}

function stepTitle(step: string) {
  if (step === 'intro') return 'Preparación';
  if (step === 'context') return 'Antes de las pruebas';
  if (step === 'reflection') return 'Desde la última vez';
  if (step === 'perception') return 'Cómo te sentís';
  if (step === 'review') return 'Revisá y confirmá';
  if (step.startsWith('test:')) return 'Prueba';
  return '';
}

export default function PhysicalAssessmentFlow({ slug }: { slug: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [fullVideo, setFullVideo] = useState(false);
  const [videoClipIndex, setVideoClipIndex] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [results, setResults] = useState<Result[]>([]);
  const [direction, setDirection] = useState(1);
  const [photoConsent, setPhotoConsent] = useState<Payload['photoConsent']>(undefined);
  const [consentSaving, setConsentSaving] = useState(false);
  const [photoResume, setPhotoResume] = useState(false);
  const [resetAllowed, setResetAllowed] = useState(false);
  const [resetting, setResetting] = useState(false);
  const completedRef = useRef(false);
  const skipStepScroll = useRef(true);
  const resultsRef = useRef<Result[]>([]);
  const photoCapturesRef = useRef<Record<string, AssessmentPhotoCaptureHandle | null>>({});
  const pendingPhotoFilesRef = useRef<Record<string, File | null>>({});
  const stepMetaRef = useRef<{ step: string; testId: string | null; slug: string }>({
    step: 'intro',
    testId: null,
    slug,
  });

  const moment = data?.current?.moment || 'week_0';
  const questions = useMemo(
    () => (data?.definition.questions || []).filter((question) => question.moments.includes(moment)),
    [data?.definition.questions, moment]
  );
  const tests = data?.definition.tests || [];
  const steps = useMemo(() => {
    const list = ['intro'];
    if (questions.some((question) => question.group === 'context')) list.push('context');
    tests.forEach((_, index) => list.push(`test:${index}`));
    if (questions.some((question) => question.group === 'reflection')) list.push('reflection');
    if (questions.some((question) => question.group === 'perception')) list.push('perception');
    list.push('review');
    return list;
  }, [questions, tests]);

  useEffect(() => {
    let cancelled = false;
    loadEvaluation(slug)
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setPhotoConsent(json.photoConsent);
          if (json.current) {
            capturePostHog(PH.assessmentStarted, {
              slug,
              moment: json.current.moment,
            });
          }
        }
      })
      .catch((err) => {
        if (err?.status === 401 && typeof window !== 'undefined') {
          const next = window.location.pathname + window.location.search;
          saveRedirectUrl(next);
          router.push(`/iniciar-sesion?callbackUrl=${encodeURIComponent(next)}`);
        }
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      });
    return () => {
      cancelled = true;
    };
  }, [slug, router]);

  useEffect(() => {
    const stepName = steps[cursor] || 'intro';
    stepMetaRef.current = {
      step: stepName,
      testId: stepName.startsWith('test:')
        ? tests[Number(stepName.split(':')[1])]?.id || null
        : null,
      slug,
    };
  }, [steps, cursor, tests, slug]);

  function scrollAssessmentTop() {
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  useEffect(() => {
    if (skipStepScroll.current) {
      skipStepScroll.current = false;
      return undefined;
    }
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [cursor]);

  useEffect(() => {
    if (!error) return undefined;
    const frame = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [error]);

  useEffect(() => {
    return () => {
      if (completedRef.current) return;
      const meta = stepMetaRef.current;
      capturePostHog(PH.assessmentAbandoned, {
        slug: meta.slug,
        lastStep: meta.step,
        testId: meta.testId,
      });
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/dev/reset-assessment', { credentials: 'include', cache: 'no-store' })
      .then(async (res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) setResetAllowed(Boolean(json?.allowed));
      })
      .catch(() => {
        if (!cancelled) setResetAllowed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const attempt = data?.attempt;
    if (!attempt || attempt.status === 'completed') return;
    setAnswers(hydrateAnswers(attempt));
    const hydrated = tests.map((test) => attempt.results.find((result) => result.testId === test.id) || emptyResult(test.id));
    resultsRef.current = hydrated;
    setResults(hydrated);
    const saved = steps.indexOf(attempt.step === 'test' ? `test:${attempt.testIndex || 0}` : attempt.step);
    const savedStep = saved >= 0 ? steps[saved] : 'intro';
    const missing = firstOpenTest(tests, hydrated);
    const savedTestIndex = savedStep.startsWith('test:') ? Number(savedStep.split(':')[1]) : -1;
    const skippedAhead =
      missing >= 0 &&
      (savedStep === 'reflection' ||
        savedStep === 'perception' ||
        savedStep === 'review' ||
        (savedTestIndex >= 0 && savedTestIndex > missing));
    if (skippedAhead) {
      const target = steps.indexOf(`test:${missing}`);
      setCursor(target >= 0 ? target : 0);
      return;
    }
    setCursor(saved >= 0 ? saved : 0);
  }, [data?.attempt, steps, tests]);

  async function persist(action: 'save' | 'complete', nextCursor = cursor) {
    if (!data?.current) return false;
    const step = steps[nextCursor] || 'intro';
    const testIndex = step.startsWith('test:') ? Number(step.split(':')[1]) : 0;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          moment: data.current.moment,
          sequence: data.current.sequence,
          step: step.startsWith('test:') ? 'test' : step,
          testIndex,
          answers,
          results: resultsRef.current,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
      if (action === 'save') {
        capturePostHog(PH.assessmentStepCompleted, {
          slug,
          step: step.startsWith('test:') ? 'test' : step,
          testId: step.startsWith('test:')
            ? tests[testIndex]?.id || null
            : null,
        });
      }
      if (action === 'complete') {
        completedRef.current = true;
        capturePostHog(PH.assessmentCompleted, { slug });
        router.push(cursoProgresoPath(slug));
      }
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
      return false;
    } finally {
      setSaving(false);
    }
  }

  function goTo(next: number) {
    setDirection(next > cursor ? 1 : -1);
    setFullVideo(false);
    setVideoClipIndex(0);
    setCursor(next);
  }

  function updateResult(testId: string, patch: Partial<Result>) {
    const current = resultsRef.current.length ? resultsRef.current : results;
    const next = current.map((result) => (result.testId === testId ? { ...result, ...patch } : result));
    resultsRef.current = next;
    setResults(next);
  }

  function photosForTest(testId: string) {
    return resultsRef.current.find((item) => item.testId === testId)?.photos || [];
  }

  function savePhotoForSlot(testId: string, slot: string, photoKey: string, photoMeta: PhotoMeta) {
    const photos = [...photosForTest(testId).filter((photo) => photo.slot !== slot), { slot, key: photoKey, meta: photoMeta }];
    updateResult(testId, { photoKey, photoMeta, photos });
  }

  function clearPhotoForSlot(testId: string, slot: string) {
    const photos = photosForTest(testId).filter((photo) => photo.slot !== slot);
    updateResult(testId, { photoKey: photos[0]?.key || '', photoMeta: photos[0]?.meta || {}, photos });
  }

  function pendingPhotoKey(testId: string, slot: string) {
    return `${testId}:${slot}`;
  }

  function slotHasPendingPhoto(testId: string, slot: string) {
    const key = pendingPhotoKey(testId, slot);
    return Boolean(pendingPhotoFilesRef.current[key] || photoCapturesRef.current[key]?.hasPending());
  }

  async function confirmPendingPhotos(currentTest: Test) {
    const current = resultsRef.current.find((item) => item.testId === currentTest.id);
    if (current?.couldNotDo) return true;
    const slots = currentTest.photoSlots?.length ? currentTest.photoSlots : currentTest.photoEnabled ? ['perfil'] : [];
    const pendingSlots = slots.filter((slot) => slotHasPendingPhoto(currentTest.id, slot));
    const uploadPending = async (slotsToUpload: string[]) => {
      for (const slot of slotsToUpload) {
        const key = pendingPhotoKey(currentTest.id, slot);
        const capture = photoCapturesRef.current[key];
        const file = pendingPhotoFilesRef.current[key] || null;
        if (!capture && !file) continue;
        if (!capture?.hasPending() && !file) continue;
        setSaving(true);
        const ok = capture ? await capture.confirmPending(file) : false;
        if (!ok) return false;
      }
      return true;
    };
    if (!(await uploadPending(pendingSlots))) {
      setSaving(false);
      return false;
    }
    const stillPending = slots.filter((slot) => slotHasPendingPhoto(currentTest.id, slot));
    if (stillPending.length) {
      if (!(await uploadPending(stillPending))) {
        setSaving(false);
        return false;
      }
    }
    if (slots.some((slot) => slotHasPendingPhoto(currentTest.id, slot))) {
      setSaving(false);
      setError('No se pudieron subir todas las fotos. Probá de nuevo.');
      return false;
    }
    return true;
  }

  const step = steps[cursor] || 'intro';
  const test = step.startsWith('test:') ? tests[Number(step.split(':')[1])] : null;
  const result = test ? results.find((item) => item.testId === test.id) || emptyResult(test.id) : null;
  const requested = search?.get('moment');
  const requestedSequence = requested === 'follow_up' ? search?.get('sequence') || '1' : '0';
  const requestedHistory = (data?.history || []).find((item) => item.moment === requested && String(item.sequence || 0) === requestedSequence);
  const requestedWindow = (data?.windows || []).find((item) => item.moment === requested && String(item.sequence || 0) === requestedSequence);
  const requestedMatches = !requested || Boolean(data?.current && data.current.moment === requested && String(data.current.sequence || 0) === requestedSequence);
  const groupQuestions = (group: Question['group']) => questions.filter((question) => question.group === group);
  const progress = steps.length ? ((cursor + 1) / steps.length) * 100 : 0;
  const active = Boolean(data?.enabled && data.current && requestedMatches);
  const answeredCount = tests.filter((item) => testAnswered(item, results.find((entry) => entry.testId === item.id))).length;
  const currentBlock = test?.block || '';
  const blockTests = currentBlock ? tests.filter((item) => item.block === currentBlock) : [];
  const blockIndex = currentBlock ? BLOCKS.findIndex((item) => item.id === currentBlock) : -1;
  const testInBlock = test && blockTests.length ? blockTests.findIndex((item) => item.id === test.id) + 1 : 0;

  useEffect(() => {
    if (!data?.enabled || !requested || requestedMatches) return;
    if (requestedHistory) return;
    if (data.current) router.replace(cursoEvaluacionPath(slug));
  }, [data, requested, requestedMatches, requestedHistory, router, slug]);

  return (
    <MainSideBar where="membership" flowLayout>
      <CursoAppShell slug={slug} hideMobileDock={active} theme="dark">
      <div className="min-h-screen bg-palette-ink pb-32 pt-20 font-montserrat text-palette-cream">
        <div className="mx-auto w-full max-w-3xl px-3 sm:px-4 md:px-5">
          <div className="flex items-center gap-4 text-[13px]">
            <Link href={cursoContenidoPath(slug)} className="text-palette-cream/60 transition hover:text-palette-cream">
              {slug === 'cuerpo-autonomo' ? 'Formación' : 'Programa'}
            </Link>
            <span className="text-palette-cream/30" aria-hidden>
              /
            </span>
            <Link href={cursoProgresoPath(slug)} className="text-palette-cream/60 transition hover:text-palette-cream">
              {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}
            </Link>
          </div>

          {error ? (
            <p className="mt-4 rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</p>
          ) : null}

          {!data ? (
            <div className="mt-10 animate-pulse space-y-4 motion-reduce:animate-none" aria-hidden>
              <div className="h-3 w-28 rounded-full bg-white/10" />
              <div className="h-8 w-2/3 rounded-full bg-white/10" />
              <div className="aspect-video rounded-[1.35rem] bg-white/5" />
            </div>
          ) : null}

          {data && !data.enabled ? (
            <p className={`mt-8 ${hubBody}`}>Esta evaluación todavía no está disponible.</p>
          ) : null}

          {data?.enabled && requested && requestedHistory && !requestedMatches ? (
            <div className="mt-8 space-y-4">
              <h1 className={hubSectionTitle}>Esta evaluación ya la hiciste el {formatLongDate(requestedHistory.completedAt)}</h1>
              {requestedHistory.highlights?.length ? (
                <ul className="space-y-2">
                  {requestedHistory.highlights.map((line) => (
                    <li key={line} className={`rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 ${hubBody}`}>
                      {line}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={hubBodyMuted}>
                  La hiciste y quedó guardada en {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}.
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Link href={cursoProgresoPath(slug)} className={hubSecondaryCta}>
                  Ver en {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}
                </Link>
                {data.current ? (
                  <Link href={cursoEvaluacionPath(slug)} className={hubPrimaryCta}>
                    Hacer {data.current.label}
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}

          {data?.enabled && requested && !requestedHistory && requestedWindow && !requestedWindow.open && !data.current ? (
            <div className="mt-8 space-y-3">
              <h1 className={hubSectionTitle}>Se habilita el {formatLongDate(requestedWindow.opensAt)}</h1>
              <p className={hubBodyMuted}>
                Cuando se habilite, la vas a ver en {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}.
              </p>
            </div>
          ) : null}

          {data?.enabled && !requested && !data.current ? (
            <div className="mt-8 space-y-3">
              <h1 className={hubSectionTitle}>Todavía no hay una evaluación abierta</h1>
              <p className={hubBodyMuted}>
                {data.schedule.week12OpensAt && !data.schedule.week12Open
                  ? `La siguiente se habilita el ${formatLongDate(data.schedule.week12OpensAt)}.`
                  : `Cuando se habilite, la vas a ver en ${slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}.`}
              </p>
            </div>
          ) : null}

          {data?.enabled && requested && !requestedMatches && !requestedHistory && !data.current && !(requestedWindow && !requestedWindow.open) ? (
            <div className="mt-8 space-y-3">
              <h1 className={hubSectionTitle}>Todavía no hay una evaluación abierta</h1>
              <p className={hubBodyMuted}>
                Cuando se habilite, la vas a ver en {slug === 'cuerpo-autonomo' ? 'Mi evolución' : 'Mi progreso'}.
              </p>
            </div>
          ) : null}

          {active ? (
            <section className="mt-6">
              <div className="mb-6">
                <div className="flex items-end justify-between gap-3">
                  <p className={hubEyebrow}>{data?.current?.label}</p>
                  <p className="font-montserrat text-[12px] tabular-nums text-palette-cream/55">
                    {answeredCount} de {tests.length}
                  </p>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    className="h-full rounded-full bg-palette-sage-cream"
                    initial={false}
                    animate={{ width: `${tests.length ? (answeredCount / tests.length) * 100 : progress}%` }}
                    transition={{ duration: 0.35, ease: stepEase }}
                  />
                </div>
              </div>

              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={step}
                  custom={direction}
                  initial={{ opacity: 0, x: direction * 18 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: direction * -14 }}
                  transition={{ duration: 0.32, ease: stepEase }}
                  className="space-y-5"
                >
                  {step === 'intro' ? (
                    <div className="space-y-5">
                      <div>
                        <p className={hubEyebrow}>{stepTitle(step)}</p>
                        <h1 className={`mt-2 ${hubSectionTitle}`}>{data?.current?.label}</h1>
                        <p className={`mt-4 ${hubBody}`}>
                          No es un examen ni un diagnóstico. Son diez pruebas en casa. Si alguna genera dolor, la frenás, marcás que no la pudiste hacer y contás por qué.
                        </p>
                      </div>
                      {data?.definition.introVideoKey ? (
                        <AssessmentClip slug={slug} videoKey={data.definition.introVideoKey} mode="full" />
                      ) : null}
                      <p className={hubBody}>
                        Vas a sacar fotos y grabar dos videos. Tené el celular a mano para apoyarlo, o a alguien que te ayude.
                      </p>
                      <div className="space-y-3">
                        {BLOCKS.map((block) => {
                          const items = tests.filter((item) => item.block === block.id);
                          if (!items.length) return null;
                          return (
                            <div key={block.id} className="rounded-[1.35rem] border border-white/10 bg-white/[0.04] p-4">
                              <p className="text-[15px] font-semibold tracking-tight text-palette-cream">{block.label}</p>
                              <p className="mt-1 text-[13px] text-palette-cream/70">{items.length} pruebas</p>
                              <ul className="mt-2 space-y-1 text-[14px] text-palette-cream/85">
                                {items.map((item) => (
                                  <li key={item.id}>{item.name}</li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                      {resetAllowed ? (
                        <button
                          type="button"
                          disabled={resetting}
                          className="text-[13px] text-palette-cream/80 underline underline-offset-4 disabled:opacity-50"
                          onClick={async () => {
                            if (!window.confirm('Esto borra solo la evaluación de la cuenta de prueba. ¿Reiniciar?')) return;
                            setResetting(true);
                            setError('');
                            try {
                              const res = await fetch('/api/dev/reset-assessment', {
                                method: 'POST',
                                credentials: 'include',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({}),
                              });
                              const json = await res.json().catch(() => ({}));
                              if (!res.ok) throw new Error(json.error || 'No se pudo reiniciar');
                              window.location.reload();
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'No se pudo reiniciar');
                            } finally {
                              setResetting(false);
                            }
                          }}
                        >
                          {resetting ? 'Reiniciando…' : 'Reiniciar evaluación de prueba'}
                        </button>
                      ) : null}
                    </div>
                  ) : null}

                  {step === 'context' || step === 'reflection' || step === 'perception' ? (
                    <div className="space-y-5">
                      <div>
                        <p className={hubEyebrow}>{stepTitle(step)}</p>
                        <h1 className={`mt-2 ${hubSectionTitle}`}>
                          {step === 'perception' ? 'Cómo te sentís' : step === 'reflection' ? 'Desde la última vez' : 'Antes de las pruebas'}
                        </h1>
                        {step === 'perception' ? <p className={`mt-3 ${hubBodyMuted}`}>De 1 a 10.</p> : null}
                      </div>
                      {groupQuestions(step === 'context' ? 'context' : step === 'reflection' ? 'reflection' : 'perception').map((question, index) => (
                        <motion.label
                          key={question.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.04, duration: 0.3, ease: stepEase }}
                          className="block text-[14px] leading-relaxed text-palette-cream"
                        >
                          {question.prompt}
                          {question.inputType === 'short' || question.inputType === 'scale' ? (
                            <input
                              className={`${inputClass} mt-2.5`}
                              inputMode={question.inputType === 'scale' ? 'numeric' : 'text'}
                              placeholder={question.inputType === 'scale' ? '1 a 10' : question.required ? '' : 'Opcional'}
                              value={answers[question.id] || ''}
                              onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                            />
                          ) : (
                            <textarea
                              className={`${inputClass} mt-2.5`}
                              rows={4}
                              placeholder={question.required ? '' : 'Opcional'}
                              value={answers[question.id] || ''}
                              onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
                            />
                          )}
                        </motion.label>
                      ))}
                    </div>
                  ) : null}

                  {test && result ? (
                    <div className="space-y-5">
                      <div>
                        <p className={hubEyebrow}>
                          {blockLabel(test.block) || 'Prueba'}
                          {blockIndex >= 0 ? ` · bloque ${blockIndex + 1} de 3` : ''}
                        </p>
                        <p className="mt-1 text-[13px] text-palette-cream/70">
                          Prueba {testInBlock || tests.indexOf(test) + 1} de {blockTests.length || tests.length} en este bloque
                          {' · '}
                          {tests.indexOf(test) + 1} de {tests.length} en total
                        </p>
                        <h1 className={`mt-2 ${hubSectionTitle}`}>{test.name}</h1>
                      </div>
                      {(() => {
                        const clips = assessmentVideoClips(test);
                        const clip = clips[Math.min(videoClipIndex, Math.max(0, clips.length - 1))] || null;
                        const examplePair = assessmentExamplePair(test, clip?.id);
                        const hasExample = assessmentUsesPhotoExamples(test) && Boolean(examplePair.beforeSrc || examplePair.afterSrc);
                        const previewKey = clip?.previewVideoKey || '';
                        const demoKey = clip?.demoVideoKey || '';
                        return (
                          <>
                            {clips.length > 1 ? (
                              <div className="grid grid-cols-2 gap-2">
                                {clips.map((item, index) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    aria-pressed={index === Math.min(videoClipIndex, clips.length - 1)}
                                    onClick={() => setVideoClipIndex(index)}
                                    className={`min-h-[44px] rounded-2xl border px-3 py-2.5 text-[14px] font-medium transition ${
                                      index === Math.min(videoClipIndex, clips.length - 1)
                                        ? 'border-palette-sage bg-palette-sage/15 text-palette-cream'
                                        : 'border-white/15 bg-white/[0.03] text-palette-cream'
                                    }`}
                                  >
                                    {item.label}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                            {hasExample ? <AssessmentPoseExample test={test} testId={test.id} slug={slug} src={test.exampleImage} clipId={clip?.id} /> : null}
                            {fullVideo && demoKey ? (
                              <AssessmentClip slug={slug} videoKey={demoKey} mode="full" />
                            ) : previewKey ? (
                              <AssessmentClip slug={slug} videoKey={previewKey} mode="preview" />
                            ) : demoKey ? (
                              <AssessmentClip slug={slug} videoKey={demoKey} mode="full" />
                            ) : null}
                            {demoKey ? (
                              <button
                                type="button"
                                className="text-[13px] font-medium text-palette-cream underline decoration-palette-cream/40 underline-offset-4 transition hover:decoration-palette-cream"
                                onClick={() => setFullVideo((current) => !current)}
                              >
                                {fullVideo ? 'Ocultar explicación' : 'Ver explicación completa'}
                              </button>
                            ) : null}
                            {!hasExample && !clips.length ? (
                              <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                                <p className="text-[13px] font-medium text-palette-cream">Guía temporal</p>
                                <p className="mt-1 text-[13px] leading-relaxed text-palette-cream/80">
                                  Esta prueba todavía no tiene video definitivo. Se puede completar igual, con la instrucción y la guía de encuadre.
                                </p>
                              </div>
                            ) : null}
                            {hasExample ? null : <p className={hubBody}>{test.instruction}</p>}
                            {test.block === 'fuerza' && test.resultType === 'variant_reps' ? (
                              <p className={hubBodyMuted}>
                                Criterio: elegí la variante con la que llegás a al menos 5 repeticiones y registrá el máximo seguido. Anotá la variante y las repeticiones.
                              </p>
                            ) : null}
                            {test.id === 'barra' ? (
                              <p className={hubBodyMuted}>Criterio: brazos estirados, agarre firme, y el tiempo hasta soltar. Anotá los segundos.</p>
                            ) : null}
                            {test.id === 'silla' ? (
                              <p className={hubBodyMuted}>Criterio: de pie del todo y sentado del todo, durante 30 segundos. Anotá las repeticiones.</p>
                            ) : null}
                            {test.id === 'saltos' ? (
                              <p className={hubBodyMuted}>Criterio: sentadillas con salto durante 40 segundos. Contá solo las repeticiones completas.</p>
                            ) : null}
                          </>
                        );
                      })()}

                      {test.resultType === 'level' ? (
                        <div className="space-y-2.5">
                          <p className={hubBodyMuted}>Elegí hasta dónde llegaste. Tocá una opción.</p>
                          {test.options.map((option) => {
                            const selected = result.level === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                disabled={result.couldNotDo}
                                aria-pressed={selected}
                                onClick={() => updateResult(test.id, { level: option.value })}
                                className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-[15px] leading-snug transition ${
                                  selected
                                    ? 'border-palette-sage-cream bg-palette-sage-cream text-palette-ink'
                                    : 'border-white/30 bg-white/[0.10] text-palette-cream hover:border-palette-cream/55 hover:bg-white/[0.14]'
                                } disabled:opacity-45`}
                              >
                                <span
                                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[12px] tabular-nums ${
                                    selected
                                      ? 'border-palette-ink bg-palette-ink text-palette-cream'
                                      : 'border-palette-cream/50 text-palette-cream'
                                  }`}
                                >
                                  {selected ? '✓' : option.value}
                                </span>
                                <span>{option.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      ) : null}

                      {test.resultType === 'variant_reps' ? (
                        <div className="space-y-3">
                          <select
                            className={inputClass}
                            value={result.variant}
                            disabled={result.couldNotDo}
                            onChange={(event) => updateResult(test.id, { variant: event.target.value })}
                          >
                            <option value="">Elegí la variante</option>
                            {test.options.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                          <input
                            className={inputClass}
                            inputMode="numeric"
                            placeholder="Repeticiones"
                            value={result.reps ?? ''}
                            disabled={result.couldNotDo}
                            onChange={(event) => updateResult(test.id, { reps: event.target.value === '' ? null : Number(event.target.value) })}
                          />
                        </div>
                      ) : null}

                      {test.resultType === 'reps' ? (
                        <input
                          className={inputClass}
                          inputMode="numeric"
                          placeholder={test.id === 'saltos' ? 'Repeticiones en 40 s' : 'Repeticiones en 30 s'}
                          value={result.reps ?? ''}
                          disabled={result.couldNotDo}
                          onChange={(event) => updateResult(test.id, { reps: event.target.value === '' ? null : Number(event.target.value) })}
                        />
                      ) : null}

                      {!(assessmentExamplePair(test).beforeSrc || assessmentExamplePair(test).afterSrc) && test.cameraGuide ? <p className={hubBodyMuted}>{test.cameraGuide}</p> : null}

                      {test.resultType === 'seconds' ? (
                        <input
                          className={inputClass}
                          inputMode="numeric"
                          placeholder="Segundos"
                          value={result.seconds ?? ''}
                          disabled={result.couldNotDo}
                          onChange={(event) => updateResult(test.id, { seconds: event.target.value === '' ? null : Number(event.target.value) })}
                        />
                      ) : null}

                      {test.resultType === 'descriptive' || test.resultType === 'rubric' ? (
                        <textarea
                          className={inputClass}
                          rows={4}
                          placeholder="Contá cómo te fue en la secuencia"
                          value={result.description || ''}
                          disabled={result.couldNotDo}
                          onChange={(event) => updateResult(test.id, { description: event.target.value })}
                        />
                      ) : null}

                      {test.resultType === 'seconds_bilateral' ? (
                        <div className="grid grid-cols-2 gap-2.5">
                          <input
                            className={inputClass}
                            inputMode="numeric"
                            placeholder="Segundos derecha"
                            value={result.secondsRight ?? ''}
                            disabled={result.couldNotDo}
                            onChange={(event) => updateResult(test.id, { secondsRight: event.target.value === '' ? null : Number(event.target.value) })}
                          />
                          <input
                            className={inputClass}
                            inputMode="numeric"
                            placeholder="Segundos izquierda"
                            value={result.secondsLeft ?? ''}
                            disabled={result.couldNotDo}
                            onChange={(event) => updateResult(test.id, { secondsLeft: event.target.value === '' ? null : Number(event.target.value) })}
                          />
                        </div>
                      ) : null}

                      <label className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-[14px] text-palette-cream">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-white/30 bg-palette-ink text-palette-sage accent-palette-sage"
                          checked={result.couldNotDo}
                          onChange={(event) => updateResult(test.id, { couldNotDo: event.target.checked })}
                        />
                        No la pude hacer
                      </label>
                      {result.couldNotDo ? (
                        <textarea
                          className={inputClass}
                          rows={3}
                          placeholder="Contá por qué no la pudiste hacer"
                          value={result.note}
                          onChange={(event) => updateResult(test.id, { note: event.target.value })}
                        />
                      ) : null}
                      {test.photoEnabled && !result.couldNotDo ? (
                        !photoConsent?.privacyAcceptedAt && (!photoConsent?.declinedAt || photoResume) ? (
                          <AssessmentPhotoConsent
                            saving={consentSaving}
                            onAccept={async (research) => {
                              setConsentSaving(true);
                              try {
                                const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
                                  method: 'POST',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'consent', privacy: true, research }),
                                });
                                const json = await res.json();
                                if (!res.ok) throw new Error(json.error || 'No se pudo guardar el consentimiento');
                                setPhotoConsent(json.photoConsent);
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'No se pudo guardar el consentimiento');
                              } finally {
                                setConsentSaving(false);
                              }
                            }}
                            onSkip={async () => {
                              setConsentSaving(true);
                              try {
                                const res = await fetch(`/api/curso/${encodeURIComponent(slug)}/evaluacion/foto`, {
                                  method: 'POST',
                                  credentials: 'include',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'consent', privacy: false, decline: true }),
                                });
                                const json = await res.json();
                                if (!res.ok) throw new Error(json.error || 'No se pudo guardar');
                                setPhotoConsent(json.photoConsent);
                                tests.filter((item) => item.photoEnabled).forEach((item) => {
                                  const saved = results.find((entry) => entry.testId === item.id);
                                  if (!saved?.photoKey) {
                                    capturePostHog(PH.assessmentPhotoSkipped, {
                                      slug,
                                      testId: item.id,
                                      moment: data?.current?.moment || '',
                                      sequence: data?.current?.sequence || 0,
                                    });
                                  }
                                });
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'No se pudo guardar');
                              } finally {
                                setConsentSaving(false);
                              }
                            }}
                          />
                        ) : photoConsent?.privacyAcceptedAt ? (
                          <div className="space-y-4">
                            {(test.photoSlots?.length ? test.photoSlots : ['perfil']).map((slot) => {
                              const savedPhoto = (result.photos || []).find((photo) => photo.slot === slot);
                              return (
                                <div key={`${test.id}-${slot}`} className="space-y-2">
                                  {(test.photoSlots || []).length > 1 ? (
                                    <p className="text-[13px] text-palette-cream/80">{slotLabel(slot)}</p>
                                  ) : null}
                                  <AssessmentPhotoCapture
                                    ref={(node) => {
                                      photoCapturesRef.current[`${test.id}:${slot}`] = node;
                                    }}
                                    slug={slug}
                                    moment={data?.current?.moment || 'week_0'}
                                    sequence={data?.current?.sequence || 0}
                                    testId={test.id}
                                    slot={slot}
                                    required={Boolean(test.photoRequired)}
                                    demoVideoKey={test.demoVideoKey}
                                    photoKey={savedPhoto?.key || (slot === 'perfil' ? result.photoKey || '' : '')}
                                    photoMeta={(savedPhoto?.meta || result.photoMeta || undefined) as PhotoMeta | undefined}
                                    previousBodySide={data?.previousPhotoSides?.[test.id] || ''}
                                    researchAccepted={Boolean(photoConsent?.researchAcceptedAt)}
                                    onPendingChange={(file) => {
                                      pendingPhotoFilesRef.current[`${test.id}:${slot}`] = file;
                                    }}
                                    onSaved={({ photoKey, photoMeta, slot: savedSlot }) => {
                                      pendingPhotoFilesRef.current[`${test.id}:${savedSlot || slot}`] = null;
                                      savePhotoForSlot(test.id, savedSlot || slot, photoKey, photoMeta);
                                      capturePostHog(PH.assessmentPhotoTaken, {
                                        slug,
                                        testId: test.id,
                                        moment: data?.current?.moment || '',
                                        sequence: data?.current?.sequence || 0,
                                      });
                                    }}
                                    onCleared={() => {
                                      pendingPhotoFilesRef.current[`${test.id}:${slot}`] = null;
                                      clearPhotoForSlot(test.id, slot);
                                    }}
                                    onSkip={() => {
                                      capturePostHog(PH.assessmentPhotoSkipped, {
                                        slug,
                                        testId: test.id,
                                        moment: data?.current?.moment || '',
                                        sequence: data?.current?.sequence || 0,
                                      });
                                    }}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        ) : null
                      ) : null}
                      {test.videoEnabled && !result.couldNotDo ? (
                        <AssessmentVideoCapture
                          slug={slug}
                          moment={data?.current?.moment || 'week_0'}
                          sequence={data?.current?.sequence || 0}
                          testId={test.id}
                          videoKey={result.videoKey || ''}
                          guide={test.cameraGuide}
                          onSaved={(videoKey) => updateResult(test.id, { videoKey })}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  {step === 'review' ? (
                    <div className="space-y-4">
                      <div>
                        <p className={hubEyebrow}>{stepTitle(step)}</p>
                        <h1 className={`mt-2 ${hubSectionTitle}`}>Revisá y confirmá</h1>
                        <p className={`mt-3 ${hubBodyMuted}`}>Tocá una respuesta para cambiarla antes de confirmar.</p>
                      </div>
                      {(['context', 'reflection', 'perception'] as const).map((group) => {
                        const items = groupQuestions(group);
                        if (!items.length) return null;
                        return (
                          <button
                            key={group}
                            type="button"
                            className="block w-full rounded-[1.35rem] border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-palette-cream/25"
                            onClick={() => goTo(steps.indexOf(group))}
                          >
                            {items.map((question) => (
                              <span key={question.id} className="mt-1 block text-[14px] text-palette-cream first:mt-0">
                                <span className="text-palette-cream/55">{question.prompt}: </span>
                                {answers[question.id] || 'Sin respuesta'}
                                {question.inputType === 'scale' && answers[question.id] ? '/10' : ''}
                              </span>
                            ))}
                          </button>
                        );
                      })}
                      {(() => {
                        const missing = tests.filter((item) => {
                          const saved = results.find((entry) => entry.testId === item.id);
                          const slots = item.photoSlots?.length ? item.photoSlots : ['perfil'];
                          const hasPhotos = slots.every((slot) => (saved?.photos || []).some((photo) => photo.slot === slot && photo.key) || (slots.length === 1 && saved?.photoKey));
                          return item.photoRequired && !saved?.couldNotDo && !hasPhotos;
                        });
                        if (!missing.length) return null;
                        const names = missing.map((item) =>
                          item.id === 'plegado' ? 'Plegado' : item.id === 'sentadilla' ? 'Sentadilla' : item.id === 'hombros' ? 'Hombros' : item.name
                        );
                        const listed = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
                        const openTest = (testId: string) => {
                          setPhotoResume(true);
                          goTo(steps.indexOf(`test:${tests.findIndex((item) => item.id === testId)}`));
                        };
                        return (
                          <p className="text-[14px] leading-relaxed text-palette-cream/80">
                            {missing.length === 1 ? 'Te falta la foto de ' : 'Te faltan las fotos de '}
                            {missing.map((item, index) => {
                              const name = item.id === 'plegado' ? 'Plegado' : item.id === 'sentadilla' ? 'Sentadilla' : item.id === 'hombros' ? 'Hombros' : item.name;
                              const prefix = index === 0 ? '' : index === missing.length - 1 ? ' y ' : ', ';
                              return (
                                <span key={item.id}>
                                  {prefix}
                                  <button
                                    type="button"
                                    className="text-palette-cream underline underline-offset-4"
                                    onClick={() => openTest(item.id)}
                                  >
                                    {name}
                                  </button>
                                </span>
                              );
                            })}
                            {'. '}
                            <button
                              type="button"
                              className="text-palette-cream underline underline-offset-4"
                              onClick={() => openTest(missing[0].id)}
                            >
                              {missing.length === 1 ? 'Sumala ahora' : 'Sumalas ahora'}
                            </button>
                          </p>
                        );
                      })()}
                      {BLOCKS.map((block) => {
                        const items = tests
                          .map((item, index) => ({ item, index }))
                          .filter(({ item }) => item.block === block.id);
                        if (!items.length) return null;
                        return (
                          <div key={block.id} className="space-y-2">
                            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-palette-cream/70">{block.label}</p>
                            {items.map(({ item, index }) => {
                              const saved = results.find((entry) => entry.testId === item.id);
                              return (
                                <div
                                  key={item.id}
                                  className="block w-full rounded-[1.35rem] border border-white/10 bg-white/[0.04] p-4 text-left"
                                >
                                  <button
                                    type="button"
                                    className="block w-full text-left transition hover:opacity-90"
                                    onClick={() => goTo(steps.indexOf(`test:${index}`))}
                                  >
                                    <span className="block text-[15px] font-semibold tracking-tight text-palette-cream">{item.name}</span>
                                    <span className="mt-1 block text-[14px] text-palette-cream/80">{answerText(item, saved)}</span>
                                  </button>
                                  {saved?.videoKey ? (
                                    <div className="mt-3">
                                      <AssessmentSavedVideo slug={slug} videoKey={saved.videoKey} />
                                    </div>
                                  ) : null}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                      {tests.filter((item) => !item.block).map((item) => {
                        const index = tests.indexOf(item);
                        const saved = results.find((entry) => entry.testId === item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            className="block w-full rounded-[1.35rem] border border-white/10 bg-white/[0.04] p-4 text-left transition hover:border-palette-cream/25"
                            onClick={() => goTo(steps.indexOf(`test:${index}`))}
                          >
                            <span className="block text-[15px] font-semibold tracking-tight text-palette-cream">{item.name}</span>
                            <span className="mt-1 block text-[14px] text-palette-cream/80">{answerText(item, saved)}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </motion.div>
              </AnimatePresence>
            </section>
          ) : null}
        </div>

        {active ? (
          <div className={`fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-palette-ink/95 px-4 py-3.5 backdrop-blur-md ${CURSO_APP_NAV_WIDTH_CLASS}`}>
            <div className="mx-auto flex max-w-3xl gap-2.5">
              <button
                type="button"
                className="inline-flex h-12 items-center justify-center rounded-full border-2 border-palette-cream/25 px-5 font-montserrat text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-cream transition hover:border-palette-cream disabled:opacity-35"
                disabled={cursor === 0 || saving}
                onClick={() => goTo(Math.max(0, cursor - 1))}
              >
                Atrás
              </button>
              {step === 'review' ? (
                <button
                  type="button"
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-full border-2 border-palette-sage-cream bg-palette-sage-cream font-montserrat text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-ink transition hover:border-palette-cream hover:bg-palette-cream disabled:opacity-50"
                  disabled={saving}
                  onClick={() => {
                    const missing = firstOpenTest(tests, results);
                    if (missing >= 0) {
                      const target = steps.indexOf(`test:${missing}`);
                      setError(testAnswerError(tests[missing], results.find((item) => item.testId === tests[missing].id)));
                      scrollAssessmentTop();
                      if (target >= 0) goTo(target);
                      return;
                    }
                    persist('complete').then((ok) => {
                      if (!ok) scrollAssessmentTop();
                    });
                  }}
                >
                  {saving ? 'Guardando…' : 'Confirmar'}
                </button>
              ) : (
                <button
                  type="button"
                  className="inline-flex h-12 flex-1 items-center justify-center rounded-full border-2 border-palette-sage-cream bg-palette-sage-cream font-montserrat text-[13px] font-semibold uppercase tracking-[0.12em] text-palette-ink transition hover:border-palette-cream hover:bg-palette-cream disabled:opacity-50"
                  disabled={saving}
                  onClick={async () => {
                    if (test) {
                      const uploaded = await confirmPendingPhotos(test);
                      if (!uploaded) {
                        scrollAssessmentTop();
                        return;
                      }
                      const latest = resultsRef.current.find((item) => item.testId === test.id);
                      const message = testAnswerError(test, latest);
                      if (message) {
                        setError(message);
                        setSaving(false);
                        scrollAssessmentTop();
                        return;
                      }
                    }
                    const next = Math.min(steps.length - 1, cursor + 1);
                    const ok = await persist('save', next);
                    if (ok) goTo(next);
                    else scrollAssessmentTop();
                  }}
                >
                  {saving ? 'Guardando…' : step === 'intro' ? 'Empezar' : 'Siguiente'}
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
      </CursoAppShell>
    </MainSideBar>
  );
}
