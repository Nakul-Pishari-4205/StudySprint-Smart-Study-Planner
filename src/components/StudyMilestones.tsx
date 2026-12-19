import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crown,
  Flame,
  Gem,
  Lock,
  Medal,
  Rocket,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { MilestoneHours, StudyMilestone } from '../types/study';
import { formatHoursClean, formatReadableDate } from '../utils/dateUtils';

interface StudyMilestonesProps {
  milestones: StudyMilestone[];
  totalHoursAllTime: number;
  celebratedMilestone: StudyMilestone | null;
  onSelectCelebration: (milestone: StudyMilestone) => void;
  onDismissCelebration: () => void;
  onOpenNewSession: () => void;
}

interface TierVisual {
  icon: React.ComponentType<{ className?: string }>;
  cardUnlocked: string;
  medallionUnlocked: string;
  accentText: string;
  barColor: string;
  label: string;
}

const TIER_VISUALS: Record<MilestoneHours, TierVisual> = {
  5: {
    icon: Compass,
    cardUnlocked:
      'border-teal-500/40 bg-teal-500/[0.06] hover:border-teal-500/60 dark:bg-teal-500/[0.08]',
    medallionUnlocked:
      'border-teal-500/35 bg-teal-500/15 text-teal-600 dark:text-teal-400',
    accentText: 'text-teal-700 dark:text-teal-400',
    barColor: 'bg-teal-500',
    label: '5 Hours',
  },
  10: {
    icon: Flame,
    cardUnlocked:
      'border-orange-500/40 bg-orange-500/[0.06] hover:border-orange-500/60 dark:bg-orange-500/[0.08]',
    medallionUnlocked:
      'border-orange-500/35 bg-orange-500/15 text-orange-600 dark:text-orange-400',
    accentText: 'text-orange-700 dark:text-orange-400',
    barColor: 'bg-orange-500',
    label: '10 Hours',
  },
  25: {
    icon: Medal,
    cardUnlocked:
      'border-amber-500/40 bg-amber-500/[0.06] hover:border-amber-500/60 dark:bg-amber-500/[0.08]',
    medallionUnlocked:
      'border-amber-500/35 bg-amber-500/15 text-amber-600 dark:text-amber-400',
    accentText: 'text-amber-700 dark:text-amber-400',
    barColor: 'bg-amber-500',
    label: '25 Hours',
  },
  50: {
    icon: Award,
    cardUnlocked:
      'border-emerald-500/40 bg-emerald-500/[0.06] hover:border-emerald-500/60 dark:bg-emerald-500/[0.08]',
    medallionUnlocked:
      'border-emerald-500/35 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    barColor: 'bg-emerald-500',
    label: '50 Hours',
  },
  100: {
    icon: Crown,
    cardUnlocked:
      'border-indigo-500/40 bg-indigo-500/[0.06] hover:border-indigo-500/60 dark:bg-indigo-500/[0.08]',
    medallionUnlocked:
      'border-indigo-500/35 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    accentText: 'text-indigo-700 dark:text-indigo-400',
    barColor: 'bg-indigo-500',
    label: '100 Hours',
  },
  150: {
    icon: Rocket,
    cardUnlocked:
      'border-sky-500/40 bg-sky-500/[0.06] hover:border-sky-500/60 dark:bg-sky-500/[0.08]',
    medallionUnlocked:
      'border-sky-500/35 bg-sky-500/15 text-sky-600 dark:text-sky-400',
    accentText: 'text-sky-700 dark:text-sky-400',
    barColor: 'bg-sky-500',
    label: '150 Hours',
  },
  250: {
    icon: Gem,
    cardUnlocked:
      'border-violet-500/40 bg-violet-500/[0.06] hover:border-violet-500/60 dark:bg-violet-500/[0.08]',
    medallionUnlocked:
      'border-violet-500/35 bg-violet-500/15 text-violet-600 dark:text-violet-400',
    accentText: 'text-violet-700 dark:text-violet-400',
    barColor: 'bg-violet-500',
    label: '250 Hours',
  },
  500: {
    icon: Trophy,
    cardUnlocked:
      'border-rose-500/40 bg-rose-500/[0.06] hover:border-rose-500/60 dark:bg-rose-500/[0.08]',
    medallionUnlocked:
      'border-rose-500/35 bg-rose-500/15 text-rose-600 dark:text-rose-400',
    accentText: 'text-rose-700 dark:text-rose-400',
    barColor: 'bg-rose-500',
    label: '500 Hours',
  },
};

export const StudyMilestones: React.FC<StudyMilestonesProps> = ({
  milestones,
  totalHoursAllTime,
  celebratedMilestone,
  onSelectCelebration,
  onDismissCelebration,
  onOpenNewSession,
}) => {
  const [expanded, setExpanded] = useState(false);
  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const nextMilestone = milestones.find((m) => !m.unlocked) ?? null;

  const activeTier = celebratedMilestone
    ? TIER_VISUALS[celebratedMilestone.hoursRequired]
    : null;
  const ActiveCelebrationIcon = activeTier?.icon ?? Trophy;

  return (
    <section
      data-box-detail="study-milestones"
      aria-labelledby="study-milestones-heading"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header */}
      <div
        className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
          expanded || celebratedMilestone
            ? 'border-b border-zinc-200 pb-4 dark:border-zinc-800/80'
            : ''
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            <h2
              id="study-milestones-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Study Milestones
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 font-mono-tabular">
            <span>{formatHoursClean(totalHoursAllTime)} total hrs logged</span>
            <span aria-hidden="true"> · </span>
            {nextMilestone ? (
              <span>
                {formatHoursClean(nextMilestone.hoursRemaining)} hrs away from{' '}
                {nextMilestone.title} ({nextMilestone.hoursRequired}h)
              </span>
            ) : (
              <span>All {milestones.length} milestone tiers completed</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 font-mono-tabular">
          {totalHoursAllTime === 0 && (
            <button
              type="button"
              onClick={onOpenNewSession}
              className="font-sans font-semibold text-orange-600 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 dark:hover:text-orange-300 whitespace-nowrap"
            >
              Start First Hour
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <span>
              {unlockedCount} / {milestones.length} badges
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Celebratory Spotlight Banner */}
      {celebratedMilestone && activeTier && (
        <div
          key={`celebrate-${celebratedMilestone.hoursRequired}`}
          role="status"
          aria-live="polite"
          className="animate-milestone-celebrate relative mt-4 overflow-hidden rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-500/12 via-teal-500/10 to-orange-500/12 p-4 dark:from-indigo-500/15 dark:via-teal-500/12 dark:to-orange-500/12"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${activeTier.medallionUnlocked}`}
              >
                <ActiveCelebrationIcon className="h-5 w-5" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    Milestone Unlocked · {celebratedMilestone.hoursRequired}{' '}
                    Study Hours
                  </span>
                </div>
                <p className="mt-0.5 font-display text-sm font-bold text-zinc-900 dark:text-zinc-50 sm:text-base">
                  Congratulations! You earned the {celebratedMilestone.title}{' '}
                  badge.
                </p>
                <p className="mt-0.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {celebratedMilestone.subtitle}
                  {celebratedMilestone.unlockedDate && (
                    <>
                      {' · '}
                      <span className="font-mono-tabular">
                        Achieved {formatReadableDate(celebratedMilestone.unlockedDate)}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismissCelebration}
              aria-label="Dismiss milestone celebration"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 sm:self-center whitespace-nowrap"
            >
              <X className="h-3.5 w-3.5" />
              <span>Dismiss</span>
            </button>
          </div>
        </div>
      )}

      {/* 8 Milestone Badge Cards (Collapsible) */}
      {expanded && (
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {milestones.map((milestone) => {
          const visual = TIER_VISUALS[milestone.hoursRequired];
          const TierIcon = visual.icon;
          const isCelebrated =
            celebratedMilestone?.hoursRequired === milestone.hoursRequired;

          if (milestone.unlocked) {
            return (
              <button
                key={milestone.hoursRequired}
                type="button"
                onClick={() => onSelectCelebration(milestone)}
                aria-pressed={isCelebrated}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.015] hover:shadow-md dark:hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  visual.cardUnlocked
                } ${isCelebrated ? 'ring-2 ring-orange-500/60' : ''}`}
              >
                <div className="w-full">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-transform duration-200 group-hover:scale-105 ${visual.medallionUnlocked}`}
                    >
                      <TierIcon className="h-5 w-5" />
                    </div>
                    <span
                      className={`font-mono-tabular text-xs font-bold ${visual.accentText}`}
                    >
                      {visual.label}
                    </span>
                  </div>

                  <h3 className="mt-3 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {milestone.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {milestone.subtitle}
                  </p>
                </div>

                <div className="mt-4 w-full border-t border-zinc-200/80 pt-3 dark:border-zinc-800/80">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${visual.accentText}`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Unlocked</span>
                    </span>
                    {milestone.unlockedDate && (
                      <span className="font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-400">
                        {formatReadableDate(milestone.unlockedDate)}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          }

          return (
            <div
              key={milestone.hoursRequired}
              className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0E0E12]"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-300 bg-white text-zinc-400 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-600">
                    <Lock className="h-4 w-4" />
                  </div>
                  <span className="font-mono-tabular text-xs font-semibold text-zinc-500">
                    {visual.label}
                  </span>
                </div>

                <h3 className="mt-3 font-display text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  {milestone.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-zinc-500">
                  {milestone.subtitle}
                </p>
              </div>

              <div className="mt-4 border-t border-zinc-200/80 pt-3 dark:border-zinc-800/70">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-mono-tabular text-zinc-500">
                  <span>{Math.floor(milestone.progressPercent)}%</span>
                  <span>
                    {formatHoursClean(milestone.hoursRemaining)}h remaining
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(milestone.progressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${milestone.title} milestone progress`}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${visual.barColor}`}
                    style={{ width: `${milestone.progressPercent}%` }}
                  />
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
