'use client';

import { angleFromNormalized, containedRect } from '../../../../lib/physicalAssessment/goniometer.mjs';

export type GoniometerPoint = { id: string; x: number; y: number };

function arcPath(first: { x: number; y: number }, vertex: { x: number; y: number }, third: { x: number; y: number }) {
  const start = Math.atan2(first.y - vertex.y, first.x - vertex.x);
  const end = Math.atan2(third.y - vertex.y, third.x - vertex.x);
  let delta = end - start;
  while (delta <= -Math.PI) delta += Math.PI * 2;
  while (delta > Math.PI) delta -= Math.PI * 2;
  const radius = Math.min(
    72,
    Math.hypot(first.x - vertex.x, first.y - vertex.y) * 0.38,
    Math.hypot(third.x - vertex.x, third.y - vertex.y) * 0.38
  );
  const fromX = vertex.x + Math.cos(start) * radius;
  const fromY = vertex.y + Math.sin(start) * radius;
  const toX = vertex.x + Math.cos(start + delta) * radius;
  const toY = vertex.y + Math.sin(start + delta) * radius;
  return `M ${fromX} ${fromY} A ${radius} ${radius} 0 0 ${delta > 0 ? 1 : 0} ${toX} ${toY}`;
}

export default function GoniometerOverlay({
  points,
  mediaWidth,
  mediaHeight,
  frameWidth,
  frameHeight,
  angle,
  interactive = false,
  onPointMove,
}: {
  points: GoniometerPoint[] | null;
  mediaWidth: number;
  mediaHeight: number;
  frameWidth: number;
  frameHeight: number;
  angle?: number | null;
  interactive?: boolean;
  onPointMove?: (index: number, point: { x: number; y: number }) => void;
}) {
  if (!points || points.length < 1 || !mediaWidth || !mediaHeight || !frameWidth || !frameHeight) return null;
  const box = containedRect(frameWidth, frameHeight, mediaWidth, mediaHeight);
  if (!box.width || !box.height) return null;
  const unit = mediaWidth / box.width;
  const pixel = points.map((point) => ({
    id: point.id,
    x: point.x * mediaWidth,
    y: point.y * mediaHeight,
  }));
  const complete = pixel.length >= 3;
  const shown = complete ? (angle ?? angleFromNormalized(points, mediaWidth, mediaHeight)) : null;
  const arc = complete ? arcPath(pixel[0], pixel[1], pixel[2]) : '';
  return (
    <svg
      viewBox={`0 0 ${mediaWidth} ${mediaHeight}`}
      className="pointer-events-none absolute"
      style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
      aria-hidden
    >
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {complete ? (
          <>
            <path d={`M ${pixel[0].x} ${pixel[0].y} L ${pixel[1].x} ${pixel[1].y} L ${pixel[2].x} ${pixel[2].y}`} stroke="#141411" strokeWidth={4.5 * unit} />
            <path d={arc} stroke="#141411" strokeWidth={3.5 * unit} />
            <path d={`M ${pixel[0].x} ${pixel[0].y} L ${pixel[1].x} ${pixel[1].y} L ${pixel[2].x} ${pixel[2].y}`} stroke="#F4EFE4" strokeWidth={2.2 * unit} />
            <path d={arc} stroke="#C4B48A" strokeWidth={2.2 * unit} />
          </>
        ) : null}
      </g>
      {pixel.map((point, index) => (
        <circle key={point.id} cx={point.x} cy={point.y} r={5 * unit} fill="#F4EFE4" stroke="#141411" strokeWidth={1.4 * unit} />
      ))}
      {interactive ? pixel.map((point, index) => (
        <circle
          key={`hit-${point.id}`}
          cx={point.x}
          cy={point.y}
          r={16 * unit}
          fill="transparent"
          className="pointer-events-auto cursor-grab"
          style={{ touchAction: 'none' }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            event.stopPropagation();
          }}
          onPointerMove={(event) => {
            if (!event.currentTarget.hasPointerCapture(event.pointerId) || !onPointMove) return;
            const svg = event.currentTarget.ownerSVGElement;
            if (!svg) return;
            const rect = svg.getBoundingClientRect();
            const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
            const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
            onPointMove(index, { x, y });
          }}
        />
      )) : null}
      {shown != null && pixel[1] ? (
        <text
          x={pixel[1].x}
          y={Math.max(mediaHeight * 0.06, pixel[1].y - mediaHeight * 0.045)}
          textAnchor="middle"
          fill="#F4EFE4"
          fontSize={16 * unit}
          fontFamily="Montserrat, sans-serif"
        >
          {shown}°
        </text>
      ) : null}
    </svg>
  );
}
