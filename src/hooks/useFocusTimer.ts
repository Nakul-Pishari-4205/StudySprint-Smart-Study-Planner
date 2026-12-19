import { useCallback, useEffect, useRef, useState } from 'react';
import { FocusTimerMode, FocusTimerState, ToastMessage } from '../types/study';

interface UseFocusTimerOptions {
  onNotify: (type: ToastMessage['type'], message: string) => void;
  timerChimeEnabled?: boolean;
}

function getDurationForMode(
  state: FocusTimerState,
  mode: FocusTimerMode
): number {
  if (mode === 'focus') return state.focusMinutes * 60;
  if (mode === 'shortBreak') return state.shortBreakMinutes * 60;
  return state.longBreakMinutes * 60;
}

export interface PendingFocusLog {
  minutes: number;
  subject: string;
  blockId?: string;
  dateStr?: string;
  topic?: string;
}

function sendBrowserNotification(title: string, body: string): void {
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    try {
      new window.Notification(title, { body });
    } catch {
      // Ignore notification errors in restricted contexts
    }
  }
}

function playCompletionChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.4);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore audio context restriction errors cleanly
  }
}

export function useFocusTimer({
  onNotify,
  timerChimeEnabled = true,
}: UseFocusTimerOptions) {
  const [focusTimer, setFocusTimer] = useState<FocusTimerState>({
    mode: 'focus',
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    secondsLeft: 25 * 60,
    totalSeconds: 25 * 60,
    isRunning: false,
    subject: 'Mathematics',
    autoCycleBreaks: false,
    completedFocusCycles: 0,
  });

  const [pendingFocusLog, setPendingFocusLog] =
    useState<PendingFocusLog | null>(null);

  const timerTargetEndRef = useRef<number | null>(null);
  const completedRef = useRef<boolean>(false);

  // Live browser-tab countdown while Focus Timer runs
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (focusTimer.isRunning) {
      const clock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
        2,
        '0'
      )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;
      const label =
        focusTimer.mode === 'focus'
          ? focusTimer.subject || 'Focus'
          : focusTimer.mode === 'shortBreak'
            ? 'Short Break'
            : 'Long Break';
      document.title = `${clock} · ${label} — StudySprint`;
    } else {
      document.title = 'StudySprint — Smart Study Planner';
    }
  }, [
    focusTimer.isRunning,
    focusTimer.secondsLeft,
    focusTimer.mode,
    focusTimer.subject,
  ]);

  // Global wall-clock Focus Timer ticker
  useEffect(() => {
    if (!focusTimer.isRunning) {
      timerTargetEndRef.current = null;
      completedRef.current = false;
      return;
    }

    if (timerTargetEndRef.current === null) {
      timerTargetEndRef.current = Date.now() + focusTimer.secondsLeft * 1000;
    }
    completedRef.current = false;

    const intervalId = window.setInterval(() => {
      const target = timerTargetEndRef.current;
      if (target === null) return;
      const remaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));

      if (remaining <= 0 && !completedRef.current) {
        completedRef.current = true;
        window.clearInterval(intervalId);

        if (timerChimeEnabled) {
          playCompletionChime();
        }

        const autoCycle = Boolean(focusTimer.autoCycleBreaks);
        const currentCycles = focusTimer.completedFocusCycles ?? 0;

        if (focusTimer.mode === 'focus') {
          const completedMinutes = Math.max(
            1,
            Math.round(focusTimer.totalSeconds / 60)
          );
          const nextCycles = currentCycles + 1;
          const nextBreakMode: FocusTimerMode =
            nextCycles % 4 === 0 ? 'longBreak' : 'shortBreak';
          const nextBreakLabel =
            nextBreakMode === 'longBreak' ? 'Long break' : 'Short break';

          if (autoCycle) {
            const breakSecs =
              nextBreakMode === 'longBreak'
                ? focusTimer.longBreakMinutes * 60
                : focusTimer.shortBreakMinutes * 60;
            timerTargetEndRef.current = Date.now() + breakSecs * 1000;
            setFocusTimer((prev) => ({
              ...prev,
              mode: nextBreakMode,
              secondsLeft: breakSecs,
              totalSeconds: breakSecs,
              isRunning: true,
              completedFocusCycles: nextCycles,
              linkedBlock: undefined,
            }));
            onNotify(
              'success',
              `Focus cycle #${nextCycles} complete (${completedMinutes}m)! Starting ${nextBreakLabel.toLowerCase()}.`
            );
            sendBrowserNotification(
              `Focus cycle #${nextCycles} complete!`,
              `Great job on ${focusTimer.subject}. Starting ${nextBreakLabel.toLowerCase()} now.`
            );
          } else {
            timerTargetEndRef.current = null;
            setFocusTimer((prev) => ({
              ...prev,
              secondsLeft: 0,
              isRunning: false,
              completedFocusCycles: nextCycles,
            }));
            onNotify(
              'success',
              `Focus session complete (${completedMinutes} min · ${focusTimer.subject})!`
            );
            sendBrowserNotification(
              'Focus session complete!',
              `You completed ${completedMinutes} min of ${focusTimer.subject}.`
            );
          }

          setPendingFocusLog({
            minutes: completedMinutes,
            subject: focusTimer.subject,
            blockId: focusTimer.linkedBlock?.blockId,
            dateStr: focusTimer.linkedBlock?.dateStr,
            topic: focusTimer.linkedBlock?.topic,
          });
        } else {
          const breakName =
            focusTimer.mode === 'shortBreak' ? 'Short break' : 'Long break';
          if (autoCycle) {
            const focusSecs = focusTimer.focusMinutes * 60;
            timerTargetEndRef.current = Date.now() + focusSecs * 1000;
            setFocusTimer((prev) => ({
              ...prev,
              mode: 'focus',
              secondsLeft: focusSecs,
              totalSeconds: focusSecs,
              isRunning: true,
            }));
            onNotify(
              'info',
              `${breakName} complete! Starting next focus session.`
            );
            sendBrowserNotification(
              `${breakName} complete!`,
              `Back to focus: ${focusTimer.subject}.`
            );
          } else {
            timerTargetEndRef.current = null;
            setFocusTimer((prev) => ({
              ...prev,
              secondsLeft: 0,
              isRunning: false,
            }));
            onNotify(
              'info',
              `${breakName} complete! Ready for your next focus session.`
            );
            sendBrowserNotification(
              `${breakName} complete!`,
              'Ready for your next focus session?'
            );
          }
        }
        return;
      }

      setFocusTimer((prev) => {
        if (!prev.isRunning || remaining === prev.secondsLeft) return prev;
        return {
          ...prev,
          secondsLeft: remaining,
        };
      });
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [
    focusTimer.isRunning,
    focusTimer.mode,
    focusTimer.totalSeconds,
    focusTimer.focusMinutes,
    focusTimer.shortBreakMinutes,
    focusTimer.longBreakMinutes,
    focusTimer.subject,
    focusTimer.secondsLeft,
    focusTimer.linkedBlock,
    focusTimer.autoCycleBreaks,
    focusTimer.completedFocusCycles,
    onNotify,
    timerChimeEnabled,
  ]);

  const switchTimerMode = useCallback((mode: FocusTimerMode) => {
    timerTargetEndRef.current = null;
    setFocusTimer((prev) => {
      const secs = getDurationForMode(prev, mode);
      return {
        ...prev,
        mode,
        secondsLeft: secs,
        totalSeconds: secs,
        isRunning: false,
        linkedBlock: undefined,
      };
    });
  }, []);

  const updateTimerDuration = useCallback(
    (mode: FocusTimerMode, minutes: number) => {
      timerTargetEndRef.current = null;
      setFocusTimer((prev) => {
        const next = {
          ...prev,
          focusMinutes: mode === 'focus' ? minutes : prev.focusMinutes,
          shortBreakMinutes:
            mode === 'shortBreak' ? minutes : prev.shortBreakMinutes,
          longBreakMinutes:
            mode === 'longBreak' ? minutes : prev.longBreakMinutes,
        };
        if (prev.mode === mode) {
          const secs = minutes * 60;
          return {
            ...next,
            secondsLeft: secs,
            totalSeconds: secs,
            isRunning: false,
            linkedBlock: undefined,
          };
        }
        return next;
      });
      onNotify('info', `Timer duration updated to ${minutes} minutes.`);
    },
    [onNotify]
  );

  const changeTimerSubject = useCallback((subject: string) => {
    setFocusTimer((prev) => ({ ...prev, subject }));
  }, []);

  const toggleTimerRunning = useCallback(() => {
    setFocusTimer((prev) => {
      if (prev.isRunning) {
        timerTargetEndRef.current = null;
        return { ...prev, isRunning: false };
      }
      const nextSeconds =
        prev.secondsLeft <= 0 ? prev.totalSeconds : prev.secondsLeft;
      timerTargetEndRef.current = Date.now() + nextSeconds * 1000;
      return {
        ...prev,
        secondsLeft: nextSeconds,
        isRunning: true,
      };
    });
  }, []);

  const startTimerForBlock = useCallback(
    (params: {
      subject: string;
      durationMinutes: number;
      blockId: string;
      dateStr: string;
      topic?: string;
    }) => {
      const clampedMinutes = Math.max(
        1,
        Math.min(180, Math.round(params.durationMinutes))
      );
      const secs = clampedMinutes * 60;
      timerTargetEndRef.current = Date.now() + secs * 1000;
      setFocusTimer((prev) => ({
        ...prev,
        mode: 'focus',
        focusMinutes: clampedMinutes,
        secondsLeft: secs,
        totalSeconds: secs,
        isRunning: true,
        subject: params.subject,
        linkedBlock: {
          blockId: params.blockId,
          dateStr: params.dateStr,
          topic: params.topic,
        },
      }));
      onNotify(
        'success',
        `Focus timer started: ${params.subject} (${clampedMinutes} min). Block auto-completes when logged.`
      );
    },
    [onNotify]
  );

  const resetTimer = useCallback(() => {
    timerTargetEndRef.current = null;
    setFocusTimer((prev) => {
      const secs = getDurationForMode(prev, prev.mode);
      return {
        ...prev,
        secondsLeft: secs,
        totalSeconds: secs,
        isRunning: false,
        linkedBlock: undefined,
      };
    });
  }, []);

  const requestSaveElapsedFocus = useCallback(() => {
    if (focusTimer.mode !== 'focus') return;
    const elapsedSeconds = focusTimer.totalSeconds - focusTimer.secondsLeft;
    const elapsedMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    setPendingFocusLog({
      minutes: elapsedMinutes,
      subject: focusTimer.subject,
      blockId: focusTimer.linkedBlock?.blockId,
      dateStr: focusTimer.linkedBlock?.dateStr,
      topic: focusTimer.linkedBlock?.topic,
    });
  }, [
    focusTimer.mode,
    focusTimer.totalSeconds,
    focusTimer.secondsLeft,
    focusTimer.subject,
    focusTimer.linkedBlock,
  ]);

  const toggleAutoCycleBreaks = useCallback(() => {
    setFocusTimer((prev) => {
      const nextEnabled = !prev.autoCycleBreaks;
      if (
        nextEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        window.Notification.permission === 'default'
      ) {
        void window.Notification.requestPermission().catch(() => {
          // Ignore permission request errors
        });
      }
      onNotify(
        'info',
        nextEnabled
          ? 'Pomodoro auto-cycle enabled (long break every 4 focus cycles).'
          : 'Pomodoro auto-cycle turned off.'
      );
      return {
        ...prev,
        autoCycleBreaks: nextEnabled,
      };
    });
  }, [onNotify]);

  return {
    focusTimer,
    pendingFocusLog,
    setPendingFocusLog,
    switchTimerMode,
    updateTimerDuration,
    changeTimerSubject,
    toggleTimerRunning,
    startTimerForBlock,
    resetTimer,
    requestSaveElapsedFocus,
    toggleAutoCycleBreaks,
  };
}
