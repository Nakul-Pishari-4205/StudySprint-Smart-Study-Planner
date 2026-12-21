import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  Coffee,
  Download,
  Edit3,
  Globe,
  GraduationCap,
  GripVertical,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  ExamCountdown,
  FocusTimerState,
  HolidayEntry,
  PlannedStudyBlock,
  PlannerBlockType,
  SubjectPreferencesMap,
  SyllabusChapter,
  TaskPriority,
  WeekdayNumber,
} from '../types/study';
import type { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import { DashboardAnalytics } from '../utils/analytics';
import {
  daysBetweenLocalDates,
  formatHoursClean,
  formatMinutesAsDuration,
  formatTimeRange,
  getCurrentWeekDaysMonToSun,
  getLocalDateString,
} from '../utils/dateUtils';
import { SUPPORTED_HOLIDAY_COUNTRIES } from '../utils/onlineServices';
import { downloadIcsFile } from '../utils/icsExport';
import { SubjectBadge } from '../components/SubjectBadge';

interface PlannerViewProps {
  blocks: PlannedStudyBlock[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  analytics: DashboardAnalytics;
  exams: ExamCountdown[];
  onAddBlock: (
    block: Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>
  ) => void;
  onUpdateBlock: (
    id: string,
    updates: Partial<
      Pick<
        PlannedStudyBlock,
        | 'dayOfWeek'
        | 'startTime'
        | 'durationMinutes'
        | 'subject'
        | 'topic'
        | 'priority'
        | 'blockType'
      >
    >
  ) => void;
  onDeleteBlock: (id: string) => void;
  onToggleBlockComplete: (id: string, dateStr: string) => void;
  onAutoGeneratePlan: () => void;
  onAddMultipleBlocks?: (
    blocks: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>>
  ) => void;
  onRescheduleMissed?: () => void;
  chapters?: SyllabusChapter[];
  quizAnalytics?: QuizAnalyticsSummary;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
  onStartFocusOrLog: (
    subject: string,
    durationMinutes: number,
    dateStr: string,
    topic?: string,
    blockId?: string
  ) => void;
  focusTimer?: FocusTimerState;
  onStartBlockTimer?: (params: {
    subject: string;
    durationMinutes: number;
    blockId: string;
    dateStr: string;
    topic?: string;
  }) => void;
  isOnline: boolean;
  holidayCountry: string;
  holidays: HolidayEntry[];
  holidaysLoading: boolean;
  onChangeHolidayCountry: (code: string) => void;
  onRefreshHolidays: () => void;
}

const DURATION_PRESETS = [25, 45, 60, 90] as const;

export const PlannerView: React.FC<PlannerViewProps> = ({
  blocks,
  availableSubjects,
  subjectPreferences,
  analytics,
  exams,
  onAddBlock,
  onUpdateBlock,
  onDeleteBlock,
  onToggleBlockComplete,
  onAutoGeneratePlan,
  onAddMultipleBlocks,
  onRescheduleMissed,
  chapters = [],
  quizAnalytics,
  onNotify,
  onStartFocusOrLog,
  focusTimer,
  onStartBlockTimer,
  isOnline,
  holidayCountry,
  holidays,
  holidaysLoading,
  onChangeHolidayCountry,
  onRefreshHolidays,
}) => {
  const weekSlots = useMemo(() => getCurrentWeekDaysMonToSun(), []);
  const todayStr = getLocalDateString();
  const todaySlot = weekSlots.find((s) => s.isToday) ?? weekSlots[0];

  const [mobileSelectedDay, setMobileSelectedDay] = useState<
    WeekdayNumber | 'all'
  >(todaySlot.dayOfWeek);

  const [formOpen, setFormOpen] = useState<boolean>(blocks.length === 0);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [dayOfWeek, setDayOfWeek] = useState<WeekdayNumber>(
    todaySlot.dayOfWeek
  );
  const [startTime, setStartTime] = useState<string>('17:00');
  const [durationMinutes, setDurationMinutes] = useState<string>('45');
  const [subject, setSubject] = useState<string>(
    availableSubjects[0] ?? 'Mathematics'
  );
  const [customSubject, setCustomSubject] = useState<string>('');
  const [topic, setTopic] = useState<string>('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [blockType, setBlockType] = useState<PlannerBlockType>('study');
  const [formError, setFormError] = useState<string>('');
  const [aiBuilding, setAiBuilding] = useState<boolean>(false);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<WeekdayNumber | null>(null);

  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [dailySelectedDay, setDailySelectedDay] = useState<WeekdayNumber>(
    todaySlot.dayOfWeek
  );
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedMonthDate, setSelectedMonthDate] = useState<string>(todayStr);

  const [pulsingBlockKeys, setPulsingBlockKeys] = useState<Record<string, boolean>>({});
  const pulseTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = pulseTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const handleToggleBlockWithPulse = (
    blockId: string,
    slotDate: string,
    currentlyCompleted: boolean
  ) => {
    const key = `${blockId}:${slotDate}`;
    if (!currentlyCompleted) {
      setPulsingBlockKeys((prev) => ({ ...prev, [key]: true }));
      if (pulseTimersRef.current[key]) {
        window.clearTimeout(pulseTimersRef.current[key]);
      }
      pulseTimersRef.current[key] = window.setTimeout(() => {
        setPulsingBlockKeys((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        delete pulseTimersRef.current[key];
      }, 560);
    }
    onToggleBlockComplete(blockId, slotDate);
  };

  const subjectChoices = useMemo(() => {
    const set = new Set<string>(availableSubjects);
    for (const b of blocks) {
      if (b.subject.trim()) set.add(b.subject.trim());
    }
    return Array.from(set);
  }, [availableSubjects, blocks]);

  const blocksByDay = useMemo(() => {
    const map = new Map<WeekdayNumber, PlannedStudyBlock[]>();
    for (const slot of weekSlots) {
      map.set(slot.dayOfWeek, []);
    }
    for (const b of blocks) {
      const list = map.get(b.dayOfWeek);
      if (list) {
        list.push(b);
      }
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.startTime.localeCompare(b.startTime));
    }
    return map;
  }, [blocks, weekSlots]);

  const weeklySummary = useMemo(() => {
    let totalMinutes = 0;
    let completedBlocks = 0;
    const activeDays = new Set<WeekdayNumber>();

    for (const slot of weekSlots) {
      const dayBlocks = blocksByDay.get(slot.dayOfWeek) ?? [];
      if (dayBlocks.length > 0) {
        activeDays.add(slot.dayOfWeek);
      }
      for (const b of dayBlocks) {
        totalMinutes += b.durationMinutes;
        if (b.completedDates.includes(slot.date)) {
          completedBlocks += 1;
        }
      }
    }

    return {
      totalMinutes,
      totalHours: totalMinutes / 60,
      totalBlocks: blocks.length,
      completedBlocks,
      activeDaysCount: activeDays.size,
    };
  }, [blocks.length, blocksByDay, weekSlots]);

  const proactiveCue = useMemo(() => {
    const upcomingExam = exams.find((e) => {
      const diff = daysBetweenLocalDates(todayStr, e.date);
      return diff >= 0 && diff <= 14;
    });
    if (upcomingExam) {
      const daysLeft = daysBetweenLocalDates(todayStr, upcomingExam.date);
      return `Upcoming exam: ${upcomingExam.name}${
        upcomingExam.subject ? ` (${upcomingExam.subject})` : ''
      } in ${daysLeft === 0 ? 'today' : `${daysLeft}d`}. Prioritize extra revision blocks this week.`;
    }
    if (analytics.weakestSubject) {
      return `${analytics.weakestSubject.subject} has your lowest confidence (${analytics.weakestSubject.averageConfidence.toFixed(
        1
      )}/5). Auto-Suggest can schedule extra focus blocks for it.`;
    }
    const inactiveSubject = analytics.subjectStatsAllTime
      .filter((st) => st.daysSinceLastStudied >= 3)
      .sort((a, b) => b.daysSinceLastStudied - a.daysSinceLastStudied)[0];
    if (inactiveSubject) {
      return `${inactiveSubject.subject} hasn't been studied in ${inactiveSubject.daysSinceLastStudied} days. Schedule a refresher block to keep balance.`;
    }
    return 'Plan your weekly study blocks below, or click Auto-Suggest Plan to generate a balanced timetable.';
  }, [
    analytics.subjectStatsAllTime,
    analytics.weakestSubject,
    exams,
    todayStr,
  ]);

  const resetForm = (targetDay: WeekdayNumber = todaySlot.dayOfWeek) => {
    setEditingBlockId(null);
    setDayOfWeek(targetDay);
    setStartTime('17:00');
    setDurationMinutes('45');
    setSubject(subjectChoices[0] ?? 'Mathematics');
    setCustomSubject('');
    setTopic('');
    setPriority('medium');
    setBlockType('study');
    setFormError('');
  };

  const openAddForDay = (targetDay: WeekdayNumber) => {
    resetForm(targetDay);
    setFormOpen(true);
  };

  const openEditBlock = (block: PlannedStudyBlock) => {
    setEditingBlockId(block.id);
    setDayOfWeek(block.dayOfWeek);
    setStartTime(block.startTime);
    setDurationMinutes(String(block.durationMinutes));
    if (subjectChoices.includes(block.subject)) {
      setSubject(block.subject);
      setCustomSubject('');
    } else {
      setSubject('__custom__');
      setCustomSubject(block.subject);
    }
    setTopic(block.topic);
    setPriority(block.priority ?? 'medium');
    setBlockType(block.blockType ?? 'study');
    setFormError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedSubject =
      blockType === 'break'
        ? 'Break'
        : (subject === '__custom__' ? customSubject : subject).trim();
    if (!resolvedSubject) {
      setFormError('Please select or enter a subject.');
      return;
    }
    if (!/^([01]\d|2[0-3]):([0-5]\d)$/.test(startTime.trim())) {
      setFormError('Please enter a valid start time.');
      return;
    }
    const mins = Number(durationMinutes);
    if (!Number.isFinite(mins) || mins < 5 || mins > 360) {
      setFormError('Duration must be between 5 and 360 minutes.');
      return;
    }

    setFormError('');
    if (editingBlockId) {
      onUpdateBlock(editingBlockId, {
        dayOfWeek,
        startTime: startTime.trim(),
        durationMinutes: Math.round(mins),
        subject: resolvedSubject,
        topic: topic.trim(),
        priority,
        blockType,
      });
    } else {
      onAddBlock({
        dayOfWeek,
        startTime: startTime.trim(),
        durationMinutes: Math.round(mins),
        subject: resolvedSubject,
        topic: topic.trim(),
        priority,
        blockType,
      });
    }

    resetForm(dayOfWeek);
    setFormOpen(false);
  };

  const handleBuildAISchedule = async () => {
    if (!onAddMultipleBlocks || aiBuilding) return;
    if (!isOnline) {
      onNotify?.('error', 'AI Weekly Schedule needs Online mode.');
      return;
    }
    setAiBuilding(true);
    try {
      const response = await fetch('/api/ai/suggest-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          availableHoursPerDay: Math.max(1, Math.min(6, Math.round(analytics.weeklyGoalHours / 7) || 2)),
          startHour: 17,
          exams: exams.slice(0, 6).map((e) => ({ name: e.name, date: e.date, subject: e.subject })),
          chapters: chapters
            .filter((c) => c.status !== 'fully-revised')
            .slice(0, 15)
            .map((c) => ({ title: c.title, subject: c.subjectName, status: c.status, difficulty: c.difficulty })),
          weakTopics: (quizAnalytics?.weakTopics ?? []).slice(0, 8).map((w) => `${w.subject}: ${w.topic}`),
          subjects: availableSubjects.slice(0, 8),
        }),
      });
      const data = (await response.json()) as {
        blocks?: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>>;
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.blocks) || data.blocks.length === 0) {
        throw new Error(data.error || 'Could not generate AI schedule.');
      }
      onAddMultipleBlocks(data.blocks);
    } catch (error) {
      onNotify?.(
        'error',
        error instanceof Error ? error.message : 'Unable to generate AI schedule.'
      );
    } finally {
      setAiBuilding(false);
    }
  };

  const handleDropOnDay = (targetDay: WeekdayNumber) => {
    if (!draggingId) return;
    const dragged = blocks.find((b) => b.id === draggingId);
    if (dragged && dragged.dayOfWeek !== targetDay) {
      onUpdateBlock(draggingId, { dayOfWeek: targetDay });
    }
    setDraggingId(null);
    setDragOverDay(null);
  };

  const renderBlockCard = (
    block: PlannedStudyBlock,
    slotDate: string,
    compact = false
  ) => {
    const isCompleted = block.completedDates.includes(slotDate);
    const logDate = slotDate > todayStr ? todayStr : slotDate;
    const isBlockTimed =
      Boolean(focusTimer?.isRunning) &&
      focusTimer?.linkedBlock?.blockId === block.id;
    const timerClock = focusTimer
      ? `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
          2,
          '0'
        )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`
      : '';

    return (
      <div
        key={block.id}
        draggable
        onDragStart={(e) => {
          setDraggingId(block.id);
          e.dataTransfer.setData('text/plain', block.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggingId(null);
          setDragOverDay(null);
        }}
        className={`group rounded-lg border p-2.5 transition-all ${
          draggingId === block.id ? 'opacity-50' : ''
        } ${
          isBlockTimed
            ? 'border-orange-500/60 bg-orange-500/[0.08]'
            : isCompleted
              ? 'border-emerald-500/40 bg-emerald-500/[0.08] dark:bg-emerald-500/[0.09]'
              : block.blockType === 'break'
                ? 'border-dashed border-emerald-500/40 bg-emerald-500/[0.05] dark:bg-emerald-950/20'
                : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12] dark:hover:border-zinc-700'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            <GripVertical
              className="hidden h-3.5 w-3.5 shrink-0 cursor-grab text-zinc-400 lg:inline-block"
              aria-hidden="true"
            />
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              <Clock className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {formatTimeRange(block.startTime, block.durationMinutes)}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleToggleBlockWithPulse(block.id, slotDate, isCompleted)}
            aria-label={
              isCompleted
                ? `Mark ${block.subject} block incomplete`
                : `Mark ${block.subject} block completed`
            }
            title={isCompleted ? 'Completed for this week' : 'Mark complete'}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-all duration-200 ease-out active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
              isCompleted
                ? 'text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400'
                : 'text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
            } ${
              pulsingBlockKeys[`${block.id}:${slotDate}`] && isCompleted
                ? 'ss-check-pulse-emerald'
                : ''
            }`}
          >
            {isCompleted ? (
              <CheckCircle2
                className={`h-4 w-4 ${
                  pulsingBlockKeys[`${block.id}:${slotDate}`]
                    ? 'ss-check-icon-pop'
                    : ''
                }`}
              />
            ) : (
              <Circle className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5">
          {block.blockType === 'break' ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <Coffee className="h-3.5 w-3.5" />
              <span>Break</span>
            </span>
          ) : (
            <div className="flex items-center gap-1.5">
              <SubjectBadge
                subject={block.subject}
                preferences={subjectPreferences}
                size="sm"
              />
              {block.priority && block.priority !== 'medium' && (
                <span
                  title={`${block.priority} priority`}
                  className={`inline-block h-2 w-2 rounded-full ${
                    block.priority === 'high' ? 'bg-red-500' : 'bg-zinc-400'
                  }`}
                />
              )}
            </div>
          )}
          <span className="font-mono-tabular text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
            {formatMinutesAsDuration(block.durationMinutes)}
          </span>
        </div>

        {block.topic && (
          <p
            className={`mt-1.5 text-xs leading-snug ${
              isCompleted
                ? 'line-through text-zinc-500'
                : 'text-zinc-700 dark:text-zinc-300'
            }`}
          >
            {block.topic}
          </p>
        )}

        <div
          className={`mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-zinc-200/70 pt-1.5 dark:border-zinc-800/80 ${
            compact ? '' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-1">
            {onStartBlockTimer && (
              <button
                type="button"
                onClick={() =>
                  onStartBlockTimer({
                    subject: block.subject,
                    durationMinutes: block.durationMinutes,
                    blockId: block.id,
                    dateStr: slotDate,
                    topic: block.topic || undefined,
                  })
                }
                title="Start Focus Timer for this block"
                className={`inline-flex min-h-[28px] items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap ${
                  isBlockTimed
                    ? 'bg-orange-600 text-white'
                    : 'text-indigo-700 hover:bg-indigo-500/15 dark:text-indigo-300'
                }`}
              >
                <Timer className="h-3 w-3 shrink-0" />
                <span className={isBlockTimed ? 'font-mono-tabular' : ''}>
                  {isBlockTimed ? timerClock : 'Timer'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onStartFocusOrLog(
                  block.subject,
                  block.durationMinutes,
                  logDate,
                  block.topic || undefined,
                  block.id
                )
              }
              className="inline-flex min-h-[28px] items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold text-orange-600 transition-colors hover:bg-orange-500/12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 whitespace-nowrap"
            >
              <Play className="h-3 w-3 shrink-0" />
              <span>Log</span>
            </button>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => openEditBlock(block)}
              aria-label={`Edit ${block.subject} block`}
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteBlock(block.id)}
              aria-label={`Delete ${block.subject} block`}
              className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-zinc-400 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  const mobileVisibleSlots =
    mobileSelectedDay === 'all'
      ? weekSlots
      : weekSlots.filter((s) => s.dayOfWeek === mobileSelectedDay);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <CalendarRange className="h-3.5 w-3.5" />
            <span>Daily, Weekly &amp; Monthly Study Planner</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Study Planner
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Plan daily time-blocks, drag recurring weekly sessions between days,
            or zoom out to your full monthly exam calendar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onRescheduleMissed && (
            <button
              type="button"
              onClick={onRescheduleMissed}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reschedule Missed</span>
            </button>
          )}

          {onAddMultipleBlocks ? (
            <button
              type="button"
              disabled={aiBuilding || !isOnline}
              onClick={() => void handleBuildAISchedule()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-300 whitespace-nowrap"
            >
              {aiBuilding ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{aiBuilding ? 'Building…' : 'AI Weekly Schedule'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onAutoGeneratePlan}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto-Suggest Plan</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              const count = downloadIcsFile({
                blocks,
                exams,
                calendarName: 'StudySprint Planner & Exams',
              });
              if (count > 0) {
                onNotify?.(
                  'success',
                  `Exported ${count} calendar event${count === 1 ? '' : 's'} (.ics) for Google, Apple & Outlook Calendar.`
                );
              } else {
                onNotify?.(
                  'info',
                  'Add at least one study block or exam date before exporting .ics.'
                );
              }
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .ics</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingBlockId) {
                setFormOpen(false);
              } else {
                openAddForDay(todaySlot.dayOfWeek);
              }
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Block</span>
          </button>
        </div>
      </div>

      {/* Weekly Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Planned Weekly Hours
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {formatHoursClean(weeklySummary.totalHours)}h
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Goal: {formatHoursClean(analytics.weeklyGoalHours)}h/wk
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Weekly Blocks
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {weeklySummary.totalBlocks}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Across {weeklySummary.activeDaysCount}/7 days
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Completed This Week
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {weeklySummary.completedBlocks}/{weeklySummary.totalBlocks}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {weeklySummary.totalBlocks > 0
              ? `${Math.round(
                  (weeklySummary.completedBlocks / weeklySummary.totalBlocks) *
                    100
                )}% adherence`
              : 'Add blocks to track'}
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Today ({todaySlot.shortDay})
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-orange-600 dark:text-orange-400">
            {(blocksByDay.get(todaySlot.dayOfWeek) ?? []).length}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {formatMinutesAsDuration(
              (blocksByDay.get(todaySlot.dayOfWeek) ?? []).reduce(
                (acc, b) => acc + b.durationMinutes,
                0
              )
            )}{' '}
            planned today
          </p>
        </div>
      </div>

      {/* Proactive Planning Cue + Online Holiday Sync */}
      <div className="space-y-3">
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.07] px-4 py-3 sm:flex-row sm:items-center dark:bg-indigo-500/[0.09]">
          <div className="flex items-start gap-2.5 text-xs text-zinc-800 dark:text-zinc-200 sm:items-center">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400 sm:mt-0" />
            <span>{proactiveCue}</span>
          </div>
          <button
            type="button"
            onClick={onAutoGeneratePlan}
            className="shrink-0 self-start rounded-md border border-indigo-500/40 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 dark:bg-[#141418] dark:text-indigo-300 dark:hover:bg-indigo-500/20 sm:self-auto whitespace-nowrap"
          >
            Generate Smart Blocks
          </button>
        </div>

        <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 dark:border-zinc-800/90 dark:bg-[#141418] sm:flex-row sm:items-center">
          <div className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <Globe className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>
              <strong>Online Holiday Calendar Sync:</strong>{' '}
              {isOnline
                ? 'Highlight public holidays in your week to plan longer study blocks.'
                : 'Offline — showing cached holidays only until reconnected.'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Country public holidays overlay"
              value={holidayCountry}
              onChange={(e) => onChangeHolidayCountry(e.target.value)}
              className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              {SUPPORTED_HOLIDAY_COUNTRIES.map((c) => (
                <option key={c.code || 'off'} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            {holidayCountry && (
              <button
                type="button"
                disabled={!isOnline || holidaysLoading}
                onClick={onRefreshHolidays}
                aria-label="Refresh public holidays"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <RefreshCw
                  className={`h-3 w-3 ${holidaysLoading ? 'animate-spin' : ''}`}
                />
                <span>Sync</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Add / Edit Block Form */}
      {formOpen && (
        <section
          aria-labelledby="planner-form-heading"
          className="ss-glow-box rounded-xl border border-orange-500/35 bg-white p-5 shadow-xs dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
            <h2
              id="planner-form-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {editingBlockId ? 'Edit Study Block' : 'Schedule Study Block'}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                resetForm();
              }}
              aria-label="Close study block form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="planner-day"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Day of Week
                </label>
                <select
                  id="planner-day"
                  value={dayOfWeek}
                  onChange={(e) =>
                    setDayOfWeek(Number(e.target.value) as WeekdayNumber)
                  }
                  className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  {weekSlots.map((slot) => (
                    <option key={slot.dayOfWeek} value={slot.dayOfWeek}>
                      {slot.fullDay} ({slot.dateLabel})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="planner-start-time"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Start Time
                </label>
                <input
                  id="planner-start-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono-tabular text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>

              <div>
                <label
                  htmlFor="planner-duration"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Duration (minutes)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="planner-duration"
                    type="number"
                    min={5}
                    max={360}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="min-h-[42px] w-24 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 font-mono-tabular text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  />
                  <div className="flex flex-wrap gap-1">
                    {DURATION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDurationMinutes(String(preset))}
                        className={`rounded-md border px-2 py-1 font-mono-tabular text-xs font-medium transition-colors ${
                          Number(durationMinutes) === preset
                            ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                            : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                        }`}
                      >
                        {preset}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="planner-subject"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Subject
                </label>
                <select
                  id="planner-subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  {subjectChoices.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom subject...</option>
                </select>
              </div>
            </div>

            {subject === '__custom__' && (
              <div>
                <label
                  htmlFor="planner-custom-subject"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Custom Subject Name
                </label>
                <input
                  id="planner-custom-subject"
                  type="text"
                  maxLength={50}
                  placeholder="e.g. Organic Chemistry"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:max-w-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Block Type
                </label>
                <div className="flex gap-2">
                  {(['study', 'break'] as const).map((bt) => (
                    <button
                      key={bt}
                      type="button"
                      onClick={() => {
                        setBlockType(bt);
                        if (bt === 'break') setDurationMinutes('15');
                      }}
                      className={`flex-1 rounded-lg border py-2 text-xs font-semibold capitalize transition-colors ${
                        blockType === bt
                          ? bt === 'break'
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                          : 'border-zinc-300 bg-zinc-50 text-zinc-600 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-400'
                      }`}
                    >
                      {bt === 'break' ? 'Break' : 'Study'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="low">Low Priority</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="planner-topic"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Focus Topic / Goal (Optional)
                </label>
                <input
                  id="planner-topic"
                  type="text"
                  maxLength={80}
                  placeholder={
                    blockType === 'break'
                      ? 'e.g. Walk, stretch, water break'
                      : 'e.g. Past paper problems, Ch. 4'
                  }
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
                />
              </div>
            </div>

            {formError && (
              <p
                className="text-xs text-red-600 dark:text-red-400"
                role="alert"
              >
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{editingBlockId ? 'Save Changes' : 'Save Block'}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* View Mode Switcher: Daily | Weekly | Monthly */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Planner view mode"
          className="inline-flex rounded-lg border border-zinc-200 bg-zinc-100/80 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
        >
          {(
            [
              { id: 'daily', label: 'Daily Time-Block', icon: Clock },
              { id: 'weekly', label: 'Weekly Grid', icon: CalendarRange },
              { id: 'monthly', label: 'Monthly Calendar', icon: Calendar },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setViewMode(mode.id)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-[#1C1C22] dark:text-zinc-50'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {viewMode === 'daily'
            ? 'Click any hour slot to schedule a focused study block.'
            : viewMode === 'monthly'
              ? 'Select any date to view blocks, exams, and holidays.'
              : 'Drag blocks between days on desktop to reschedule quickly.'}
        </p>
      </div>

      {/* DAILY TIME-BLOCK VIEW */}
      {viewMode === 'daily' &&
        (() => {
          const activeSlot =
            weekSlots.find((s) => s.dayOfWeek === dailySelectedDay) ?? todaySlot;
          const dayBlocks = blocksByDay.get(activeSlot.dayOfWeek) ?? [];
          const hours = Array.from({ length: 17 }, (_, i) => i + 6); // 06:00 - 22:00
          const dayHoliday = holidays.find((h) => h.date === activeSlot.date);
          const dayExams = exams.filter((e) => e.date === activeSlot.date);

          return (
            <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-5">
              <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center">
                <div className="flex flex-wrap gap-1.5">
                  {weekSlots.map((slot) => {
                    const active = slot.dayOfWeek === dailySelectedDay;
                    const count = (blocksByDay.get(slot.dayOfWeek) ?? []).length;
                    return (
                      <button
                        key={slot.dayOfWeek}
                        type="button"
                        onClick={() => setDailySelectedDay(slot.dayOfWeek)}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          active
                            ? 'border-orange-500 bg-orange-500/15 font-semibold text-orange-700 dark:text-orange-300'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300'
                        }`}
                      >
                        <span>{slot.shortDay}</span>
                        <span className="font-mono-tabular text-[10px] opacity-75">
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeSlot.fullDay}
                  </span>{' '}
                  · {activeSlot.dateLabel}
                </div>
              </div>

              {(dayHoliday || dayExams.length > 0) && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {dayHoliday && (
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-medium text-indigo-700 dark:text-indigo-300">
                      <Globe className="h-3.5 w-3.5" />
                      <span>{dayHoliday.localName}</span>
                    </span>
                  )}
                  {dayExams.map((ex) => (
                    <span
                      key={ex.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-medium text-red-700 dark:text-red-300"
                    >
                      <GraduationCap className="h-3.5 w-3.5" />
                      <span>Exam: {ex.name}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 divide-y divide-zinc-200/80 dark:divide-zinc-800/70">
                {hours.map((hour) => {
                  const hourLabel = `${String(hour).padStart(2, '0')}:00`;
                  const slotBlocks = dayBlocks.filter((b) => {
                    const startH = Number((b.startTime || '00:00').split(':')[0]);
                    return startH === hour;
                  });

                  return (
                    <div
                      key={hour}
                      className="group flex min-h-[56px] items-start gap-3 py-2 sm:gap-4"
                    >
                      <div className="w-14 shrink-0 pt-1 font-mono-tabular text-xs font-medium text-zinc-500 dark:text-zinc-400">
                        {hourLabel}
                      </div>

                      <div className="flex flex-1 flex-col gap-2">
                        {slotBlocks.length > 0 ? (
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            {slotBlocks.map((b) =>
                              renderBlockCard(b, activeSlot.date, true)
                            )}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              resetForm(activeSlot.dayOfWeek);
                              setStartTime(hourLabel);
                              setFormOpen(true);
                            }}
                            className="flex min-h-[38px] w-full items-center gap-1.5 rounded-lg border border-dashed border-transparent px-2.5 text-left text-xs text-zinc-400 transition-colors group-hover:border-zinc-300 group-hover:bg-zinc-50 group-hover:text-zinc-600 dark:group-hover:border-zinc-700 dark:group-hover:bg-[#0E0E12] dark:group-hover:text-zinc-300"
                          >
                            <Plus className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                            <span className="opacity-0 transition-opacity group-hover:opacity-100">
                              Schedule at {hourLabel}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

      {/* MONTHLY CALENDAR VIEW */}
      {viewMode === 'monthly' &&
        (() => {
          const { year, month } = monthCursor;
          const firstDay = new Date(year, month, 1);
          const daysInMonth = new Date(year, month + 1, 0).getDate();
          const leadingBlanks = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
          const monthLabel = firstDay.toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric',
          });

          const cells: Array<{
            dateStr: string;
            dayNum: number;
            weekday: WeekdayNumber;
          } | null> = [];
          for (let i = 0; i < leadingBlanks; i += 1) cells.push(null);
          for (let d = 1; d <= daysInMonth; d += 1) {
            const dt = new Date(year, month, d);
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            cells.push({
              dateStr,
              dayNum: d,
              weekday: dt.getDay() as WeekdayNumber,
            });
          }

          const selectedParts = selectedMonthDate.split('-').map(Number);
          const selectedDateObj =
            selectedParts.length === 3
              ? new Date(selectedParts[0], selectedParts[1] - 1, selectedParts[2])
              : new Date();
          const selectedWeekday = selectedDateObj.getDay() as WeekdayNumber;
          const selectedBlocks = blocksByDay.get(selectedWeekday) ?? [];
          const selectedHoliday = holidays.find((h) => h.date === selectedMonthDate);
          const selectedExams = exams.filter((e) => e.date === selectedMonthDate);

          return (
            <div className="space-y-5">
              <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    {monthLabel}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous month"
                      onClick={() =>
                        setMonthCursor((prev) =>
                          prev.month === 0
                            ? { year: prev.year - 1, month: 11 }
                            : { year: prev.year, month: prev.month - 1 }
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const now = new Date();
                        setMonthCursor({ year: now.getFullYear(), month: now.getMonth() });
                        setSelectedMonthDate(todayStr);
                      }}
                      className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300"
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      aria-label="Next month"
                      onClick={() =>
                        setMonthCursor((prev) =>
                          prev.month === 11
                            ? { year: prev.year + 1, month: 0 }
                            : { year: prev.year, month: prev.month + 1 }
                        )
                      }
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-1.5 pb-2 text-center text-[11px] font-semibold text-zinc-500">
                  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1.5">
                  {cells.map((cell, idx) => {
                    if (!cell) {
                      return <div key={`blank-${idx}`} className="min-h-[68px] sm:min-h-[82px]" />;
                    }
                    const isToday = cell.dateStr === todayStr;
                    const isSelected = cell.dateStr === selectedMonthDate;
                    const dayBlocks = blocksByDay.get(cell.weekday) ?? [];
                    const completedCount = dayBlocks.filter((b) =>
                      b.completedDates.includes(cell.dateStr)
                    ).length;
                    const dayExams = exams.filter((e) => e.date === cell.dateStr);
                    const dayHoliday = holidays.find((h) => h.date === cell.dateStr);
                    const totalMins = dayBlocks.reduce(
                      (sum, b) => sum + b.durationMinutes,
                      0
                    );

                    return (
                      <button
                        key={cell.dateStr}
                        type="button"
                        onClick={() => setSelectedMonthDate(cell.dateStr)}
                        className={`flex min-h-[68px] flex-col items-start justify-between rounded-lg border p-1.5 text-left transition-colors sm:min-h-[82px] sm:p-2 ${
                          isSelected
                            ? 'border-orange-500 bg-orange-500/10 dark:border-orange-500/80'
                            : isToday
                              ? 'border-teal-500/60 bg-teal-500/5'
                              : 'border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-[#0E0E12] dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <span
                            className={`font-mono-tabular text-xs font-semibold ${
                              isToday
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-zinc-800 dark:text-zinc-200'
                            }`}
                          >
                            {cell.dayNum}
                          </span>
                          {dayBlocks.length > 0 && completedCount === dayBlocks.length && (
                            <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                          )}
                        </div>

                        <div className="w-full space-y-0.5">
                          {dayExams.slice(0, 1).map((ex) => (
                            <div
                              key={ex.id}
                              className="truncate rounded bg-red-500/15 px-1 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300"
                            >
                              {ex.name}
                            </div>
                          ))}
                          {dayHoliday && (
                            <div className="hidden truncate rounded bg-indigo-500/15 px-1 py-0.5 text-[10px] font-medium text-indigo-700 dark:text-indigo-300 sm:block">
                              {dayHoliday.localName}
                            </div>
                          )}
                          {dayBlocks.length > 0 && (
                            <div className="truncate font-mono-tabular text-[10px] text-zinc-600 dark:text-zinc-400">
                              {dayBlocks.length}b · {formatMinutesAsDuration(totalMins)}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Selected Date Agenda Panel */}
              <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                  <div>
                    <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      Agenda ·{' '}
                      {selectedDateObj.toLocaleDateString(undefined, {
                        weekday: 'long',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {selectedBlocks.length} planned recurring block
                      {selectedBlocks.length === 1 ? '' : 's'}
                      {selectedExams.length > 0
                        ? ` · ${selectedExams.length} exam${selectedExams.length === 1 ? '' : 's'}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddForDay(selectedWeekday)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Block</span>
                  </button>
                </div>

                {(selectedHoliday || selectedExams.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {selectedHoliday && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 font-medium text-indigo-700 dark:text-indigo-300">
                        <Globe className="h-3.5 w-3.5" />
                        <span>{selectedHoliday.localName}</span>
                      </span>
                    )}
                    {selectedExams.map((ex) => (
                      <span
                        key={ex.id}
                        className="inline-flex items-center gap-1.5 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-semibold text-red-700 dark:text-red-300"
                      >
                        <GraduationCap className="h-3.5 w-3.5" />
                        <span>
                          Exam: {ex.name}
                          {ex.subject ? ` (${ex.subject})` : ''}
                        </span>
                      </span>
                    ))}
                  </div>
                )}

                {selectedBlocks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-zinc-500">
                    No recurring study blocks scheduled for this weekday.
                  </p>
                ) : (
                  <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {selectedBlocks.map((b) =>
                      renderBlockCard(b, selectedMonthDate, true)
                    )}
                  </div>
                )}
              </section>
            </div>
          );
        })()}

      {/* Mobile Day Filter Tabs (< lg) — Weekly Mode */}
      <div className={viewMode === 'weekly' ? 'lg:hidden' : 'hidden'}>
        <div
          role="tablist"
          aria-label="Filter timetable by day"
          className="grid grid-cols-4 gap-1.5 sm:grid-cols-8"
        >
          {weekSlots.map((slot) => {
            const count = (blocksByDay.get(slot.dayOfWeek) ?? []).length;
            const active = mobileSelectedDay === slot.dayOfWeek;
            return (
              <button
                key={slot.dayOfWeek}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMobileSelectedDay(slot.dayOfWeek)}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-orange-500 bg-orange-500/15 font-semibold text-orange-700 dark:text-orange-300'
                    : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-300'
                }`}
              >
                <span>
                  {slot.shortDay}
                  {slot.isToday ? ' ·' : ''}
                </span>
                <span className="font-mono-tabular text-[10px] text-zinc-500">
                  {count}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            role="tab"
            aria-selected={mobileSelectedDay === 'all'}
            onClick={() => setMobileSelectedDay('all')}
            className={`flex min-h-[44px] flex-col items-center justify-center rounded-lg border px-2 py-1.5 text-xs transition-colors ${
              mobileSelectedDay === 'all'
                ? 'border-orange-500 bg-orange-500/15 font-semibold text-orange-700 dark:text-orange-300'
                : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-300'
            }`}
          >
            <span>All</span>
            <span className="font-mono-tabular text-[10px] text-zinc-500">
              {blocks.length}
            </span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          {mobileVisibleSlots.map((slot) => {
            const dayBlocks = blocksByDay.get(slot.dayOfWeek) ?? [];
            const dayMinutes = dayBlocks.reduce(
              (acc, b) => acc + b.durationMinutes,
              0
            );
            const dayHoliday = holidays.find((h) => h.date === slot.date);
            return (
              <section
                key={slot.dayOfWeek}
                className={`ss-glow-box rounded-xl border bg-white p-4 dark:bg-[#141418] ${
                  slot.isToday
                    ? 'border-orange-500/50'
                    : 'border-zinc-200 dark:border-zinc-800/90'
                }`}
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-zinc-800/80">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {slot.fullDay}
                      </h2>
                      {slot.isToday && (
                        <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                          Today
                        </span>
                      )}
                      {dayHoliday && (
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                          {dayHoliday.localName}
                        </span>
                      )}
                    </div>
                    <p className="font-mono-tabular text-xs text-zinc-500">
                      {slot.dateLabel} · {formatMinutesAsDuration(dayMinutes)}{' '}
                      planned
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddForDay(slot.dayOfWeek)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>

                {dayBlocks.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-500">
                    No blocks planned for {slot.fullDay}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {dayBlocks.map((b) => renderBlockCard(b, slot.date, true))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Desktop 7-Column Interactive Timetable (lg+) — Weekly Mode */}
      <div
        className={
          viewMode === 'weekly' ? 'hidden lg:grid lg:grid-cols-7 lg:gap-3' : 'hidden'
        }
      >
        {weekSlots.map((slot) => {
          const dayBlocks = blocksByDay.get(slot.dayOfWeek) ?? [];
          const dayMinutes = dayBlocks.reduce(
            (acc, b) => acc + b.durationMinutes,
            0
          );
          const isDropTarget = dragOverDay === slot.dayOfWeek;
          const dayHoliday = holidays.find((h) => h.date === slot.date);

          return (
            <section
              key={slot.dayOfWeek}
              aria-label={`${slot.fullDay} study timetable`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (dragOverDay !== slot.dayOfWeek) {
                  setDragOverDay(slot.dayOfWeek);
                }
              }}
              onDragLeave={() => {
                if (dragOverDay === slot.dayOfWeek) {
                  setDragOverDay(null);
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDropOnDay(slot.dayOfWeek);
              }}
              className={`flex min-h-[340px] flex-col rounded-xl border p-3 transition-colors ${
                isDropTarget
                  ? 'border-indigo-500 bg-indigo-500/[0.07] dark:bg-indigo-500/[0.1]'
                  : slot.isToday
                    ? 'border-orange-500/50 bg-white dark:bg-[#141418]'
                    : 'border-zinc-200 bg-white dark:border-zinc-800/90 dark:bg-[#141418]'
              }`}
            >
              <div className="mb-3 flex items-start justify-between gap-1 border-b border-zinc-200 pb-2.5 dark:border-zinc-800/80">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {slot.shortDay}
                    </h2>
                    {slot.isToday && (
                      <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                        Today
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                    {slot.dateLabel}
                  </p>
                  <p className="mt-0.5 font-mono-tabular text-[11px] font-medium text-teal-700 dark:text-teal-400">
                    {dayMinutes > 0
                      ? formatMinutesAsDuration(dayMinutes)
                      : 'Open'}
                  </p>
                  {dayHoliday && (
                    <p
                      title={dayHoliday.name}
                      className="mt-1 truncate rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300"
                    >
                      {dayHoliday.localName}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => openAddForDay(slot.dayOfWeek)}
                  aria-label={`Add study block on ${slot.fullDay}`}
                  title={`Add block on ${slot.fullDay}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-zinc-200 bg-zinc-50 text-zinc-600 transition-colors hover:border-orange-500/50 hover:text-orange-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-orange-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-2">
                {dayBlocks.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => openAddForDay(slot.dayOfWeek)}
                    className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-200 p-3 text-center text-xs text-zinc-400 transition-colors hover:border-orange-500/40 hover:text-orange-600 dark:border-zinc-800 dark:text-zinc-600 dark:hover:text-orange-400"
                  >
                    <Plus className="mb-1 h-4 w-4" />
                    <span>Plan {slot.shortDay}</span>
                  </button>
                ) : (
                  dayBlocks.map((b) => renderBlockCard(b, slot.date))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
