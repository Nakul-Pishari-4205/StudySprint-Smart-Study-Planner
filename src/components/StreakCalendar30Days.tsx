import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Flame,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { DailyStreak30DayPoint } from '../types/study';
import {
  formatMinutesAsDuration,
  formatReadableDate,
} from '../utils/dateUtils';

interface StreakCalendar30DaysProps {
  days: DailyStreak30DayPoint[];
  dailyStreakGoalMinutes: number;
  activeDaysLast30Days: number;
  goalMetDaysLast30Days: number;
  totalMinutesLast30Days: number;
  startedInLast30DaysDate: string | null;
  firstEverSessionDate: string | null;
  studyStreakDays: number;
  onUpdateDailyStreakGoalMinutes: (minutes: number) => void;
  onOpenNewSessionForDate: (dateStr: string) => void;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAILY_MINUTE_PRESETS = [1, 5, 10, 15, 30, 60];

export const StreakCalendar30Days: React.FC<StreakCalendar30DaysProps> = ({
  days,
  dailyStreakGoalMinutes,
  activeDaysLast30Days,
  goalMetDaysLast30Days,
  totalMinutesLast30Days,
  startedInLast30DaysDate,
  firstEverSessionDate,
  studyStreakDays,
  onUpdateDailyStreakGoalMinutes,
  onOpenNewSessionForDate,
}) => {
  const todayDate = days[days.length - 1]?.date ?? '';
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [thresholdInput, setThresholdInput] = useState(
    String(dailyStreakGoalMinutes)
  );
  const [thresholdError, setThresholdError] = useState('');

  useEffect(() => {
    if (!days.some((d) => d.date === selectedDate)) {
      setSelectedDate(todayDate);
    }
  }, [days, selectedDate, todayDate]);

  useEffect(() => {
    if (!editingThreshold) {
      setThresholdInput(String(dailyStreakGoalMinutes));
    }
  }, [dailyStreakGoalMinutes, editingThreshold]);

  const leadingSpacerCount = days[0]?.weekdayIndex ?? 0;
  const selectedDay =
    days.find((d) => d.date === selectedDate) ?? days[days.length - 1] ?? null;

  const firstWindowDate = days[0]?.date ?? '';
  const startedBeforeWindow = Boolean(
    firstEverSessionDate &&
      firstWindowDate &&
      firstEverSessionDate < firstWindowDate
  );

  const handleSaveThreshold = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = thresholdInput.trim();
    const parsed = Number(trimmed);
    if (
      !trimmed ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 720
    ) {
      setThresholdError('Enter a whole number between 1 and 720 minutes.');
      return;
    }
    setThresholdError('');
    onUpdateDailyStreakGoalMinutes(parsed);
    setEditingThreshold(false);
  };

  return (
    <section
      data-box-detail="streak-calendar-30d"
      aria-labelledby="streak-calendar-30d-heading"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-500/40 bg-teal-500/12 text-teal-600 dark:text-teal-400">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="streak-calendar-30d-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                30-Day Consistency Calendar
              </h2>
              {studyStreakDays > 0 && (
                <span
                  tabIndex={0}
                  title={`${studyStreakDays}-day streak · ${totalMinutesLast30Days} min logged over last 30 days`}
                  className="group relative inline-flex cursor-default items-center gap-1 rounded-md bg-orange-500/12 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-orange-700 transition-all duration-200 ease-out hover:scale-105 hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-300"
                >
                  <Flame className="h-3 w-3 transition-transform duration-200 group-hover:scale-110" />
                  <span>{studyStreakDays}d streak</span>
                  <span
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-left text-[11px] font-normal text-zinc-100 opacity-0 shadow-xl transition-all duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <span className="block font-semibold text-orange-300">
                      {studyStreakDays}-day active streak
                    </span>
                    <span className="block font-mono-tabular text-zinc-300">
                      {totalMinutesLast30Days} min logged in last 30 days
                    </span>
                  </span>
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              See when you started in the last 30 days. Even 1 minute counts as
              studied, while{' '}
              <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                {dailyStreakGoalMinutes}+ min
              </span>{' '}
              marks your daily goal as reached.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setThresholdInput(String(dailyStreakGoalMinutes));
              setThresholdError('');
              setEditingThreshold((prev) => !prev);
            }}
            aria-expanded={editingThreshold}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-teal-500/50 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:text-teal-300 whitespace-nowrap"
          >
            <Pencil className="h-3 w-3" />
            <span>Daily Goal: {dailyStreakGoalMinutes}m</span>
          </button>
          {startedInLast30DaysDate && (
            <button
              type="button"
              onClick={() => setSelectedDate(startedInLast30DaysDate)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap"
            >
              <Flag className="h-3 w-3" />
              <span>View Start Day</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Daily Threshold Configurator */}
      {editingThreshold && (
        <form
          onSubmit={handleSaveThreshold}
          noValidate
          className="mt-4 rounded-xl border border-teal-500/40 bg-teal-500/5 p-3.5 dark:bg-teal-500/10"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="daily-streak-goal-minutes-input"
              className="text-xs font-semibold text-zinc-800 dark:text-zinc-100"
            >
              Daily Study Goal Threshold (minutes required for Goal Met)
            </label>
            <button
              type="button"
              onClick={() => {
                setEditingThreshold(false);
                setThresholdError('');
              }}
              aria-label="Close daily goal editor"
              className="rounded p-1 text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {DAILY_MINUTE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setThresholdInput(String(preset));
                  setThresholdError('');
                  onUpdateDailyStreakGoalMinutes(preset);
                }}
                className={`min-h-[30px] rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-medium transition-colors ${
                  dailyStreakGoalMinutes === preset
                    ? 'border-teal-500 bg-teal-500/20 text-teal-800 dark:text-teal-200'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:border-teal-500/50 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300'
                }`}
              >
                {preset}m
              </button>
            ))}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              id="daily-streak-goal-minutes-input"
              type="number"
              min="1"
              max="720"
              step="1"
              value={thresholdInput}
              onChange={(e) => {
                setThresholdInput(e.target.value);
                if (thresholdError) setThresholdError('');
              }}
              className="min-h-[36px] w-24 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
            />
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              minutes / day
            </span>
            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Save</span>
            </button>
          </div>
          {thresholdError && (
            <p
              className="mt-1.5 text-xs text-red-600 dark:text-red-400"
              role="alert"
            >
              {thresholdError}
            </p>
          )}
        </form>
      )}

      {/* 4 Summary Metrics */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Active Days (1m+)
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100">
            {activeDaysLast30Days} / 30
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Goal Met ({dailyStreakGoalMinutes}m+)
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-teal-600 dark:text-teal-400">
            {goalMetDaysLast30Days} / 30
          </p>
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Started (Last 30d)
          </p>
          <p className="mt-1 truncate font-mono-tabular text-sm font-bold text-indigo-700 dark:text-indigo-300 sm:text-base">
            {startedInLast30DaysDate
              ? formatReadableDate(startedInLast30DaysDate).replace(/,\s*\d{4}$/, '')
              : 'No logs yet'}
          </p>
          {startedBeforeWindow && firstEverSessionDate && (
            <p className="mt-0.5 truncate text-[10px] text-zinc-500">
              First overall: {formatReadableDate(firstEverSessionDate)}
            </p>
          )}
        </div>
        <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            30-Day Study Time
          </p>
          <p className="mt-1 font-mono-tabular text-lg font-bold text-orange-600 dark:text-orange-400">
            {formatMinutesAsDuration(totalMinutesLast30Days)}
          </p>
        </div>
      </div>

      {/* 7-Column Weekday Calendar Grid for Last 30 Days */}
      <div className="mt-4">
        <div
          className="mb-1.5 grid grid-cols-7 gap-1 text-center sm:gap-2"
          aria-hidden="true"
        >
          {WEEKDAY_HEADERS.map((wd) => (
            <span
              key={wd}
              className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              {wd}
            </span>
          ))}
        </div>

        <div
          className="grid grid-cols-7 gap-1 sm:gap-2"
          role="grid"
          aria-label="Last 30 days study consistency calendar"
        >
          {Array.from({ length: leadingSpacerCount }).map((_, idx) => (
            <div
              key={`spacer-${idx}`}
              aria-hidden="true"
              className="min-h-[52px] rounded-lg border border-transparent sm:min-h-[60px]"
            />
          ))}

          {days.map((day, idx) => {
            const isSelected = selectedDay?.date === day.date;
            const showMonthTag = idx === 0 || day.dayNumber === '1';
            const highIntensity =
              day.goalMet &&
              day.minutes >= Math.max(dailyStreakGoalMinutes * 3, 60);

            let tileStyle =
              'border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-[#0E0E12] dark:text-zinc-500 dark:hover:border-zinc-700';

            if (day.goalMet) {
              tileStyle = highIntensity
                ? 'border-emerald-500/60 bg-emerald-500/22 text-emerald-950 hover:bg-emerald-500/30 dark:bg-emerald-500/25 dark:text-emerald-100'
                : 'border-teal-500/50 bg-teal-500/15 text-teal-900 hover:bg-teal-500/25 dark:bg-teal-500/20 dark:text-teal-100';
            } else if (day.studied) {
              tileStyle =
                'border-amber-500/50 bg-amber-500/12 text-amber-900 hover:bg-amber-500/20 dark:bg-amber-500/15 dark:text-amber-200';
            }

            const exactMinutesText = `${day.minutes} min logged`;
            const statusLabel = day.goalMet
              ? `Goal met · ${exactMinutesText} (${day.sessions} ${
                  day.sessions === 1 ? 'session' : 'sessions'
                })`
              : day.studied
                ? `Studied · ${exactMinutesText} (${day.sessions} ${
                    day.sessions === 1 ? 'session' : 'sessions'
                  }, below ${dailyStreakGoalMinutes}m goal)`
                : '0 min logged';

            const tooltipAlignClass =
              day.weekdayIndex <= 1
                ? 'left-0'
                : day.weekdayIndex >= 5
                  ? 'right-0'
                  : 'left-1/2 -translate-x-1/2';

            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedDate(day.date)}
                aria-pressed={isSelected}
                aria-label={`${day.fullLabel}: ${statusLabel}${day.isStartInWindow ? ', start day in last 30 days' : ''}${day.isToday ? ', today' : ''}`}
                title={`${day.fullLabel}: ${statusLabel}`}
                className={`group relative flex min-h-[52px] min-w-0 flex-col items-center justify-between rounded-lg border p-1 text-center transition-all duration-200 ease-out hover:z-20 hover:scale-[1.06] hover:shadow-md focus-visible:z-20 focus-visible:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98] sm:min-h-[60px] sm:p-1.5 ${tileStyle} ${
                  isSelected
                    ? 'ring-2 ring-indigo-500 ring-offset-1 dark:ring-offset-[#141418]'
                    : day.isToday
                      ? 'ring-2 ring-orange-500/65'
                      : ''
                }`}
              >
                <div className="flex w-full items-center justify-between gap-0.5 leading-none">
                  <span className="truncate text-[9px] font-medium opacity-75">
                    {showMonthTag ? day.monthShort : ''}
                  </span>
                  {day.isStartInWindow ? (
                    <Flag
                      className="h-2.5 w-2.5 shrink-0 text-indigo-600 transition-transform duration-200 group-hover:scale-110 dark:text-indigo-300"
                      aria-label="Started here in last 30 days"
                    />
                  ) : day.goalMet ? (
                    <CheckCircle2
                      className="h-2.5 w-2.5 shrink-0 text-teal-600 transition-transform duration-200 group-hover:scale-110 dark:text-teal-300"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>

                <span className="font-mono-tabular text-xs font-bold leading-none text-zinc-900 dark:text-zinc-100">
                  {day.dayNumber}
                </span>

                <span className="max-w-full truncate font-mono-tabular text-[9px] font-semibold leading-none sm:text-[10px]">
                  {day.studied ? formatMinutesAsDuration(day.minutes) : '—'}
                </span>

                {/* Styled Hover/Focus Tooltip with Exact Session Minutes */}
                <span
                  role="tooltip"
                  className={`pointer-events-none absolute bottom-full z-30 mb-2 ${tooltipAlignClass} scale-95 whitespace-nowrap rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-left text-[11px] font-normal text-zinc-100 opacity-0 shadow-xl transition-all duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 dark:border-zinc-700 dark:bg-zinc-950`}
                >
                  <span className="block font-semibold text-white">
                    {day.fullLabel}
                    {day.isToday
                      ? ' · Today'
                      : day.isStartInWindow
                        ? ' · Started'
                        : ''}
                  </span>
                  <span
                    className={`mt-0.5 block font-mono-tabular font-medium ${
                      day.goalMet
                        ? 'text-teal-300'
                        : day.studied
                          ? 'text-amber-300'
                          : 'text-zinc-400'
                    }`}
                  >
                    {day.studied
                      ? `${day.minutes} min logged (${day.sessions} ${
                          day.sessions === 1 ? 'session' : 'sessions'
                        })`
                      : '0 min logged'}
                  </span>
                  {day.subjects.length > 0 && (
                    <span className="mt-0.5 block max-w-[200px] truncate text-[10px] text-zinc-300">
                      {day.subjects.join(', ')}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-zinc-300 bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12]" />
          <span>0m</span>
        </span>
        {dailyStreakGoalMinutes > 1 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-amber-500/60 bg-amber-500/20" />
            <span>1–{dailyStreakGoalMinutes - 1}m (Light study)</span>
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-teal-500/60 bg-teal-500/25" />
          <span>{dailyStreakGoalMinutes}m+ (Goal met)</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded border border-emerald-500/70 bg-emerald-500/35" />
          <span>Deep focus ({Math.max(dailyStreakGoalMinutes * 3, 60)}m+)</span>
        </span>
        <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
          <Flag className="h-3 w-3" />
          <span>Started (30d)</span>
        </span>
      </div>

      {/* Selected Day Inspector Strip */}
      {selectedDay && (
        <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:flex-row sm:items-center">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedDay.fullLabel}
              </span>
              {selectedDay.isToday && (
                <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                  Today
                </span>
              )}
              {selectedDay.isStartInWindow && (
                <span className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                  <Flag className="h-2.5 w-2.5" />
                  <span>Started in Last 30d</span>
                </span>
              )}
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  selectedDay.goalMet
                    ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                    : selectedDay.studied
                      ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                {selectedDay.goalMet
                  ? `Goal Met (${dailyStreakGoalMinutes}m+)`
                  : selectedDay.studied
                    ? `Light Study (< ${dailyStreakGoalMinutes}m)`
                    : 'No Study Logged'}
              </span>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {selectedDay.studied ? (
                <>
                  <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                    {formatMinutesAsDuration(selectedDay.minutes)}
                  </span>{' '}
                  logged across {selectedDay.sessions}{' '}
                  {selectedDay.sessions === 1 ? 'session' : 'sessions'}
                  {selectedDay.subjects.length > 0 && (
                    <> · {selectedDay.subjects.join(', ')}</>
                  )}
                </>
              ) : (
                'No sessions recorded on this date.'
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenNewSessionForDate(selectedDay.date)}
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/12 px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              Log for {selectedDay.monthShort} {selectedDay.dayNumber}
            </span>
          </button>
        </div>
      )}
    </section>
  );
};
