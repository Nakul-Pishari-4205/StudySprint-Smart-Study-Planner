import React from 'react';
import {
  Disc3,
  Link2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LofiBeatsState } from '../hooks/useLofiBeats';
import {
  LOFI_TRACKS,
  LofiTrackId,
  getLofiTrack,
} from '../utils/lofiBeatsEngine';

interface LofiBeatsWidgetProps {
  lofiBeats: LofiBeatsState;
  onTogglePlay: () => void;
  onSelectTrack: (trackId: LofiTrackId, autoPlayIfPaused?: boolean) => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onChangeVolume: (volume: number) => void;
  onToggleMute: () => void;
  onToggleSyncWithTimer: () => void;
  compact?: boolean;
  variant?: 'card' | 'zen';
}

const EQ_BAR_PATTERNS: number[][] = [
  [0.9, 0.55, 0.78, 0.42],
  [0.45, 0.85, 0.5, 0.72],
  [0.7, 0.42, 0.92, 0.6],
  [0.52, 0.74, 0.4, 0.86],
];

export const LofiBeatsWidget: React.FC<LofiBeatsWidgetProps> = ({
  lofiBeats,
  onTogglePlay,
  onSelectTrack,
  onNextTrack,
  onPrevTrack,
  onChangeVolume,
  onToggleMute,
  onToggleSyncWithTimer,
  compact = false,
  variant = 'card',
}) => {
  const activeTrack = getLofiTrack(lofiBeats.trackId);
  const isZen = variant === 'zen';
  const pattern =
    EQ_BAR_PATTERNS[Math.floor(lofiBeats.currentStep / 2) % EQ_BAR_PATTERNS.length];
  const displayVolumePercent = lofiBeats.isMuted
    ? 0
    : Math.round(lofiBeats.volume * 100);

  if (compact) {
    return (
      <div
        aria-label="Lo-Fi Beats Player"
        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${
          isZen
            ? 'border-white/10 bg-zinc-900/70 text-white'
            : 'border-zinc-200 bg-zinc-50/90 text-zinc-900 dark:border-zinc-800/80 dark:bg-[#0E0E12]/90 dark:text-zinc-100'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <Disc3
            className={`h-4 w-4 shrink-0 ${
              lofiBeats.isPlaying
                ? 'motion-safe:animate-[spin_6s_linear_infinite] text-indigo-500 dark:text-indigo-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          />
          <div className="min-w-0">
            <label htmlFor="lofi-compact-track" className="sr-only">
              Lo-Fi track
            </label>
            <select
              id="lofi-compact-track"
              value={lofiBeats.trackId}
              onChange={(e) =>
                onSelectTrack(e.target.value as LofiTrackId, lofiBeats.isPlaying)
              }
              className="max-w-[155px] truncate bg-transparent text-xs font-semibold text-zinc-900 focus:outline-none dark:text-zinc-100"
            >
              {LOFI_TRACKS.map((track) => (
                <option
                  key={track.id}
                  value={track.id}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {track.title} ({track.bpm} BPM)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevTrack}
            aria-label="Previous lo-fi track"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-pressed={lofiBeats.isPlaying}
            aria-label={lofiBeats.isPlaying ? 'Pause lo-fi beats' : 'Play lo-fi beats'}
            className={`inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              lofiBeats.isPlaying
                ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                : 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            {lofiBeats.isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Lo-Fi On</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Lo-Fi</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            aria-label="Next lo-fi track"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleSyncWithTimer}
            aria-pressed={lofiBeats.syncWithTimer}
            title="Auto-play Lo-Fi beats when Focus timer starts"
            className={`inline-flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
              lofiBeats.syncWithTimer
                ? 'border-teal-500/40 bg-teal-500/12 text-teal-700 dark:text-teal-300'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'
            }`}
          >
            <Link2 className="h-3 w-3 shrink-0" />
            <span>Sync</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-label="Lo-Fi Beats Player"
      className={
        isZen
          ? 'rounded-2xl border border-white/10 bg-zinc-900/70 p-4 backdrop-blur-md'
          : 'rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]/90'
      }
    >
      {/* Top Row: Vinyl + Track Title + Visualizer + Sync Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
              lofiBeats.isPlaying
                ? isZen
                  ? 'border-indigo-400/40 bg-indigo-500/20 text-indigo-300'
                  : 'border-indigo-500/40 bg-indigo-500/12 text-indigo-600 dark:text-indigo-400'
                : isZen
                  ? 'border-white/10 bg-white/5 text-zinc-400'
                  : 'border-zinc-200 bg-white text-zinc-500 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-400'
            }`}
          >
            <Disc3
              className={`h-5 w-5 ${
                lofiBeats.isPlaying
                  ? 'motion-safe:animate-[spin_6s_linear_infinite]'
                  : ''
              }`}
            />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4
                className={`truncate font-display text-xs font-semibold ${
                  isZen ? 'text-white' : 'text-zinc-900 dark:text-zinc-100'
                }`}
              >
                {activeTrack.title}
              </h4>
              {/* Subtle 4-bar equalizer */}
              <div
                aria-hidden="true"
                className="flex h-3.5 items-end gap-0.5"
              >
                {pattern.map((ratio, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: lofiBeats.isPlaying
                        ? `${Math.max(25, Math.round(ratio * 100))}%`
                        : '25%',
                    }}
                    className={`w-0.5 rounded-full transition-all duration-150 ${
                      lofiBeats.isPlaying
                        ? isZen
                          ? 'bg-indigo-400'
                          : 'bg-indigo-500 dark:bg-indigo-400'
                        : isZen
                          ? 'bg-zinc-600'
                          : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            <p
              className={`mt-0.5 truncate text-[11px] ${
                isZen ? 'text-zinc-400' : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <span>Lo-Fi Beats</span>
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              <span>{activeTrack.vibe}</span>
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              <span className="font-mono-tabular">{activeTrack.bpm} BPM</span>
              <span aria-hidden="true" className="mx-1.5">
                ·
              </span>
              <span className="font-mono-tabular">{activeTrack.keyLabel}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleSyncWithTimer}
          aria-pressed={lofiBeats.syncWithTimer}
          title="Automatically play during Focus sprints and pause on breaks"
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
            lofiBeats.syncWithTimer
              ? isZen
                ? 'border-teal-400/40 bg-teal-500/20 text-teal-300'
                : 'border-teal-500/40 bg-teal-500/12 text-teal-700 dark:text-teal-300'
              : isZen
                ? 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400 dark:hover:bg-zinc-800'
          }`}
        >
          <Link2 className="h-3.5 w-3.5 shrink-0" />
          <span>Sync Timer: {lofiBeats.syncWithTimer ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Track Selector Grid */}
      <div
        role="group"
        aria-label="Select lo-fi beat track"
        className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4"
      >
        {LOFI_TRACKS.map((track) => {
          const selected = track.id === lofiBeats.trackId;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => onSelectTrack(track.id, true)}
              aria-pressed={selected}
              className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                selected
                  ? isZen
                    ? 'border-indigo-400/60 bg-indigo-500/20 text-white'
                    : 'border-indigo-500/50 bg-indigo-500/12 text-indigo-800 dark:border-indigo-400/50 dark:bg-indigo-500/15 dark:text-indigo-200'
                  : isZen
                    ? 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800/80'
              }`}
            >
              <span className="block truncate text-[11px] font-semibold">
                {track.title}
              </span>
              <span
                className={`block truncate font-mono-tabular text-[10px] ${
                  selected
                    ? isZen
                      ? 'text-indigo-200'
                      : 'text-indigo-600 dark:text-indigo-300'
                    : isZen
                      ? 'text-zinc-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {track.bpm} BPM
              </span>
            </button>
          );
        })}
      </div>

      {/* Transport & Volume Controls */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevTrack}
            aria-label="Previous lo-fi track"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isZen
                ? 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <SkipBack className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            aria-pressed={lofiBeats.isPlaying}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              lofiBeats.isPlaying
                ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                : isZen
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
            }`}
          >
            {lofiBeats.isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5 shrink-0" />
                <span>Pause Beats</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 shrink-0" />
                <span>Play Beats</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNextTrack}
            aria-label="Next lo-fi track"
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isZen
                ? 'border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10'
                : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800'
            }`}
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-end gap-2 sm:max-w-[200px]">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={lofiBeats.isMuted ? 'Unmute lo-fi beats' : 'Mute lo-fi beats'}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
              isZen
                ? 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            {lofiBeats.isMuted || lofiBeats.volume <= 0.005 ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>

          <label htmlFor={`lofi-volume-${variant}`} className="sr-only">
            Lo-Fi Beats Volume
          </label>
          <input
            id={`lofi-volume-${variant}`}
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={lofiBeats.isMuted ? 0 : lofiBeats.volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            className="h-1.5 w-full min-w-[72px] cursor-pointer accent-indigo-500"
          />

          <span
            className={`w-9 shrink-0 text-right font-mono-tabular text-[11px] font-medium ${
              isZen ? 'text-zinc-300' : 'text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {displayVolumePercent}%
          </span>
        </div>
      </div>
    </div>
  );
};
