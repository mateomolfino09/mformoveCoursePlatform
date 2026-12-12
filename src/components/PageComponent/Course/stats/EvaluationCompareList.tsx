'use client';

import { ProgressBar } from '@tremor/react';
import { hubBlockTitle, hubBodyMuted, hubMeta } from '../courseHubTypography';
import { TREMOR_DATA_COLOR } from './tremorTheme';

export type EvalCompareItem = {
  id: string;
  name: string;
  /** Texto de niveles: "Tobillos → Dedos" */
  levelText?: string | null;
  beforeLabel?: string;
  afterLabel?: string;
  beforeNumber?: number | null;
  afterNumber?: number | null;
  changeText?: string;
};

type Props = {
  items: EvalCompareItem[];
};

function barFromPair(before: number | null | undefined, after: number | null | undefined) {
  const a = typeof after === 'number' ? after : 0;
  const b = typeof before === 'number' ? before : 0;
  const max = Math.max(a, b, 1);
  return {
    beforePct: Math.round((b / max) * 100),
    afterPct: Math.round((a / max) * 100),
  };
}

export default function EvaluationCompareList({ items }: Props) {
  if (!items.length) return null;

  return (
    <ul className="space-y-6">
      {items.map((item) => {
        const hasNums =
          typeof item.beforeNumber === 'number' || typeof item.afterNumber === 'number';
        const { beforePct, afterPct } = barFromPair(
          item.beforeNumber,
          item.afterNumber
        );

        return (
          <li
            key={item.id}
            className="border-b border-white/10 pb-6 last:border-0 last:pb-0"
          >
            <p className={hubBlockTitle}>{item.name}</p>
            {item.levelText ? (
              <p className={`mt-2 ${hubBodyMuted}`}>{item.levelText}</p>
            ) : null}
            {item.changeText ? (
              <p className={`mt-2 font-montserrat text-[14px] font-medium text-palette-sage-cream`}>
                {item.changeText}
              </p>
            ) : null}
            {hasNums ? (
              <div className="mt-4 space-y-3">
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className={hubMeta}>{item.beforeLabel || 'Inicial'}</span>
                    <span className="font-montserrat text-[14px] text-palette-cream">
                      {item.beforeNumber ?? '—'}
                    </span>
                  </div>
                  <ProgressBar
                    value={beforePct}
                    color={TREMOR_DATA_COLOR}
                    showAnimation={false}
                    className="opacity-50"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between">
                    <span className={hubMeta}>{item.afterLabel || 'Última'}</span>
                    <span className="font-montserrat text-[14px] text-palette-cream">
                      {item.afterNumber ?? '—'}
                    </span>
                  </div>
                  <ProgressBar
                    value={afterPct}
                    color={TREMOR_DATA_COLOR}
                    showAnimation={false}
                  />
                </div>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
