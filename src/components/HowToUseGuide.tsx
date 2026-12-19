import React from 'react';
import {
  ArrowRight,
  Award,
  Brain,
  CalendarRange,
  ChevronDown,
  ChevronUp,
  Cloud,
  FileText,
  HelpCircle,
  Sparkles,
  Timer,
} from 'lucide-react';
import { NavSection } from '../types/study';

interface HowToUseGuideProps {
  expanded: boolean;
  onToggleExpanded: () => void;
  onNavigate: (section: NavSection) => void;
  onJumpToPomodoro: () => void;
}

interface GuideStep {
  number: string;
  title: string;
  summary: string;
  actionLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  onAction: () => void;
}

export const HowToUseGuide: React.FC<HowToUseGuideProps> = ({
  expanded,
  onToggleExpanded,
  onNavigate,
  onJumpToPomodoro,
}) => {
  const steps: GuideStep[] = [
    {
      number: '01.',
      title: 'Start a Sprint & Log in One Click',
      summary:
        'Use the Quick-Start Pomodoro timer above to select your subject, pick a duration, play ambient sound, and save completed minutes directly to your daily streak and XP.',
      actionLabel: 'Use Pomodoro',
      icon: Timer,
      onAction: onJumpToPomodoro,
    },
    {
      number: '02.',
      title: 'Build Daily & Weekly Study Blocks',
      summary:
        'Schedule focused time blocks in the Study Planner, switch between daily/weekly/monthly views, and auto-reschedule missed blocks with one click.',
      actionLabel: 'Open Planner',
      icon: CalendarRange,
      onAction: () => onNavigate('planner'),
    },
    {
      number: '03.',
      title: 'Organize Notes, PDFs & Syllabus',
      summary:
        'Keep chapter notes, PDF uploads, and exam countdowns linked per subject so your revision priorities stay tied to upcoming test dates.',
      actionLabel: 'Notes & PDFs',
      icon: FileText,
      onAction: () => onNavigate('notes'),
    },
    {
      number: '04.',
      title: 'Practice with Flashcards & Quizzes',
      summary:
        'Review spaced-repetition cards daily, exchange study decks by group code, and take timed mock exams that pinpoint weak topics automatically.',
      actionLabel: 'Quiz Studio',
      icon: Brain,
      onAction: () => onNavigate('quiz'),
    },
    {
      number: '05.',
      title: 'Generate Briefings, Maps & Oral Drills',
      summary:
        'Open the AI Study Assistant to turn notes into formula cheat sheets, interactive concept maps, daily weak-topic briefings, or voice oral exams.',
      actionLabel: 'AI Assistant',
      icon: Sparkles,
      onAction: () => onNavigate('ai-assistant'),
    },
    {
      number: '06.',
      title: 'Track Readiness, XP & Cloud Sync',
      summary:
        'Monitor projected grades, GPA targets, streak freezes, and shareable milestone cards in Readiness & XP, and sign in with Google for live multi-device sync.',
      actionLabel: 'Readiness & XP',
      icon: Award,
      onAction: () => onNavigate('readiness'),
    },
  ];

  return (
    <section
      id="how-to-use-studysprint"
      aria-labelledby="how-to-use-heading"
      data-box-detail="how-to-use"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2
              id="how-to-use-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              How to Use StudySprint
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Quick workflow guide · Six steps from planning a focus block to exam readiness
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex min-h-[34px] items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 whitespace-nowrap"
          >
            <Cloud className="h-3.5 w-3.5 shrink-0" />
            <span>Cloud Sync &amp; Backups</span>
          </button>

          <button
            type="button"
            onClick={onToggleExpanded}
            aria-expanded={expanded}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            <span>{expanded ? 'Hide Guide' : 'Show Guide'}</span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-5 border-t border-zinc-200 pt-5 dark:border-zinc-800/80">
          <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="flex flex-col justify-between gap-3 border-b border-zinc-200/70 pb-5 last:border-b-0 dark:border-zinc-800/70 md:border-b-0 md:pb-0"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-orange-600 dark:text-orange-400">
                      <span className="font-mono-tabular">{step.number}</span>
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {step.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={step.onAction}
                    className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-teal-700 transition-colors hover:text-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-400 dark:hover:text-teal-300 whitespace-nowrap"
                  >
                    <span>{step.actionLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3.5 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
            <span>
              Tip: Press <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[11px] text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">Cmd/Ctrl + K</kbd> anywhere to open quick command search.
            </span>
            <span>Guest data stays on this device until you connect a Google account.</span>
          </div>
        </div>
      )}
    </section>
  );
};
