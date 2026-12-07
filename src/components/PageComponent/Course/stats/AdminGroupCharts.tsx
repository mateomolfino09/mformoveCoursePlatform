'use client';

import { BarChart, Card, Metric, Text, ProgressBar } from '@tremor/react';
import { TREMOR_DATA_COLOR } from './tremorTheme';

export type WeeklyActivePoint = {
  week: string;
  activos: number;
};

type Totals = {
  students: number;
  assessmentRate: number;
  firstClassIn7Rate: number;
  activeThisWeekRate: number;
  avgPracticeDaysThisWeek: number;
};

type Props = {
  totals: Totals;
  weeklyActive: WeeklyActivePoint[];
};

const lightCard =
  'rounded-2xl border border-palette-stone/15 bg-white !shadow-sm !ring-0';
const lightLabel = 'font-montserrat text-[14px] font-medium text-palette-stone';
const lightMetric =
  'font-montserrat text-[1.65rem] font-semibold leading-none tracking-tight text-palette-ink';

export default function AdminGroupCharts({ totals, weeklyActive }: Props) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className={lightCard}>
          <Text className={lightLabel}>Alumnos</Text>
          <Metric className={`mt-2 ${lightMetric}`}>{totals.students}</Metric>
        </Card>
        <Card className={lightCard}>
          <Text className={lightLabel}>% activación (eval. inicial)</Text>
          <Metric className={`mt-2 ${lightMetric}`}>{totals.assessmentRate}%</Metric>
          <ProgressBar
            value={totals.assessmentRate}
            color={TREMOR_DATA_COLOR}
            className="mt-3"
            showAnimation={false}
          />
        </Card>
        <Card className={lightCard}>
          <Text className={lightLabel}>% activo esta semana</Text>
          <Metric className={`mt-2 ${lightMetric}`}>
            {totals.activeThisWeekRate}%
          </Metric>
          <ProgressBar
            value={totals.activeThisWeekRate}
            color={TREMOR_DATA_COLOR}
            className="mt-3"
            showAnimation={false}
          />
        </Card>
        <Card className={lightCard}>
          <Text className={lightLabel}>Promedio días / semana</Text>
          <Metric className={`mt-2 ${lightMetric}`}>
            {totals.avgPracticeDaysThisWeek}
          </Metric>
        </Card>
      </div>

      {weeklyActive.length > 0 ? (
        <Card className={lightCard}>
          <Text className={lightLabel}>Alumnos activos por semana</Text>
          <BarChart
            className="mt-4 h-56"
            data={weeklyActive}
            index="week"
            categories={['activos']}
            colors={[TREMOR_DATA_COLOR]}
            showLegend={false}
            showGridLines={false}
            showAnimation={false}
            yAxisWidth={32}
            customTooltip={({ payload, active, label }) => {
              if (!active || !payload?.length) return null;
              return (
                <div className="rounded-lg border border-palette-stone/20 bg-white px-3 py-2 shadow">
                  <p className="font-montserrat text-[12px] text-palette-stone">
                    {label}
                  </p>
                  <p className="font-montserrat text-[14px] font-medium text-palette-ink">
                    {payload[0]?.value} activos
                  </p>
                </div>
              );
            }}
          />
        </Card>
      ) : null}
    </div>
  );
}
