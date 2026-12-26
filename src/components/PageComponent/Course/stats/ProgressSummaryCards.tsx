'use client';

import { Card, ProgressBar, Text, Metric, Flex } from '@tremor/react';
import Link from 'next/link';
import { hubBodyMuted, hubPrimaryCta } from '../courseHubTypography';
import {
  TREMOR_DATA_COLOR,
  tremorCardClass,
  tremorLabelClass,
  tremorMetricClass,
} from './tremorTheme';

type Props = {
  processWeek: number;
  processComplete?: boolean;
  activeDaysThisWeek: number;
  weeklyGoalDays: number;
  practiceDaysTotal: number;
  classesCompleted: number;
  hasActivity: boolean;
  practicaHref: string;
  classesLabel?: string;
  daysHint?: string;
};

export default function ProgressSummaryCards({
  processWeek,
  processComplete = false,
  activeDaysThisWeek,
  weeklyGoalDays,
  practiceDaysTotal,
  classesCompleted,
  hasActivity,
  practicaHref,
  classesLabel = 'Clases hechas',
  daysHint = 'totales',
}: Props) {
  const weekPct = processComplete ? 100 : Math.min(100, Math.round((processWeek / 12) * 100));
  const daysPct =
    weeklyGoalDays > 0
      ? Math.min(100, Math.round((activeDaysThisWeek / weeklyGoalDays) * 100))
      : 0;

  if (!hasActivity) {
    return (
      <Card className={tremorCardClass}>
        <p className={tremorLabelClass}>
          {processComplete ? 'Proceso completo' : `Semana ${processWeek} de 12`}
        </p>
        <ProgressBar
          value={weekPct}
          color={TREMOR_DATA_COLOR}
          className="mt-3"
          showAnimation={false}
        />
        <p className={`mt-4 ${hubBodyMuted}`}>
          El camino arranca con la primera clase
        </p>
        <Link href={practicaHref} className={`${hubPrimaryCta} mt-5`}>
          Empezá tu primera clase
        </Link>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className={tremorCardClass}>
        <Text className={tremorLabelClass}>Semana del proceso</Text>
        {processComplete ? (
          <Metric className={`mt-2 ${tremorMetricClass}`}>Proceso completo</Metric>
        ) : (
          <Metric className={`mt-2 ${tremorMetricClass}`}>
            {processWeek}
            <span className="text-[1rem] font-normal text-palette-cream/50">
              {' '}
              de 12
            </span>
          </Metric>
        )}
        <ProgressBar
          value={weekPct}
          color={TREMOR_DATA_COLOR}
          className="mt-4"
          showAnimation={false}
        />
      </Card>

      <Card className={tremorCardClass}>
        <Text className={tremorLabelClass}>Esta semana</Text>
        <Metric className={`mt-2 ${tremorMetricClass}`}>
          {activeDaysThisWeek}
          <span className="text-[1rem] font-normal text-palette-cream/50">
            {' '}
            de {weeklyGoalDays} días
          </span>
        </Metric>
        <ProgressBar
          value={daysPct}
          color={TREMOR_DATA_COLOR}
          className="mt-4"
          showAnimation={false}
        />
      </Card>

      <Card className={tremorCardClass}>
        <Text className={tremorLabelClass}>Días de práctica</Text>
        <Flex className="mt-2 items-baseline space-x-2">
          <Metric className={tremorMetricClass}>{practiceDaysTotal}</Metric>
        </Flex>
        <p className="mt-3 font-montserrat text-[14px] text-palette-cream/50">
          {daysHint}
        </p>
      </Card>

      <Card className={tremorCardClass}>
        <Text className={tremorLabelClass}>{classesLabel}</Text>
        <Metric className={`mt-2 ${tremorMetricClass}`}>{classesCompleted}</Metric>
      </Card>
    </div>
  );
}
