'use client';

import { LineChart } from '@tremor/react';
import { hubBlockTitle, hubBodyMuted } from '../courseHubTypography';
import { TREMOR_DATA_COLOR } from './tremorTheme';

export type PerceptionSeries = {
  id: string;
  label: string;
  prompt?: string;
  points: { label: string; number: number | null }[];
};

type Props = {
  series: PerceptionSeries[];
};

function buildChartData(series: PerceptionSeries[]) {
  const labels = new Set<string>();
  for (const s of series) {
    for (const p of s.points) {
      if (p.label) labels.add(p.label);
    }
  }
  const index = Array.from(labels);
  return index.map((label) => {
    const row: Record<string, string | number> = { momento: label };
    for (const s of series) {
      const hit = s.points.find((p) => p.label === label);
      if (typeof hit?.number === 'number') row[s.label] = hit.number;
    }
    return row;
  });
}

export default function PerceptionLineChart({ series }: Props) {
  const usable = series.filter(
    (s) => s.points.filter((p) => typeof p.number === 'number').length >= 1
  );
  if (!usable.length) return null;

  const maxPoints = Math.max(
    ...usable.map((s) => s.points.filter((p) => typeof p.number === 'number').length)
  );

  if (maxPoints < 3) {
    return (
      <ul className="space-y-5">
        {usable.map((s) => {
          const nums = s.points.filter((p) => typeof p.number === 'number');
          const first = nums[0];
          const last = nums[nums.length - 1];
          return (
            <li key={s.id}>
              <p className={hubBlockTitle}>{s.label}</p>
              {s.prompt && s.prompt !== s.label ? (
                <p className="mt-1 font-montserrat text-[12px] leading-snug text-palette-stone">{s.prompt}</p>
              ) : null}
              <p className={`mt-2 font-montserrat text-[15px] text-palette-cream`}>
                {first?.number ?? '—'} → {last?.number ?? '—'}
                <span className={`ml-2 ${hubBodyMuted}`}>antes → ahora</span>
              </p>
            </li>
          );
        })}
      </ul>
    );
  }

  const data = buildChartData(usable);
  const categories = usable.map((s) => s.label);

  return (
    <div>
    <LineChart
      className="mt-2 h-56"
      data={data}
      index="momento"
      categories={categories}
      colors={categories.map(() => TREMOR_DATA_COLOR)}
      showLegend={categories.length > 1}
      showGridLines={false}
      showAnimation={false}
      yAxisWidth={28}
      minValue={1}
      maxValue={10}
      valueFormatter={(v) => String(v)}
      customTooltip={({ payload, active, label }) => {
        if (!active || !payload?.length) return null;
        return (
          <div className="rounded-lg border border-white/15 bg-palette-ink px-3 py-2 shadow-lg">
            <p className="font-montserrat text-[12px] text-palette-cream/60">{label}</p>
            {payload.map((entry) => (
              <p
                key={String(entry.dataKey)}
                className="font-montserrat text-[14px] font-medium text-white"
              >
                {entry.name}: {entry.value}
              </p>
            ))}
          </div>
        );
      }}
    />
      <ul className="mt-5 space-y-3">
        {usable.map((s) => (
          <li key={s.id}>
            <p className={hubBlockTitle}>{s.label}</p>
            {s.prompt && s.prompt !== s.label ? (
              <p className="mt-1 font-montserrat text-[12px] leading-snug text-palette-stone">{s.prompt}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
