import React, { useEffect, useState } from 'react';
import {
  Award,
  Bell,
  BookCheck,
  CalendarClock,
  Check,
  Edit3,
  Flame,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Target,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import {
  AmbientSoundState,
  AmbientSoundType,
  ExamCountdown,
  FocusTimerMode,
  FocusTimerState,
  SubjectPomodoroPreset,
  SubjectPreferencesMap,
} from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import {
  daysBetweenLocalDates,
  formatHoursClean,
  formatReadableDate,
  getLocalDateString,
  isValidCalendarDate,
} from '../utils/dateUtils';
import { AmbientSoundBar } from '../components/AmbientSoundBar';
import { LofiBeatsWidget } from '../components/LofiBeatsWidget';
import { SubjectBadge } from '../components/SubjectBadge';
import { WeeklyActivityCalendar } from '../components/WeeklyActivityCalendar';
import { WeeklyGoalProgressRing } from '../components/WeeklyGoalProgressRing';
import { LofiBeatsState } from '../hooks/useLofiBeats';
import { LofiTrackId } from '../utils/lofiBeatsEngine';

interface GoalsViewProps {
  analytics: DashboardAnalytics;
  weeklyGoalHours: number;
  weeklyGoalCompletionTarget: number;
  subjectSessionGoals: Record<string, number>;
  subjectPreferences: SubjectPreferencesMap;
  goalRingPulseActive?: boolean;
  onUpdateGoal: (newGoalHours: number) => void;
  onUpdateCompletionTarget: (newTargetPercent: number) => void;
  onSetSubjectSessionGoal: (subject: string, targetSessions: number) => void;
  onRemoveSubjectSessionGoal: (subject: string) => void;
  exams: ExamCountdown[];
  onAddExam: (name: string, date: string, subject: string) => void;
  onUpdateExam: (
    id: string,
    name: string,
    date: string,
    subject: string
  ) => void;
  onDeleteExam: (id: string) => void;
  focusTimer: FocusTimerState;
  ambientSound: AmbientSoundState;
  availableSubjects: string[];
  onSwitchTimerMode: (mode: FocusTimerMode) => void;
  onUpdateTimerDuration: (mode: FocusTimerMode, minutes: number) => void;
  onChangeTimerSubject: (subject: string) => void;
  onToggleTimerRunning: () => void;
  onResetTimer: () => void;
  onRequestSaveElapsedFocus: () => void;
  onToggleAutoCycleBreaks?: () => void;
  onSelectAmbientSound: (sound: AmbientSoundType) => void;
  onToggleAmbientSound: () => void;
  onChangeAmbientVolume: (volume: number) => void;
  subjectPomodoroPresets?: Record<string, SubjectPomodoroPreset>;
  onSaveSubjectPomodoroPreset?: (subject: string, preset: SubjectPomodoroPreset) => void;
  onOpenZenFocus?: () => void;
  lofiBeats?: LofiBeatsState;
  onToggleLofiPlay?: () => void;
  onSelectLofiTrack?: (trackId: LofiTrackId, autoPlayIfPaused?: boolean) => void;
  onNextLofiTrack?: () => void;
  onPrevLofiTrack?: () => void;
  onChangeLofiVolume?: (volume: number) => void;
  onToggleLofiMute?: () => void;
  onToggleLofiSyncWithTimer?: () => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  analytics,
  weeklyGoalHours,
  weeklyGoalCompletionTarget,
  subjectSessionGoals,
  subjectPreferences,
  goalRingPulseActive = false,
  onUpdateGoal,
  onUpdateCompletionTarget,
  onSetSubjectSessionGoal,
  onRemoveSubjectSessionGoal,
  exams,
  onAddExam,
  onUpdateExam,
  onDeleteExam,
  focusTimer,
  ambientSound,
  availableSubjects,
  onSwitchTimerMode,
  onUpdateTimerDuration,
  onChangeTimerSubject,
  onToggleTimerRunning,
  onResetTimer,
  onRequestSaveElapsedFocus,
  onToggleAutoCycleBreaks,
  onSelectAmbientSound,
  onToggleAmbientSound,
  onChangeAmbientVolume,
  subjectPomodoroPresets = {},
  onSaveSubjectPomodoroPreset,
  onOpenZenFocus,
  lofiBeats,
  onToggleLofiPlay,
  onSelectLofiTrack,
  onNextLofiTrack,
  onPrevLofiTrack,
  onChangeLofiVolume,
  onToggleLofiMute,
  onToggleLofiSyncWithTimer,
}) => {
  const [goalInput, setGoalInput] = useState<string>(String(weeklyGoalHours));
  const [goalError, setGoalError] = useState<string>('');
  const [goalSavedMsg, setGoalSavedMsg] = useState<string>('');

  const [completionTargetInput, setCompletionTargetInput] = useState<string>(
    String(weeklyGoalCompletionTarget)
  );
  const [completionTargetError, setCompletionTargetError] =
    useState<string>('');
  const [completionSavedMsg, setCompletionSavedMsg] = useState<string>('');

  const subjectGoalOptions = Array.from(
    new Set([...availableSubjects, ...Object.keys(subjectSessionGoals)])
  );
  const [targetSubject, setTargetSubject] = useState<string>(
    subjectGoalOptions[0] ?? 'Mathematics'
  );
  const [targetSessionsInput, setTargetSessionsInput] = useState<string>('3');
  const [subjectGoalError, setSubjectGoalError] = useState<string>('');

  useEffect(() => {
    setGoalInput(String(weeklyGoalHours));
  }, [weeklyGoalHours]);

  useEffect(() => {
    setCompletionTargetInput(String(weeklyGoalCompletionTarget));
  }, [weeklyGoalCompletionTarget]);

  useEffect(() => {
    const fallback = subjectGoalOptions[0] ?? 'Mathematics';
    if (!subjectGoalOptions.includes(targetSubject)) {
      setTargetSubject(fallback);
    }
  }, [availableSubjects, subjectSessionGoals, targetSubject]);

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGoalSavedMsg('');
    const trimmed = goalInput.trim();
    if (!trimmed) {
      setGoalError('Weekly goal hours are required.');
      return;
    }
    const parsed = Number(trimmed);
    const roundedGoal = Math.round(parsed * 100) / 100;
    if (!Number.isFinite(parsed) || parsed <= 0 || roundedGoal <= 0) {
      setGoalError('Weekly goal must be a positive number (at least 0.01 hours).');
      return;
    }
    if (parsed > 168) {
      setGoalError('Weekly goal cannot exceed 168 hours.');
      return;
    }
    setGoalError('');
    onUpdateGoal(roundedGoal);
    setGoalSavedMsg('Weekly goal updated.');
    setTimeout(() => setGoalSavedMsg(''), 3000);
  };

  const handleCompletionTargetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCompletionSavedMsg('');
    const parsed = Number(completionTargetInput.trim());
    const rounded = Math.round(parsed * 10) / 10;
    if (
      !completionTargetInput.trim() ||
      !Number.isFinite(parsed) ||
      rounded < 1 ||
      rounded > 200
    ) {
      setCompletionTargetError(
        'Completion target must be between 1% and 200%.'
      );
      return;
    }
    setCompletionTargetError('');
    onUpdateCompletionTarget(rounded);
    setCompletionSavedMsg('Completion target updated.');
    setTimeout(() => setCompletionSavedMsg(''), 3000);
  };

  const handleSubjectGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subj = targetSubject.trim();
    if (!subj) {
      setSubjectGoalError('Please select a subject.');
      return;
    }
    const parsed = Number(targetSessionsInput.trim());
    if (
      !targetSessionsInput.trim() ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 50
    ) {
      setSubjectGoalError('Enter a whole number between 1 and 50 sessions.');
      return;
    }
    setSubjectGoalError('');
    onSetSubjectSessionGoal(subj, parsed);
  };

  // Timer helpers
  const activeModeMinutes =
    focusTimer.mode === 'focus'
      ? focusTimer.focusMinutes
      : focusTimer.mode === 'shortBreak'
        ? focusTimer.shortBreakMinutes
        : focusTimer.longBreakMinutes;

  const [durationInput, setDurationInput] = useState<string>(
    String(activeModeMinutes)
  );
  const [durationError, setDurationError] = useState<string>('');

  useEffect(() => {
    setDurationInput(String(activeModeMinutes));
    setDurationError('');
  }, [activeModeMinutes, focusTimer.mode]);

  const handleApplyDuration = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(durationInput.trim());
    const maxMins = focusTimer.mode === 'focus' ? 180 : 60;
    if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1) {
      setDurationError('Enter a whole number of minutes (at least 1).');
      return;
    }
    if (parsed > maxMins) {
      setDurationError(`Maximum for this mode is ${maxMins} minutes.`);
      return;
    }
    setDurationError('');
    onUpdateTimerDuration(focusTimer.mode, parsed);
  };

  const formattedClock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;

  const timerProgressPercent =
    focusTimer.totalSeconds > 0
      ? Math.min(
          100,
          Math.max(
            0,
            ((focusTimer.totalSeconds - focusTimer.secondsLeft) /
              focusTimer.totalSeconds) *
              100
          )
        )
      : 0;

  const isTimerMidSession =
    focusTimer.secondsLeft > 0 &&
    focusTimer.secondsLeft < focusTimer.totalSeconds;

  // Exam Countdown State (Add + Edit)
  const [examName, setExamName] = useState('');
  const [examSubject, setExamSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [examDateBadInput, setExamDateBadInput] = useState(false);
  const [examError, setExamError] = useState('');

  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [editExamName, setEditExamName] = useState('');
  const [editExamSubject, setEditExamSubject] = useState('');
  const [editExamDate, setEditExamDate] = useState('');
  const [editExamDateBadInput, setEditExamDateBadInput] = useState(false);
  const [editExamError, setEditExamError] = useState('');

  const todayStr = getLocalDateString();

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) {
      setExamError('Please enter an exam or test name.');
      return;
    }
    if (
      examDateBadInput ||
      !examDate.trim() ||
      !isValidCalendarDate(examDate.trim())
    ) {
      setExamError('Please enter a valid calendar exam date.');
      return;
    }
    if (examDate.trim() < todayStr) {
      setExamError('Exam date cannot be in the past.');
      return;
    }
    setExamError('');
    onAddExam(examName.trim(), examDate.trim(), examSubject.trim());
    setExamName('');
    setExamSubject('');
    setExamDate('');
    setExamDateBadInput(false);
  };

  const startEditingExam = (exam: ExamCountdown) => {
    setEditingExamId(exam.id);
    setEditExamName(exam.name);
    setEditExamSubject(exam.subject);
    setEditExamDate(exam.date);
    setEditExamDateBadInput(false);
    setEditExamError('');
  };

  const handleSaveExamEdit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (!editExamName.trim()) {
      setEditExamError('Exam name is required.');
      return;
    }
    if (
      editExamDateBadInput ||
      !editExamDate.trim() ||
      !isValidCalendarDate(editExamDate.trim())
    ) {
      setEditExamError('Please enter a valid calendar date.');
      return;
    }
    setEditExamError('');
    onUpdateExam(
      id,
      editExamName.trim(),
      editExamDate.trim(),
      editExamSubject.trim()
    );
    setEditingExamId(null);
  };

  const cappedProgress = Math.min(100, analytics.goalCompletionPercent);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800/80">
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Goals & Study Tools
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Configure your weekly study-hours target, run persistent focus
          sprints, monitor study streaks, and track upcoming exams.
        </p>
      </div>

      {/* Weekly Goal Config + Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="goal-config-heading"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="goal-config-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Weekly Study Goal
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Default target is 10 hours per 7-day rolling window (today plus the
            previous 6 calendar days).
          </p>

          <form onSubmit={handleGoalSubmit} noValidate className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="weekly-goal-input"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Target Study Hours per Week
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="weekly-goal-input"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="168"
                  value={goalInput}
                  onChange={(e) => {
                    setGoalInput(e.target.value);
                    if (goalError) setGoalError('');
                  }}
                  aria-invalid={Boolean(goalError)}
                  className={`min-h-[42px] flex-1 rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 ${
                    goalError
                      ? 'border-red-500/80'
                      : 'border-zinc-300 dark:border-zinc-700/90'
                  }`}
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-orange-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
                >
                  Update Goal
                </button>
              </div>
              {goalError && (
                <p
                  className="mt-1.5 text-xs text-red-600 dark:text-red-400"
                  role="alert"
                >
                  {goalError}
                </p>
              )}
              {goalSavedMsg && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  <span>{goalSavedMsg}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {[5, 10, 15, 20, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setGoalInput(String(preset));
                    setGoalError('');
                    onUpdateGoal(preset);
                    setGoalSavedMsg(`Goal set to ${preset} hours.`);
                    setTimeout(() => setGoalSavedMsg(''), 2500);
                  }}
                  className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium font-mono-tabular transition-colors ${
                    weeklyGoalHours === preset
                      ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {preset}h
                </button>
              ))}
            </div>
          </form>

          {/* Desired Weekly Goal Completion Target (%) */}
          <form
            onSubmit={handleCompletionTargetSubmit}
            noValidate
            className="mt-5 space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800/80"
          >
            <div>
              <label
                htmlFor="weekly-completion-target-input"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Desired Weekly Goal Completion (%)
              </label>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="weekly-completion-target-input"
                  type="number"
                  step="5"
                  min="1"
                  max="200"
                  value={completionTargetInput}
                  onChange={(e) => {
                    setCompletionTargetInput(e.target.value);
                    if (completionTargetError) setCompletionTargetError('');
                  }}
                  aria-invalid={Boolean(completionTargetError)}
                  className={`min-h-[42px] flex-1 rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-[#0E0E12] dark:text-zinc-100 ${
                    completionTargetError
                      ? 'border-red-500/80'
                      : 'border-zinc-300 dark:border-zinc-700/90'
                  }`}
                />
                <button
                  type="submit"
                  className="min-h-[42px] rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
                >
                  Update % Target
                </button>
              </div>
              {completionTargetError && (
                <p
                  className="mt-1.5 text-xs text-red-600 dark:text-red-400"
                  role="alert"
                >
                  {completionTargetError}
                </p>
              )}
              {completionSavedMsg && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3.5 w-3.5" />
                  <span>{completionSavedMsg}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {[75, 80, 90, 100, 120].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setCompletionTargetInput(String(pct));
                    setCompletionTargetError('');
                    onUpdateCompletionTarget(pct);
                    setCompletionSavedMsg(`Completion target set to ${pct}%.`);
                    setTimeout(() => setCompletionSavedMsg(''), 2500);
                  }}
                  className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium font-mono-tabular transition-colors ${
                    weeklyGoalCompletionTarget === pct
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:bg-indigo-600/20 dark:text-indigo-300'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </form>
        </section>

        {/* Live Goal Breakdown */}
        <section
          aria-labelledby="goal-breakdown-heading"
          data-box-detail="analytics-weekly-target"
          className="flex flex-col justify-between ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div>
            <h2
              id="goal-breakdown-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Current 7-Day Goal Status
            </h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Updates immediately whenever sessions are added, edited, or
              removed.
            </p>

            <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
              <WeeklyGoalProgressRing
                percent={analytics.goalCompletionPercent}
                totalMinutesLast7Days={analytics.totalMinutesLast7Days}
                achieved={analytics.goalCompletionTargetReached}
                size="lg"
                targetPercent={analytics.weeklyGoalCompletionTarget}
                pulseActive={goalRingPulseActive}
              />
              <div className="grid flex-1 grid-cols-3 gap-2 sm:gap-4">
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Completed
                  </p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold text-orange-600 dark:text-orange-400 sm:text-xl">
                    {formatHoursClean(analytics.totalHoursLast7Days)}h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Remaining
                  </p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100 sm:text-xl">
                    {formatHoursClean(analytics.remainingGoalHours)}h
                  </p>
                </div>
                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Progress (vs {analytics.weeklyGoalCompletionTarget}%)
                  </p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100 sm:text-xl">
                    {analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  analytics.goalCompletionTargetReached
                    ? 'bg-emerald-500'
                    : 'bg-orange-500'
                }`}
                style={{ width: `${cappedProgress}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-zinc-700 dark:text-zinc-300">
              {analytics.goalCompletionTargetReached
                ? `Congratulations! You've reached your ${analytics.weeklyGoalCompletionTarget}% weekly completion target.`
                : analytics.goalAchieved
                  ? `100% of ${formatHoursClean(analytics.weeklyGoalHours)}h logged — keep going toward your ${analytics.weeklyGoalCompletionTarget}% stretch target.`
                  : `You're ${formatHoursClean(analytics.remainingGoalHours)} ${
                      Number(formatHoursClean(analytics.remainingGoalHours)) === 1
                        ? 'hour'
                        : 'hours'
                    } short of this week's target.`}
            </p>
          </div>
        </section>
      </div>

      {/* Subject Session Goals (Last 7 Days) */}
      <section
        aria-labelledby="subject-session-goals-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <BookCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
              <h2
                id="subject-session-goals-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Subject Session Goals (Last 7 Days)
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Set how many study sessions you want to complete each week for
              specific subjects.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubjectGoalSubmit}
          noValidate
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label
              htmlFor="goal-subject-select"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Subject
            </label>
            <select
              id="goal-subject-select"
              value={targetSubject}
              onChange={(e) => {
                const subj = e.target.value;
                setTargetSubject(subj);
                if (subjectSessionGoals[subj]) {
                  setTargetSessionsInput(String(subjectSessionGoals[subj]));
                }
                setSubjectGoalError('');
              }}
              className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              {subjectGoalOptions.length === 0 ? (
                <option value="Mathematics">Mathematics</option>
              ) : (
                subjectGoalOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="goal-subject-sessions-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Desired Sessions (7 Days)
            </label>
            <input
              id="goal-subject-sessions-input"
              type="number"
              min="1"
              max="50"
              step="1"
              value={targetSessionsInput}
              onChange={(e) => {
                setTargetSessionsInput(e.target.value);
                if (subjectGoalError) setSubjectGoalError('');
              }}
              className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Save Target</span>
            </button>
          </div>
        </form>

        {subjectGoalError && (
          <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">
            {subjectGoalError}
          </p>
        )}

        {analytics.subjectSessionGoalProgress.length > 0 ? (
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {analytics.subjectSessionGoalProgress.map((item) => (
              <div
                key={item.subject}
                className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]"
              >
                <div className="flex items-center justify-between gap-2">
                  <SubjectBadge
                    subject={item.subject}
                    preferences={subjectPreferences}
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        item.achieved
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-700 dark:text-zinc-200'
                      }`}
                    >
                      {item.completedSessions}/{item.targetSessions} sessions
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveSubjectSessionGoal(item.subject)}
                      aria-label={`Remove ${item.subject} session goal`}
                      className="flex h-6 w-6 items-center justify-center rounded text-zinc-500 hover:bg-red-500/15 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      item.achieved ? 'bg-emerald-500' : 'bg-teal-500'
                    }`}
                    style={{ width: `${item.progressPercent}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                  {item.achieved
                    ? 'Weekly session target reached!'
                    : `${item.remainingSessions} more ${
                        item.remainingSessions === 1 ? 'session' : 'sessions'
                      } needed this week`}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-xs text-zinc-500 dark:text-zinc-400">
            No subject-specific session targets set yet. Choose a subject above
            to set a weekly session count goal.
          </p>
        )}
      </section>

      {/* Study Streak & Consistency Tracker */}
      <section
        aria-labelledby="streak-tracker-heading"
        data-box-detail="analytics-activity-calendar"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <h2
                id="streak-tracker-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Study Streak & Weekly Activity Calendar
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Calculated from unique local calendar days with at least one
              logged session.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 dark:border-zinc-800 dark:bg-[#0E0E12]">
              <Flame className="h-4 w-4 text-orange-500" />
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Current Streak
                </p>
                <p className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {analytics.studyStreakDays}{' '}
                  {analytics.studyStreakDays === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2 dark:border-zinc-800 dark:bg-[#0E0E12]">
              <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Longest Streak
                </p>
                <p className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {analytics.longestStudyStreakDays}{' '}
                  {analytics.longestStudyStreakDays === 1 ? 'day' : 'days'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <WeeklyActivityCalendar days={analytics.dailyActivityLast7Days} />
        </div>
      </section>

      {/* Focus Timer & Exam Countdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Persistent Focus Timer */}
        <section
          aria-labelledby="focus-timer-heading"
          data-box-detail="focus-timer"
          className="flex flex-col justify-between ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                <h2
                  id="focus-timer-heading"
                  className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Focus Timer
                </h2>
              </div>

              <div className="grid w-full grid-cols-3 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12] sm:inline-flex sm:w-auto sm:gap-0">
                <button
                  type="button"
                  onClick={() => onSwitchTimerMode('focus')}
                  className={`min-h-[38px] rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap sm:min-h-[34px] sm:px-2.5 sm:text-xs ${
                    focusTimer.mode === 'focus'
                      ? 'bg-orange-600 text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Focus ({focusTimer.focusMinutes}m)
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTimerMode('shortBreak')}
                  className={`min-h-[38px] rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap sm:min-h-[34px] sm:px-2.5 sm:text-xs ${
                    focusTimer.mode === 'shortBreak'
                      ? 'bg-zinc-700 text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Short ({focusTimer.shortBreakMinutes}m)
                </button>
                <button
                  type="button"
                  onClick={() => onSwitchTimerMode('longBreak')}
                  className={`min-h-[38px] rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap sm:min-h-[34px] sm:px-2.5 sm:text-xs ${
                    focusTimer.mode === 'longBreak'
                      ? 'bg-zinc-700 text-white'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  Long ({focusTimer.longBreakMinutes}m)
                </button>
              </div>
            </div>

            {/* Subject & Duration Customization */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label
                  htmlFor="timer-subject-select"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Study Subject
                </label>
                <select
                  id="timer-subject-select"
                  value={focusTimer.subject}
                  disabled={focusTimer.isRunning}
                  onChange={(e) => onChangeTimerSubject(e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  {availableSubjects.length === 0 ? (
                    <option value={focusTimer.subject || 'General Study'}>
                      {focusTimer.subject || 'General Study'}
                    </option>
                  ) : (
                    <>
                      {!availableSubjects.includes(focusTimer.subject) && (
                        <option value={focusTimer.subject}>
                          {focusTimer.subject}
                        </option>
                      )}
                      {availableSubjects.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>

              <form onSubmit={handleApplyDuration} noValidate>
                <label
                  htmlFor="timer-custom-minutes"
                  className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Custom Minutes
                </label>
                <div className="flex gap-2">
                  <input
                    id="timer-custom-minutes"
                    type="number"
                    min="1"
                    max={focusTimer.mode === 'focus' ? 180 : 60}
                    step="1"
                    disabled={focusTimer.isRunning}
                    value={durationInput}
                    onChange={(e) => {
                      setDurationInput(e.target.value);
                      if (durationError) setDurationError('');
                    }}
                    className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 font-mono-tabular disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
                  />
                  <button
                    type="submit"
                    disabled={focusTimer.isRunning}
                    className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-200 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 whitespace-nowrap"
                  >
                    Set
                  </button>
                </div>
                {durationError && (
                  <p className="mt-1 text-[11px] text-red-600 dark:text-red-400">
                    {durationError}
                  </p>
                )}
              </form>
            </div>

            {/* Countdown & Visual Progress Indicator */}
            <div className="my-5 rounded-xl border border-zinc-200 bg-zinc-50 px-5 py-6 text-center dark:border-zinc-800/80 dark:bg-[#0E0E12]">
              <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {focusTimer.mode === 'focus'
                  ? `Focus Session · ${focusTimer.subject}`
                  : focusTimer.mode === 'shortBreak'
                    ? 'Short Break'
                    : 'Long Break'}
              </p>
              <div className="mt-2 font-mono-tabular text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-5xl">
                {formattedClock}
              </div>
              <div className="mx-auto mt-4 max-w-xs">
                <div
                  role="progressbar"
                  aria-valuenow={Math.round(timerProgressPercent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Focus timer progress"
                  className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      focusTimer.mode === 'focus'
                        ? 'bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${timerProgressPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-zinc-500">
                  {focusTimer.isRunning
                    ? 'Timer continues running while you navigate between pages.'
                    : isTimerMidSession
                      ? 'Paused — click Resume to continue.'
                      : 'Select subject and duration, then press Start.'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleTimerRunning}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
                >
                  {focusTimer.isRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>{isTimerMidSession ? 'Resume' : 'Start'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onResetTimer}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              </div>

              {focusTimer.mode === 'focus' &&
                focusTimer.secondsLeft < focusTimer.totalSeconds && (
                  <button
                    type="button"
                    onClick={onRequestSaveElapsedFocus}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/12 px-3.5 py-2 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Record as Study Entry</span>
                  </button>
                )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-[#0E0E12]">
              <div className="flex items-center gap-2 text-zinc-700 dark:text-zinc-300">
                <Bell className="h-3.5 w-3.5 text-orange-500" />
                <span className="font-medium">
                  Auto-cycle Pomodoro breaks
                </span>
                <span className="rounded bg-zinc-200 px-1.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  Cycle {(focusTimer.completedFocusCycles ?? 0) + 1}
                </span>
              </div>
              {onToggleAutoCycleBreaks && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(focusTimer.autoCycleBreaks)}
                  onClick={onToggleAutoCycleBreaks}
                  className={`inline-flex min-h-[30px] items-center rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    focusTimer.autoCycleBreaks
                      ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                      : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  {focusTimer.autoCycleBreaks ? 'On (alerts enabled)' : 'Off'}
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {onOpenZenFocus && (
                <button
                  type="button"
                  onClick={onOpenZenFocus}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Open Zen Focus Mode</span>
                </button>
              )}
              {onSaveSubjectPomodoroPreset && (
                <button
                  type="button"
                  onClick={() =>
                    onSaveSubjectPomodoroPreset(focusTimer.subject, {
                      focusMinutes: focusTimer.focusMinutes,
                      shortBreakMinutes: focusTimer.shortBreakMinutes,
                      longBreakMinutes: focusTimer.longBreakMinutes,
                    })
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Save className="h-3.5 w-3.5 text-teal-500" />
                  <span>Save Preset for {focusTimer.subject}</span>
                </button>
              )}
              {subjectPomodoroPresets[focusTimer.subject] && (
                <span className="font-mono-tabular text-[11px] text-emerald-600 dark:text-emerald-400">
                  Saved: {subjectPomodoroPresets[focusTimer.subject].focusMinutes}/
                  {subjectPomodoroPresets[focusTimer.subject].shortBreakMinutes}/
                  {subjectPomodoroPresets[focusTimer.subject].longBreakMinutes}m
                </span>
              )}
            </div>

            <AmbientSoundBar
              ambientSound={ambientSound}
              onSelectSound={onSelectAmbientSound}
              onTogglePlay={onToggleAmbientSound}
              onChangeVolume={onChangeAmbientVolume}
            />

            {lofiBeats &&
              onToggleLofiPlay &&
              onSelectLofiTrack &&
              onNextLofiTrack &&
              onPrevLofiTrack &&
              onChangeLofiVolume &&
              onToggleLofiMute &&
              onToggleLofiSyncWithTimer && (
                <LofiBeatsWidget
                  lofiBeats={lofiBeats}
                  onTogglePlay={onToggleLofiPlay}
                  onSelectTrack={onSelectLofiTrack}
                  onNextTrack={onNextLofiTrack}
                  onPrevTrack={onPrevLofiTrack}
                  onChangeVolume={onChangeLofiVolume}
                  onToggleMute={onToggleLofiMute}
                  onToggleSyncWithTimer={onToggleLofiSyncWithTimer}
                />
              )}
          </div>
        </section>

        {/* Exam Countdown */}
        <section
          aria-labelledby="exam-countdown-heading"
          data-box-detail="upcoming-exams"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="exam-countdown-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Exam Countdown
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Track upcoming exams in chronological order. Exams within 7 days
            are highlighted.
          </p>

          <form onSubmit={handleAddExam} noValidate className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                placeholder="Exam name (e.g. Midterm Exam)"
                aria-label="Exam name"
                maxLength={60}
                value={examName}
                onChange={(e) => {
                  setExamName(e.target.value);
                  if (examError) setExamError('');
                }}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
              <input
                type="text"
                placeholder="Subject (optional)"
                aria-label="Exam subject"
                maxLength={40}
                value={examSubject}
                onChange={(e) => setExamSubject(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="date"
                min={todayStr}
                aria-label="Exam date"
                value={examDate}
                onChange={(e) => {
                  setExamDateBadInput(Boolean(e.target.validity?.badInput));
                  setExamDate(e.target.value);
                  if (examError) setExamError('');
                }}
                className="min-h-[40px] w-full min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Exam</span>
              </button>
            </div>
            {examError && (
              <p
                className="text-xs text-red-600 dark:text-red-400"
                role="alert"
              >
                {examError}
              </p>
            )}
          </form>

          <div className="mt-4 space-y-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800/80">
            {exams.length === 0 ? (
              <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  No examinations scheduled yet
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Add an exam name and date above to monitor days remaining and
                  highlight approaching deadlines.
                </p>
              </div>
            ) : (
              exams.map((exam) => {
                const daysLeft = daysBetweenLocalDates(todayStr, exam.date);
                const isUrgent = daysLeft >= 0 && daysLeft <= 3;
                const isApproaching = daysLeft >= 0 && daysLeft <= 7;
                const countdownText =
                  daysLeft < 0
                    ? 'Completed'
                    : daysLeft === 0
                      ? 'Today'
                      : daysLeft === 1
                        ? '1 day left'
                        : `${daysLeft} days left`;

                if (editingExamId === exam.id) {
                  return (
                    <form
                      key={exam.id}
                      onSubmit={(e) => handleSaveExamEdit(e, exam.id)}
                      noValidate
                      className="space-y-2.5 rounded-lg border border-orange-500/40 bg-zinc-50 p-3 dark:bg-[#0E0E12]"
                    >
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          aria-label="Edit exam name"
                          maxLength={60}
                          value={editExamName}
                          onChange={(e) => setEditExamName(e.target.value)}
                          className="min-h-[36px] rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                        />
                        <input
                          type="text"
                          aria-label="Edit exam subject"
                          placeholder="Subject (optional)"
                          maxLength={40}
                          value={editExamSubject}
                          onChange={(e) => setEditExamSubject(e.target.value)}
                          className="min-h-[36px] rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          aria-label="Edit exam date"
                          value={editExamDate}
                          onChange={(e) => {
                            setEditExamDateBadInput(
                              Boolean(e.target.validity?.badInput)
                            );
                            setEditExamDate(e.target.value);
                          }}
                          className="min-h-[38px] w-full min-w-0 flex-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md bg-orange-600 px-3 py-1 text-xs font-semibold text-white hover:bg-orange-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingExamId(null)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                      {editExamError && (
                        <p className="text-xs text-red-600 dark:text-red-400">
                          {editExamError}
                        </p>
                      )}
                    </form>
                  );
                }

                return (
                  <div
                    key={exam.id}
                    className={`flex flex-col gap-2 rounded-lg border px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
                      isUrgent
                        ? 'border-red-500/40 bg-red-500/10'
                        : isApproaching
                          ? 'border-orange-500/35 bg-orange-500/10'
                          : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800/80 dark:bg-[#0F0F13]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {exam.name}
                        {exam.subject && (
                          <span className="ml-2 text-xs font-normal text-zinc-600 dark:text-zinc-400">
                            · {exam.subject}
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-xs text-zinc-500">
                        {formatReadableDate(exam.date)}
                        {isApproaching && (
                          <span
                            className={`ml-2 font-sans font-semibold ${
                              isUrgent
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-orange-600 dark:text-orange-400'
                            }`}
                          >
                            · Approaching
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-1 border-t border-zinc-200/70 pt-1.5 dark:border-zinc-800/60 sm:justify-end sm:border-t-0 sm:pt-0">
                      <span
                        className={`mr-1 font-mono-tabular text-xs font-semibold ${
                          isUrgent
                            ? 'text-red-600 dark:text-red-400'
                            : isApproaching
                              ? 'text-orange-600 dark:text-orange-400'
                              : 'text-zinc-600 dark:text-zinc-400'
                        }`}
                      >
                        {countdownText}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditingExam(exam)}
                          aria-label={`Edit ${exam.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 sm:h-9 sm:w-9"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExam(exam.id)}
                          aria-label={`Remove ${exam.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-md text-zinc-500 hover:bg-red-500/15 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 sm:h-9 sm:w-9"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
