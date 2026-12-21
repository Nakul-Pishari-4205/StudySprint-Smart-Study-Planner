import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Flame,
  ListChecks,
  Plus,
  Snowflake,
  TrendingUp,
} from 'lucide-react';
import { DailyStreak30DayPoint } from '../types/study';
import { formatMinutesAsDuration } from '../utils/dateUtils';

type ChartViewMode = 'minutes' | 'streak';
type BreakdownFilter = 'all' | 'goal-met' | 'studied' | 'missed';

interface DailyStreakMaintenanceChartProps {
  days: DailyStreak30DayPoint[];
  dailyStreakGoalMinutes: number;
  streakFreezeDates?: string[];
  currentStreakDays: number;
  longestStreakDays: number;
  isDark?: boolean;
  onOpenNewSessionForDate?: (dateStr: string) => void;
}

type MaintenanceStatus = 'goal-met' | 'light-study' | 'frozen' | 'missed';

interface EnrichedStreakDay extends DailyStreak30DayPoint {
  shortDate: string;
  runningStreak: number;
  rolling7dConsistency: number;
  status: MaintenanceStatus;
  isFrozen: boolean;
}

const STATUS_META: Record<
  MaintenanceStatus,
  { label: string; color: string; dotClass: string; badgeClass: string }
> = {
  'goal-met': {
    label: 'Daily Goal Met',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
    badgeClass:
      'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  },
  'light-study': {
    label: 'Studied (< Goal)',
    color: '#f97316',
    dotClass: 'bg-orange-500',
    badgeClass:
      'bg-orange-500/15 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
  },
  frozen: {
    label: 'Streak Freeze',
    color: '#0ea5e9',
    dotClass: 'bg-sky-500',
    badgeClass:
      'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
  },
  missed: {
    label: 'No Study Logged',
    color: '#a1a1aa',
    dotClass: 'bg-zinc-300 dark:bg-zinc-700',
    badgeClass:
      'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400',
  },
};

function formatDailyMinutesLabel(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded >= 60) {
    return `${rounded} min (${formatMinutesAsDuration(rounded)})`;
  }
  return `${rounded} min`;
}

export const DailyStreakMaintenanceChart: React.FC<
  DailyStreakMaintenanceChartProps
> = ({
  days,
  dailyStreakGoalMinutes,
  streakFreezeDates = [],
  currentStreakDays,
  longestStreakDays,
  isDark = true,
  onOpenNewSessionForDate,
}) => {
  const [viewMode, setViewMode] = useState<ChartViewMode>('minutes');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [hoveredDate, setHoveredDate] = useState<string | null>(null);
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);
  const [breakdownFilter, setBreakdownFilter] =
    useState<BreakdownFilter>('all');

  const freezeSet = useMemo(
    () => new Set(streakFreezeDates),
    [streakFreezeDates]
  );

  const {
    enrichedDays,
    activeDaysCount,
    goalMetDaysCount,
    lightStudyDaysCount,
    missedDaysCount,
    frozenDaysCount,
    consistencyPercent,
    bestRun30d,
    avgMinutesActiveDay,
    totalMinutes30d,
    maxDayMinutes,
  } = useMemo(() => {
    let running = 0;
    let maxRun = 0;
    let activeCount = 0;
    let goalMetCount = 0;
    let lightCount = 0;
    let missedCount = 0;
    let frozenCount = 0;
    let totalMins = 0;
    let maxMins = Math.max(dailyStreakGoalMinutes, 30);

    const list: EnrichedStreakDay[] = days.map((day, idx) => {
      const isFrozen = !day.studied && freezeSet.has(day.date);

      let status: MaintenanceStatus = 'missed';
      if (day.goalMet) {
        status = 'goal-met';
      } else if (day.studied) {
        status = 'light-study';
      } else if (isFrozen) {
        status = 'frozen';
      }

      if (day.minutes > maxMins) {
        maxMins = day.minutes;
      }

      if (day.studied) {
        running += 1;
        activeCount += 1;
        totalMins += day.minutes;
        if (day.goalMet) {
          goalMetCount += 1;
        } else {
          lightCount += 1;
        }
        if (running > maxRun) maxRun = running;
      } else if (isFrozen) {
        frozenCount += 1;
      } else {
        missedCount += 1;
        if (!day.isToday) {
          running = 0;
        }
      }

      const windowStart = Math.max(0, idx - 6);
      const slice = days.slice(windowStart, idx + 1);
      const studiedInSlice = slice.filter(
        (d) => d.studied || freezeSet.has(d.date)
      ).length;
      const rollingPct = Math.round((studiedInSlice / slice.length) * 100);

      return {
        ...day,
        shortDate: `${day.monthShort} ${day.dayNumber}`,
        runningStreak: running,
        rolling7dConsistency: rollingPct,
        status,
        isFrozen,
      };
    });

    const denominator = Math.max(1, days.length);
    const consistency = Math.round((activeCount / denominator) * 100);
    const avgActive =
      activeCount > 0 ? Math.round(totalMins / activeCount) : 0;

    return {
      enrichedDays: list,
      activeDaysCount: activeCount,
      goalMetDaysCount: goalMetCount,
      lightStudyDaysCount: lightCount,
      missedDaysCount: missedCount,
      frozenDaysCount: frozenCount,
      consistencyPercent: consistency,
      bestRun30d: Math.max(maxRun, Math.min(30, currentStreakDays)),
      avgMinutesActiveDay: avgActive,
      totalMinutes30d: Math.round(totalMins),
      maxDayMinutes: maxMins,
    };
  }, [days, freezeSet, currentStreakDays, dailyStreakGoalMinutes]);

  const activeSelectedDay = useMemo(() => {
    if (enrichedDays.length === 0) return null;
    if (hoveredDate) {
      const hovered = enrichedDays.find((d) => d.date === hoveredDate);
      if (hovered) return hovered;
    }
    if (selectedDate) {
      const found = enrichedDays.find((d) => d.date === selectedDate);
      if (found) return found;
    }
    return enrichedDays[enrichedDays.length - 1];
  }, [enrichedDays, hoveredDate, selectedDate]);

  const breakdownDays = useMemo(() => {
    const filtered = enrichedDays.filter((day) => {
      if (breakdownFilter === 'goal-met') return day.status === 'goal-met';
      if (breakdownFilter === 'studied') return day.studied;
      if (breakdownFilter === 'missed')
        return day.status === 'missed' || day.status === 'frozen';
      return true;
    });
    return [...filtered].reverse();
  }, [enrichedDays, breakdownFilter]);

  const gridStroke = isDark ? '#27272a' : '#e4e4e7';
  const tickColor = isDark ? '#a1a1aa' : '#52525b';
  const missedBarFill = isDark ? '#27272a' : '#e4e4e7';

  return (
    <section
      aria-labelledby="streak-maintenance-30d-heading"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header & View Mode Switch */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-start">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Flame className="h-4 w-4 shrink-0 text-orange-500" />
            <h2
              id="streak-maintenance-30d-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Daily Streak Maintenance (Last 30 Days)
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Hover any bar or day tile for an exact daily study-minute tooltip,
            or inspect all 30 days against your{' '}
            <span className="font-mono-tabular font-semibold text-zinc-800 dark:text-zinc-200">
              {dailyStreakGoalMinutes} min
            </span>{' '}
            daily target.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
            role="group"
            aria-label="Chart display mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('minutes')}
              aria-pressed={viewMode === 'minutes'}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'minutes'
                  ? 'bg-orange-600 text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <CalendarCheck className="h-3.5 w-3.5" />
              <span>Daily Output</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('streak')}
              aria-pressed={viewMode === 'streak'}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'streak'
                  ? 'bg-orange-600 text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>Streak Curve</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowBreakdown((prev) => !prev)}
            aria-expanded={showBreakdown}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              showBreakdown
                ? 'border-indigo-500/50 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:bg-zinc-800/80'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>30-Day Breakdown</span>
            {showBreakdown ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* 4 Summary Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            30-Day Consistency
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
            {consistencyPercent}%
          </p>
          <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
            {activeDaysCount} / {days.length || 30} active days
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Daily Goal Met ({dailyStreakGoalMinutes}m+)
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-emerald-600 dark:text-emerald-400">
            {goalMetDaysCount} / {days.length || 30}
          </p>
          <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
            {activeDaysCount > 0
              ? `${Math.round((goalMetDaysCount / activeDaysCount) * 100)}% of active days`
              : 'No active days yet'}
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Current / Best (30d)
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-orange-600 dark:text-orange-400">
            {currentStreakDays}d{' '}
            <span className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
              / {bestRun30d}d
            </span>
          </p>
          <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
            All-time best: {longestStreakDays}d
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Avg per Active Day
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-indigo-600 dark:text-indigo-400">
            {avgMinutesActiveDay > 0
              ? `${avgMinutesActiveDay} min`
              : '—'}
          </p>
          <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
            {totalMinutes30d} min ({formatMinutesAsDuration(totalMinutes30d)})
            {frozenDaysCount > 0 ? ` · ${frozenDaysCount} frozen` : ''}
          </p>
        </div>
      </div>

      {/* Main Chart Area */}
      <div className="mt-5 min-w-0" style={{ height: 270 }}>
        <ResponsiveContainer width="100%" height={270}>
          {viewMode === 'minutes' ? (
            <ComposedChart
              data={enrichedDays}
              margin={{ top: 10, right: 10, left: -12, bottom: 8 }}
              onClick={(state) => {
                const payload = (
                  state as {
                    activePayload?: Array<{ payload?: EnrichedStreakDay }>;
                  } | null
                )?.activePayload?.[0]?.payload;
                if (payload?.date) {
                  setSelectedDate(payload.date);
                }
              }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridStroke}
                vertical={false}
              />
              <XAxis
                dataKey="shortDate"
                tick={{ fill: tickColor, fontSize: 10 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                interval={4}
              />
              <YAxis
                yAxisId="left"
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}m`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[0, 100]}
                hide
              />
              <Tooltip
                cursor={{
                  fill: isDark
                    ? 'rgba(255,255,255,0.04)'
                    : 'rgba(0,0,0,0.04)',
                }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0]?.payload as
                    | EnrichedStreakDay
                    | undefined;
                  if (!item) return null;
                  const meta = STATUS_META[item.status];
                  const roundedMinutes = Math.round(item.minutes);
                  const goalDiff = roundedMinutes - dailyStreakGoalMinutes;
                  const goalPct = Math.min(
                    100,
                    Math.round(
                      (roundedMinutes / Math.max(1, dailyStreakGoalMinutes)) *
                        100
                    )
                  );

                  return (
                    <div className="min-w-[215px] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-xl dark:border-zinc-700 dark:bg-[#121217]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.fullLabel}
                          {item.isToday ? ' · Today' : ''}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-50">
                          {item.isFrozen
                            ? 'Streak Freeze'
                            : `${roundedMinutes} min`}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
                          {item.studied
                            ? `${formatMinutesAsDuration(roundedMinutes)} · ${item.sessions} ${item.sessions === 1 ? 'session' : 'sessions'}`
                            : '0 sessions'}
                        </span>
                      </div>

                      {/* Goal progress mini-bar inside tooltip */}
                      <div className="mt-2">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${goalPct}%`,
                              backgroundColor: meta.color,
                            }}
                          />
                        </div>
                        <p className="mt-1 font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                          {goalDiff >= 0
                            ? `+${goalDiff} min above ${dailyStreakGoalMinutes} min goal`
                            : `${Math.abs(goalDiff)} min short of ${dailyStreakGoalMinutes} min goal`}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center gap-2 border-t border-zinc-200 pt-1.5 font-mono-tabular text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          {item.runningStreak}d streak
                        </span>
                        <span>·</span>
                        <span>{item.rolling7dConsistency}% (7d rate)</span>
                      </div>

                      {item.subjects.length > 0 && (
                        <p className="mt-1 max-w-[230px] truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                          Subjects: {item.subjects.join(', ')}
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <ReferenceLine
                yAxisId="left"
                y={dailyStreakGoalMinutes}
                stroke="#14b8a6"
                strokeDasharray="4 4"
                strokeWidth={1.5}
              />
              <Bar
                yAxisId="left"
                dataKey="minutes"
                radius={[4, 4, 0, 0]}
                maxBarSize={18}
              >
                {enrichedDays.map((entry) => {
                  const fill =
                    entry.status === 'missed'
                      ? missedBarFill
                      : STATUS_META[entry.status].color;
                  return (
                    <Cell
                      key={entry.date}
                      fill={fill}
                      fillOpacity={entry.status === 'missed' ? 0.55 : 0.9}
                    />
                  );
                })}
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="rolling7dConsistency"
                stroke="#6366f1"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#6366f1' }}
              />
            </ComposedChart>
          ) : (
            <ComposedChart
              data={enrichedDays}
              margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
              onClick={(state) => {
                const payload = (
                  state as {
                    activePayload?: Array<{ payload?: EnrichedStreakDay }>;
                  } | null
                )?.activePayload?.[0]?.payload;
                if (payload?.date) {
                  setSelectedDate(payload.date);
                }
              }}
            >
              <defs>
                <linearGradient
                  id="streakRunGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={gridStroke}
                vertical={false}
              />
              <XAxis
                dataKey="shortDate"
                tick={{ fill: tickColor, fontSize: 10 }}
                axisLine={{ stroke: gridStroke }}
                tickLine={false}
                interval={4}
              />
              <YAxis
                yAxisId="streak"
                allowDecimals={false}
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}d`}
              />
              <YAxis
                yAxisId="pct"
                orientation="right"
                domain={[0, 100]}
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const item = payload[0]?.payload as
                    | EnrichedStreakDay
                    | undefined;
                  if (!item) return null;
                  const meta = STATUS_META[item.status];
                  const roundedMinutes = Math.round(item.minutes);
                  return (
                    <div className="min-w-[205px] rounded-xl border border-zinc-200 bg-white p-3 text-xs shadow-xl dark:border-zinc-700 dark:bg-[#121217]">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {item.fullLabel}
                          {item.isToday ? ' · Today' : ''}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {item.isFrozen
                          ? 'Streak Freeze Active'
                          : `${formatDailyMinutesLabel(roundedMinutes)}`}
                      </p>
                      <p className="mt-1 font-mono-tabular text-orange-600 dark:text-orange-400">
                        Running streak: {item.runningStreak}d
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-indigo-600 dark:text-indigo-400">
                        7-day rolling consistency: {item.rolling7dConsistency}%
                      </p>
                      {item.subjects.length > 0 && (
                        <p className="mt-1 max-w-[220px] truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                          {item.subjects.join(', ')}
                        </p>
                      )}
                    </div>
                  );
                }}
              />
              <Area
                yAxisId="streak"
                type="monotone"
                dataKey="runningStreak"
                name="Running Streak"
                stroke="#f97316"
                strokeWidth={2.25}
                fill="url(#streakRunGrad)"
              />
              <Line
                yAxisId="pct"
                type="monotone"
                dataKey="rolling7dConsistency"
                name="7-Day Consistency"
                stroke="#6366f1"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={false}
              />
            </ComposedChart>
          )}
        </ResponsiveContainer>
      </div>

      {/* Interactive 30-Day Quick Strip with Floating Tooltips + Legend */}
      <div className="mt-3 space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800/80">
        <div
          className="grid grid-cols-15 gap-1 sm:grid-cols-30"
          role="group"
          aria-label="30-day streak maintenance strip"
        >
          {enrichedDays.map((day, idx) => {
            const isSelected = activeSelectedDay?.date === day.date;
            const meta = STATUS_META[day.status];
            const roundedMinutes = Math.round(day.minutes);
            const goalDiff = roundedMinutes - dailyStreakGoalMinutes;
            const mobileCol = idx % 15;
            const alignClass =
              idx <= 3
                ? 'left-0 translate-x-0'
                : idx >= 26
                  ? 'right-0 translate-x-0'
                  : mobileCol <= 2
                    ? 'left-0 translate-x-0 sm:left-1/2 sm:-translate-x-1/2'
                    : mobileCol >= 12
                      ? 'right-0 translate-x-0 sm:left-1/2 sm:right-auto sm:-translate-x-1/2'
                      : 'left-1/2 -translate-x-1/2';

            return (
              <div key={day.date} className="group relative">
                <button
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  onMouseEnter={() => setHoveredDate(day.date)}
                  onMouseLeave={() =>
                    setHoveredDate((prev) =>
                      prev === day.date ? null : prev
                    )
                  }
                  onFocus={() => setHoveredDate(day.date)}
                  onBlur={() =>
                    setHoveredDate((prev) =>
                      prev === day.date ? null : prev
                    )
                  }
                  aria-label={`${day.fullLabel}: ${roundedMinutes} minutes studied, ${day.runningStreak} day streak`}
                  aria-pressed={isSelected}
                  className={`h-4 w-full rounded-[3px] transition-transform group-hover:scale-125 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${meta.dotClass} ${
                    isSelected
                      ? 'ring-2 ring-zinc-900 ring-offset-1 dark:ring-white dark:ring-offset-[#141418]'
                      : ''
                  }`}
                />

                {/* Styled Hover / Focus Tooltip Breakdown */}
                <div
                  role="tooltip"
                  className={`pointer-events-none invisible absolute bottom-full z-40 mb-2 w-56 rounded-xl border border-zinc-200 bg-white p-2.5 text-left text-[11px] opacity-0 shadow-xl transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 dark:border-zinc-700 dark:bg-[#111116] ${alignClass}`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {day.fullLabel}
                      {day.isToday ? ' · Today' : ''}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${meta.badgeClass}`}
                    >
                      {day.isFrozen ? 'Frozen' : meta.label}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      {day.isFrozen
                        ? 'Streak Freeze'
                        : `${roundedMinutes} min`}
                    </span>
                    <span className="font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                      {day.sessions}{' '}
                      {day.sessions === 1 ? 'session' : 'sessions'}
                    </span>
                  </div>

                  <p className="mt-0.5 font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                    {goalDiff >= 0
                      ? `+${goalDiff}m above ${dailyStreakGoalMinutes}m target`
                      : `${Math.abs(goalDiff)}m to ${dailyStreakGoalMinutes}m goal`}
                  </p>

                  <div className="mt-1.5 flex items-center justify-between border-t border-zinc-200 pt-1 font-mono-tabular text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <span className="font-semibold text-orange-600 dark:text-orange-400">
                      {day.runningStreak}d streak
                    </span>
                    <span>{day.rolling7dConsistency}% (7d)</span>
                  </div>

                  {day.subjects.length > 0 && (
                    <p className="mt-1 truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                      {day.subjects.slice(0, 3).join(', ')}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
              <span>Goal met ({dailyStreakGoalMinutes}m+)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-orange-500" />
              <span>Studied (&lt; {dailyStreakGoalMinutes}m)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-500" />
              <span>Freeze</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-zinc-300 dark:bg-zinc-700" />
              <span>Missed</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 rounded bg-indigo-500" />
              <span>7d Consistency %</span>
            </span>
          </div>

          {activeSelectedDay && (
            <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {activeSelectedDay.shortDate}:{' '}
                {activeSelectedDay.isFrozen
                  ? 'Frozen'
                  : formatDailyMinutesLabel(activeSelectedDay.minutes)}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  STATUS_META[activeSelectedDay.status].badgeClass
                }`}
              >
                {activeSelectedDay.isFrozen && (
                  <Snowflake className="mr-1 inline h-2.5 w-2.5" />
                )}
                {activeSelectedDay.runningStreak}d streak
              </span>
              {onOpenNewSessionForDate && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenNewSessionForDate(activeSelectedDay.date)
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-orange-500/35 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
                >
                  <Plus className="h-3 w-3" />
                  <span>Log {activeSelectedDay.shortDate}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Expandable 30-Day Daily Minutes Breakdown */}
      {showBreakdown && (
        <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50/80 p-4 dark:border-zinc-800/90 dark:bg-[#0E0E12]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
            <div>
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Daily Study Minutes Breakdown (Last 30 Days)
              </h3>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Exact minutes studied per day compared to your{' '}
                {dailyStreakGoalMinutes} min daily target.
              </p>
            </div>

            <div
              className="flex flex-wrap items-center gap-1"
              role="group"
              aria-label="Filter 30-day breakdown"
            >
              {(
                [
                  { id: 'all', label: `All (${enrichedDays.length})` },
                  { id: 'goal-met', label: `Goal Met (${goalMetDaysCount})` },
                  {
                    id: 'studied',
                    label: `Studied (${activeDaysCount})`,
                  },
                  {
                    id: 'missed',
                    label: `Missed (${missedDaysCount + frozenDaysCount})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBreakdownFilter(tab.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    breakdownFilter === tab.id
                      ? 'bg-indigo-600 text-white'
                      : 'border border-zinc-200 bg-white text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {breakdownDays.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No days match this filter in the last 30 days.
              {lightStudyDaysCount > 0 && breakdownFilter === 'goal-met'
                ? ` You have ${lightStudyDaysCount} lighter study days under ${dailyStreakGoalMinutes} min.`
                : ''}
            </p>
          ) : (
            <div className="mt-3 grid max-h-80 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
              {breakdownDays.map((day) => {
                const roundedMinutes = Math.round(day.minutes);
                const barWidth =
                  roundedMinutes > 0
                    ? Math.max(
                        6,
                        Math.min(100, Math.round((roundedMinutes / maxDayMinutes) * 100))
                      )
                    : 0;
                const meta = STATUS_META[day.status];
                const isSelected = activeSelectedDay?.date === day.date;

                return (
                  <div
                    key={day.date}
                    onMouseEnter={() => setHoveredDate(day.date)}
                    onMouseLeave={() =>
                      setHoveredDate((prev) =>
                        prev === day.date ? null : prev
                      )
                    }
                    onClick={() => setSelectedDate(day.date)}
                    className={`cursor-pointer rounded-lg border p-2.5 transition-colors ${
                      isSelected
                        ? 'border-orange-500/60 bg-orange-500/8 dark:bg-orange-500/10'
                        : 'border-zinc-200/90 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#141418] dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {day.shortDate}
                        {day.isToday ? ' (Today)' : ''}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-zinc-900 dark:text-zinc-50">
                        {day.isFrozen ? 'Frozen' : `${roundedMinutes} min`}
                      </span>
                    </div>

                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${barWidth}%`,
                          backgroundColor: meta.color,
                        }}
                      />
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                      <span
                        className={`rounded px-1.5 py-0.5 font-semibold ${meta.badgeClass}`}
                      >
                        {day.runningStreak}d streak
                      </span>
                      <span className="truncate font-mono-tabular text-zinc-500 dark:text-zinc-400">
                        {day.sessions > 0
                          ? `${day.sessions} ${day.sessions === 1 ? 'session' : 'sessions'}`
                          : 'No study'}
                      </span>
                      {onOpenNewSessionForDate && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenNewSessionForDate(day.date);
                          }}
                          className="shrink-0 font-semibold text-orange-600 hover:underline dark:text-orange-400"
                        >
                          + Log
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

