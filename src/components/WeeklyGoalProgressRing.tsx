import React, { useEffect, useId, useRef, useState } from 'react';

interface WeeklyGoalProgressRingProps {
  percent: number;
  totalMinutesLast7Days: number;
  achieved: boolean;
  size?: 'sm' | 'md' | 'lg';
  targetPercent?: number;
  pulseActive?: boolean;
}

const SIZE_MAP = {
  sm: { box: 64, stroke: 6, text: 'text-xs', wrapperClass: 'h-16 w-16' },
  md: { box: 84, stroke: 7.5, text: 'text-base', wrapperClass: 'h-[84px] w-[84px]' },
  lg: { box: 96, stroke: 8, text: 'text-lg', wrapperClass: 'h-24 w-24' },
} as const;

export const WeeklyGoalProgressRing: React.FC<WeeklyGoalProgressRingProps> = ({
  percent,
  totalMinutesLast7Days,
  achieved,
  size = 'md',
  targetPercent,
  pulseActive = false,
}) => {
  const gradientId = useId();
  const [pulseKey, setPulseKey] = useState(0);
  const [localPulsing, setLocalPulsing] = useState(false);
  const prevMinutesRef = useRef<number>(totalMinutesLast7Days);
  const prevPulsePropRef = useRef<boolean>(pulseActive);
  const timerRef = useRef<number | null>(null);

  const triggerLocalPulse = () => {
    setPulseKey((k) => k + 1);
    setLocalPulsing(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setLocalPulsing(false);
      timerRef.current = null;
    }, 2350);
  };

  useEffect(() => {
    if (totalMinutesLast7Days > prevMinutesRef.current) {
      triggerLocalPulse();
    }
    prevMinutesRef.current = totalMinutesLast7Days;
  }, [totalMinutesLast7Days]);

  useEffect(() => {
    if (pulseActive && !prevPulsePropRef.current) {
      triggerLocalPulse();
    }
    prevPulsePropRef.current = pulseActive;
  }, [pulseActive]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const isPulsing = localPulsing || pulseActive;
  const cfg = SIZE_MAP[size];
  const radius = (cfg.box - cfg.stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percent));
  const dashOffset = circumference - (clamped / 100) * circumference;
  const formattedPct = `${percent.toFixed(1).replace(/\.0$/, '')}%`;

  const glowClass = isPulsing
    ? achieved
      ? 'ss-goal-ring-glow-achieved'
      : 'ss-goal-ring-glow'
    : achieved
      ? 'ss-goal-ring-ambient-achieved'
      : '';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${cfg.wrapperClass}`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Weekly study goal progress: ${formattedPct}`}
    >
      {isPulsing && (
        <>
          <span
            key={`backdrop-${pulseKey}`}
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-1 rounded-full blur-md transition-opacity duration-500 ${
              achieved
                ? 'bg-emerald-400/25 dark:bg-emerald-500/25'
                : 'bg-gradient-to-tr from-indigo-500/25 via-teal-400/25 to-orange-500/25'
            }`}
          />
          <span
            key={`aura-1-${pulseKey}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full ss-goal-ring-aura ${
              achieved
                ? 'border-2 border-emerald-400/80 bg-emerald-500/15'
                : 'border-2 border-teal-400/80 bg-gradient-to-tr from-indigo-500/15 via-teal-500/15 to-orange-500/15'
            }`}
          />
          <span
            key={`aura-2-${pulseKey}`}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 rounded-full opacity-0 ss-goal-ring-aura-delayed ${
              achieved
                ? 'border-2 border-emerald-300/70'
                : 'border-2 border-indigo-400/70'
            }`}
          />
        </>
      )}

      <div
        key={`ring-${pulseKey}`}
        className={`relative flex h-full w-full items-center justify-center ${glowClass}`}
      >
        <svg
          width={cfg.box}
          height={cfg.box}
          viewBox={`0 0 ${cfg.box} ${cfg.box}`}
          className="-rotate-90"
        >
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="50%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#f97316" />
            </linearGradient>
          </defs>
          <circle
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={cfg.stroke}
            className="text-zinc-200 dark:text-zinc-800"
          />
          <circle
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={radius}
            fill="none"
            stroke={achieved ? '#10b981' : `url(#${gradientId})`}
            strokeWidth={cfg.stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>

        <div
          className={`pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center ${
            isPulsing ? 'ss-goal-pct-pop' : ''
          }`}
        >
          <span
            className={`font-mono-tabular font-bold leading-none ${cfg.text} ${
              achieved
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-zinc-900 dark:text-zinc-50'
            }`}
          >
            {formattedPct}
          </span>
          {typeof targetPercent === 'number' && size !== 'sm' && (
            <span className="mt-0.5 text-[9px] font-medium text-zinc-500 dark:text-zinc-400">
              of {targetPercent}%
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
