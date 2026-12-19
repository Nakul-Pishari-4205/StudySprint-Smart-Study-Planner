import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AmbientSoundState,
  AmbientSoundType,
  ConfidenceLevel,
  FocusTimerMode,
  FocusTimerState,
  LinkedPlannerTimerTarget,
  NavSection,
  StudySessionInput,
} from '../types/study';
import { AMBIENT_SOUND_OPTIONS } from '../utils/ambientAudio';
import { getLocalDateString } from '../utils/dateUtils';

interface DashboardQuickPomodoroProps {
  focusTimer: FocusTimerState;
  ambientSound: AmbientSoundState;
  availableSubjects: string[];
  onSwitchTimerMode: (mode: FocusTimerMode) => void;
  onUpdateTimerDuration: (mode: FocusTimerMode, minutes: number) => void;
  onChangeTimerSubject: (subject: string) => void;
  onToggleTimerRunning: () => void;
  onResetTimer: () => void;
  onToggleAutoCycleBreaks: () => void;
  onSelectAmbientSound: (sound: AmbientSoundType) => void;
  onToggleAmbientSound: () => void;
  onQuickLogSession: (
    input: StudySessionInput,
    linkedBlock?: LinkedPlannerTimerTarget
  ) => void;
  onOpenZenFocus: () => void;
  onNavigate: (section: NavSection) => void;
}

const FOCUS_PRESETS = [15, 25, 45, 50];
const SHORT_BREAK_PRESETS = [5, 10, 15];
const LONG_BREAK_PRESETS = [15, 20, 30];

export const DashboardQuickPomodoro: React.FC<DashboardQuickPomodoroProps> = ({
  focusTimer,
  ambientSound,
  availableSubjects,
  onSwitchTimerMode,
  onUpdateTimerDuration,
  onChangeTimerSubject,
  onToggleTimerRunning,
  onResetTimer,
  onToggleAutoCycleBreaks,
  onSelectAmbientSound,
  onToggleAmbientSound,
  onQuickLogSession,
  onOpenZenFocus,
  onNavigate,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [quickConfidence, setQuickConfidence] = useState<ConfidenceLevel>(4);

  const subjectOptions = Array.from(
    new Set([
      ...(availableSubjects.length > 0 ? availableSubjects : ['Mathematics']),
      ...(focusTimer.subject ? [focusTimer.subject] : []),
    ])
  );

  const activeSubject = focusTimer.subject || subjectOptions[0] || 'Mathematics';

  const formattedClock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;

  const progressPercent =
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

  const elapsedSeconds = Math.max(
    0,
    focusTimer.totalSeconds - focusTimer.secondsLeft
  );
  const elapsedMinutes = Math.round(elapsedSeconds / 60);
  const hasMeaningfulElapsed =
    focusTimer.mode === 'focus' && elapsedSeconds >= 60;
  const quickLogMinutes = hasMeaningfulElapsed
    ? Math.max(1, elapsedMinutes)
    : focusTimer.focusMinutes;

  const isMidSession =
    focusTimer.secondsLeft > 0 &&
    focusTimer.secondsLeft < focusTimer.totalSeconds;

  const activeModeMinutes =
    focusTimer.mode === 'focus'
      ? focusTimer.focusMinutes
      : focusTimer.mode === 'shortBreak'
        ? focusTimer.shortBreakMinutes
        : focusTimer.longBreakMinutes;

  const presets =
    focusTimer.mode === 'focus'
      ? FOCUS_PRESETS
      : focusTimer.mode === 'shortBreak'
        ? SHORT_BREAK_PRESETS
        : LONG_BREAK_PRESETS;

  const handleOneClickLog = () => {
    const linked = focusTimer.linkedBlock;
    const sessionDate = linked?.dateStr || getLocalDateString();
    const resolvedTopic =
      topicInput.trim() || linked?.topic || 'Pomodoro focus sprint';

    onQuickLogSession(
      {
        date: sessionDate,
        subject: activeSubject,
        topic: resolvedTopic,
        minutes: quickLogMinutes,
        confidence: quickConfidence,
        source: 'timer',
        ...(linked
          ? { sourceRefId: `${linked.blockId}::${linked.dateStr}` }
          : {}),
        loggedAtHour: new Date().getHours(),
      },
      linked
    );
    setTopicInput('');
    onResetTimer();
  };

  return (
    <section
      id="quick-start-pomodoro"
      aria-labelledby="quick-pomodoro-heading"
      data-box-detail="quick-pomodoro"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="quick-pomodoro-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Quick-Start Pomodoro Timer
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Start a sprint or log a completed Pomodoro session in one click
            {typeof focusTimer.completedFocusCycles === 'number' &&
            focusTimer.completedFocusCycles > 0
              ? ` · ${focusTimer.completedFocusCycles} cycle${focusTimer.completedFocusCycles === 1 ? '' : 's'} done`
              : ''}
            {focusTimer.linkedBlock
              ? ` · Linked block: ${focusTimer.linkedBlock.topic || activeSubject}`
              : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Mode Switcher */}
          <div
            role="group"
            aria-label="Pomodoro timer mode"
            className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
          >
            {(
              [
                { id: 'focus', label: 'Focus' },
                { id: 'shortBreak', label: 'Short Break' },
                { id: 'longBreak', label: 'Long Break' },
              ] as const
            ).map((item) => {
              const active = focusTimer.mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSwitchTimerMode(item.id)}
                  aria-pressed={active}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onOpenZenFocus}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            <span>Zen Mode</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('goals')}
            className="inline-flex min-h-[38px] items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 dark:hover:text-orange-300 whitespace-nowrap shrink-0 px-1.5"
          >
            <span>All Timer Settings</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </button>
        </div>
      </div>

      {/* Main Split Body */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
        {/* Left: Countdown Readout + Subject & Duration Presets */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6 lg:border-r lg:border-zinc-200 lg:pr-6 dark:lg:border-zinc-800/80">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {focusTimer.mode === 'focus'
                  ? `Focus · ${activeSubject}`
                  : focusTimer.mode === 'shortBreak'
                    ? 'Short Break'
                    : 'Long Break'}
                {focusTimer.isRunning ? ' · Running' : ''}
              </p>
              <p className="mt-1 font-mono-tabular text-4xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-5xl">
                {formattedClock}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTimerRunning}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap shrink-0"
              >
                {focusTimer.isRunning ? (
                  <>
                    <Pause className="h-4 w-4 shrink-0" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 shrink-0" />
                    <span>{isMidSession ? 'Resume' : 'Start Focus'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetTimer}
                aria-label="Reset Pomodoro timer"
                title="Reset timer"
                className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-zinc-300 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 shrink-0"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            role="progressbar"
            aria-valuenow={Math.round(progressPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Pomodoro timer progress"
            className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                focusTimer.mode === 'focus'
                  ? 'bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Subject + Duration Preset Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="dashboard-pomodoro-subject"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Focus Subject
              </label>
              <select
                id="dashboard-pomodoro-subject"
                value={activeSubject}
                onChange={(e) => onChangeTimerSubject(e.target.value)}
                className="h-10 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {subjectOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Duration Presets
              </span>
              <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]">
                {presets.map((mins) => {
                  const isCurrent = activeModeMinutes === mins;
                  return (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onUpdateTimerDuration(focusTimer.mode, mins)}
                      aria-pressed={isCurrent}
                      className={`min-h-[32px] rounded-md px-2.5 py-1 font-mono-tabular text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        isCurrent
                          ? 'bg-white text-orange-600 shadow-xs dark:bg-zinc-800 dark:text-orange-400'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {mins}m
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: One-Click Study Session Logger */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="dashboard-pomodoro-topic"
                className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
              >
                Topic or Goal (optional)
              </label>
              <input
                id="dashboard-pomodoro-topic"
                type="text"
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                placeholder="e.g. Ch. 4 Practice Set"
                maxLength={120}
                className="h-10 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-500"
              />
            </div>

            <div>
              <span className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Confidence ({quickConfidence}/5)
              </span>
              <div
                role="group"
                aria-label="Quick session confidence rating"
                className="grid grid-cols-5 gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
              >
                {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((level) => {
                  const selected = quickConfidence === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setQuickConfidence(level)}
                      aria-pressed={selected}
                      className={`min-h-[30px] rounded-md font-mono-tabular text-xs font-semibold transition-colors ${
                        selected
                          ? 'bg-white text-teal-700 shadow-xs dark:bg-zinc-800 dark:text-teal-300'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-lg border border-teal-500/30 bg-teal-500/8 px-4 py-3 dark:bg-teal-500/10 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                One-Click Session Log
              </p>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Saves{' '}
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                  {quickLogMinutes} min
                </span>{' '}
                of {activeSubject} directly to today&apos;s log, streak &amp; XP.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOneClickLog}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {hasMeaningfulElapsed
                  ? `Log ${quickLogMinutes}m Elapsed`
                  : `Log ${quickLogMinutes}m Now`}
              </span>
            </button>
          </div>

          {/* Inline Ambient Sound & Auto-Cycle Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            <div className="flex flex-wrap items-center gap-2">
              <Headphones className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-orange-400" />
              <label htmlFor="dashboard-ambient-sound" className="sr-only">
                Ambient soundscape
              </label>
              <select
                id="dashboard-ambient-sound"
                value={ambientSound.sound}
                onChange={(e) =>
                  onSelectAmbientSound(e.target.value as AmbientSoundType)
                }
                className="h-8 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-xs text-zinc-800 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
              >
                {AMBIENT_SOUND_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onToggleAmbientSound}
                aria-pressed={ambientSound.isPlaying}
                className={`inline-flex min-h-[32px] items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  ambientSound.isPlaying
                    ? 'border-orange-500/40 bg-orange-500/12 text-orange-700 dark:text-orange-300'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                {ambientSound.isPlaying ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Playing</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="h-3.5 w-3.5 shrink-0" />
                    <span>Sound Off</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={onToggleAutoCycleBreaks}
              aria-pressed={Boolean(focusTimer.autoCycleBreaks)}
              className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                focusTimer.autoCycleBreaks
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
              }`}
            >
              <RefreshCw className="h-3 w-3 shrink-0" />
              <span>
                Auto-cycle: {focusTimer.autoCycleBreaks ? 'On' : 'Off'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
