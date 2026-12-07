'use client';

import { useMemo, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const WEEKDAY_SHORT = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** Fondo sutil: mancha oliva + grano muy leve. */
export function CursoAmbientGlow({ className = '' }: { className?: string }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden
    >
      <div className="absolute -left-24 top-0 h-[28rem] w-[28rem] rounded-full bg-palette-sage/[0.09] blur-[100px]" />
      <div className="absolute -right-16 top-40 h-[22rem] w-[22rem] rounded-full bg-palette-sage/[0.05] blur-[90px]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-palette-sage/25 to-transparent" />
    </div>
  );
}

export function Reveal({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ y: 16 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Número tabular (el motion fuerte va en anillos y barras). */
export function AnimatedNumber({
  value,
  className = '',
}: {
  value: number;
  className?: string;
  duration?: number;
}) {
  return (
    <motion.span
      className={className}
      initial={{ opacity: 0.35, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {Math.round(Number(value) || 0)}
    </motion.span>
  );
}

/** Anillo de progreso de la semana (días hechos / meta). */
export function WeekProgressRing({
  done,
  goal,
  size = 112,
  stroke = 8,
  label,
}: {
  done: number;
  goal: number;
  size?: number;
  stroke?: number;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const safeGoal = Math.max(1, goal);
  const pct = Math.min(1, Math.max(0, done / safeGoal));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#acae89"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? offset : c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="font-montserrat text-[1.35rem] font-medium leading-none tracking-tight text-white">
          <AnimatedNumber value={done} />
          <span className="text-[0.95rem] font-normal text-palette-cream/50">/{goal}</span>
        </p>
        {label ? (
          <p className="mt-1 font-montserrat text-[11px] text-palette-cream/50">{label}</p>
        ) : null}
      </div>
    </div>
  );
}

/** Días L–D con pastillas etiquetadas (Inicio). */
export function WeekDayStrip({
  weekDayKeys,
  activeDayKeys,
}: {
  weekDayKeys: string[];
  activeDayKeys: string[];
}) {
  const reduce = useReducedMotion();
  const active = useMemo(() => new Set(activeDayKeys || []), [activeDayKeys]);
  const keys = weekDayKeys?.length === 7 ? weekDayKeys : Array.from({ length: 7 }, (_, i) => `d${i}`);

  return (
    <div className="flex gap-2" role="list" aria-label="Días de esta semana">
      {keys.map((key, i) => {
        const on = active.has(key);
        return (
          <motion.div
            key={key}
            role="listitem"
            initial={reduce ? false : { scale: 0.85, y: 6 }}
            animate={{ scale: 1, y: 0 }}
            transition={{ delay: 0.05 * i, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={`flex min-h-[52px] min-w-[2.5rem] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl border transition ${
              on
                ? 'border-palette-sage/50 bg-palette-sage/20 shadow-[0_0_24px_-8px_rgba(172,174,137,0.55)]'
                : 'border-white/10 bg-white/[0.04]'
            }`}
          >
            <span
              className={`font-montserrat text-[12px] font-medium ${
                on ? 'text-palette-sage' : 'text-palette-cream/45'
              }`}
            >
              {WEEKDAY_SHORT[i]}
            </span>
            <span
              className={`h-2 w-2 rounded-full ${on ? 'bg-palette-sage' : 'bg-white/20'}`}
            />
          </motion.div>
        );
      })}
    </div>
  );
}

/** Barra de progreso animada. */
export function AnimatedBar({
  percent,
  className = 'h-1.5',
  delay = 0,
  tone = 'sage',
}: {
  percent: number;
  className?: string;
  delay?: number;
  tone?: 'sage' | 'cream';
}) {
  const reduce = useReducedMotion();
  const width = `${Math.min(100, Math.max(0, percent))}%`;
  const fill =
    tone === 'cream' ? 'bg-palette-cream' : 'bg-palette-sage';

  return (
    <div className={`overflow-hidden rounded-full bg-white/10 ${className}`}>
      <motion.div
        className={`h-full rounded-full ${fill}`}
        initial={{ width: reduce ? width : 0 }}
        animate={{ width }}
        transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}

/** Barras verticales para tests / percepción. */
export function SparkBars({
  points,
}: {
  points: { label: string; number: number | null }[];
}) {
  const reduce = useReducedMotion();
  const numbers = points
    .map((p) => p.number)
    .filter((n): n is number => n != null);
  const max = Math.max(1, ...numbers);
  if (!numbers.length) return null;

  return (
    <div className="mt-4 flex items-end gap-3">
      {points.map((point, i) => {
        const h =
          point.number == null ? 0 : Math.max(12, (point.number / max) * 100);
        return (
          <div key={point.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <div className="flex h-32 w-full items-end rounded-xl bg-white/[0.05] px-1 pb-1">
              <motion.div
                className="w-full rounded-lg bg-gradient-to-t from-palette-sage/80 to-palette-sage"
                initial={{ height: reduce ? `${h}%` : 0 }}
                animate={{ height: `${h}%` }}
                transition={{ duration: 0.7, delay: 0.08 * i, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
            <span className="font-montserrat text-[14px] font-medium tabular-nums text-palette-cream">
              {point.number ?? '—'}
            </span>
            <span className="text-center font-montserrat text-[12px] text-palette-cream/55">
              {point.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Módulos como arcos / barras con % animado. */
export function ModuleProgressList({
  modules,
}: {
  modules: { key: string; label: string; percent: number }[];
}) {
  return (
    <ul className="space-y-6">
      {modules.map((mod, i) => (
        <li key={mod.key}>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-montserrat text-[16px] font-medium text-palette-cream">
              {mod.label}
            </span>
            <span className="font-montserrat text-[14px] tabular-nums text-palette-cream/55">
              <AnimatedNumber value={mod.percent} duration={0.7} />%
            </span>
          </div>
          <AnimatedBar percent={mod.percent} className="mt-2.5 h-2" delay={0.08 * i} />
        </li>
      ))}
    </ul>
  );
}

export function oliveCellClass(minutes: number): string {
  if (minutes >= 30) return 'bg-palette-sage';
  if (minutes >= 12) return 'bg-palette-sage/70';
  return 'bg-palette-sage/45';
}

/** Celda del heatmap con hover. */
export function HeatCell({
  minutes,
  future,
  current,
  title,
  delay = 0,
}: {
  minutes: number | null;
  future?: boolean;
  current?: boolean;
  title?: string;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const hit = minutes != null && minutes > 0;
  let tone = 'bg-white/[0.08]';
  if (hit) tone = oliveCellClass(minutes!);
  else if (future) tone = 'bg-white/[0.04]';

  return (
    <motion.span
      title={title}
      initial={reduce ? false : { scale: 0.6 }}
      animate={{ scale: 1 }}
      transition={{ delay, duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      whileHover={hit ? { scale: 1.15 } : undefined}
      className={`aspect-square w-full rounded-[4px] ${tone} ${
        current ? 'ring-1 ring-palette-sage/80 ring-offset-1 ring-offset-palette-ink' : ''
      } ${future && !hit ? 'opacity-40' : ''} ${hit ? 'cursor-default shadow-[0_0_12px_-6px_rgba(172,174,137,0.7)]' : ''}`}
    />
  );
}

/** Chip de logro con brillo sutil. */
export function AchievementGlow({ children }: { children: ReactNode }) {
  return (
    <motion.div
      initial={{ scale: 0.97 }}
      animate={{ scale: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className="relative overflow-hidden rounded-2xl border border-palette-sage/40 bg-palette-sage/15 px-5 py-4"
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-palette-sage/25 blur-2xl"
        aria-hidden
      />
      <div className="relative">{children}</div>
    </motion.div>
  );
}
