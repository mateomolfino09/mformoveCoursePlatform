'use client';

import { useEffect, useRef, useState } from 'react';
import GoniometerOverlay, { type GoniometerPoint } from './goniometer/GoniometerOverlay';
import { angleFromNormalized, describeAngleDelta } from '../../../lib/physicalAssessment/goniometer.mjs';
import { assessmentExamplePair } from '../../../lib/physicalAssessment/catalog.mjs';
import { resolveStudentExampleSrc } from '../../../lib/physicalAssessment/comparisonImage';

type ExampleLandmarks = Record<string, { points?: GoniometerPoint[] } | undefined>;

function firstLandmarkEntry(landmarks?: ExampleLandmarks | null) {
  return Object.entries(landmarks || {}).find(([, item]) => Array.isArray(item?.points) && item.points.length === 3);
}

function firstPoints(landmarks?: ExampleLandmarks | null): GoniometerPoint[] {
  return firstLandmarkEntry(landmarks)?.[1]?.points || [];
}

function MeasuredExamplePhoto({
  src,
  label,
  points,
  angleName,
  onAngle,
}: {
  src: string;
  label: string;
  points: GoniometerPoint[];
  angleName?: string;
  onAngle?: (angle: number | null) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [media, setMedia] = useState({ width: 0, height: 0 });
  const [frame, setFrame] = useState({ width: 0, height: 0 });
  const angle = points.length === 3 && media.width && media.height
    ? angleFromNormalized(points, media.width, media.height)
    : null;

  useEffect(() => {
    onAngle?.(angle);
  }, [angle, onAngle]);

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
    <figure className="min-w-0">
      {label ? <p className="text-[12px] font-medium text-palette-cream/80">{label}</p> : null}
      <div ref={frameRef} className="relative mt-1 overflow-hidden rounded-2xl bg-black/40">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={label ? `${label}: foto de ejemplo` : 'Foto de ejemplo'}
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
      {angle != null ? (
        <p className="mt-1 text-[12px] text-palette-cream/75">{angleName || 'Ángulo'} · {angle}°</p>
      ) : null}
    </figure>
  );
}

export default function AssessmentPoseExample({
  src,
  testId,
  slug,
  clipId,
  test,
}: {
  src?: string;
  testId?: string;
  slug?: string;
  clipId?: string;
  test?: {
    id?: string;
    exampleImage?: string;
    exampleBeforeImage?: string;
    exampleAfterImage?: string;
    exampleBeforeImageAlt?: string;
    exampleAfterImageAlt?: string;
    exampleBeforeLandmarks?: ExampleLandmarks;
    exampleAfterLandmarks?: ExampleLandmarks;
    exampleBeforeLandmarksAlt?: ExampleLandmarks;
    exampleAfterLandmarksAlt?: ExampleLandmarks;
    angles?: { id: string; name: string; points?: string[]; unit?: string }[];
  };
}) {
  const [beforeAngle, setBeforeAngle] = useState<number | null>(null);
  const [afterAngle, setAfterAngle] = useState<number | null>(null);
  const pair = assessmentExamplePair(test || { exampleImage: src, id: testId }, clipId);
  const [beforeSrc, setBeforeSrc] = useState(pair.beforeSrc.startsWith('/') ? pair.beforeSrc : '');
  const [afterSrc, setAfterSrc] = useState(pair.afterSrc.startsWith('/') ? pair.afterSrc : '');

  useEffect(() => {
    let cancelled = false;
    setBeforeSrc(pair.beforeSrc.startsWith('/') ? pair.beforeSrc : '');
    setAfterSrc(pair.afterSrc.startsWith('/') ? pair.afterSrc : '');
    Promise.all([
      resolveStudentExampleSrc(slug || '', pair.beforeSrc || (pair.afterSrc ? '' : src) || ''),
      resolveStudentExampleSrc(slug || '', pair.afterSrc || ''),
    ]).then(([before, after]) => {
      if (cancelled) return;
      setBeforeSrc(before);
      setAfterSrc(after);
    }).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [slug, pair.beforeSrc, pair.afterSrc, src, clipId]);
  const beforePoints = firstPoints(pair.beforeLandmarks);
  const afterPoints = firstPoints(pair.afterLandmarks);
  const measuredAngleId = firstLandmarkEntry(pair.beforeLandmarks)?.[0] || firstLandmarkEntry(pair.afterLandmarks)?.[0] || '';
  const angleName = (test?.angles || []).find((angle) => angle.id === measuredAngleId)?.name
    || (test?.angles || []).find((angle) => angle.unit === 'degrees' && (angle.points || []).length === 3)?.name
    || (testId === 'hombros' || test?.id === 'hombros' ? 'Flexión de hombro' : 'Ángulo');

  if (beforeSrc && afterSrc) {
    return (
      <figure>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <MeasuredExamplePhoto
            src={beforeSrc}
            label="Antes"
            points={beforePoints}
            angleName={angleName}
            onAngle={setBeforeAngle}
          />
          <MeasuredExamplePhoto
            src={afterSrc}
            label="Después"
            points={afterPoints}
            angleName={angleName}
            onAngle={setAfterAngle}
          />
        </div>
        {beforeAngle != null && afterAngle != null ? (
          <p className="mt-2 text-[12px] leading-relaxed text-palette-cream/70">
            {describeAngleDelta(beforeAngle, afterAngle)}
          </p>
        ) : null}
      </figure>
    );
  }

  if (afterSrc && !beforeSrc) {
    return (
      <MeasuredExamplePhoto
        src={afterSrc}
        label="Después"
        points={afterPoints}
        angleName={angleName}
      />
    );
  }

  if (!beforeSrc) return null;
  return (
    <MeasuredExamplePhoto
      src={beforeSrc}
      label=""
      points={beforePoints}
      angleName={angleName}
    />
  );
}
