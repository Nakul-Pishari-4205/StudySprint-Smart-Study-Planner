import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  Snowflake,
  Trophy,
} from 'lucide-react';
import type { StudySession } from '../types/study';
import {
  formatMinutesAsDuration,
  formatReadableDate,
  getLocalDateString,
  shiftLocalDate,
} from '../utils/dateUtils';

interface MonthlyCalendarHeatmapProps {
  sessions: StudySession[];
  dailyStreakGoalMinutes: number;
  streakFreezeDates?: string[];
  currentStreakDays: number;
  longestStreakDays: number;
  onOpenNewSessionForDate?: (dateStr: string) => void;
}

interface DayCellData {
  dateStr: string;
  dayNum: number;
  minutes: number;
  sessionsCount: number;
  subjects: Array<{ subject: string; minutes: number }>;
  isGoalMet: boolean;
  isFrozen: boolean;
  isFuture: boolean;
  isToday: boolean;
  inStreakRun: boolean;
  streakRunLength: number;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getHeatTier(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 30) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
}

export const MonthlyCalendarHeatmap: React.FC<MonthlyCalendarHeatmapProps> = ({
  sessions,
  dailyStreakGoalMinutes,
  streakFreezeDates = [],
  currentStreakDays,
  longestStreakDays,
  onOpenNewSessionForDate,
}) => {
  const todayDate = useMemo(() => new Date(), []);
  const todayStr = useMemo(() => getLocalDateString(todayDate), [todayDate]);
  const currentYear = todayDate.getFullYear();
  const currentMonth = todayDate.getMonth(); // 0-11

  const [viewYear, setViewYear] = useState<number>(currentYear);
  const [viewMonth, setViewMonth] = useState<number>(currentMonth);
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const isViewingCurrentMonth =
    viewYear === currentYear && viewMonth === currentMonth;

  // Aggregate all sessions by date once
  const sessionsByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        minutes: number;
        count: number;
        subjectMinutes: Map<string, number>;
      }
    >();

    for (const s of sessions) {
      const existing = map.get(s.date);
      if (existing) {
        existing.minutes += s.minutes;
        existing.count += 1;
        existing.subjectMinutes.set(
          s.subject,
          (existing.subjectMinutes.get(s.subject) ?? 0) + s.minutes
        );
      } else {
        const subjectMinutes = new Map<string, number>();
        subjectMinutes.set(s.subject, s.minutes);
        map.set(s.date, {
          minutes: s.minutes,
          count: 1,
          subjectMinutes,
        });
      }
    }
    return map;
  }, [sessions]);

  const freezeSet = useMemo(() => new Set(streakFreezeDates), [streakFreezeDates]);

  // Compute global unbroken streak run membership across all studied/frozen dates up to today
  const streakRunLengthByDate = useMemo(() => {
    const runMap = new Map<string, number>();
    const activeDates = new Set<string>();
    for (const [d, info] of sessionsByDate.entries()) {
      if (info.minutes > 0 && d <= todayStr) {
        activeDates.add(d);
      }
    }
    for (const fd of freezeSet) {
      if (fd <= todayStr) {
        activeDates.add(fd);
      }
    }

    const sortedDates = Array.from(activeDates).sort((a, b) => a.localeCompare(b));
    let i = 0;
    while (i < sortedDates.length) {
      const runDates: string[] = [sortedDates[i]];
      let j = i + 1;
      while (
        j < sortedDates.length &&
        sortedDates[j] === shiftLocalDate(sortedDates[j - 1], 1)
      ) {
        runDates.push(sortedDates[j]);
        j += 1;
      }
      const studiedInRun = runDates.filter((d) => {
        const info = sessionsByDate.get(d);
        return Boolean(info && info.minutes > 0);
      }).length;
      for (const rd of runDates) {
        runMap.set(rd, studiedInRun);
      }
      i = j;
    }
    return runMap;
  }, [sessionsByDate, freezeSet, todayStr]);

  const monthData = useMemo(() => {
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun..6=Sat
    const mm = String(viewMonth + 1).padStart(2, '0');

    const cells: DayCellData[] = [];
    let activeDaysInMonth = 0;
    let goalMetDaysInMonth = 0;
    let frozenDaysInMonth = 0;
    let totalMinutesInMonth = 0;
    let totalSessionsInMonth = 0;
    let bestMonthStreak = 0;
    let runningMonthStreak = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const dd = String(day).padStart(2, '0');
      const dateStr = `${viewYear}-${mm}-${dd}`;
      const info = sessionsByDate.get(dateStr);
      const minutes = info?.minutes ?? 0;
      const sessionsCount = info?.count ?? 0;
      const isFuture = dateStr > todayStr;
      const isToday = dateStr === todayStr;
      const isFrozen = !isFuture && freezeSet.has(dateStr) && minutes === 0;
      const isGoalMet = minutes >= dailyStreakGoalMinutes;
      const streakRunLength = streakRunLengthByDate.get(dateStr) ?? 0;
      const inStreakRun = streakRunLength >= 2;

      if (!isFuture) {
        if (minutes > 0) {
          activeDaysInMonth += 1;
          totalMinutesInMonth += minutes;
          totalSessionsInMonth += sessionsCount;
          runningMonthStreak += 1;
          if (runningMonthStreak > bestMonthStreak) {
            bestMonthStreak = runningMonthStreak;
          }
        } else if (isFrozen) {
          frozenDaysInMonth += 1;
        } else {
          runningMonthStreak = 0;
        }
        if (isGoalMet) {
          goalMetDaysInMonth += 1;
        }
      }

      const subjects = info
        ? Array.from(info.subjectMinutes.entries())
            .map(([subject, mins]) => ({ subject, minutes: mins }))
            .sort((a, b) => b.minutes - a.minutes)
        : [];

      cells.push({
        dateStr,
        dayNum: day,
        minutes,
        sessionsCount,
        subjects,
        isGoalMet,
        isFrozen,
        isFuture,
        isToday,
        inStreakRun,
        streakRunLength,
      });
    }

    const elapsedDaysInMonth = isViewingCurrentMonth
      ? todayDate.getDate()
      : `${viewYear}-${mm}` > todayStr.slice(0, 7)
        ? 0
        : daysInMonth;

    const consistencyPercent =
      elapsedDaysInMonth > 0
        ? Math.min(100, Math.round((activeDaysInMonth / elapsedDaysInMonth) * 100))
        : 0;

    return {
      firstWeekday,
      daysInMonth,
      trailingSpacers: (7 - ((firstWeekday + daysInMonth) % 7)) % 7,
      cells,
      activeDaysInMonth,
      elapsedDaysInMonth,
      consistencyPercent,
      goalMetDaysInMonth,
      frozenDaysInMonth,
      totalMinutesInMonth,
      totalSessionsInMonth,
      bestMonthStreak,
    };
  }, [
    viewYear,
    viewMonth,
    sessionsByDate,
    freezeSet,
    todayStr,
    todayDate,
    dailyStreakGoalMinutes,
    streakRunLengthByDate,
    isViewingCurrentMonth,
  ]);

  // Keep selected date sensible when switching months
  useEffect(() => {
    const mm = String(viewMonth + 1).padStart(2, '0');
    const prefix = `${viewYear}-${mm}-`;
    if (selectedDate.startsWith(prefix)) return;

    if (isViewingCurrentMonth) {
      setSelectedDate(todayStr);
      return;
    }
    const busiestDay = [...monthData.cells]
      .filter((c) => c.minutes > 0)
      .sort((a, b) => b.minutes - a.minutes)[0];
    setSelectedDate(busiestDay?.dateStr ?? `${prefix}01`);
  }, [viewYear, viewMonth, isViewingCurrentMonth, todayStr, monthData.cells, selectedDate]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (isViewingCurrentMonth) return;
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToCurrentMonth = () => {
    setViewYear(currentYear);
    setViewMonth(currentMonth);
    setSelectedDate(todayStr);
  };

  const selectedCell =
    monthData.cells.find((c) => c.dateStr === selectedDate) ??
    monthData.cells[0] ??
    null;

  return (
    <section
      aria-labelledby="monthly-calendar-heatmap-heading"
      data-box-detail="analytics-monthly-heatmap"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header + Month Controls */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="monthly-calendar-heatmap-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Monthly Consistency Heatmap &amp; Streak History
              </h2>
              {currentStreakDays > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-orange-700 dark:text-orange-300">
                  <Flame className="h-3 w-3" />
                  <span>{currentStreakDays}d active streak</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Daily study intensity across the month. Colors reflect logged minutes; streak runs and freeze days highlight unbroken consistency.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 self-start sm:self-auto">
          {!isViewingCurrentMonth && (
            <button
              type="button"
              onClick={handleJumpToCurrentMonth}
              className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              This Month
            </button>
          )}
          <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-white hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[132px] px-2 text-center font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={handleNextMonth}
              disabled={isViewingCurrentMonth}
              aria-label="Next month"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-white hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Month KPI Summary Row */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Monthly Consistency</p>
          <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
            {monthData.consistencyPercent}%
          </p>
          <p className="font-mono-tabular text-[11px] text-zinc-500">
            {monthData.activeDaysInMonth}/{monthData.elapsedDaysInMonth} active days
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Month Study Volume</p>
          <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
            {formatMinutesAsDuration(monthData.totalMinutesInMonth)}
          </p>
          <p className="font-mono-tabular text-[11px] text-zinc-500">
            {monthData.totalSessionsInMonth}{' '}
            {monthData.totalSessionsInMonth === 1 ? 'session' : 'sessions'}
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Best Streak in Month</p>
          <p className="mt-0.5 flex items-center gap-1.5 font-mono-tabular text-base font-bold text-orange-600 dark:text-orange-400">
            <Trophy className="h-3.5 w-3.5" />
            <span>{monthData.bestMonthStreak} days</span>
          </p>
          <p className="font-mono-tabular text-[11px] text-zinc-500">
            All-time record: {longestStreakDays}d
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Daily Goal Met</p>
          <p className="mt-0.5 font-mono-tabular text-base font-bold text-emerald-600 dark:text-emerald-400">
            {monthData.goalMetDaysInMonth} days
          </p>
          <p className="font-mono-tabular text-[11px] text-zinc-500">
            Target: {dailyStreakGoalMinutes}m/day
            {monthData.frozenDaysInMonth > 0
              ? ` · ${monthData.frozenDaysInMonth} freeze`
              : ''}
          </p>
        </div>
      </div>

      {/* Calendar Heatmap Grid */}
      <div className="mt-5">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
          {WEEKDAY_HEADERS.map((dayLabel) => (
            <div key={dayLabel} className="py-1">
              {dayLabel}
            </div>
          ))}
        </div>

        <div
          className="mt-1 grid grid-cols-7 gap-1.5"
          role="grid"
          aria-label={`${MONTH_NAMES[viewMonth]} ${viewYear} study consistency heatmap`}
        >
          {Array.from({ length: monthData.firstWeekday }).map((_, idx) => (
            <div
              key={`lead-${idx}`}
              aria-hidden="true"
              className="h-14 rounded-lg bg-transparent sm:h-16"
            />
          ))}

          {monthData.cells.map((cell) => {
            const tier = getHeatTier(cell.minutes);
            const isSelected = selectedDate === cell.dateStr;

            let surfaceClasses =
              'border-zinc-200 bg-zinc-100/80 text-zinc-500 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-[#0E0E12] dark:text-zinc-500 dark:hover:border-zinc-700';

            if (cell.isFuture) {
              surfaceClasses =
                'border-dashed border-zinc-200/80 bg-zinc-50/40 text-zinc-400 opacity-60 dark:border-zinc-800/60 dark:bg-[#0B0B0F] dark:text-zinc-600';
            } else if (cell.isFrozen) {
              surfaceClasses =
                'border-sky-500/40 bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300';
            } else if (tier === 1) {
              surfaceClasses =
                'border-emerald-400/45 bg-emerald-200/75 text-emerald-950 hover:bg-emerald-200 dark:border-emerald-700/60 dark:bg-emerald-950/75 dark:text-emerald-200';
            } else if (tier === 2) {
              surfaceClasses =
                'border-emerald-500/50 bg-emerald-300/85 text-emerald-950 hover:bg-emerald-300 dark:border-emerald-600/70 dark:bg-emerald-800/75 dark:text-emerald-100';
            } else if (tier === 3) {
              surfaceClasses =
                'border-emerald-500/70 bg-emerald-500/80 text-white hover:bg-emerald-500 dark:border-emerald-500/80 dark:bg-emerald-600/85 dark:text-white';
            } else if (tier === 4) {
              surfaceClasses =
                'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-500 dark:border-emerald-400 dark:bg-emerald-500 dark:text-zinc-950';
            }

            const tooltipText = cell.isFuture
              ? `${formatReadableDate(cell.dateStr)} · Upcoming`
              : cell.isFrozen
                ? `${formatReadableDate(cell.dateStr)} · Streak Freeze used`
                : cell.minutes > 0
                  ? `${formatReadableDate(cell.dateStr)} · ${formatMinutesAsDuration(cell.minutes)} (${cell.sessionsCount} ${cell.sessionsCount === 1 ? 'session' : 'sessions'})`
                  : `${formatReadableDate(cell.dateStr)} · 0 min logged`;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDate(cell.dateStr)}
                title={tooltipText}
                aria-label={tooltipText}
                aria-pressed={isSelected}
                className={`group relative flex h-14 flex-col justify-between rounded-lg border p-1.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 sm:h-16 sm:p-2 ${surfaceClasses} ${
                  isSelected
                    ? 'ring-2 ring-orange-500 ring-offset-1 ring-offset-white dark:ring-offset-[#141418]'
                    : cell.isToday
                      ? 'ring-1 ring-orange-500/70'
                      : ''
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="font-mono-tabular text-[11px] font-semibold leading-none sm:text-xs">
                    {cell.dayNum}
                  </span>
                  <span className="flex items-center gap-0.5">
                    {cell.isFrozen && (
                      <Snowflake className="h-3 w-3 shrink-0 text-sky-600 dark:text-sky-300" />
                    )}
                    {!cell.isFuture && cell.minutes > 0 && cell.inStreakRun && (
                      <Flame
                        className={`h-3 w-3 shrink-0 ${
                          tier >= 3
                            ? 'text-amber-200 dark:text-amber-300'
                            : 'text-orange-500 dark:text-orange-400'
                        }`}
                      />
                    )}
                  </span>
                </div>

                <div className="w-full truncate font-mono-tabular text-[10px] font-medium leading-tight">
                  {cell.isFuture ? (
                    <span className="opacity-50">—</span>
                  ) : cell.isFrozen ? (
                    <span>Freeze</span>
                  ) : cell.minutes > 0 ? (
                    <span>{formatMinutesAsDuration(cell.minutes)}</span>
                  ) : (
                    <span className="opacity-45">0m</span>
                  )}
                </div>
              </button>
            );
          })}

          {Array.from({ length: monthData.trailingSpacers }).map((_, idx) => (
            <div
              key={`trail-${idx}`}
              aria-hidden="true"
              className="h-14 rounded-lg bg-transparent sm:h-16"
            />
          ))}
        </div>

        {/* Intensity Scale Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span>Part of multi-day streak run</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Snowflake className="h-3.5 w-3.5 text-sky-500" />
              <span>Streak Freeze day</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <span>Less</span>
            <span
              title="0 min"
              className="h-3.5 w-3.5 rounded-sm border border-zinc-300 bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12]"
            />
            <span
              title="1–29 min"
              className="h-3.5 w-3.5 rounded-sm border border-emerald-400/50 bg-emerald-200/80 dark:border-emerald-700/70 dark:bg-emerald-950/80"
            />
            <span
              title="30–59 min"
              className="h-3.5 w-3.5 rounded-sm border border-emerald-500/60 bg-emerald-300/90 dark:border-emerald-600/75 dark:bg-emerald-800/80"
            />
            <span
              title="60–119 min"
              className="h-3.5 w-3.5 rounded-sm border border-emerald-500/80 bg-emerald-500/85 dark:border-emerald-500 dark:bg-emerald-600"
            />
            <span
              title="120+ min"
              className="h-3.5 w-3.5 rounded-sm border border-emerald-600 bg-emerald-600 dark:border-emerald-400 dark:bg-emerald-500"
            />
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Selected Day Inspector */}
      {selectedCell && (
        <div className="mt-4 flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0F0F13] sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {formatReadableDate(selectedCell.dateStr)}
              </span>
              {selectedCell.isToday && (
                <span className="rounded-md bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                  Today
                </span>
              )}
              {selectedCell.isGoalMet && (
                <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Daily Goal Met
                </span>
              )}
              {selectedCell.isFrozen && (
                <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                  <Snowflake className="h-3 w-3" />
                  <span>Streak Freeze</span>
                </span>
              )}
              {selectedCell.streakRunLength >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  <Flame className="h-3 w-3" />
                  <span>{selectedCell.streakRunLength}d streak run</span>
                </span>
              )}
            </div>

            {selectedCell.isFuture ? (
              <p className="mt-1 text-xs text-zinc-500">
                Future calendar date — plan study blocks ahead in Study Planner.
              </p>
            ) : selectedCell.minutes > 0 ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-300">
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                  {formatMinutesAsDuration(selectedCell.minutes)}
                </span>
                <span className="text-zinc-400">·</span>
                <span>
                  {selectedCell.sessionsCount}{' '}
                  {selectedCell.sessionsCount === 1 ? 'session' : 'sessions'}
                </span>
                {selectedCell.subjects.map((sub) => (
                  <span
                    key={sub.subject}
                    className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                  >
                    {sub.subject} ({formatMinutesAsDuration(sub.minutes)})
                  </span>
                ))}
              </div>
            ) : selectedCell.isFrozen ? (
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Streak Freeze protected your study streak on this rest day.
              </p>
            ) : (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                No study sessions logged on this date.
              </p>
            )}
          </div>

          {onOpenNewSessionForDate && !selectedCell.isFuture && (
            <button
              type="button"
              onClick={() => onOpenNewSessionForDate(selectedCell.dateStr)}
              className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-orange-500/35 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Session</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};
