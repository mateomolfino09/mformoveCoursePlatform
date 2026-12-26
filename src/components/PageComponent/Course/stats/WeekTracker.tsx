'use client';

import { Tracker } from '@tremor/react';

const WEEKDAY = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

type Props = {
  weekDayKeys: string[];
  activeDayKeys: string[];
  activeDays: number;
  weeklyGoal: number;
  tone?: 'dark' | 'light';
};

export default function WeekTracker({
  weekDayKeys,
  activeDayKeys,
  activeDays,
  weeklyGoal,
  tone = 'dark',
}: Props) {
  const active = new Set(activeDayKeys || []);
  const keys =
    weekDayKeys?.length === 7
      ? weekDayKeys
      : Array.from({ length: 7 }, (_, i) => `d${i}`);

  const data = keys.map((key, i) => {
    const done = active.has(key);
    return {
      color: (done ? 'sage' : 'gray') as 'sage' | 'gray',
      tooltip: `${WEEKDAY[i] || ''}${done ? ' · practicaste' : ''}`,
    };
  });

  return (
    <div>
      <p
        className={
          tone === 'light'
            ? 'font-montserrat text-[15px] font-medium text-palette-ink'
            : 'font-montserrat text-[15px] font-medium text-white'
        }
      >
        Esta semana: {activeDays} de {weeklyGoal} días
      </p>
      <Tracker data={data} className="mt-4 h-2.5" />
      <div className="mt-2 flex justify-between px-0.5">
        {WEEKDAY.map((label, i) => (
          <span
            key={`${label}-${i}`}
            className={
              tone === 'light'
                ? 'font-montserrat text-[12px] text-palette-stone'
                : 'font-montserrat text-[12px] text-palette-cream/45'
            }
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
