import { useCallback, useEffect, useState } from 'react';
import {
  AmbientChannelVolumes,
  AmbientSoundState,
  AmbientSoundType,
} from '../types/study';
import {
  AMBIENT_SOUND_OPTIONS,
  ambientAudioEngine,
} from '../utils/ambientAudio';

const AMBIENT_SOUND_STORAGE_KEY = 'studysprint_ambient_sound_v1';
const AMBIENT_MIXER_STORAGE_KEY = 'studysprint_ambient_mixer_v1';

export interface AmbientMixPreset {
  id: string;
  label: string;
  channels: AmbientChannelVolumes;
}

export const DEFAULT_MIX_CHANNELS: AmbientChannelVolumes = {
  rain: 0.55,
  cafe: 0,
  white: 0,
  forest: 0,
  fireplace: 0,
  ocean: 0,
};

export const AMBIENT_MIX_PRESETS: AmbientMixPreset[] = [
  {
    id: 'rainy-cafe',
    label: 'Rainy Cafe',
    channels: { rain: 0.5, cafe: 0.35, white: 0, forest: 0, fireplace: 0.15, ocean: 0 },
  },
  {
    id: 'deep-library',
    label: 'Deep Library',
    channels: { rain: 0.15, cafe: 0, white: 0.3, forest: 0, fireplace: 0.4, ocean: 0 },
  },
  {
    id: 'coastal-calm',
    label: 'Coastal Calm',
    channels: { rain: 0, cafe: 0, white: 0, forest: 0.3, fireplace: 0, ocean: 0.6 },
  },
  {
    id: 'pure-focus',
    label: 'Pure Focus',
    channels: { rain: 0, cafe: 0, white: 0.5, forest: 0, fireplace: 0, ocean: 0 },
  },
];

export function useAmbientSound() {
  const [ambientSound, setAmbientSound] = useState<AmbientSoundState>(() => {
    try {
      const raw = localStorage.getItem(AMBIENT_SOUND_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { sound?: unknown; volume?: unknown };
        const validIds = AMBIENT_SOUND_OPTIONS.map((o) => o.id);
        const sound: AmbientSoundType =
          typeof parsed.sound === 'string' &&
          validIds.includes(parsed.sound as AmbientSoundType)
            ? (parsed.sound as AmbientSoundType)
            : 'rain';
        const volume =
          typeof parsed.volume === 'number' &&
          Number.isFinite(parsed.volume) &&
          parsed.volume >= 0 &&
          parsed.volume <= 1
            ? parsed.volume
            : 0.45;
        return { sound, isPlaying: false, volume };
      }
    } catch {
      // Ignore storage errors gracefully
    }
    return { sound: 'rain', isPlaying: false, volume: 0.45 };
  });

  const [mixerMode, setMixerMode] = useState<boolean>(false);
  const [channelVolumes, setChannelVolumes] = useState<AmbientChannelVolumes>(
    () => {
      try {
        const raw = localStorage.getItem(AMBIENT_MIXER_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AmbientChannelVolumes>;
          return {
            rain: Number(parsed.rain) || 0,
            cafe: Number(parsed.cafe) || 0,
            white: Number(parsed.white) || 0,
            forest: Number(parsed.forest) || 0,
            fireplace: Number(parsed.fireplace) || 0,
            ocean: Number(parsed.ocean) || 0,
          };
        }
      } catch {
        // Ignore storage errors gracefully
      }
      return DEFAULT_MIX_CHANNELS;
    }
  );

  useEffect(() => {
    try {
      localStorage.setItem(
        AMBIENT_SOUND_STORAGE_KEY,
        JSON.stringify({
          sound: ambientSound.sound,
          volume: ambientSound.volume,
        })
      );
    } catch {
      // Ignore storage errors gracefully
    }
  }, [ambientSound.sound, ambientSound.volume]);

  useEffect(() => {
    try {
      localStorage.setItem(
        AMBIENT_MIXER_STORAGE_KEY,
        JSON.stringify(channelVolumes)
      );
    } catch {
      // Ignore storage errors gracefully
    }
  }, [channelVolumes]);

  useEffect(() => {
    if (mixerMode) {
      ambientAudioEngine.syncMixer(
        channelVolumes,
        ambientSound.isPlaying,
        ambientSound.volume
      );
    } else {
      ambientAudioEngine.sync(
        ambientSound.sound,
        ambientSound.isPlaying,
        ambientSound.volume
      );
    }
  }, [
    mixerMode,
    channelVolumes,
    ambientSound.sound,
    ambientSound.isPlaying,
    ambientSound.volume,
  ]);

  useEffect(() => {
    return () => {
      ambientAudioEngine.dispose();
    };
  }, []);

  const selectAmbientSound = useCallback(
    (sound: AmbientSoundType) => {
      setMixerMode(false);
      const nextIsPlaying =
        !mixerMode && ambientSound.sound === sound && ambientSound.isPlaying
          ? false
          : true;
      ambientAudioEngine.sync(sound, nextIsPlaying, ambientSound.volume);
      setAmbientSound((prev) => ({
        ...prev,
        sound,
        isPlaying: nextIsPlaying,
      }));
    },
    [mixerMode, ambientSound.sound, ambientSound.isPlaying, ambientSound.volume]
  );

  const toggleAmbientSound = useCallback(() => {
    const nextIsPlaying = !ambientSound.isPlaying;
    if (mixerMode) {
      ambientAudioEngine.syncMixer(
        channelVolumes,
        nextIsPlaying,
        ambientSound.volume
      );
    } else {
      ambientAudioEngine.sync(
        ambientSound.sound,
        nextIsPlaying,
        ambientSound.volume
      );
    }
    setAmbientSound((prev) => ({
      ...prev,
      isPlaying: nextIsPlaying,
    }));
  }, [
    mixerMode,
    channelVolumes,
    ambientSound.sound,
    ambientSound.isPlaying,
    ambientSound.volume,
  ]);

  const changeAmbientVolume = useCallback(
    (volume: number) => {
      const safeVolume = Math.max(0, Math.min(1, volume));
      if (mixerMode) {
        ambientAudioEngine.syncMixer(
          channelVolumes,
          ambientSound.isPlaying,
          safeVolume
        );
      } else {
        ambientAudioEngine.sync(
          ambientSound.sound,
          ambientSound.isPlaying,
          safeVolume
        );
      }
      setAmbientSound((prev) => ({
        ...prev,
        volume: safeVolume,
      }));
    },
    [mixerMode, channelVolumes, ambientSound.sound, ambientSound.isPlaying]
  );

  const setChannelVolume = useCallback(
    (sound: AmbientSoundType, vol: number) => {
      const safe = Math.max(0, Math.min(1, vol));
      setMixerMode(true);
      setChannelVolumes((prev) => {
        const next = { ...prev, [sound]: safe };
        const hasAny = Object.values(next).some((v) => v > 0.01);
        ambientAudioEngine.syncMixer(next, hasAny, ambientSound.volume);
        setAmbientSound((s) => ({ ...s, isPlaying: hasAny }));
        return next;
      });
    },
    [ambientSound.volume]
  );

  const applyMixPreset = useCallback(
    (preset: AmbientMixPreset) => {
      setMixerMode(true);
      setChannelVolumes(preset.channels);
      ambientAudioEngine.syncMixer(preset.channels, true, ambientSound.volume);
      setAmbientSound((prev) => ({ ...prev, isPlaying: true }));
    },
    [ambientSound.volume]
  );

  return {
    ambientSound,
    mixerMode,
    channelVolumes,
    selectAmbientSound,
    toggleAmbientSound,
    changeAmbientVolume,
    setChannelVolume,
    applyMixPreset,
  };
}
