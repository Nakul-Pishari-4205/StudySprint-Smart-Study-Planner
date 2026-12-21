import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Headphones,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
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
import { LofiBeatsState } from '../hooks/useLofiBeats';
import { LofiTrackId } from '../utils/lofiBeatsEngine';
import { LofiBeatsWidget } from './LofiBeatsWidget';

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
  lofiBeats?: LofiBeatsState;
  onToggleLofiPlay?: () => void;
  onSelectLofiTrack?: (trackId: LofiTrackId, autoPlayIfPaused?: boolean) => void;
  onNextLofiTrack?: () => void;
  onPrevLofiTrack?: () => void;
  onChangeLofiVolume?: (volume: number) => void;
  onToggleLofiMute?: () => void;
  onToggleLofiSyncWithTimer?: () => void;
  onQuickLogSession: (
    input: StudySessionInput,
    linkedBlock?: LinkedPlannerTimerTarget
  ) => void;
  onOpenZenFocus: () => void;
  onNavigate: (section: NavSection) => void;
}

type TimerAccentTheme = 'gradient' | 'orange' | 'teal' | 'indigo' | 'emerald';

interface MiniPomodoroPrefs {
  miniMode: boolean;
  accent: TimerAccentTheme;
  showSubject: boolean;
  showSound: boolean;
  showQuickLog: boolean;
}

const PREFS_STORAGE_KEY = 'studysprint_mini_pomodoro_prefs_v1';

const DEFAULT_PREFS: MiniPomodoroPrefs = {
  miniMode: false,
  accent: 'gradient',
  showSubject: true,
  showSound: true,
  showQuickLog: true,
};

const ACCENT_OPTIONS: Array<{
  id: TimerAccentTheme;
  label: string;
  barClass: string;
  buttonClass: string;
  ringStroke: string;
  swatchClass: string;
}> = [
  {
    id: 'gradient',
    label: 'Brand',
    barClass: 'bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500',
    buttonClass: 'bg-orange-600 hover:bg-orange-500 focus-visible:ring-orange-400',
    ringStroke: '#f97316',
    swatchClass: 'bg-gradient-to-br from-indigo-500 via-teal-500 to-orange-500',
  },
  {
    id: 'orange',
    label: 'Orange',
    barClass: 'bg-orange-500',
    buttonClass: 'bg-orange-600 hover:bg-orange-500 focus-visible:ring-orange-400',
    ringStroke: '#f97316',
    swatchClass: 'bg-orange-500',
  },
  {
    id: 'teal',
    label: 'Teal',
    barClass: 'bg-teal-500',
    buttonClass: 'bg-teal-600 hover:bg-teal-500 focus-visible:ring-teal-400',
    ringStroke: '#14b8a6',
    swatchClass: 'bg-teal-500',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    barClass: 'bg-indigo-500',
    buttonClass: 'bg-indigo-600 hover:bg-indigo-500 focus-visible:ring-indigo-400',
    ringStroke: '#6366f1',
    swatchClass: 'bg-indigo-500',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    barClass: 'bg-emerald-500',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-500 focus-visible:ring-emerald-400',
    ringStroke: '#10b981',
    swatchClass: 'bg-emerald-500',
  },
];

const FOCUS_PRESETS = [15, 25, 45, 50];
const SHORT_BREAK_PRESETS = [5, 10, 15];
const LONG_BREAK_PRESETS = [15, 20, 30];

function readPrefs(): MiniPomodoroPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<MiniPomodoroPrefs>;
    const validAccent = ACCENT_OPTIONS.some((a) => a.id === parsed.accent)
      ? (parsed.accent as TimerAccentTheme)
      : DEFAULT_PREFS.accent;
    return {
      miniMode: Boolean(parsed.miniMode),
      accent: validAccent,
      showSubject: parsed.showSubject !== false,
      showSound: parsed.showSound !== false,
      showQuickLog: parsed.showQuickLog !== false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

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
  lofiBeats,
  onToggleLofiPlay,
  onSelectLofiTrack,
  onNextLofiTrack,
  onPrevLofiTrack,
  onChangeLofiVolume,
  onToggleLofiMute,
  onToggleLofiSyncWithTimer,
  onQuickLogSession,
  onOpenZenFocus,
  onNavigate,
}) => {
  const [topicInput, setTopicInput] = useState('');
  const [quickConfidence, setQuickConfidence] = useState<ConfidenceLevel>(4);
  const [prefs, setPrefs] = useState<MiniPomodoroPrefs>(() => readPrefs());
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const [customFocusInput, setCustomFocusInput] = useState(String(focusTimer.focusMinutes));
  const [customShortInput, setCustomShortInput] = useState(String(focusTimer.shortBreakMinutes));
  const [customLongInput, setCustomLongInput] = useState(String(focusTimer.longBreakMinutes));

  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  useEffect(() => {
    setCustomFocusInput(String(focusTimer.focusMinutes));
    setCustomShortInput(String(focusTimer.shortBreakMinutes));
    setCustomLongInput(String(focusTimer.longBreakMinutes));
  }, [
    focusTimer.focusMinutes,
    focusTimer.shortBreakMinutes,
    focusTimer.longBreakMinutes,
  ]);

  const activeAccent =
    ACCENT_OPTIONS.find((opt) => opt.id === prefs.accent) ?? ACCENT_OPTIONS[0];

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

  const applyCustomDuration = (mode: FocusTimerMode, rawValue: string) => {
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed)) return;
    const max = mode === 'focus' ? 180 : mode === 'shortBreak' ? 60 : 90;
    const clamped = Math.max(1, Math.min(max, parsed));
    onUpdateTimerDuration(mode, clamped);
  };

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

  const ringRadius = 40;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset =
    ringCircumference - (progressPercent / 100) * ringCircumference;

  return (
    <section
      id="quick-start-pomodoro"
      aria-labelledby="quick-pomodoro-heading"
      data-box-detail="quick-pomodoro"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header Row */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 lg:flex-row lg:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
            <h2
              id="quick-pomodoro-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {prefs.miniMode ? 'Mini Focus Timer' : 'Quick-Start Pomodoro Timer'}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            {prefs.miniMode
              ? 'Compact customizable sprint timer'
              : 'Start a sprint or log a completed Pomodoro session in one click'}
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
                { id: 'focus', label: prefs.miniMode ? 'Focus' : 'Focus' },
                { id: 'shortBreak', label: prefs.miniMode ? 'Short' : 'Short Break' },
                { id: 'longBreak', label: prefs.miniMode ? 'Long' : 'Long Break' },
              ] as const
            ).map((item) => {
              const active = focusTimer.mode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSwitchTimerMode(item.id)}
                  aria-pressed={active}
                  className={`min-h-[30px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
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
            onClick={() => setCustomizeOpen((prev) => !prev)}
            aria-expanded={customizeOpen}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              customizeOpen
                ? 'border-indigo-500/45 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Customize</span>
            {customizeOpen ? (
              <ChevronUp className="h-3 w-3" />
            ) : (
              <ChevronDown className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setPrefs((prev) => ({ ...prev, miniMode: !prev.miniMode }))
            }
            aria-pressed={prefs.miniMode}
            title={prefs.miniMode ? 'Expand full timer card' : 'Switch to compact mini timer'}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
          >
            {prefs.miniMode ? (
              <>
                <Maximize2 className="h-3.5 w-3.5 shrink-0" />
                <span>Expand</span>
              </>
            ) : (
              <>
                <Minimize2 className="h-3.5 w-3.5 shrink-0" />
                <span>Mini</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenZenFocus}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap shrink-0"
          >
            <Maximize2 className="h-3.5 w-3.5 shrink-0" />
            <span>Zen</span>
          </button>
        </div>
      </div>

      {/* Inline Customization Panel */}
      {customizeOpen && (
        <div className="mt-4 rounded-xl border border-indigo-500/25 bg-zinc-50 p-4 dark:border-indigo-500/30 dark:bg-[#0E0E12]">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Custom Durations */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Custom Lengths (min)
              </p>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Focus
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={customFocusInput}
                    onChange={(e) => setCustomFocusInput(e.target.value)}
                    onBlur={() => applyCustomDuration('focus', customFocusInput)}
                    className="mt-1 h-9 w-full rounded-md border border-zinc-300 bg-white px-2 font-mono-tabular text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                  />
                </label>
                <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Short
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={customShortInput}
                    onChange={(e) => setCustomShortInput(e.target.value)}
                    onBlur={() => applyCustomDuration('shortBreak', customShortInput)}
                    className="mt-1 h-9 w-full rounded-md border border-zinc-300 bg-white px-2 font-mono-tabular text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                  />
                </label>
                <label className="text-[11px] text-zinc-600 dark:text-zinc-400">
                  Long
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={customLongInput}
                    onChange={(e) => setCustomLongInput(e.target.value)}
                    onBlur={() => applyCustomDuration('longBreak', customLongInput)}
                    className="mt-1 h-9 w-full rounded-md border border-zinc-300 bg-white px-2 font-mono-tabular text-xs text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                  />
                </label>
              </div>
            </div>

            {/* Accent Color */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Timer Accent Theme
              </p>
              <div className="flex flex-wrap gap-1.5">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = prefs.accent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPrefs((prev) => ({ ...prev, accent: opt.id }))}
                      aria-pressed={selected}
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors ${
                        selected
                          ? 'border-zinc-900 bg-white text-zinc-900 shadow-xs dark:border-zinc-100 dark:bg-zinc-800 dark:text-zinc-100'
                          : 'border-zinc-200 bg-white/70 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-400'
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-full ${opt.swatchClass}`} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visibility Toggles */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Widget Controls
              </p>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {(
                  [
                    { key: 'showSubject', label: 'Subject' },
                    { key: 'showSound', label: 'Ambient Sound' },
                    { key: 'showQuickLog', label: 'Quick Log' },
                  ] as const
                ).map((item) => {
                  const active = prefs[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() =>
                        setPrefs((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                      }
                      aria-pressed={active}
                      className={`rounded-md border px-2.5 py-1.5 font-medium transition-colors ${
                        active
                          ? 'border-teal-500/40 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                          : 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-400'
                      }`}
                    >
                      {item.label}: {active ? 'On' : 'Off'}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-3 flex justify-end border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800/80">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              <span>Open Full Timer &amp; Goal Settings</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Compact Mini Mode View */}
      {prefs.miniMode ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-24 w-24 shrink-0">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="7"
                  className="text-zinc-200 dark:text-zinc-800"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={focusTimer.mode === 'focus' ? activeAccent.ringStroke : '#10b981'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {formattedClock}
                </span>
                <span className="text-[10px] font-medium uppercase text-zinc-500 dark:text-zinc-400">
                  {focusTimer.mode === 'focus' ? 'Focus' : 'Break'}
                </span>
              </div>
            </div>

            <div className="min-w-0 space-y-2">
              {prefs.showSubject && (
                <select
                  aria-label="Focus subject"
                  value={activeSubject}
                  onChange={(e) => onChangeTimerSubject(e.target.value)}
                  className="h-9 max-w-[190px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  {subjectOptions.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleTimerRunning}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap ${activeAccent.buttonClass}`}
                >
                  {focusTimer.isRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>{isMidSession ? 'Resume' : 'Start'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onResetTimer}
                  aria-label="Reset Pomodoro timer"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                {prefs.showQuickLog && (
                  <button
                    type="button"
                    onClick={handleOneClickLog}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/12 px-2.5 py-1.5 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-500/20 dark:text-teal-300 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Log {quickLogMinutes}m</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
            <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]">
              {presets.map((mins) => {
                const isCurrent = activeModeMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => onUpdateTimerDuration(focusTimer.mode, mins)}
                    className={`min-h-[28px] rounded px-2 font-mono-tabular text-[11px] font-medium transition-colors ${
                      isCurrent
                        ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-orange-400'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>

            {prefs.showSound && (
              <button
                type="button"
                onClick={onToggleAmbientSound}
                className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  ambientSound.isPlaying
                    ? 'border-orange-500/40 bg-orange-500/12 text-orange-700 dark:text-orange-300'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                }`}
              >
                {ambientSound.isPlaying ? (
                  <Volume2 className="h-3 w-3" />
                ) : (
                  <VolumeX className="h-3 w-3" />
                )}
                <span>{ambientSound.isPlaying ? 'Sound On' : 'Sound Off'}</span>
              </button>
            )}
          </div>
          {prefs.showSound &&
            lofiBeats &&
            onToggleLofiPlay &&
            onSelectLofiTrack &&
            onNextLofiTrack &&
            onPrevLofiTrack &&
            onChangeLofiVolume &&
            onToggleLofiMute &&
            onToggleLofiSyncWithTimer && (
              <div className="w-full basis-full pt-1">
                <LofiBeatsWidget
                  compact
                  lofiBeats={lofiBeats}
                  onTogglePlay={onToggleLofiPlay}
                  onSelectTrack={onSelectLofiTrack}
                  onNextTrack={onNextLofiTrack}
                  onPrevTrack={onPrevLofiTrack}
                  onChangeVolume={onChangeLofiVolume}
                  onToggleMute={onToggleLofiMute}
                  onToggleSyncWithTimer={onToggleLofiSyncWithTimer}
                />
              </div>
            )}
        </div>
      ) : (
        /* Full Quick-Start Split Body */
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
                  className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 whitespace-nowrap shrink-0 ${activeAccent.buttonClass}`}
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
                    ? activeAccent.barClass
                    : 'bg-emerald-500'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* Subject + Duration Preset Row */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              {prefs.showSubject && (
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
              )}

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
            {prefs.showQuickLog && (
              <>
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
              </>
            )}

            {/* Inline Ambient Sound & Auto-Cycle Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              {prefs.showSound ? (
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
              ) : (
                <span />
              )}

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
      )}

      {!prefs.miniMode &&
        prefs.showSound &&
        lofiBeats &&
        onToggleLofiPlay &&
        onSelectLofiTrack &&
        onNextLofiTrack &&
        onPrevLofiTrack &&
        onChangeLofiVolume &&
        onToggleLofiMute &&
        onToggleLofiSyncWithTimer && (
          <div className="mt-4 border-t border-zinc-200/80 pt-4 dark:border-zinc-800/80">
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
          </div>
        )}
    </section>
  );
};
