import React, { useEffect, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Flame, Sparkles } from 'lucide-react';

interface StartupLoadingPageProps {
  isReady: boolean;
  onFinish: () => void;
}

const LOADING_STEPS = [
  'Restoring saved study sessions & notes',
  'Computing streak & 30-day consistency metrics',
  'Preparing your StudySprint workspace',
] as const;

export const StartupLoadingPage: React.FC<StartupLoadingPageProps> = ({
  isReady,
  onFinish,
}) => {
  const [progress, setProgress] = useState(18);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(56), 220);
    const t2 = window.setTimeout(() => setProgress(84), 560);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    setProgress(100);
    const exitTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, 180);
    const doneTimer = window.setTimeout(() => {
      onFinish();
    }, 460);
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [isReady, onFinish]);

  const activeStepIndex = progress >= 100 ? 2 : progress >= 56 ? 1 : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading StudySprint"
      className={`fixed inset-0 z-[100] flex min-h-screen flex-col items-center justify-center bg-zinc-100 px-6 text-zinc-900 transition-opacity duration-300 dark:bg-[#0B0B0E] dark:text-zinc-100 ${
        isExiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle ambient background accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute left-1/2 top-1/3 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-500/12 blur-3xl dark:bg-orange-500/15" />
        <div className="absolute bottom-1/4 left-1/3 h-64 w-64 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/14" />
      </div>

      <div className="relative z-10 flex w-full max-w-md flex-col items-center rounded-2xl border border-zinc-200/90 bg-white/95 p-8 text-center shadow-xl backdrop-blur-sm dark:border-zinc-800/90 dark:bg-[#141418]/95">
        {/* Brand Emblem */}
        <div className="relative flex items-center justify-center">
          <div className="absolute h-20 w-20 animate-ping rounded-2xl bg-orange-500/15 [animation-duration:2.2s]" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-500/35 bg-gradient-to-br from-orange-500/15 via-indigo-500/10 to-teal-500/15 shadow-md">
            <img
              src="/favicon.svg"
              alt="StudySprint logo"
              className="h-10 w-10 rounded-lg object-contain"
            />
          </div>
        </div>

        <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          StudySprint
        </h1>
        <p className="mt-1 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          Plan Smarter. Study Better. Achieve More.
        </p>

        {/* Smooth Progress Bar */}
        <div className="mt-6 w-full">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <span>Loading workspace</span>
            <span className="font-mono-tabular font-semibold text-orange-600 dark:text-orange-400">
              {progress}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-500 to-indigo-500 transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Initialization Checklist */}
        <div className="mt-5 w-full space-y-2 text-left">
          {LOADING_STEPS.map((label, idx) => {
            const done = progress >= 100 || idx < activeStepIndex;
            const current = !done && idx === activeStepIndex;
            return (
              <div
                key={label}
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors ${
                  done
                    ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-800 dark:text-emerald-200'
                    : current
                      ? 'border-orange-500/35 bg-orange-500/8 text-zinc-900 dark:text-zinc-100'
                      : 'border-zinc-200/70 bg-zinc-50/70 text-zinc-500 dark:border-zinc-800/70 dark:bg-[#0E0E12] dark:text-zinc-500'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : idx === 1 ? (
                  <Flame
                    className={`h-3.5 w-3.5 shrink-0 ${
                      current ? 'animate-pulse text-orange-500' : 'text-zinc-400'
                    }`}
                  />
                ) : idx === 0 ? (
                  <BookOpenCheck
                    className={`h-3.5 w-3.5 shrink-0 ${
                      current ? 'animate-pulse text-orange-500' : 'text-zinc-400'
                    }`}
                  />
                ) : (
                  <Sparkles
                    className={`h-3.5 w-3.5 shrink-0 ${
                      current ? 'animate-pulse text-indigo-500' : 'text-zinc-400'
                    }`}
                  />
                )}
                <span className="truncate font-medium">{label}</span>
              </div>
            );
          })}
        </div>

        <p className="mt-5 text-[11px] text-zinc-500 dark:text-zinc-500">
          Created by Pishari Nakul
        </p>
      </div>
    </div>
  );
};
