import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LofiBeatsState } from '../hooks/useLofiBeats';
import type { AmbientSoundState, FocusTimerState } from '../types/study';
import { getLofiTrack } from '../utils/lofiBeatsEngine';

interface PersistentFocusDockProps {
  visible: boolean;
  focusTimer: FocusTimerState;
  lofiBeats: LofiBeatsState;
  ambientSound: AmbientSoundState;
  onToggleTimerRunning: () => void;
  onResetTimer: () => void;
  onToggleLofiPlay: () => void;
  onNextLofiTrack: () => void;
  onToggleAmbientSound: () => void;
  onOpenZenFocus: () => void;
  onOpenTimerPage: () => void;
}

export const PersistentFocusDock: React.FC<PersistentFocusDockProps> = ({
  visible,
  focusTimer,
  lofiBeats,
  ambientSound,
  onToggleTimerRunning,
  onResetTimer,
  onToggleLofiPlay,
  onNextLofiTrack,
  onToggleAmbientSound,
  onOpenZenFocus,
  onOpenTimerPage,
}) => {
  const [collapsed, setCollapsed] = useState(false);

  if (!visible) return null;

  const formattedClock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;

  const modeLabel =
    focusTimer.mode === 'focus'
      ? focusTimer.subject || 'Focus'
      : focusTimer.mode === 'shortBreak'
        ? 'Short Break'
        : 'Long Break';

  const activeTrack = getLofiTrack(lofiBeats.trackId);

  if (collapsed) {
    return (
      <div className="fixed bottom-20 left-3 z-40 lg:bottom-5 lg:left-[17rem]">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label="Expand Focus and Beats dock"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-zinc-300/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-zinc-900 shadow-lg backdrop-blur-md transition-colors hover:border-orange-500/50 dark:border-zinc-700/90 dark:bg-[#141418]/95 dark:text-zinc-100"
        >
          <Timer
            className={`h-3.5 w-3.5 shrink-0 ${
              focusTimer.isRunning
                ? 'text-orange-500 dark:text-orange-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          />
          <span className="font-mono-tabular">{formattedClock}</span>
          {lofiBeats.isPlaying && (
            <Disc3 className="h-3.5 w-3.5 shrink-0 text-indigo-500 motion-safe:animate-[spin_6s_linear_infinite] dark:text-indigo-400" />
          )}
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
        </button>
      </div>
    );
  }

  return (
    <aside
      aria-label="Persistent Focus Timer and Beats Dock"
      className="fixed bottom-20 left-3 z-40 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-zinc-200/95 bg-white/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md dark:border-zinc-800 dark:bg-[#141418]/95 lg:bottom-5 lg:left-[17rem]"
    >
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Timer Readout & Subject */}
        <button
          type="button"
          onClick={onOpenTimerPage}
          title="Open full Goals & Timer view"
          className="flex min-w-0 items-center gap-2 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-800/80"
        >
          <Timer
            className={`h-4 w-4 shrink-0 ${
              focusTimer.isRunning
                ? 'text-orange-500 dark:text-orange-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          />
          <div className="min-w-0">
            <p className="font-mono-tabular text-sm font-bold leading-none text-zinc-900 dark:text-zinc-50">
              {formattedClock}
            </p>
            <p className="mt-0.5 max-w-[115px] truncate text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {modeLabel}
            </p>
          </div>
        </button>

        {/* Timer Controls */}
        <div className="flex items-center gap-1 border-l border-zinc-200 pl-2.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onToggleTimerRunning}
            aria-label={focusTimer.isRunning ? 'Pause timer (Alt+P)' : 'Start timer (Alt+P)'}
            title={focusTimer.isRunning ? 'Pause timer (Alt+P)' : 'Start timer (Alt+P)'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg text-white transition-colors ${
              focusTimer.isRunning
                ? 'bg-orange-600 hover:bg-orange-500'
                : 'bg-zinc-900 hover:bg-zinc-700 dark:bg-orange-600 dark:hover:bg-orange-500'
            }`}
          >
            {focusTimer.isRunning ? (
              <Pause className="h-4 w-4" />
            ) : (
              <Play className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onResetTimer}
            aria-label="Reset timer"
            title="Reset timer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Lo-Fi Beats Controls */}
        <div className="flex items-center gap-1 border-l border-zinc-200 pl-2.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onToggleLofiPlay}
            aria-pressed={lofiBeats.isPlaying}
            title={`${activeTrack.title} · ${activeTrack.bpm} BPM (Alt+M)`}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              lofiBeats.isPlaying
                ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            <Disc3
              className={`h-3.5 w-3.5 shrink-0 ${
                lofiBeats.isPlaying
                  ? 'motion-safe:animate-[spin_6s_linear_infinite]'
                  : ''
              }`}
            />
            <span className="hidden sm:inline">
              {lofiBeats.isPlaying ? activeTrack.title : 'Lo-Fi'}
            </span>
          </button>

          <button
            type="button"
            onClick={onNextLofiTrack}
            aria-label="Next lo-fi beat track"
            title="Next lo-fi track"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleAmbientSound}
            aria-pressed={ambientSound.isPlaying}
            aria-label="Toggle ambient sound"
            title="Toggle ambient sound"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              ambientSound.isPlaying
                ? 'border-teal-500/45 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {ambientSound.isPlaying ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* Zen Mode & Collapse */}
        <div className="flex items-center gap-1 border-l border-zinc-200 pl-2.5 dark:border-zinc-800">
          <button
            type="button"
            onClick={onOpenZenFocus}
            title="Open Zen Focus Mode (Alt+Z)"
            aria-label="Open Zen Focus Mode"
            className="hidden h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:inline-flex whitespace-nowrap"
          >
            <Maximize2 className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
            <span>Zen</span>
          </button>

          <button
            type="button"
            onClick={() => setCollapsed(true)}
            aria-label="Minimize Focus dock"
            title="Minimize Focus dock"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
