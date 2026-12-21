import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LOFI_TRACKS,
  LofiTrackId,
  lofiBeatsEngine,
} from '../utils/lofiBeatsEngine';

export interface LofiBeatsState {
  trackId: LofiTrackId;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  syncWithTimer: boolean;
  currentStep: number;
}

const STORAGE_KEY = 'studysprint_lofi_beats_v1';

interface PersistedLofiPrefs {
  trackId: LofiTrackId;
  volume: number;
  syncWithTimer: boolean;
}

const DEFAULT_PREFS: PersistedLofiPrefs = {
  trackId: 'midnight-rhodes',
  volume: 0.45,
  syncWithTimer: false,
};

function readPersistedPrefs(): PersistedLofiPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<PersistedLofiPrefs>;
    const validTrack = LOFI_TRACKS.some((t) => t.id === parsed.trackId)
      ? (parsed.trackId as LofiTrackId)
      : DEFAULT_PREFS.trackId;
    const vol =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : DEFAULT_PREFS.volume;
    return {
      trackId: validTrack,
      volume: vol,
      syncWithTimer: Boolean(parsed.syncWithTimer),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function useLofiBeats() {
  const initial = readPersistedPrefs();
  const [state, setState] = useState<LofiBeatsState>({
    trackId: initial.trackId,
    isPlaying: false,
    volume: initial.volume,
    isMuted: false,
    syncWithTimer: initial.syncWithTimer,
    currentStep: 0,
  });

  const stateRef = useRef(state);
  const preMuteVolumeRef = useRef(initial.volume > 0 ? initial.volume : 0.45);
  stateRef.current = state;

  useEffect(() => {
    try {
      const payload: PersistedLofiPrefs = {
        trackId: state.trackId,
        volume: state.volume,
        syncWithTimer: state.syncWithTimer,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state.trackId, state.volume, state.syncWithTimer]);

  useEffect(() => {
    const unsubscribe = lofiBeatsEngine.subscribeStep((stepIndex) => {
      setState((prev) =>
        prev.isPlaying ? { ...prev, currentStep: stepIndex } : prev
      );
    });
    return () => {
      unsubscribe();
      lofiBeatsEngine.stop();
    };
  }, []);

  const effectiveVolume = useCallback(
    (vol: number, muted: boolean) => (muted ? 0 : vol),
    []
  );

  const startPlayback = useCallback(
    async (trackIdOverride?: LofiTrackId) => {
      const cur = stateRef.current;
      const targetTrack = trackIdOverride ?? cur.trackId;
      const ok = await lofiBeatsEngine.play(
        targetTrack,
        effectiveVolume(cur.volume, cur.isMuted)
      );
      if (ok) {
        setState((prev) => ({
          ...prev,
          trackId: targetTrack,
          isPlaying: true,
        }));
      }
      return ok;
    },
    [effectiveVolume]
  );

  const pausePlayback = useCallback(() => {
    lofiBeatsEngine.stop();
    setState((prev) => ({ ...prev, isPlaying: false, currentStep: 0 }));
  }, []);

  const togglePlay = useCallback(async () => {
    if (stateRef.current.isPlaying) {
      pausePlayback();
      return;
    }
    await startPlayback();
  }, [pausePlayback, startPlayback]);

  const selectTrack = useCallback(
    async (trackId: LofiTrackId, autoPlayIfPaused = false) => {
      const cur = stateRef.current;
      if (cur.isPlaying) {
        lofiBeatsEngine.setTrack(trackId);
        setState((prev) => ({ ...prev, trackId, currentStep: 0 }));
      } else if (autoPlayIfPaused) {
        await startPlayback(trackId);
      } else {
        lofiBeatsEngine.setTrack(trackId);
        setState((prev) => ({ ...prev, trackId, currentStep: 0 }));
      }
    },
    [startPlayback]
  );

  const nextTrack = useCallback(() => {
    const idx = LOFI_TRACKS.findIndex((t) => t.id === stateRef.current.trackId);
    const next = LOFI_TRACKS[(idx + 1) % LOFI_TRACKS.length];
    void selectTrack(next.id, stateRef.current.isPlaying);
  }, [selectTrack]);

  const prevTrack = useCallback(() => {
    const idx = LOFI_TRACKS.findIndex((t) => t.id === stateRef.current.trackId);
    const prev =
      LOFI_TRACKS[(idx - 1 + LOFI_TRACKS.length) % LOFI_TRACKS.length];
    void selectTrack(prev.id, stateRef.current.isPlaying);
  }, [selectTrack]);

  const setVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    if (clamped > 0.01) {
      preMuteVolumeRef.current = clamped;
    }
    const nextMuted = clamped <= 0.005;
    lofiBeatsEngine.setVolume(nextMuted ? 0 : clamped);
    setState((prev) => ({
      ...prev,
      volume: clamped,
      isMuted: nextMuted,
    }));
  }, []);

  const toggleMute = useCallback(() => {
    const cur = stateRef.current;
    if (cur.isMuted || cur.volume <= 0.005) {
      const restored =
        preMuteVolumeRef.current > 0.05 ? preMuteVolumeRef.current : 0.45;
      lofiBeatsEngine.setVolume(restored);
      setState((prev) => ({ ...prev, isMuted: false, volume: restored }));
    } else {
      preMuteVolumeRef.current = cur.volume;
      lofiBeatsEngine.setVolume(0);
      setState((prev) => ({ ...prev, isMuted: true }));
    }
  }, []);

  const toggleSyncWithTimer = useCallback(() => {
    setState((prev) => ({
      ...prev,
      syncWithTimer: !prev.syncWithTimer,
    }));
  }, []);

  return {
    lofiBeats: state,
    startPlayback,
    pausePlayback,
    togglePlay,
    selectTrack,
    nextTrack,
    prevTrack,
    setVolume,
    toggleMute,
    toggleSyncWithTimer,
  };
}
