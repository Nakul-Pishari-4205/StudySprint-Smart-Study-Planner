import type { ExamCountdown, PlannedStudyBlock } from '../types/study';
import { getCurrentWeekDaysMonToSun, getLocalDateString } from './dateUtils';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function formatLocalIcsDateTime(dateStr: string, timeHHMM: string, addMinutes = 0): string {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  const [hh, mm] = timeHHMM.split(':').map((n) => Number.parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0);
  if (addMinutes !== 0) {
    dt.setMinutes(dt.getMinutes() + addMinutes);
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}` +
    `T${pad(dt.getHours())}${pad(dt.getMinutes())}00`
  );
}

function addOneDayCompact(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, (d || 1) + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}`;
}

export function buildIcsContent(options: {
  blocks?: PlannedStudyBlock[];
  exams?: ExamCountdown[];
  calendarName?: string;
}): { content: string; eventCount: number } {
  const { blocks = [], exams = [], calendarName = 'StudySprint Schedule' } = options;
  const nowStamp = formatUtcStamp(new Date());
  const todayStr = getLocalDateString();
  const weekDays = getCurrentWeekDaysMonToSun();

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudySprint//Smart Study Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  let eventCount = 0;

  // 1. Export upcoming & scheduled exams as All-Day events with a 24h reminder
  exams.forEach((exam) => {
    const compactDate = exam.date.replace(/-/g, '');
    if (!/^\d{8}$/.test(compactDate)) return;
    const nextDay = addOneDayCompact(exam.date);
    const summary = exam.subject
      ? `Exam: ${exam.name} (${exam.subject})`
      : `Exam: ${exam.name}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:studysprint-exam-${exam.id}@studysprint.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${compactDate}`,
      `DTEND;VALUE=DATE:${nextDay}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText('Scheduled in StudySprint Exam Prep Hub.')}`,
      'BEGIN:VALARM',
      'TRIGGER:-P1D',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Tomorrow: ${summary}`)}`,
      'END:VALARM',
      'END:VEVENT'
    );
    eventCount += 1;
  });

  // 2. Export weekly study planner blocks with 12-week recurrence
  blocks.forEach((block) => {
    const slot = weekDays.find((w) => w.dayOfWeek === block.dayOfWeek);
    const baseDate = slot?.date || todayStr;
    const startLocal = formatLocalIcsDateTime(baseDate, block.startTime, 0);
    const endLocal = formatLocalIcsDateTime(
      baseDate,
      block.startTime,
      Math.max(10, block.durationMinutes || 30)
    );
    const prefix = block.blockType === 'break' ? 'Break' : 'Study';
    const summary = block.topic
      ? `${prefix}: ${block.subject} — ${block.topic}`
      : `${prefix}: ${block.subject}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:studysprint-block-${block.id}@studysprint.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART:${startLocal}`,
      `DTEND:${endLocal}`,
      'RRULE:FREQ=WEEKLY;COUNT=12',
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(
        `Duration: ${block.durationMinutes} min · Priority: ${block.priority || 'medium'}`
      )}`,
      'END:VEVENT'
    );
    eventCount += 1;
  });

  lines.push('END:VCALENDAR');
  return { content: `${lines.join('\r\n')}\r\n`, eventCount };
}

export function downloadIcsFile(options: {
  blocks?: PlannedStudyBlock[];
  exams?: ExamCountdown[];
  filename?: string;
  calendarName?: string;
}): number {
  const { content, eventCount } = buildIcsContent(options);
  if (eventCount === 0) return 0;

  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = options.filename || `studysprint-schedule-${getLocalDateString()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return eventCount;
}
