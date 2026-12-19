import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Plus } from 'lucide-react';
import { SubjectPreferencesMap, SubjectStats } from '../types/study';
import { formatHoursClean, formatMinutesAsDuration } from '../utils/dateUtils';
import { resolveSubjectVisuals } from '../utils/subjectStyles';

interface SubjectChartProps {
  data: SubjectStats[];
  subjectPreferences?: SubjectPreferencesMap;
  isDark?: boolean;
  title?: string;
  subtitle?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  height?: number;
}

export const SubjectChart: React.FC<SubjectChartProps> = ({
  data,
  subjectPreferences = {},
  isDark = true,
  title = 'Study Time by Subject (Last 7 Days)',
  subtitle = 'Total minutes and hours logged per subject',
  emptyActionLabel = 'Log Study Session',
  onEmptyAction,
  height = 270,
}) => {
  const chartData = data.map((d) => ({
    subject: d.subject,
    minutes: d.totalMinutes,
    hours: d.totalHours,
    sessions: d.sessionsCount,
    confidence: d.averageConfidence,
    fillColor: resolveSubjectVisuals(d.subject, subjectPreferences).colorOption
      .hex,
  }));

  const gridStroke = isDark ? '#27272a' : '#e4e4e7';
  const tickColor = isDark ? '#a1a1aa' : '#52525b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#18181b' : '#ffffff',
    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#f4f4f5' : '#18181b',
  };

  return (
    <div
      data-box-detail="subject-chart"
      className="ss-glow-box flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {subtitle}
          </p>
        </div>
        {data.length > 0 && (
          <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
            {data.length} {data.length === 1 ? 'subject' : 'subjects'}
          </span>
        )}
      </div>

      {chartData.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-4 py-10 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
          <BarChart3 className="h-8 w-8 text-zinc-400 dark:text-zinc-600" />
          <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-300">
            No subject data to chart yet
          </p>
          <p className="mt-1 max-w-xs text-xs text-zinc-500">
            Record a study session to visualize how your time is distributed
            across subjects.
          </p>
          {onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{emptyActionLabel}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="min-w-0 flex-1" style={{ height }}>
          <ResponsiveContainer width="100%" height={height}>
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 12, left: -12, bottom: 16 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridStroke}
                vertical={false}
              />
              <XAxis
                dataKey="subject"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={4}
                tickFormatter={(val: string) =>
                  val.length > 10 ? `${val.slice(0, 9)}…` : val
                }
              />
              <YAxis
                tick={{ fill: tickColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => `${val}m`}
              />
              <Tooltip
                cursor={{
                  fill: isDark
                    ? 'rgba(255,255,255,0.03)'
                    : 'rgba(0,0,0,0.04)',
                }}
                contentStyle={tooltipStyle}
                formatter={(value: unknown, _name: unknown, item: { payload?: { hours?: number; sessions?: number } }) => {
                  const mins = Number(value ?? 0);
                  const hrs = item?.payload?.hours ?? mins / 60;
                  const sess = item?.payload?.sessions ?? 0;
                  return [
                    `${formatMinutesAsDuration(mins)} (${formatHoursClean(hrs)} hrs) · ${sess} ${sess === 1 ? 'session' : 'sessions'}`,
                    'Study Time',
                  ];
                }}
              />
              <Bar dataKey="minutes" radius={[6, 6, 0, 0]} maxBarSize={48}>
                {chartData.map((entry) => (
                  <Cell key={entry.subject} fill={entry.fillColor} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
