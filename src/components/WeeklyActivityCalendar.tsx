import React from 'react';
import { CheckCircle2, CircleDashed } from 'lucide-react';
import { DailyActivityPoint } from '../types/study';
import { formatMinutesAsDuration } from '../utils/dateUtils';

interface WeeklyActivityCalendarProps {
  days: DailyActivityPoint[];
  compact?: boolean;
}

export const WeeklyActivityCalendar: React.FC<WeeklyActivityCalendarProps> = ({
  days,
  compact = false,
}) => {
  return (
    <div
      className="grid grid-cols-7 gap-1 sm:gap-2"
      role="list"
      aria-label="7-day study activity calendar"
    >
      {days.map((day, index) => {
        const hasStudied = day.sessions > 0;
        const isToday = index === days.length - 1;
        const weekdayShort = day.shortLabel.split(' ')[0];
        const dayNum = day.date.slice(8);

        const tooltipAlignClass =
          index <= 1
            ? 'left-0'
            : index >= 5
              ? 'right-0'
              : 'left-1/2 -translate-x-1/2';

        return (
          <div
            key={day.date}
            role="listitem"
            tabIndex={0}
            title={`${day.fullLabel}: ${
              hasStudied
                ? `${day.minutes} min logged (${day.sessions} ${
                    day.sessions === 1 ? 'session' : 'sessions'
                  })`
                : '0 min logged'
            }`}
            className={`group relative flex min-w-0 flex-col items-center justify-between rounded-lg border text-center transition-all duration-200 ease-out hover:z-20 hover:scale-[1.05] hover:shadow-md focus-visible:z-20 focus-visible:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
              compact ? 'px-0.5 py-2 sm:px-1' : 'px-0.5 py-2 sm:px-2 sm:py-2.5'
            } ${
              hasStudied
                ? 'border-orange-500/40 bg-orange-500/12 text-orange-800 hover:bg-orange-500/20 dark:bg-orange-500/15 dark:text-orange-200 dark:hover:bg-orange-500/25'
                : 'border-zinc-200 bg-zinc-50 text-zinc-500 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-[#0E0E12] dark:text-zinc-500 dark:hover:border-zinc-700'
            } ${isToday ? 'ring-1 ring-orange-500/50' : ''}`}
          >
            <span className="text-[10px] font-medium uppercase tracking-wide opacity-80">
              {weekdayShort}
            </span>
            <span className="mt-0.5 font-mono-tabular text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {dayNum}
            </span>
            <div className="mt-1.5">
              {hasStudied ? (
                <CheckCircle2
                  className="h-3.5 w-3.5 text-orange-600 transition-transform duration-200 group-hover:scale-110 dark:text-orange-400"
                  aria-label="Studied"
                />
              ) : (
                <CircleDashed
                  className="h-3.5 w-3.5 text-zinc-400 dark:text-zinc-600"
                  aria-label="No study session"
                />
              )}
            </div>
            {!compact && (
              <span className="mt-1 max-w-full truncate font-mono-tabular text-[9px] font-medium sm:text-[10px]">
                {hasStudied ? formatMinutesAsDuration(day.minutes) : '—'}
              </span>
            )}

            <span
              role="tooltip"
              className={`pointer-events-none absolute bottom-full z-30 mb-2 ${tooltipAlignClass} scale-95 whitespace-nowrap rounded-lg border border-zinc-700/80 bg-zinc-900 px-2.5 py-1.5 text-left text-[11px] font-normal text-zinc-100 opacity-0 shadow-xl transition-all duration-150 ease-out group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100 dark:border-zinc-700 dark:bg-zinc-950`}
            >
              <span className="block font-semibold text-white">
                {day.fullLabel}
                {isToday ? ' · Today' : ''}
              </span>
              <span
                className={`mt-0.5 block font-mono-tabular font-medium ${
                  hasStudied ? 'text-orange-300' : 'text-zinc-400'
                }`}
              >
                {hasStudied
                  ? `${day.minutes} min logged (${day.sessions} ${
                      day.sessions === 1 ? 'session' : 'sessions'
                    })`
                  : '0 min logged'}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
};
