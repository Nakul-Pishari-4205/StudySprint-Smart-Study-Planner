import React from 'react';
import {
  AudioLines,
  CloudRain,
  Coffee,
  Flame,
  Headphones,
  Trees,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { AmbientSoundState, AmbientSoundType } from '../types/study';
import { AMBIENT_SOUND_OPTIONS } from '../utils/ambientAudio';

interface AmbientSoundBarProps {
  ambientSound: AmbientSoundState;
  onSelectSound: (sound: AmbientSoundType) => void;
  onTogglePlay: () => void;
  onChangeVolume: (volume: number) => void;
  compact?: boolean;
}

const SOUND_ICONS: Record<
  AmbientSoundType,
  React.ComponentType<{ className?: string }>
> = {
  rain: CloudRain,
  cafe: Coffee,
  white: AudioLines,
  forest: Trees,
  fireplace: Flame,
  ocean: Waves,
};

export const AmbientSoundBar: React.FC<AmbientSoundBarProps> = ({
  ambientSound,
  onSelectSound,
  onTogglePlay,
  onChangeVolume,
  compact = false,
}) => {
  const activeOption =
    AMBIENT_SOUND_OPTIONS.find((opt) => opt.id === ambientSound.sound) ??
    AMBIENT_SOUND_OPTIONS[0];
  const volumePercent = Math.round(ambientSound.volume * 100);

  return (
    <div className="mt-4 border-t border-zinc-200 pt-3.5 dark:border-zinc-800/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <Headphones className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-orange-400" />
          <span className="font-medium text-zinc-800 dark:text-zinc-200">
            Ambient Sound
          </span>
          <span className="text-zinc-400 dark:text-zinc-600" aria-hidden="true">
            ·
          </span>
          <span
            className={
              ambientSound.isPlaying
                ? 'font-medium text-orange-600 dark:text-orange-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }
          >
            {ambientSound.isPlaying
              ? `Playing ${activeOption.label}`
              : `${activeOption.label} paused`}
          </span>
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-pressed={ambientSound.isPlaying}
          aria-label={
            ambientSound.isPlaying
              ? `Pause ${activeOption.label} ambient sound`
              : `Play ${activeOption.label} ambient sound`
          }
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap shrink-0 ${
            ambientSound.isPlaying
              ? 'border-orange-500/40 bg-orange-500/12 text-orange-700 hover:bg-orange-500/20 dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25'
              : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
          }`}
        >
          {ambientSound.isPlaying ? (
            <>
              <Volume2 className="h-3.5 w-3.5 shrink-0" />
              <span>Mute</span>
            </>
          ) : (
            <>
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
              <span>Play</span>
            </>
          )}
        </button>
      </div>

      <div className="mt-2.5 flex flex-col gap-2.5">
        <div
          role="group"
          aria-label="Ambient soundscape options"
          className={`grid gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-[#0E0E12] ${
            compact
              ? 'grid-cols-2 sm:grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-3'
          }`}
        >
          {AMBIENT_SOUND_OPTIONS.map((option) => {
            const Icon = SOUND_ICONS[option.id];
            const isSelected = ambientSound.sound === option.id;
            const isActivePlaying = isSelected && ambientSound.isPlaying;

            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onSelectSound(option.id)}
                aria-pressed={isActivePlaying}
                title={option.description}
                className={`inline-flex min-h-[38px] min-w-0 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap sm:px-2.5 ${
                  isActivePlaying
                    ? 'bg-gradient-to-r from-indigo-600 via-orange-500 to-teal-500 text-white shadow-xs'
                    : isSelected
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-zinc-500 dark:text-zinc-400" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={ambientSound.volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            aria-label="Ambient sound volume"
            className="h-1.5 w-full cursor-pointer accent-orange-500"
          />
          <span className="w-9 text-right font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
            {volumePercent}%
          </span>
        </div>
      </div>
    </div>
  );
};
