/**
 * Local calendar date utilities.
 * Uses local year/month/day arithmetic to avoid UTC timezone drift.
 */

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(
  dateStr: string
): { year: number; month: number; day: number; date: Date } | null {
  if (typeof dateStr !== 'string') return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1900 || year > 2100) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > 31) return null;

  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day, date: candidate };
}

export function isValidCalendarDate(dateStr: string): boolean {
  return parseLocalDate(dateStr) !== null;
}

export function isFutureLocalDate(
  dateStr: string,
  referenceDate: Date = new Date()
): boolean {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return false;
  const todayStr = getLocalDateString(referenceDate);
  return dateStr.trim() > todayStr;
}

export function shiftLocalDate(dateStr: string, deltaDays: number): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return getLocalDateString();
  const d = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return getLocalDateString(d);
}

/**
 * Exact integer calendar days between two YYYY-MM-DD strings (later - earlier).
 * Uses Date.UTC on exact local Y/M/D components to stay immune to DST transitions.
 */
export function daysBetweenLocalDates(
  earlierStr: string,
  laterStr: string
): number {
  const a = parseLocalDate(earlierStr);
  const b = parseLocalDate(laterStr);
  if (!a || !b) return 0;

  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

/**
 * Returns YYYY-MM-DD strings for the last N calendar days including today.
 * Example for N=7: [today - 6 days, ..., today].
 */
export function getLastNDaysDates(
  n: number = 7,
  referenceDate: Date = new Date()
): string[] {
  const todayStr = getLocalDateString(referenceDate);
  const dates: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    dates.push(shiftLocalDate(todayStr, -i));
  }
  return dates;
}

/**
 * Checks whether dateStr falls in the last N calendar days inclusive of today,
 * explicitly excluding any future dates.
 */
export function isWithinLastNDays(
  dateStr: string,
  n: number = 7,
  referenceDate: Date = new Date()
): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  const normalized = dateStr.trim();
  const todayStr = getLocalDateString(referenceDate);
  const startStr = shiftLocalDate(todayStr, -(n - 1));
  return normalized >= startStr && normalized <= todayStr;
}

/**
 * Checks whether dateStr falls in the previous 7-day window [today - 13, today - 7].
 */
export function isWithinPrevious7Days(
  dateStr: string,
  referenceDate: Date = new Date()
): boolean {
  if (!isValidCalendarDate(dateStr)) return false;
  const normalized = dateStr.trim();
  const todayStr = getLocalDateString(referenceDate);
  const startStr = shiftLocalDate(todayStr, -13);
  const endStr = shiftLocalDate(todayStr, -7);
  return normalized >= startStr && normalized <= endStr;
}

export function formatReadableDate(dateStr: string): string {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return dateStr;
  return parsed.date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortWeekdayDate(dateStr: string): {
  shortLabel: string;
  fullLabel: string;
} {
  const parsed = parseLocalDate(dateStr);
  if (!parsed) return { shortLabel: dateStr, fullLabel: dateStr };
  const shortLabel = parsed.date.toLocaleDateString('en-US', {
    weekday: 'short',
  });
  const fullLabel = parsed.date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return { shortLabel, fullLabel };
}

export function formatCurrentHeaderDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMinutesAsDuration(totalMinutes: number): string {
  const rounded = Math.round(totalMinutes);
  if (rounded < 60) {
    return `${rounded}m`;
  }
  const hrs = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export function formatHoursClean(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) {
    return '0';
  }
  const rounded = Math.round(hours * 100) / 100;
  if (rounded === 0) {
    return '0.01';
  }
  return rounded.toFixed(2).replace(/\.?0+$/, '');
}

const WEEKDAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const WEEKDAY_NAMES_SHORT = [
  'Sun',
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
] as const;

export interface WeekDaySlot {
  dayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  date: string;
  shortDay: string;
  fullDay: string;
  dateLabel: string;
  isToday: boolean;
}

/**
 * Returns the 7 calendar days (Monday -> Sunday) of the current week containing referenceDate.
 */
export function getCurrentWeekDaysMonToSun(
  referenceDate: Date = new Date()
): WeekDaySlot[] {
  const todayStr = getLocalDateString(referenceDate);
  const currentDow = referenceDate.getDay(); // 0=Sun..6=Sat
  const offsetFromMonday = (currentDow + 6) % 7; // Mon=0, Tue=1, ..., Sun=6
  const mondayStr = shiftLocalDate(todayStr, -offsetFromMonday);

  const slots: WeekDaySlot[] = [];
  for (let i = 0; i < 7; i++) {
    const dateStr = shiftLocalDate(mondayStr, i);
    const parsed = parseLocalDate(dateStr);
    const dow = (parsed ? parsed.date.getDay() : (i + 1) % 7) as
      | 0
      | 1
      | 2
      | 3
      | 4
      | 5
      | 6;
    const dateLabel = parsed
      ? parsed.date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })
      : dateStr;
    slots.push({
      dayOfWeek: dow,
      date: dateStr,
      shortDay: WEEKDAY_NAMES_SHORT[dow],
      fullDay: WEEKDAY_NAMES_FULL[dow],
      dateLabel,
      isToday: dateStr === todayStr,
    });
  }
  return slots;
}

export function formatClockTime(hhmm: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const hour24 = Number(match[1]);
  const mins = match[2];
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${mins} ${period}`;
}

export function formatTimeRange(
  startTime: string,
  durationMinutes: number
): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime.trim());
  if (!match) return startTime;
  const startTotalMins = Number(match[1]) * 60 + Number(match[2]);
  const endTotalMins = (startTotalMins + Math.round(durationMinutes)) % (24 * 60);
  const endHH = String(Math.floor(endTotalMins / 60)).padStart(2, '0');
  const endMM = String(endTotalMins % 60).padStart(2, '0');
  return `${formatClockTime(startTime)} – ${formatClockTime(`${endHH}:${endMM}`)}`;
}

