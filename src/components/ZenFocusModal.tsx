import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Sliders,
  Volume2,
  VolumeX,
  X,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  AmbientChannelVolumes,
  AmbientSoundState,
  AmbientSoundType,
  ConfidenceLevel,
  FocusTimerMode,
  FocusTimerState,
  StudySessionInput,
  SubjectPomodoroPreset,
} from '../types/study';
import { AMBIENT_SOUND_OPTIONS } from '../utils/ambientAudio';
import { AMBIENT_MIX_PRESETS, AmbientMixPreset } from '../hooks/useAmbientSound';
import { getLocalDateString } from '../utils/dateUtils';
import { CONFIDENCE_LABELS } from '../utils/analytics';
import { LofiBeatsState } from '../hooks/useLofiBeats';
import { LofiTrackId } from '../utils/lofiBeatsEngine';
import { LofiBeatsWidget } from './LofiBeatsWidget';

const DISTRACTION_OPTIONS = [
  'Phone',
  'Social',
  'Fatigue',
  'Noise',
  'Other',
] as const;

interface ZenFocusModalProps {
  open: boolean;
  focusTimer: FocusTimerState;
  activeSubjects: string[];
  subjectPomodoroPresets: Record<string, SubjectPomodoroPreset>;
  ambientSound: AmbientSoundState;
  mixerMode: boolean;
  channelVolumes: AmbientChannelVolumes;
  onClose: () => void;
  onSwitchMode: (mode: FocusTimerMode) => void;
  onToggleRunning: () => void;
  onReset: () => void;
  onChangeSubject: (subject: string) => void;
  onUpdateDuration: (mode: FocusTimerMode, minutes: number) => void;
  onToggleAutoCycle: () => void;
  onSaveSubjectPreset: (subject: string, preset: SubjectPomodoroPreset) => void;
  onApplySubjectPreset: (subject: string) => void;
  onToggleAmbient: () => void;
  onChangeAmbientVolume: (vol: number) => void;
  onSetChannelVolume: (sound: AmbientSoundType, vol: number) => void;
  onApplyMixPreset: (preset: AmbientMixPreset) => void;
  lofiBeats?: LofiBeatsState;
  onToggleLofiPlay?: () => void;
  onSelectLofiTrack?: (trackId: LofiTrackId, autoPlayIfPaused?: boolean) => void;
  onNextLofiTrack?: () => void;
  onPrevLofiTrack?: () => void;
  onChangeLofiVolume?: (volume: number) => void;
  onToggleLofiMute?: () => void;
  onToggleLofiSyncWithTimer?: () => void;
  onLogFocusSession: (input: StudySessionInput) => void;
}

export const ZenFocusModal: React.FC<ZenFocusModalProps> = ({
  open,
  focusTimer,
  activeSubjects,
  subjectPomodoroPresets,
  ambientSound,
  mixerMode,
  channelVolumes,
  onClose,
  onSwitchMode,
  onToggleRunning,
  onReset,
  onChangeSubject,
  onUpdateDuration,
  onToggleAutoCycle,
  onSaveSubjectPreset,
  onApplySubjectPreset,
  onToggleAmbient,
  onChangeAmbientVolume,
  onSetChannelVolume,
  onApplyMixPreset,
  lofiBeats,
  onToggleLofiPlay,
  onSelectLofiTrack,
  onNextLofiTrack,
  onPrevLofiTrack,
  onChangeLofiVolume,
  onToggleLofiMute,
  onToggleLofiSyncWithTimer,
  onLogFocusSession,
}) => {
  const [selectedDistractions, setSelectedDistractions] = useState<string[]>([]);
  const [reflectionNote, setReflectionNote] = useState('');
  const [confidence, setConfidence] = useState<ConfidenceLevel>(4);
  const [showMixer, setShowMixer] = useState(true);
  const [showLogPanel, setShowLogPanel] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const mins = Math.floor(focusTimer.secondsLeft / 60);
  const secs = focusTimer.secondsLeft % 60;
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const elapsedSeconds = Math.max(0, focusTimer.totalSeconds - focusTimer.secondsLeft);
  const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
  const progress =
    focusTimer.totalSeconds > 0
      ? Math.min(1, elapsedSeconds / focusTimer.totalSeconds)
      : 0;
  const ringRadius = 116;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress);

  const savedPreset = subjectPomodoroPresets[focusTimer.subject];

  const toggleDistraction = (tag: string) => {
    setSelectedDistractions((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSavePreset = () => {
    if (!focusTimer.subject) return;
    onSaveSubjectPreset(focusTimer.subject, {
      focusMinutes: focusTimer.focusMinutes,
      shortBreakMinutes: focusTimer.shortBreakMinutes,
      longBreakMinutes: focusTimer.longBreakMinutes,
    });
  };

  const handleFinishAndLog = () => {
    const loggedMinutes =
      elapsedSeconds >= 30 ? elapsedMinutes : focusTimer.focusMinutes;
    onLogFocusSession({
      date: getLocalDateString(),
      subject: focusTimer.subject || activeSubjects[0] || 'General Study',
      topic: focusTimer.linkedBlock?.topic || 'Zen Focus Session',
      minutes: loggedMinutes,
      confidence,
      source: 'timer',
      sourceRefId: focusTimer.linkedBlock?.blockId,
      plannedMinutes: focusTimer.focusMinutes,
      loggedAtHour: new Date().getHours(),
      distractions: selectedDistractions,
      reflectionNote: reflectionNote.trim() || undefined,
    });
    setSelectedDistractions([]);
    setReflectionNote('');
    setShowLogPanel(false);
    onReset();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-[#07070A] text-zinc-100"
      role="dialog"
      aria-modal="true"
      aria-label="Zen Focus Mode"
    >
      {/* Ambient subtle backdrop glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={`absolute left-1/2 top-1/3 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[130px] transition-colors duration-700 ${
            focusTimer.mode === 'focus'
              ? 'bg-orange-500/10'
              : focusTimer.mode === 'shortBreak'
                ? 'bg-teal-500/10'
                : 'bg-sky-500/10'
          }`}
        />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-orange-400" />
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            Zen Focus Mode
          </span>
          <span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-zinc-400 font-mono-tabular">
            Cycle #{(focusTimer.completedFocusCycles ?? 0) + 1}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMixer((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              showMixer
                ? 'border-orange-500/50 bg-orange-500/15 text-orange-300'
                : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            <span>Sound Mixer</span>
          </button>

          <button
            type="button"
            onClick={onToggleAmbient}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
            title={ambientSound.isPlaying ? 'Mute ambient audio' : 'Play ambient audio'}
          >
            {ambientSound.isPlaying ? (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-zinc-500" />
            )}
            <span>{ambientSound.isPlaying ? (mixerMode ? 'Mix On' : 'Audio On') : 'Muted'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
            aria-label="Exit Zen Focus Mode"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-12 lg:items-center sm:px-6">
        {/* Center Timer Column */}
        <section className={`flex flex-col items-center justify-center ${showMixer ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
          {/* Mode Tabs */}
          <div className="mb-6 inline-flex rounded-xl border border-white/10 bg-white/5 p-1">
            {(
              [
                { id: 'focus', label: 'Focus' },
                { id: 'shortBreak', label: 'Short Break' },
                { id: 'longBreak', label: 'Long Break' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onSwitchMode(m.id)}
                className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
                  focusTimer.mode === m.id
                    ? m.id === 'focus'
                      ? 'bg-orange-600 text-white'
                      : m.id === 'shortBreak'
                        ? 'bg-teal-600 text-white'
                        : 'bg-sky-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Subject & Preset Bar */}
          <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
            <select
              value={focusTimer.subject}
              onChange={(e) => {
                onChangeSubject(e.target.value);
                onApplySubjectPreset(e.target.value);
              }}
              aria-label="Focus subject"
              className="rounded-lg border border-white/15 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
            >
              {activeSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSavePreset}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/10"
              title="Save current timer durations as preset for this subject"
            >
              <Save className="h-3 w-3 text-orange-400" />
              <span>Save Preset</span>
            </button>

            {savedPreset && (
              <span className="text-[11px] text-emerald-400/90 font-mono-tabular">
                Preset: {savedPreset.focusMinutes}/{savedPreset.shortBreakMinutes}/{savedPreset.longBreakMinutes}m
              </span>
            )}
          </div>

          {/* Countdown Ring */}
          <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 260 260">
              <circle
                cx="130"
                cy="130"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="8"
              />
              <circle
                cx="130"
                cy="130"
                r={ringRadius}
                fill="none"
                stroke={
                  focusTimer.mode === 'focus'
                    ? '#f97316'
                    : focusTimer.mode === 'shortBreak'
                      ? '#14b8a6'
                      : '#0ea5e9'
                }
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono-tabular text-5xl font-bold tracking-tight text-white sm:text-6xl">
                {clockStr}
              </span>
              <span className="mt-2 text-xs font-medium uppercase tracking-widest text-zinc-400">
                {focusTimer.mode === 'focus'
                  ? focusTimer.subject
                  : focusTimer.mode === 'shortBreak'
                    ? 'Short Break'
                    : 'Long Break'}
              </span>
              {focusTimer.linkedBlock?.topic && (
                <span className="mt-1 max-w-[170px] truncate text-[11px] text-zinc-500">
                  {focusTimer.linkedBlock.topic}
                </span>
              )}
            </div>
          </div>

          {/* Duration Quick Pills */}
          {focusTimer.mode === 'focus' && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-1.5">
              {[25, 45, 50, 60, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateDuration('focus', m)}
                  className={`rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-medium transition-colors ${
                    focusTimer.focusMinutes === m
                      ? 'border-orange-500/60 bg-orange-500/20 text-orange-300'
                      : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  {m}m
                </button>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onReset}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Reset timer"
            >
              <RotateCcw className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={onToggleRunning}
              className={`inline-flex h-14 items-center gap-2 rounded-full px-8 text-sm font-semibold text-white shadow-lg transition-transform active:scale-95 ${
                focusTimer.mode === 'focus'
                  ? 'bg-orange-600 hover:bg-orange-500'
                  : focusTimer.mode === 'shortBreak'
                    ? 'bg-teal-600 hover:bg-teal-500'
                    : 'bg-sky-600 hover:bg-sky-500'
              }`}
            >
              {focusTimer.isRunning ? (
                <>
                  <Pause className="h-5 w-5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5" />
                  <span>{elapsedSeconds > 0 && focusTimer.secondsLeft > 0 ? 'Resume' : 'Start'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowLogPanel((v) => !v)}
              className="inline-flex h-12 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Reflect & Log</span>
            </button>
          </div>

          <label className="mt-4 inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-400">
            <input
              type="checkbox"
              checked={Boolean(focusTimer.autoCycleBreaks)}
              onChange={onToggleAutoCycle}
              className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-900 accent-orange-500"
            />
            <span>Auto-cycle Pomodoro breaks (long break every 4 cycles)</span>
          </label>

          {/* Session Reflection & Distraction Panel */}
          <div className={`mt-6 w-full max-w-lg rounded-2xl border border-white/10 bg-zinc-900/60 p-4 backdrop-blur-sm ${showLogPanel ? 'ring-1 ring-emerald-500/40' : ''}`}>
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
                <span>Distraction Tagger & Reflection</span>
              </div>
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                {selectedDistractions.length} tagged
              </span>
            </div>

            <div className="mb-3 flex flex-wrap gap-1.5">
              {DISTRACTION_OPTIONS.map((tag) => {
                const active = selectedDistractions.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleDistraction(tag)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              rows={2}
              maxLength={600}
              placeholder="Quick reflection: what clicked, what felt tough, or next step..."
              className="w-full rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />

            {showLogPanel && (
              <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-zinc-400">
                    Confidence ({confidence}/5 · {CONFIDENCE_LABELS[confidence]})
                  </span>
                  <div className="flex gap-1">
                    {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setConfidence(lvl)}
                        className={`h-7 w-7 rounded-md font-mono-tabular text-xs font-semibold transition-colors ${
                          confidence === lvl
                            ? 'bg-orange-600 text-white'
                            : 'bg-white/5 text-zinc-400 hover:bg-white/10'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleFinishAndLog}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Save {elapsedSeconds >= 30 ? elapsedMinutes : focusTimer.focusMinutes} min Session with Reflection
                  </span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Right Side Lo-Fi Beats Player & Multi-Channel Ambient Sound Mixer */}
        {showMixer && (
          <aside className="space-y-4 lg:col-span-5">
            {lofiBeats &&
              onToggleLofiPlay &&
              onSelectLofiTrack &&
              onNextLofiTrack &&
              onPrevLofiTrack &&
              onChangeLofiVolume &&
              onToggleLofiMute &&
              onToggleLofiSyncWithTimer && (
                <LofiBeatsWidget
                  variant="zen"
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

            <div className="rounded-2xl border border-white/10 bg-zinc-900/70 p-5 backdrop-blur-md">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-white">
                    Ambient Sound Mixer
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Blend offline soundscapes or pick a preset
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleAmbient}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    ambientSound.isPlaying
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                  }`}
                >
                  {ambientSound.isPlaying ? 'Playing' : 'Paused'}
                </button>
              </div>

              {/* Presets */}
              <div className="mb-5 grid grid-cols-2 gap-2">
                {AMBIENT_MIX_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onApplyMixPreset(preset)}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-left text-xs font-medium text-zinc-200 transition-colors hover:border-orange-500/50 hover:bg-orange-500/10"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Master Volume */}
              <div className="mb-5 border-b border-white/10 pb-4">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-300">Master Volume</span>
                  <span className="font-mono-tabular text-zinc-400">
                    {Math.round(ambientSound.volume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={ambientSound.volume}
                  onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-orange-500"
                />
              </div>

              {/* Individual Channels */}
              <div className="space-y-3.5">
                {AMBIENT_SOUND_OPTIONS.map((opt) => {
                  const val = channelVolumes[opt.id] ?? 0;
                  return (
                    <div key={opt.id}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className={val > 0.01 ? 'font-medium text-white' : 'text-zinc-400'}>
                          {opt.label}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-zinc-400">
                          {Math.round(val * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={val}
                        onChange={(e) => onSetChannelVolume(opt.id, Number(e.target.value))}
                        className="h-1.5 w-full cursor-pointer accent-teal-400"
                        aria-label={`${opt.label} volume`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
};
