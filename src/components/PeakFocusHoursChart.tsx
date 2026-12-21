import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CalendarDays,
  Clock,
  Flame,
  LayoutGrid,
  LineChart as LineChartIcon,
  Sparkles,
  X,
} from 'lucide-react';
import { StudySession, SubjectPreferencesMap } from '../types/study';
import {
  formatMinutesAsDuration,
  isWithinLastNDays,
} from '../utils/dateUtils';
import { SubjectBadge } from './SubjectBadge';

type FocusMetric = 'minutes' | 'confidence' | 'sessions';
type TimeRange = 'all' | '30d' | '7d';
type ChartMode = 'heatmap' | 'curve';

interface PeakFocusHoursChartProps {
  sessions: StudySession[];
  subjectPreferences: SubjectPreferencesMap;
  isDark?: boolean;
}

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const DAY_FULL_LABELS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

const BUCKET_DEFS = [
  { label: 'Late Night', range: '12am–4am', start: 0, end: 3 },
  { label: 'Early', range: '4am–8am', start: 4, end: 7 },
  { label: 'Morning', range: '8am–12pm', start: 8, end: 11 },
  { label: 'Afternoon', range: '12pm–4pm', start: 12, end: 15 },
  { label: 'Evening', range: '4pm–8pm', start: 16, end: 19 },
  { label: 'Night', range: '8pm–12am', start: 20, end: 23 },
] as const;

interface SlotAggregate {
  minutes: number;
  sessions: number;
  confidenceSum: number;
  subjectMinutes: Record<string, number>;
}

function createEmptySlot(): SlotAggregate {
  return { minutes: 0, sessions: 0, confidenceSum: 0, subjectMinutes: {} };
}

function extractHour(session: StudySession): number {
  let hour = session.loggedAtHour;
  if (hour === undefined || !Number.isFinite(hour)) {
    const created = new Date(session.createdAt);
    hour = Number.isNaN(created.getTime()) ? 17 : created.getHours();
  }
  return Math.max(0, Math.min(23, Math.floor(hour)));
}

function extractMonDayIndex(dateStr: string): number {
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return 0;
  return (parsed.getDay() + 6) % 7;
}

function formatHourShort(hour: number): string {
  if (hour === 0) return '12a';
  if (hour === 12) return '12p';
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

function formatHourFull(hour: number): string {
  const next = (hour + 1) % 24;
  const fmt = (h: number) => {
    if (h === 0) return '12am';
    if (h === 12) return '12pm';
    return h < 12 ? `${h}am` : `${h - 12}pm`;
  };
  return `${fmt(hour)}–${fmt(next)}`;
}

function getSlotValue(slot: SlotAggregate, metric: FocusMetric): number {
  if (metric === 'minutes') return slot.minutes;
  if (metric === 'sessions') return slot.sessions;
  return slot.sessions > 0 ? slot.confidenceSum / slot.sessions : 0;
}

function getTopSubject(subjectMinutes: Record<string, number>): string | null {
  let bestSubject: string | null = null;
  let bestMins = 0;
  for (const [subj, mins] of Object.entries(subjectMinutes)) {
    if (mins > bestMins) {
      bestMins = mins;
      bestSubject = subj;
    }
  }
  return bestSubject;
}

function getCellColorClass(
  metric: FocusMetric,
  value: number,
  maxValue: number,
  sessionsCount: number
): string {
  if (sessionsCount === 0 || value <= 0) {
    return 'bg-zinc-100 text-zinc-400 dark:bg-zinc-900/90 dark:text-zinc-600';
  }
  const intensity =
    metric === 'confidence'
      ? Math.max(0, Math.min(1, (value - 1) / 4))
      : maxValue > 0
        ? value / maxValue
        : 0;

  if (metric === 'confidence') {
    if (intensity >= 0.78) return 'bg-emerald-500 text-white';
    if (intensity >= 0.56) return 'bg-teal-500/85 text-white';
    if (intensity >= 0.34)
      return 'bg-teal-300/65 text-zinc-900 dark:bg-teal-500/40 dark:text-teal-100';
    return 'bg-teal-100 text-teal-900 dark:bg-teal-500/20 dark:text-teal-200';
  }

  if (metric === 'sessions') {
    if (intensity >= 0.75) return 'bg-indigo-500 text-white';
    if (intensity >= 0.45) return 'bg-indigo-400/85 text-white';
    if (intensity >= 0.2)
      return 'bg-indigo-300/60 text-zinc-900 dark:bg-indigo-500/40 dark:text-indigo-100';
    return 'bg-indigo-100 text-indigo-900 dark:bg-indigo-500/20 dark:text-indigo-200';
  }

  if (intensity >= 0.75) return 'bg-orange-500 text-white';
  if (intensity >= 0.45) return 'bg-orange-400/85 text-white';
  if (intensity >= 0.2)
    return 'bg-orange-300/65 text-zinc-900 dark:bg-orange-500/40 dark:text-orange-100';
  return 'bg-orange-100 text-orange-900 dark:bg-orange-500/20 dark:text-orange-200';
}

export const PeakFocusHoursChart: React.FC<PeakFocusHoursChartProps> = ({
  sessions,
  subjectPreferences,
  isDark = true,
}) => {
  const [metric, setMetric] = useState<FocusMetric>('minutes');
  const [timeRange, setTimeRange] = useState<TimeRange>('all');
  const [chartMode, setChartMode] = useState<ChartMode>('heatmap');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>('ALL');
  const [selectedCell, setSelectedCell] = useState<{
    dayIdx: number;
    bucketIdx: number;
  } | null>(null);
  const [compareWeekdaysVsWeekend, setCompareWeekdaysVsWeekend] =
    useState<boolean>(false);

  const availableSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      set.add(s.subject);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (subjectFilter !== 'ALL' && s.subject !== subjectFilter) return false;
      if (timeRange === '7d' && !isWithinLastNDays(s.date, 7)) return false;
      if (timeRange === '30d' && !isWithinLastNDays(s.date, 30)) return false;
      return true;
    });
  }, [sessions, subjectFilter, timeRange]);

  const analysis = useMemo(() => {
    const matrix: SlotAggregate[][] = Array.from({ length: 7 }, () =>
      Array.from({ length: 6 }, createEmptySlot)
    );
    const dayTotals: SlotAggregate[] = Array.from({ length: 7 }, createEmptySlot);
    const bucketTotals: SlotAggregate[] = Array.from(
      { length: 6 },
      createEmptySlot
    );
    const hourByDay: SlotAggregate[][] = Array.from({ length: 7 }, () =>
      Array.from({ length: 24 }, createEmptySlot)
    );
    const hourAllDays: SlotAggregate[] = Array.from(
      { length: 24 },
      createEmptySlot
    );

    const accumulate = (target: SlotAggregate, s: StudySession) => {
      target.minutes += s.minutes;
      target.sessions += 1;
      target.confidenceSum += s.confidence;
      target.subjectMinutes[s.subject] =
        (target.subjectMinutes[s.subject] ?? 0) + s.minutes;
    };

    for (const s of filteredSessions) {
      const dayIdx = extractMonDayIndex(s.date);
      const hour = extractHour(s);
      const bucketIdx = Math.max(0, Math.min(5, Math.floor(hour / 4)));
      accumulate(matrix[dayIdx][bucketIdx], s);
      accumulate(dayTotals[dayIdx], s);
      accumulate(bucketTotals[bucketIdx], s);
      accumulate(hourByDay[dayIdx][hour], s);
      accumulate(hourAllDays[hour], s);
    }

    let maxCellValue = 0;
    for (let d = 0; d < 7; d++) {
      for (let b = 0; b < 6; b++) {
        const val = getSlotValue(matrix[d][b], metric);
        if (val > maxCellValue) maxCellValue = val;
      }
    }

    let peakDayIdx: number | null = null;
    let peakDayVal = 0;
    for (let d = 0; d < 7; d++) {
      const slot = dayTotals[d];
      if (slot.sessions === 0) continue;
      const val = getSlotValue(slot, metric);
      if (val > peakDayVal) {
        peakDayVal = val;
        peakDayIdx = d;
      }
    }

    let peakBucketIdx: number | null = null;
    let peakBucketVal = 0;
    for (let b = 0; b < 6; b++) {
      const slot = bucketTotals[b];
      if (slot.sessions === 0) continue;
      const val = getSlotValue(slot, metric);
      if (val > peakBucketVal) {
        peakBucketVal = val;
        peakBucketIdx = b;
      }
    }

    let bestQualityHour: { hour: number; avgConf: number; sessions: number } | null =
      null;
    for (let h = 0; h < 24; h++) {
      const slot = hourAllDays[h];
      if (slot.sessions === 0) continue;
      const avgConf = slot.confidenceSum / slot.sessions;
      if (
        !bestQualityHour ||
        avgConf > bestQualityHour.avgConf ||
        (avgConf === bestQualityHour.avgConf &&
          slot.sessions > bestQualityHour.sessions)
      ) {
        bestQualityHour = { hour: h, avgConf, sessions: slot.sessions };
      }
    }

    const dayBarData = DAY_LABELS.map((label, idx) => {
      const slot = dayTotals[idx];
      const avgConf =
        slot.sessions > 0
          ? Number((slot.confidenceSum / slot.sessions).toFixed(2))
          : 0;
      return {
        dayIdx: idx,
        day: label,
        fullDay: DAY_FULL_LABELS[idx],
        minutes: slot.minutes,
        sessions: slot.sessions,
        confidence: avgConf,
        value:
          metric === 'minutes'
            ? slot.minutes
            : metric === 'sessions'
              ? slot.sessions
              : avgConf,
        topSubject: getTopSubject(slot.subjectMinutes),
      };
    });

    const activeDaysCount = dayTotals.filter((d) => d.sessions > 0).length || 1;
    const weekdayActiveCount =
      dayTotals.slice(0, 5).filter((d) => d.sessions > 0).length || 1;
    const weekendActiveCount =
      dayTotals.slice(5, 7).filter((d) => d.sessions > 0).length || 1;

    const weekdayTotalMinutes = dayTotals
      .slice(0, 5)
      .reduce((sum, d) => sum + d.minutes, 0);
    const weekendTotalMinutes = dayTotals
      .slice(5, 7)
      .reduce((sum, d) => sum + d.minutes, 0);
    const combinedMinutes = weekdayTotalMinutes + weekendTotalMinutes;
    const weekdaySharePct =
      combinedMinutes > 0
        ? Math.round((weekdayTotalMinutes / combinedMinutes) * 100)
        : 0;
    const weekendSharePct =
      combinedMinutes > 0 ? 100 - weekdaySharePct : 0;

    const weekdayHours = Array.from({ length: 24 }, createEmptySlot);
    const weekendHours = Array.from({ length: 24 }, createEmptySlot);
    for (const s of filteredSessions) {
      const dayIdx = extractMonDayIndex(s.date);
      const hour = extractHour(s);
      if (dayIdx < 5) {
        accumulate(weekdayHours[hour], s);
      } else {
        accumulate(weekendHours[hour], s);
      }
    }

    const hourlySeries = Array.from({ length: 24 }, (_, hour) => {
      const slot =
        selectedDay !== null ? hourByDay[selectedDay][hour] : hourAllDays[hour];
      const avgSlot = hourAllDays[hour];
      const wkSlot = weekdayHours[hour];
      const weSlot = weekendHours[hour];
      const conf =
        slot.sessions > 0
          ? Number((slot.confidenceSum / slot.sessions).toFixed(2))
          : 0;
      const avgConf =
        avgSlot.sessions > 0
          ? Number((avgSlot.confidenceSum / avgSlot.sessions).toFixed(2))
          : 0;
      const avgVal =
        metric === 'minutes'
          ? Number((avgSlot.minutes / activeDaysCount).toFixed(1))
          : metric === 'sessions'
            ? Number((avgSlot.sessions / activeDaysCount).toFixed(2))
            : avgConf;
      const val =
        metric === 'minutes'
          ? slot.minutes
          : metric === 'sessions'
            ? slot.sessions
            : conf;
      const weekdayVal =
        metric === 'minutes'
          ? Number((wkSlot.minutes / weekdayActiveCount).toFixed(1))
          : metric === 'sessions'
            ? Number((wkSlot.sessions / weekdayActiveCount).toFixed(2))
            : wkSlot.sessions > 0
              ? Number((wkSlot.confidenceSum / wkSlot.sessions).toFixed(2))
              : 0;
      const weekendVal =
        metric === 'minutes'
          ? Number((weSlot.minutes / weekendActiveCount).toFixed(1))
          : metric === 'sessions'
            ? Number((weSlot.sessions / weekendActiveCount).toFixed(2))
            : weSlot.sessions > 0
              ? Number((weSlot.confidenceSum / weSlot.sessions).toFixed(2))
              : 0;
      return {
        hour,
        label: formatHourShort(hour),
        fullRange: formatHourFull(hour),
        value: val,
        avgBaseline: avgVal,
        weekdayVal,
        weekendVal,
        minutes: slot.minutes,
        sessions: slot.sessions,
        confidence: conf,
        topSubject: getTopSubject(slot.subjectMinutes),
      };
    });

    const topHours = [...hourlySeries]
      .filter((h) => h.sessions > 0)
      .sort((a, b) => {
        if (b.value !== a.value) return b.value - a.value;
        return b.minutes - a.minutes;
      })
      .slice(0, 3);

    return {
      matrix,
      dayTotals,
      bucketTotals,
      maxCellValue,
      peakDayIdx,
      peakDayVal,
      peakBucketIdx,
      peakBucketVal,
      bestQualityHour,
      dayBarData,
      hourlySeries,
      topHours,
      weekdayTotalMinutes,
      weekendTotalMinutes,
      weekdaySharePct,
      weekendSharePct,
    };
  }, [filteredSessions, metric, selectedDay]);

  const metricColor =
    metric === 'confidence'
      ? '#14b8a6'
      : metric === 'sessions'
        ? '#6366f1'
        : '#f97316';

  const metricLabel =
    metric === 'confidence'
      ? 'Avg Confidence'
      : metric === 'sessions'
        ? 'Sessions'
        : 'Focus Time';

  const formatMetricValue = (val: number, short = false) => {
    if (metric === 'minutes') {
      if (val <= 0) return '—';
      return short ? `${Math.round(val)}m` : formatMinutesAsDuration(val);
    }
    if (metric === 'sessions') {
      if (val <= 0) return '—';
      return short ? `${Math.round(val)}` : `${Math.round(val)} ${val === 1 ? 'session' : 'sessions'}`;
    }
    return val > 0 ? (short ? val.toFixed(1) : `${val.toFixed(1)} / 5`) : '—';
  };

  const gridStroke = isDark ? '#27272a' : '#e4e4e7';
  const tickColor = isDark ? '#a1a1aa' : '#52525b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#18181b' : '#ffffff',
    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#f4f4f5' : '#18181b',
  };

  const selectedSlotDetail = selectedCell
    ? {
        dayIdx: selectedCell.dayIdx,
        bucketIdx: selectedCell.bucketIdx,
        slot: analysis.matrix[selectedCell.dayIdx][selectedCell.bucketIdx],
      }
    : null;

  const toggleDaySelection = (dayIdx: number) => {
    setSelectedDay((prev) => (prev === dayIdx ? null : dayIdx));
  };

  return (
    <section
      aria-labelledby="peak-focus-deep-dive-heading"
      data-box-detail="analytics-peak-focus-deep-dive"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header & Primary Controls */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 xl:flex-row xl:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Clock className="h-4 w-4 text-orange-500" aria-hidden="true" />
            <h2
              id="peak-focus-deep-dive-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Peak Focus Hours Deep-Dive
            </h2>
            <span className="rounded-md bg-orange-500/10 px-2 py-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wide text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
              {filteredSessions.length}{' '}
              {filteredSessions.length === 1 ? 'session' : 'sessions'}
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Compare your highest-output focus windows, session quality, and
            hour-by-hour rhythm across every day of the week.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Subject Filter */}
          {availableSubjects.length > 1 && (
            <select
              aria-label="Filter peak focus hours by subject"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setSelectedCell(null);
              }}
              className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
            >
              <option value="ALL">All Subjects</option>
              {availableSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          )}

          {/* Time Range Switcher */}
          <div
            className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-[#0E0E12]"
            role="group"
            aria-label="Time range"
          >
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: '30d', label: '30d' },
                { id: '7d', label: '7d' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTimeRange(opt.id);
                  setSelectedCell(null);
                }}
                aria-pressed={timeRange === opt.id}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeRange === opt.id
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Chart Mode Switcher */}
          <div
            className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-[#0E0E12]"
            role="group"
            aria-label="Visualization mode"
          >
            <button
              type="button"
              onClick={() => setChartMode('heatmap')}
              aria-pressed={chartMode === 'heatmap'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                chartMode === 'heatmap'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Heatmap</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('curve')}
              aria-pressed={chartMode === 'curve'}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                chartMode === 'curve'
                  ? 'bg-orange-600 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <LineChartIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hourly Curve</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Selector + Highlight KPIs */}
      <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="inline-flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Focus metric"
        >
          {(
            [
              {
                id: 'minutes',
                label: 'Focus Time',
                activeClass:
                  'border-orange-500/50 bg-orange-500/15 text-orange-700 dark:border-orange-400/50 dark:bg-orange-500/20 dark:text-orange-200',
              },
              {
                id: 'confidence',
                label: 'Avg Confidence',
                activeClass:
                  'border-teal-500/50 bg-teal-500/15 text-teal-700 dark:border-teal-400/50 dark:bg-teal-500/20 dark:text-teal-200',
              },
              {
                id: 'sessions',
                label: 'Session Count',
                activeClass:
                  'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:border-indigo-400/50 dark:bg-indigo-500/20 dark:text-indigo-200',
              },
            ] as const
          ).map((m) => {
            const active = metric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                aria-pressed={active}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  active
                    ? m.activeClass
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Day Quick Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-1"
          role="group"
          aria-label="Focus on specific weekday"
        >
          <button
            type="button"
            onClick={() => setSelectedDay(null)}
            aria-pressed={selectedDay === null}
            className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              selectedDay === null
                ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            All Days
          </button>
          {DAY_LABELS.map((label, idx) => {
            const active = selectedDay === idx;
            const hasData = analysis.dayTotals[idx].sessions > 0;
            return (
              <button
                key={label}
                type="button"
                onClick={() => toggleDaySelection(idx)}
                aria-pressed={active}
                className={`rounded-md border px-2 py-1 font-mono-tabular text-[11px] font-medium transition-colors ${
                  active
                    ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:border-orange-400 dark:bg-orange-500/20 dark:text-orange-200'
                    : hasData
                      ? 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800'
                      : 'border-zinc-200/70 bg-transparent text-zinc-400 hover:bg-zinc-50 dark:border-zinc-800/70 dark:text-zinc-600 dark:hover:bg-zinc-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 3 Compact Highlight KPI Cards */}
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-start gap-3 rounded-lg border border-zinc-200 bg-zinc-50/90 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-orange-600 dark:text-orange-400">
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Peak Day ({metricLabel})
            </p>
            <p className="mt-0.5 truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-50">
              {analysis.peakDayIdx !== null
                ? DAY_FULL_LABELS[analysis.peakDayIdx]
                : 'No data'}
            </p>
            <p className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
              {analysis.peakDayIdx !== null
                ? formatMetricValue(analysis.peakDayVal)
                : 'Log sessions in this range'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-zinc-200 bg-zinc-50/90 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Peak Time Window
            </p>
            <p className="mt-0.5 truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-50">
              {analysis.peakBucketIdx !== null
                ? `${BUCKET_DEFS[analysis.peakBucketIdx].label}`
                : 'No data'}
            </p>
            <p className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
              {analysis.peakBucketIdx !== null
                ? `${BUCKET_DEFS[analysis.peakBucketIdx].range} · ${formatMetricValue(
                    analysis.peakBucketVal
                  )}`
                : 'Requires at least 1 session'}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-lg border border-zinc-200 bg-zinc-50/90 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Sharpest Clock Hour
            </p>
            <p className="mt-0.5 truncate font-display text-sm font-bold text-zinc-900 dark:text-zinc-50">
              {analysis.bestQualityHour
                ? formatHourFull(analysis.bestQualityHour.hour)
                : 'No data'}
            </p>
            <p className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
              {analysis.bestQualityHour
                ? `${analysis.bestQualityHour.avgConf.toFixed(1)}/5 avg confidence (${analysis.bestQualityHour.sessions} ${analysis.bestQualityHour.sessions === 1 ? 'session' : 'sessions'})`
                : 'Based on session ratings'}
            </p>
          </div>
        </div>
      </div>

      {/* Empty Filtered State */}
      {filteredSessions.length === 0 ? (
        <div className="mt-5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-8 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
          <Sparkles className="mx-auto h-7 w-7 text-zinc-400 dark:text-zinc-600" />
          <p className="mt-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
            No study sessions match these filters
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Try switching to All Time or clearing the subject filter to inspect
            your focus rhythm.
          </p>
          <button
            type="button"
            onClick={() => {
              setTimeRange('all');
              setSubjectFilter('ALL');
              setSelectedDay(null);
              setSelectedCell(null);
            }}
            className="mt-3.5 inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Primary View: Heatmap OR 24-Hour Focus Curve */}
          <div className="xl:col-span-8">
            {chartMode === 'heatmap' ? (
              <div>
                <div className="overflow-x-auto pb-1">
                  <div className="min-w-[560px] space-y-1.5">
                    {/* Column Headers */}
                    <div className="grid grid-cols-[44px_repeat(6,minmax(0,1fr))_60px] gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <div />
                      {BUCKET_DEFS.map((b) => (
                        <div key={b.label} className="text-center">
                          <div className="text-zinc-700 dark:text-zinc-300">
                            {b.label}
                          </div>
                          <div className="font-mono-tabular text-[10px] opacity-75">
                            {b.range}
                          </div>
                        </div>
                      ))}
                      <div className="text-right pr-1 text-zinc-700 dark:text-zinc-300">
                        Total
                      </div>
                    </div>

                    {/* 7 Day Rows */}
                    {analysis.matrix.map((row, dayIdx) => {
                      const isDayHighlighted =
                        selectedDay !== null && selectedDay === dayIdx;
                      const isDayDimmed =
                        selectedDay !== null && selectedDay !== dayIdx;
                      const dayTotalVal = getSlotValue(
                        analysis.dayTotals[dayIdx],
                        metric
                      );
                      return (
                        <div
                          key={DAY_LABELS[dayIdx]}
                          className={`grid grid-cols-[44px_repeat(6,minmax(0,1fr))_60px] items-center gap-1.5 rounded-lg transition-opacity ${
                            isDayDimmed ? 'opacity-40' : 'opacity-100'
                          } ${
                            isDayHighlighted
                              ? 'bg-orange-500/5 ring-1 ring-orange-500/35 dark:bg-orange-500/10'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleDaySelection(dayIdx)}
                            title={`Focus on ${DAY_FULL_LABELS[dayIdx]}`}
                            className={`pr-1 text-right font-mono-tabular text-[11px] font-semibold transition-colors hover:text-orange-600 dark:hover:text-orange-400 ${
                              isDayHighlighted
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {DAY_LABELS[dayIdx]}
                          </button>

                          {row.map((slot, bIdx) => {
                            const val = getSlotValue(slot, metric);
                            const isSelectedCell =
                              selectedCell?.dayIdx === dayIdx &&
                              selectedCell?.bucketIdx === bIdx;
                            const bgClass = getCellColorClass(
                              metric,
                              val,
                              analysis.maxCellValue,
                              slot.sessions
                            );
                            const avgConf =
                              slot.sessions > 0
                                ? (slot.confidenceSum / slot.sessions).toFixed(1)
                                : '—';
                            return (
                              <button
                                key={bIdx}
                                type="button"
                                onClick={() =>
                                  setSelectedCell((prev) =>
                                    prev?.dayIdx === dayIdx &&
                                    prev?.bucketIdx === bIdx
                                      ? null
                                      : { dayIdx, bucketIdx: bIdx }
                                  )
                                }
                                title={`${DAY_FULL_LABELS[dayIdx]} ${BUCKET_DEFS[bIdx].range}: ${formatMinutesAsDuration(slot.minutes)} · ${slot.sessions} ${slot.sessions === 1 ? 'session' : 'sessions'} · Avg conf ${avgConf}`}
                                className={`flex h-9 items-center justify-center rounded-md font-mono-tabular text-[11px] font-medium transition-all hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${bgClass} ${
                                  isSelectedCell
                                    ? 'ring-2 ring-zinc-900 dark:ring-white'
                                    : ''
                                }`}
                              >
                                {slot.sessions > 0
                                  ? formatMetricValue(val, true)
                                  : '·'}
                              </button>
                            );
                          })}

                          <div className="pr-1 text-right font-mono-tabular text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                            {analysis.dayTotals[dayIdx].sessions > 0
                              ? formatMetricValue(dayTotalVal, true)
                              : '·'}
                          </div>
                        </div>
                      );
                    })}

                    {/* Window Totals Row */}
                    <div className="grid grid-cols-[44px_repeat(6,minmax(0,1fr))_60px] items-center gap-1.5 border-t border-zinc-200 pt-2 dark:border-zinc-800/80">
                      <span className="pr-1 text-right text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                        Sum
                      </span>
                      {analysis.bucketTotals.map((slot, bIdx) => (
                        <div
                          key={bIdx}
                          className="text-center font-mono-tabular text-[11px] font-semibold text-zinc-600 dark:text-zinc-400"
                        >
                          {slot.sessions > 0
                            ? formatMetricValue(
                                getSlotValue(slot, metric),
                                true
                              )
                            : '·'}
                        </div>
                      ))}
                      <div />
                    </div>
                  </div>
                </div>

                {/* Heatmap Legend & Hint */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span>
                    Click any cell for window breakdown, or click a day label to
                    compare it.
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span>Low</span>
                    <span className="h-3 w-3 rounded-xs bg-zinc-100 border border-zinc-200 dark:border-zinc-800 dark:bg-zinc-900" />
                    <span
                      className={`h-3 w-3 rounded-xs ${
                        metric === 'confidence'
                          ? 'bg-teal-200 dark:bg-teal-500/25'
                          : metric === 'sessions'
                            ? 'bg-indigo-200 dark:bg-indigo-500/25'
                            : 'bg-orange-200 dark:bg-orange-500/25'
                      }`}
                    />
                    <span
                      className={`h-3 w-3 rounded-xs ${
                        metric === 'confidence'
                          ? 'bg-teal-400/80'
                          : metric === 'sessions'
                            ? 'bg-indigo-400/80'
                            : 'bg-orange-400/80'
                      }`}
                    />
                    <span
                      className={`h-3 w-3 rounded-xs ${
                        metric === 'confidence'
                          ? 'bg-emerald-500'
                          : metric === 'sessions'
                            ? 'bg-indigo-500'
                            : 'bg-orange-500'
                      }`}
                    />
                    <span>High</span>
                  </div>
                </div>

                {/* Selected Cell Breakdown Panel */}
                {selectedSlotDetail && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
                      <div>
                        <span className="font-display font-semibold text-zinc-900 dark:text-zinc-100">
                          {DAY_FULL_LABELS[selectedSlotDetail.dayIdx]} ·{' '}
                          {BUCKET_DEFS[selectedSlotDetail.bucketIdx].label}
                        </span>
                        <span className="ml-1.5 font-mono-tabular text-[11px] text-zinc-500">
                          ({BUCKET_DEFS[selectedSlotDetail.bucketIdx].range})
                        </span>
                      </div>
                      <span className="font-mono-tabular text-zinc-700 dark:text-zinc-300">
                        {formatMinutesAsDuration(
                          selectedSlotDetail.slot.minutes
                        )}
                      </span>
                      <span className="font-mono-tabular text-zinc-700 dark:text-zinc-300">
                        {selectedSlotDetail.slot.sessions}{' '}
                        {selectedSlotDetail.slot.sessions === 1
                          ? 'session'
                          : 'sessions'}
                      </span>
                      {selectedSlotDetail.slot.sessions > 0 && (
                        <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                          {(
                            selectedSlotDetail.slot.confidenceSum /
                            selectedSlotDetail.slot.sessions
                          ).toFixed(1)}
                          /5 avg conf.
                        </span>
                      )}
                      {(() => {
                        const topSubj = getTopSubject(
                          selectedSlotDetail.slot.subjectMinutes
                        );
                        return topSubj ? (
                          <SubjectBadge
                            subject={topSubj}
                            preferences={subjectPreferences}
                            size="sm"
                          />
                        ) : null;
                      })()}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCell(null)}
                      aria-label="Close selected window breakdown"
                      className="rounded-md p-1 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* 24-Hour Focus Curve View */
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {compareWeekdaysVsWeekend
                      ? `Weekday (Mon–Fri) vs Weekend (Sat–Sun) · ${metricLabel}`
                      : selectedDay !== null
                        ? `${DAY_FULL_LABELS[selectedDay]} Hourly ${metricLabel} vs Weekday Avg`
                        : `All Days Combined · 24-Hour ${metricLabel} Curve`}
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedDay !== null && !compareWeekdaysVsWeekend && (
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        Dashed = avg per active weekday
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setCompareWeekdaysVsWeekend((v) => !v);
                        if (!compareWeekdaysVsWeekend) setSelectedDay(null);
                      }}
                      aria-pressed={compareWeekdaysVsWeekend}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        compareWeekdaysVsWeekend
                          ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/20 dark:text-indigo-200'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:bg-zinc-800'
                      }`}
                    >
                      Compare Weekday vs Weekend
                    </button>
                  </div>
                </div>

                <div className="h-[260px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height={260}>
                    <ComposedChart
                      data={analysis.hourlySeries}
                      margin={{ top: 10, right: 12, left: -14, bottom: 8 }}
                    >
                      <defs>
                        <linearGradient
                          id="peakFocusCurveGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor={metricColor}
                            stopOpacity={0.35}
                          />
                          <stop
                            offset="95%"
                            stopColor={metricColor}
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                        <linearGradient
                          id="peakWeekdayGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#6366f1"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#6366f1"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={gridStroke}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: tickColor, fontSize: 10 }}
                        axisLine={{ stroke: gridStroke }}
                        tickLine={false}
                        interval={2}
                      />
                      <YAxis
                        domain={metric === 'confidence' ? [0, 5] : [0, 'auto']}
                        allowDecimals={metric === 'confidence'}
                        tick={{ fill: tickColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) =>
                          metric === 'minutes' ? `${v}m` : `${v}`
                        }
                      />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelFormatter={(_label, payload) =>
                          payload?.[0]?.payload?.fullRange ?? ''
                        }
                        formatter={(
                          value: unknown,
                          name: unknown,
                          item: {
                            payload?: {
                              sessions?: number;
                              minutes?: number;
                              confidence?: number;
                              topSubject?: string | null;
                            };
                          }
                        ) => {
                          const num = Number(value ?? 0);
                          if (name === 'weekdayVal') {
                            return [
                              metric === 'minutes'
                                ? `${Math.round(num)}m avg/day`
                                : metric === 'sessions'
                                  ? `${num.toFixed(1)} avg/day`
                                  : `${num.toFixed(1)} / 5`,
                              'Weekdays (Mon–Fri)',
                            ];
                          }
                          if (name === 'weekendVal') {
                            return [
                              metric === 'minutes'
                                ? `${Math.round(num)}m avg/day`
                                : metric === 'sessions'
                                  ? `${num.toFixed(1)} avg/day`
                                  : `${num.toFixed(1)} / 5`,
                              'Weekends (Sat–Sun)',
                            ];
                          }
                          if (name === 'avgBaseline') {
                            return [
                              metric === 'minutes'
                                ? `${Math.round(num)}m avg/day`
                                : metric === 'sessions'
                                  ? `${num.toFixed(1)} avg/day`
                                  : `${num.toFixed(1)} / 5`,
                              'Weekday Average',
                            ];
                          }
                          const p = item?.payload;
                          const extra =
                            p && (p.sessions ?? 0) > 0
                              ? ` · ${p.sessions} ${p.sessions === 1 ? 'session' : 'sessions'}${
                                  p.topSubject ? ` · Top: ${p.topSubject}` : ''
                                }`
                              : '';
                          return [
                            `${formatMetricValue(num)}${extra}`,
                            metricLabel,
                          ];
                        }}
                      />
                      {compareWeekdaysVsWeekend ? (
                        <>
                          <Area
                            type="monotone"
                            dataKey="weekdayVal"
                            stroke="#6366f1"
                            strokeWidth={2}
                            fill="url(#peakWeekdayGrad)"
                          />
                          <Line
                            type="monotone"
                            dataKey="weekendVal"
                            stroke="#14b8a6"
                            strokeWidth={2.25}
                            dot={false}
                          />
                        </>
                      ) : (
                        <>
                          <Area
                            type="monotone"
                            dataKey="value"
                            stroke={metricColor}
                            strokeWidth={2.25}
                            fill="url(#peakFocusCurveGrad)"
                          />
                          {selectedDay !== null && (
                            <Line
                              type="monotone"
                              dataKey="avgBaseline"
                              stroke={isDark ? '#a1a1aa' : '#52525b'}
                              strokeWidth={1.75}
                              strokeDasharray="4 4"
                              dot={false}
                            />
                          )}
                        </>
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>

                {compareWeekdaysVsWeekend && (
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-zinc-600 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                      <span>Weekdays (Mon–Fri avg)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
                      <span>Weekends (Sat–Sun avg)</span>
                    </span>
                  </div>
                )}

                {/* Top 3 Peak Clock Hours */}
                {analysis.topHours.length > 0 && !compareWeekdaysVsWeekend && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-2.5 text-xs dark:border-zinc-800/80">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Top Hours:
                    </span>
                    {analysis.topHours.map((h, i) => (
                      <span
                        key={h.hour}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono-tabular text-[11px] text-zinc-800 dark:border-zinc-800 dark:bg-[#0F0F13] dark:text-zinc-200"
                      >
                        <span className="font-semibold text-orange-600 dark:text-orange-400">
                          #{i + 1}
                        </span>
                        <span>{h.fullRange}</span>
                        <span className="text-zinc-500">
                          ({formatMetricValue(h.value, true)})
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Panel: Day-of-Week Focus Comparison Bar Chart */}
          <div className="flex flex-col rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13] xl:col-span-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Day-of-Week Comparison
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Click any bar to isolate that day
                </p>
              </div>
              {selectedDay !== null && (
                <button
                  type="button"
                  onClick={() => setSelectedDay(null)}
                  className="rounded px-1.5 py-0.5 text-[11px] font-medium text-orange-600 hover:bg-orange-500/10 dark:text-orange-400"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="h-[220px] w-full min-w-0 flex-1">
              <ResponsiveContainer width="100%" height={220}>
                <BarChart
                  data={analysis.dayBarData}
                  margin={{ top: 6, right: 6, left: -18, bottom: 2 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={gridStroke}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={metric === 'confidence' ? [0, 5] : [0, 'auto']}
                    allowDecimals={metric === 'confidence'}
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) =>
                      metric === 'minutes' ? `${v}m` : `${v}`
                    }
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark
                        ? 'rgba(255,255,255,0.04)'
                        : 'rgba(0,0,0,0.04)',
                    }}
                    contentStyle={tooltipStyle}
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.fullDay ?? ''
                    }
                    formatter={(
                      value: unknown,
                      _name: unknown,
                      item: {
                        payload?: {
                          sessions?: number;
                          topSubject?: string | null;
                        };
                      }
                    ) => {
                      const num = Number(value ?? 0);
                      const p = item?.payload;
                      const detail =
                        p && (p.sessions ?? 0) > 0 && p.topSubject
                          ? ` · Top: ${p.topSubject}`
                          : '';
                      return [`${formatMetricValue(num)}${detail}`, metricLabel];
                    }}
                  />
                  <Bar
                    dataKey="value"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={32}
                    onClick={(_data, idx) => {
                      if (typeof idx === 'number') toggleDaySelection(idx);
                    }}
                    className="cursor-pointer"
                  >
                    {analysis.dayBarData.map((entry) => {
                      const isPeak = analysis.peakDayIdx === entry.dayIdx;
                      const isSelected = selectedDay === entry.dayIdx;
                      const isDimmed = selectedDay !== null && !isSelected;
                      const fill = isSelected || isPeak
                        ? metricColor
                        : isDark
                          ? '#3f3f46'
                          : '#cbd5e1';
                      return (
                        <Cell
                          key={entry.day}
                          fill={fill}
                          fillOpacity={isDimmed ? 0.35 : 1}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {selectedDay !== null && (
              <div className="mt-3 rounded-md border border-zinc-200 bg-white px-3 py-2 text-[11px] dark:border-zinc-800 dark:bg-[#141418]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {DAY_FULL_LABELS[selectedDay]}
                  </span>
                  <span className="font-mono-tabular text-zinc-600 dark:text-zinc-400">
                    {formatMinutesAsDuration(
                      analysis.dayTotals[selectedDay].minutes
                    )}{' '}
                    · {analysis.dayTotals[selectedDay].sessions}{' '}
                    {analysis.dayTotals[selectedDay].sessions === 1
                      ? 'session'
                      : 'sessions'}
                  </span>
                </div>
              </div>
            )}

            {/* Weekday vs Weekend Split */}
            <div className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800/80">
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className="text-indigo-600 dark:text-indigo-400">
                  Weekdays {analysis.weekdaySharePct}%
                </span>
                <span className="text-teal-600 dark:text-teal-400">
                  Weekends {analysis.weekendSharePct}%
                </span>
              </div>
              <div className="mt-1.5 flex h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full bg-indigo-500 transition-all duration-500"
                  style={{ width: `${analysis.weekdaySharePct}%` }}
                />
                <div
                  className="h-full bg-teal-500 transition-all duration-500"
                  style={{ width: `${analysis.weekendSharePct}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                <span>
                  {formatMinutesAsDuration(analysis.weekdayTotalMinutes)}
                </span>
                <span>
                  {formatMinutesAsDuration(analysis.weekendTotalMinutes)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
