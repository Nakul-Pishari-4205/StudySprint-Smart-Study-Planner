import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Flame,
  Gem,
  Lock,
  Plus,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { StreakMilestone, StreakMilestoneDays } from '../types/study';

interface DailyStreakWidgetProps {
  studyStreakDays: number;
  longestStudyStreakDays: number;
  activeDaysLast7Days: number;
  studiedToday: boolean;
  streakPulseActive: boolean;
  streakMilestones: StreakMilestone[];
  celebratedStreakMilestone: StreakMilestone | null;
  onCelebrateStreakMilestone: (milestone: StreakMilestone) => void;
  onDismissStreakCelebration: () => void;
  onOpenNewSession: () => void;
}

interface StreakTierVisual {
  icon: React.ComponentType<{ className?: string }>;
  cardUnlocked: string;
  accentText: string;
  badgeBg: string;
}

const STREAK_VISUALS: Record<StreakMilestoneDays, StreakTierVisual> = {
  3: {
    icon: Flame,
    cardUnlocked:
      'border-orange-500/40 bg-orange-500/[0.07] hover:border-orange-500/60 dark:bg-orange-500/[0.09]',
    accentText: 'text-orange-700 dark:text-orange-400',
    badgeBg:
      'border-orange-500/35 bg-orange-500/15 text-orange-600 dark:text-orange-400',
  },
  7: {
    icon: Sparkles,
    cardUnlocked:
      'border-teal-500/40 bg-teal-500/[0.07] hover:border-teal-500/60 dark:bg-teal-500/[0.09]',
    accentText: 'text-teal-700 dark:text-teal-400',
    badgeBg:
      'border-teal-500/35 bg-teal-500/15 text-teal-600 dark:text-teal-400',
  },
  14: {
    icon: Award,
    cardUnlocked:
      'border-indigo-500/40 bg-indigo-500/[0.07] hover:border-indigo-500/60 dark:bg-indigo-500/[0.09]',
    accentText: 'text-indigo-700 dark:text-indigo-400',
    badgeBg:
      'border-indigo-500/35 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
  },
  30: {
    icon: Crown,
    cardUnlocked:
      'border-emerald-500/40 bg-emerald-500/[0.07] hover:border-emerald-500/60 dark:bg-emerald-500/[0.09]',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    badgeBg:
      'border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  },
  60: {
    icon: Shield,
    cardUnlocked:
      'border-sky-500/40 bg-sky-500/[0.07] hover:border-sky-500/60 dark:bg-sky-500/[0.09]',
    accentText: 'text-sky-700 dark:text-sky-400',
    badgeBg:
      'border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-400',
  },
  100: {
    icon: Gem,
    cardUnlocked:
      'border-violet-500/40 bg-violet-500/[0.07] hover:border-violet-500/60 dark:bg-violet-500/[0.09]',
    accentText: 'text-violet-700 dark:text-violet-400',
    badgeBg:
      'border-violet-500/35 bg-violet-500/15 text-violet-600 dark:text-violet-400',
  },
};

export const DailyStreakWidget: React.FC<DailyStreakWidgetProps> = ({
  studyStreakDays,
  longestStudyStreakDays,
  activeDaysLast7Days,
  studiedToday,
  streakPulseActive,
  streakMilestones,
  celebratedStreakMilestone,
  onCelebrateStreakMilestone,
  onDismissStreakCelebration,
  onOpenNewSession,
}) => {
  const [tiersExpanded, setTiersExpanded] = useState(false);
  const showTiers = tiersExpanded || Boolean(celebratedStreakMilestone);

  const nextMilestone =
    streakMilestones.find((m) => !m.unlocked) ??
    streakMilestones[streakMilestones.length - 1];
  const nextProgress = nextMilestone
    ? nextMilestone.unlocked
      ? 100
      : Math.min(
          100,
          Math.max(
            0,
            Math.round((studyStreakDays / nextMilestone.daysRequired) * 100)
          )
        )
    : 0;
  const unlockedCount = streakMilestones.filter((m) => m.unlocked).length;

  return (
    <section
      data-box-detail="daily-streak"
      aria-labelledby="daily-streak-heading"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div
            aria-label={`Active study streak badge: ${studyStreakDays} ${studyStreakDays === 1 ? 'day' : 'days'}`}
            className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl border transition-all duration-300 ${
              studyStreakDays > 0
                ? 'border-indigo-500/45 bg-gradient-to-br from-orange-500/20 via-indigo-500/15 to-teal-500/20 text-orange-600 dark:text-orange-300'
                : 'border-zinc-300 bg-zinc-100 text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500'
            } ${streakPulseActive ? 'ss-streak-badge-pulse' : ''}`}
          >
            <Flame className="h-4 w-4" />
            <span className="font-mono-tabular text-[10px] font-bold leading-none mt-0.5">
              {studyStreakDays}d
            </span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="daily-streak-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Daily Study Streak Tracker
              </h2>
              {streakPulseActive && (
                <span className="font-mono-tabular text-xs font-semibold text-teal-600 dark:text-teal-400">
                  · Streak Extended!
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              {studiedToday
                ? 'Today’s study session is logged — your daily streak is protected.'
                : studyStreakDays > 0
                  ? 'Log a session today to extend your active streak.'
                  : 'Log a study session today to start a new daily streak.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setTiersExpanded((prev) => !prev)}
            aria-expanded={showTiers}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono-tabular text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <span>
              {unlockedCount}/{streakMilestones.length} tiers
            </span>
            {showTiers ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
          {!studiedToday && (
            <button
              type="button"
              onClick={onOpenNewSession}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Today</span>
            </button>
          )}
        </div>
      </div>

      {/* Celebratory Confetti Banner when Streak Milestone is Triggered */}
      {celebratedStreakMilestone && (
        <div
          key={`streak-celebrate-${celebratedStreakMilestone.daysRequired}`}
          role="status"
          aria-live="polite"
          className="animate-milestone-celebrate mt-4 flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-500/12 via-teal-500/12 to-orange-500/12 p-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-orange-500/40 bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-orange-700 dark:text-orange-300">
                Streak Milestone Reached ·{' '}
                {celebratedStreakMilestone.daysRequired} Consecutive Days
              </p>
              <p className="mt-0.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-50 sm:text-base">
                Awesome consistency! You earned the{' '}
                {celebratedStreakMilestone.title} streak badge.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() =>
                onCelebrateStreakMilestone(celebratedStreakMilestone)
              }
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-orange-500/40 bg-white px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-[#141418] dark:text-orange-300 dark:hover:bg-orange-500/20 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Celebrate</span>
            </button>
            <button
              type="button"
              onClick={onDismissStreakCelebration}
              aria-label="Dismiss streak celebration"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" />
              <span>Dismiss</span>
            </button>
          </div>
        </div>
      )}

      {/* Streak Metrics + Next Milestone Progress */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-center">
        <div className="grid grid-cols-3 gap-3 lg:col-span-5">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Current Streak
            </p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-orange-600 dark:text-orange-400">
              {studyStreakDays}d
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Best Streak
            </p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {longestStudyStreakDays}d
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              7-Day Cadence
            </p>
            <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {activeDaysLast7Days}/7
            </p>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {nextMilestone && !nextMilestone.unlocked
                ? `Next Milestone · ${nextMilestone.title} (${nextMilestone.daysRequired} days)`
                : 'All Streak Milestones Unlocked'}
            </span>
            <span className="font-mono-tabular text-zinc-600 dark:text-zinc-400">
              {nextMilestone && !nextMilestone.unlocked
                ? `${studyStreakDays}/${nextMilestone.daysRequired} days (${nextMilestone.daysRemaining} left)`
                : `${longestStudyStreakDays}d record`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={nextProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progress toward next daily streak milestone"
            className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500 transition-all duration-300"
              style={{ width: `${nextProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* 6 Streak Milestone Tiers (Collapsible) */}
      {showTiers && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {streakMilestones.map((m) => {
          const visual = STREAK_VISUALS[m.daysRequired];
          const Icon = visual.icon;
          const isCelebrated =
            celebratedStreakMilestone?.daysRequired === m.daysRequired;

          if (m.unlocked) {
            return (
              <button
                key={m.daysRequired}
                type="button"
                onClick={() => onCelebrateStreakMilestone(m)}
                title="Click to replay milestone confetti celebration"
                className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.015] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  visual.cardUnlocked
                } ${isCelebrated ? 'ring-2 ring-orange-500/60' : ''}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${visual.badgeBg}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <span
                    className={`font-mono-tabular text-xs font-bold ${visual.accentText}`}
                  >
                    {m.daysRequired}d
                  </span>
                </div>
                <div className="mt-2.5">
                  <p className="font-display text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {m.title}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Unlocked · Celebrate</span>
                  </p>
                </div>
              </button>
            );
          }

          return (
            <div
              key={m.daysRequired}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-400 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-600">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-zinc-500">
                  {m.daysRequired}d
                </span>
              </div>
              <div className="mt-2.5">
                <p className="font-display text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {m.title}
                </p>
                <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                  {m.daysRemaining} {m.daysRemaining === 1 ? 'day' : 'days'} to
                  unlock
                </p>
              </div>
            </div>
          );
        })}
        </div>
      )}
    </section>
  );
};
