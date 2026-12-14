'use client';

import { ProgressBar } from '@tremor/react';
import { TREMOR_DATA_COLOR } from './tremorTheme';

type ModuleItem = {
  key: string;
  label: string;
  percent: number;
};

type Props = {
  modules: ModuleItem[];
};

export default function ModuleProgressBars({ modules }: Props) {
  return (
    <ul className="space-y-5">
      {modules.map((m) => {
        const pct = Math.max(0, Math.min(100, Math.round(m.percent || 0)));
        return (
          <li key={m.key}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <span className="font-montserrat text-[15px] font-medium text-white">
                {m.label}
              </span>
              <span className="font-montserrat text-[14px] tabular-nums text-palette-cream/70">
                {pct}%
              </span>
            </div>
            <ProgressBar
              value={pct}
              color={TREMOR_DATA_COLOR}
              showAnimation={false}
            />
          </li>
        );
      })}
    </ul>
  );
}
