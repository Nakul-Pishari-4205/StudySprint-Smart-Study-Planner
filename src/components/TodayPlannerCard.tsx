import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  Circle,
  Clock,
  Play,
  Sparkles,
  Timer,
} from 'lucide-react';
import {
  ExamCountdown,
  FocusTimerState,
  PlannedStudyBlock,
  SubjectPreferencesMap,
} from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import {
  daysBetweenLocalDates,
  formatMinutesAsDuration,
  formatTimeRange,
  getCurrentWeekDaysMonToSun,
} from '../utils/dateUtils';
import { SubjectBadge } from './SubjectBadge';

interface TodayPlannerCardProps {
  blocks: PlannedStudyBlock[];
  subjectPreferences: SubjectPreferencesMap;
  analytics: DashboardAnalytics;
  exams: ExamCountdown[];
  focusTimer?: FocusTimerState;
  onToggleBlockComplete: (id: string, dateStr: string) => void;
  onOpenBlockSession: (
    subject: string,
    durationMinutes: number,
    dateStr: string,
    topic?: string,
    blockId?: string
  ) => void;
  onStartBlockTimer?: (params: {
    subject: string;
    durationMinutes: number;
    blockId: string;
    dateStr: string;
    topic?: string;
  }) => void;
  onAutoGeneratePlan: () => void;
  onOpenPlanner: () => void;
}

export const TodayPlannerCard: React.FC<TodayPlannerCardProps> = ({
  blocks,
  subjectPreferences,
  analytics,
  exams,
  focusTimer,
  onToggleBlockComplete,
  onOpenBlockSession,
  onStartBlockTimer,
  onAutoGeneratePlan,
  onOpenPlanner,
}) => {
  const weekSlots = useMemo(() => getCurrentWeekDaysMonToSun(), []);
  const todaySlot = weekSlots.find((s) => s.isToday) ?? weekSlots[0];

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

  const todayBlocks = useMemo(
    () =>
      blocks
        .filter((b) => b.dayOfWeek === todaySlot.dayOfWeek)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [blocks, todaySlot.dayOfWeek]
  );

  const completedTodayCount = todayBlocks.filter((b) =>
    b.completedDates.includes(todaySlot.date)
  ).length;
  const totalTodayMinutes = todayBlocks.reduce(
    (acc, b) => acc + b.durationMinutes,
    0
  );

  const proactiveTip = useMemo(() => {
    const upcomingExam = exams.find((e) => {
      const diff = daysBetweenLocalDates(todaySlot.date, e.date);
      return diff >= 0 && diff <= 10;
    });
    if (upcomingExam) {
      const d = daysBetweenLocalDates(todaySlot.date, upcomingExam.date);
      return `Exam coming up: ${upcomingExam.name} (${
        d === 0 ? 'today' : `${d}d left`
      }). Schedule or auto-generate focused blocks for it.`;
    }
    if (analytics.weakestSubject) {
      return `${analytics.weakestSubject.subject} is your lowest-confidence subject (${analytics.weakestSubject.averageConfidence.toFixed(
        1
      )}/5). Let Auto-Suggest build a smart study plan.`;
    }
    return 'Map out recurring study blocks for Monday through Sunday to stay ahead of your weekly goal.';
  }, [analytics.weakestSubject, exams, todaySlot.date]);

  return (
    <section
      aria-labelledby="today-planner-heading"
      data-box-detail="today-planner"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarRange className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2
              id="today-planner-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Today&apos;s Study Plan · {todaySlot.fullDay}
            </h2>
            {todayBlocks.length > 0 && (
              <span className="font-mono-tabular text-xs font-medium text-teal-700 dark:text-teal-400">
                {completedTodayCount}/{todayBlocks.length} done ·{' '}
                {formatMinutesAsDuration(totalTodayMinutes)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            {todayBlocks.length > 0
              ? 'Check off scheduled blocks as you complete them or launch directly into logging.'
              : proactiveTip}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {blocks.length === 0 && (
            <button
              type="button"
              onClick={onAutoGeneratePlan}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Auto-Suggest Week</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenPlanner}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <span>Open Weekly Timetable</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {todayBlocks.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-between gap-3 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-center sm:flex-row sm:text-left dark:border-zinc-800 dark:bg-[#0F0F13]">
          <div>
            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              {blocks.length === 0
                ? 'No weekly study timetable set up yet'
                : `No blocks scheduled for ${todaySlot.fullDay}`}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500">
              {blocks.length === 0
                ? 'Generate a balanced Mon–Sun plan tailored to your active subjects or add blocks manually.'
                : `You have ${blocks.length} planned ${
                    blocks.length === 1 ? 'block' : 'blocks'
                  } across the rest of your week.`}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              type="button"
              onClick={onAutoGeneratePlan}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Suggest Plan</span>
            </button>
            <button
              type="button"
              onClick={onOpenPlanner}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <span>Schedule {todaySlot.shortDay}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {todayBlocks.map((block) => {
            const done = block.completedDates.includes(todaySlot.date);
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
                className={`flex flex-col justify-between gap-2.5 rounded-lg border p-3.5 transition-colors ${
                  isBlockTimed
                    ? 'border-orange-500/60 bg-orange-500/[0.08]'
                    : done
                      ? 'border-emerald-500/40 bg-emerald-500/[0.08]'
                      : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800/80 dark:bg-[#0E0E12]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono-tabular text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>
                        {formatTimeRange(
                          block.startTime,
                          block.durationMinutes
                        )}
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <SubjectBadge
                        subject={block.subject}
                        preferences={subjectPreferences}
                        size="sm"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleBlockWithPulse(block.id, todaySlot.date, done)
                    }
                    aria-label={
                      done
                        ? `Mark ${block.subject} incomplete`
                        : `Mark ${block.subject} complete`
                    }
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-all duration-200 ease-out active:scale-90 ${
                      done
                        ? 'text-emerald-600 hover:bg-emerald-500/15 dark:text-emerald-400'
                        : 'text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200'
                    } ${
                      pulsingBlockKeys[`${block.id}:${todaySlot.date}`] && done
                        ? 'ss-check-pulse-emerald'
                        : ''
                    }`}
                  >
                    {done ? (
                      <CheckCircle2
                        className={`h-4.5 w-4.5 ${
                          pulsingBlockKeys[`${block.id}:${todaySlot.date}`]
                            ? 'ss-check-icon-pop'
                            : ''
                        }`}
                      />
                    ) : (
                      <Circle className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>

                {block.topic && (
                  <p
                    className={`text-xs ${
                      done
                        ? 'line-through text-zinc-500'
                        : 'text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {block.topic}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-zinc-200/80 pt-2 dark:border-zinc-800/80">
                  <span className="font-mono-tabular text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    {formatMinutesAsDuration(block.durationMinutes)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onStartBlockTimer && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartBlockTimer({
                            subject: block.subject,
                            durationMinutes: block.durationMinutes,
                            blockId: block.id,
                            dateStr: todaySlot.date,
                            topic: block.topic || undefined,
                          })
                        }
                        className={`inline-flex min-h-[30px] items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                          isBlockTimed
                            ? 'bg-orange-600 text-white'
                            : 'border border-indigo-500/40 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300'
                        }`}
                      >
                        <Timer className="h-3 w-3 shrink-0" />
                        <span className={isBlockTimed ? 'font-mono-tabular' : ''}>
                          {isBlockTimed ? timerClock : 'Start Timer'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onOpenBlockSession(
                          block.subject,
                          block.durationMinutes,
                          todaySlot.date,
                          block.topic || undefined,
                          block.id
                        )
                      }
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
                    >
                      <Play className="h-3 w-3 shrink-0" />
                      <span>Log</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
