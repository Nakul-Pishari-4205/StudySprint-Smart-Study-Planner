import React from 'react';
import { Moon, Sun } from 'lucide-react';

interface ThemeToggleButtonProps {
  isDark: boolean;
  onToggle: () => void;
  variant?: 'icon' | 'pill';
  className?: string;
}

export const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({
  isDark,
  onToggle,
  variant = 'icon',
  className = '',
}) => {
  const actionLabel = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={actionLabel}
        aria-pressed={isDark}
        title={actionLabel}
        className={`group inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-all hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap ${className}`}
      >
        <span className="relative flex h-4 w-4 shrink-0 items-center justify-center">
          {isDark ? (
            <Sun
              className="h-4 w-4 text-orange-400 transition-transform duration-300 group-hover:rotate-45"
              aria-hidden="true"
            />
          ) : (
            <Moon
              className="h-4 w-4 text-indigo-600 transition-transform duration-300 group-hover:-rotate-12"
              aria-hidden="true"
            />
          )}
        </span>
        <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
        <span
          aria-hidden="true"
          className={`relative ml-0.5 inline-flex h-4 w-7 shrink-0 items-center rounded-full border transition-colors duration-200 ${
            isDark
              ? 'border-indigo-400/50 bg-indigo-500/30'
              : 'border-amber-400/60 bg-amber-400/25'
          }`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full transition-transform duration-200 ${
              isDark
                ? 'translate-x-[14px] bg-orange-400'
                : 'translate-x-[3px] bg-indigo-600'
            }`}
          />
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={actionLabel}
      aria-pressed={isDark}
      title={actionLabel}
      className={`group flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-all hover:border-orange-500/40 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-400/40 dark:hover:bg-zinc-800 ${className}`}
    >
      {isDark ? (
        <Sun
          className="h-4 w-4 text-orange-400 transition-transform duration-300 group-hover:rotate-45"
          aria-hidden="true"
        />
      ) : (
        <Moon
          className="h-4 w-4 text-indigo-600 transition-transform duration-300 group-hover:-rotate-12"
          aria-hidden="true"
        />
      )}
    </button>
  );
};
