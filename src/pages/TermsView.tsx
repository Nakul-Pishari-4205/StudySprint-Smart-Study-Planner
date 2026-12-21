import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CornerDownLeft,
  FileText,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { ThemeMode } from '../types/study';

interface TermsViewProps {
  theme: ThemeMode;
  systemPrefersDark: boolean;
  isInitialGate?: boolean;
  onSetTheme: (theme: ThemeMode) => void;
  onBackToDashboard: () => void;
}

const TERMS_SECTIONS: Array<{
  title: string;
  body: string;
}> = [
  {
    title: '1. Local-First Privacy & Optional Google Account Sync',
    body: 'StudySprint works seamlessly both online and offline inside your browser. Guest Mode stores your study sessions, Quick-Notes Scratchpad drafts, mini Pomodoro preferences, and settings locally in IndexedDB and LocalStorage with no login required. If you choose to sign in with Google, your text study data—including saved notes and session reflections—syncs privately under your account across devices, while binary document attachments and un-saved scratchpad drafts remain local to your browser.',
  },
  {
    title: '2. Academic Integrity & Self-Reported Metrics',
    body: 'All study durations, subject breakdowns, streaks, peak focus hour analytics, reflection notes, and confidence ratings (1–5) are self-reported by you to guide revision planning. StudySprint provides analytics and coach insights strictly as an educational planning aid.',
  },
  {
    title: '3. Backup & Data Responsibility',
    body: 'Because records and scratchpad drafts live in your browser storage, clearing site data or switching browsers will remove local entries unless exported or saved to your synced account. Save important Quick-Notes Scratchpad entries to your Notes library and use the JSON or CSV export options in Settings regularly to preserve a portable backup.',
  },
  {
    title: '4. Document Uploads & AI-Assisted Features',
    body: 'The Document Study Hub supports commonly used student formats—including PDF, Word, Excel, PowerPoint, TXT, Markdown, HTML, CSV, and images. When you use online AI features (such as document analysis, study briefings, or the weekly AI insights report), relevant extracted text or anonymized study summaries are sent over HTTPS solely to generate your requested output. Always verify AI-generated summaries, quizzes, and explanations against your official course materials.',
  },
  {
    title: '5. Offline Audio & Visual Experience',
    body: 'Built-in ambient soundscapes (Rain, Cafe, White Noise, Forest, Fireplace, Ocean) are synthesized locally via Web Audio API without external streaming. Visual themes respect your System Default setting or your explicit Dark or Light override.',
  },
  {
    title: '6. Attribution & Licensing',
    body: 'StudySprint — Smart Study Planner (Developed by Pishari Nakul, © 2026 StudySprint). Provided as-is for personal educational productivity.',
  },
];

export const TermsView: React.FC<TermsViewProps> = ({
  theme,
  systemPrefersDark,
  isInitialGate = false,
  onSetTheme,
  onBackToDashboard,
}) => {
  const [optionsHighlighted, setOptionsHighlighted] = useState(false);
  const optionsSectionRef = useRef<HTMLElement | null>(null);
  const focusTimerRef = useRef<number | null>(null);
  const radioButtonRefs = useRef<Record<ThemeMode, HTMLButtonElement | null>>({
    dark: null,
    light: null,
    system: null,
  });

  const completeAndReturnToHome = () => {
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
      focusTimerRef.current = null;
    }
    const active = document.activeElement as HTMLElement | null;
    active?.blur?.();
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    onBackToDashboard();
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    return () => {
      if (focusTimerRef.current !== null) {
        window.clearTimeout(focusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const active = document.activeElement as HTMLElement | null;
      const focusedThemeRadio = active?.closest<HTMLElement>(
        '[role="radio"][data-theme-mode]'
      );

      if (focusedThemeRadio) {
        e.preventDefault();
        const mode = focusedThemeRadio.dataset.themeMode as ThemeMode | undefined;
        if (mode) {
          onSetTheme(mode);
        }
        completeAndReturnToHome();
        return;
      }

      if (
        active &&
        active.closest(
          'button, a, input, select, textarea, [role="button"], [role="radio"]'
        )
      ) {
        return;
      }

      e.preventDefault();
      if (!optionsHighlighted) {
        setOptionsHighlighted(true);
        optionsSectionRef.current?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
        if (focusTimerRef.current !== null) {
          window.clearTimeout(focusTimerRef.current);
        }
        focusTimerRef.current = window.setTimeout(() => {
          focusTimerRef.current = null;
          radioButtonRefs.current[theme]?.focus();
        }, 120);
      } else {
        completeAndReturnToHome();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [optionsHighlighted, theme, onSetTheme, onBackToDashboard]);

  const handleContinueClick = () => {
    setOptionsHighlighted(true);
    optionsSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    if (focusTimerRef.current !== null) {
      window.clearTimeout(focusTimerRef.current);
    }
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      radioButtonRefs.current[theme]?.focus();
    }, 120);
  };

  const THEME_CHOICES: Array<{
    id: ThemeMode;
    label: string;
    subtitle: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'light',
      label: 'Light Mode',
      subtitle: 'Crisp daylight palette with high-contrast typography',
      Icon: Sun,
    },
    {
      id: 'dark',
      label: 'Dark Mode',
      subtitle: 'Deep charcoal workspace with Indigo, Teal & Orange accents',
      Icon: Moon,
    },
    {
      id: 'system',
      label: 'System Default',
      subtitle: `Matches your device (${systemPrefersDark ? 'Dark' : 'Light'} Mode)`,
      Icon: Monitor,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <FileText className="h-3.5 w-3.5" />
            <span>StudySprint Legal &amp; Display Preferences</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Terms &amp; Conditions
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Review how StudySprint handles your local study records, and choose
            Light, Dark, or System Mode at the end (or press{' '}
            <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono-tabular text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              Enter
            </kbd>
            ).
          </p>
        </div>

        {!isInitialGate && (
          <button
            type="button"
            onClick={completeAndReturnToHome}
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 sm:self-auto whitespace-nowrap"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Dashboard</span>
          </button>
        )}
      </div>

      {/* Terms & Conditions Card */}
      <section
        aria-labelledby="terms-content-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2
              id="terms-content-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Terms of Use &amp; Local Privacy Policy
            </h2>
          </div>
          <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
            Offline &amp; Online Edition
          </span>
        </div>

        <div className="mt-5 space-y-5">
          {TERMS_SECTIONS.map((sec) => (
            <div key={sec.title}>
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {sec.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
                {sec.body}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800/80">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Press{' '}
            <span className="font-mono-tabular font-semibold text-zinc-800 dark:text-zinc-200">
              Enter
            </span>{' '}
            anywhere on this page to select your display mode below.
          </p>
          <button
            type="button"
            onClick={handleContinueClick}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 via-teal-600 to-orange-600 px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 sm:min-h-[38px] sm:w-auto sm:whitespace-nowrap"
          >
            <CornerDownLeft className="h-3.5 w-3.5 shrink-0" />
            <span>Choose Display Mode (Enter)</span>
          </button>
        </div>
      </section>

      {/* Post-Terms Appearance Options (Dark / Light / System) */}
      <section
        ref={optionsSectionRef}
        aria-labelledby="terms-appearance-heading"
        className={`ss-glow-box rounded-xl border bg-white p-5 shadow-xs transition-all dark:bg-[#141418] dark:shadow-none sm:p-6 ${
          optionsHighlighted
            ? 'border-indigo-500 ring-2 ring-indigo-500/35'
            : 'border-zinc-200 dark:border-zinc-800/90'
        }`}
      >
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
          <div>
            <h2
              id="terms-appearance-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Appearance Mode Options
            </h2>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Keep your operating system’s current appearance with System
              Default, or switch directly to Dark or Light Mode anytime.
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-medium text-teal-700 dark:text-teal-400">
            Active:{' '}
            {theme === 'system'
              ? `System (${systemPrefersDark ? 'Dark' : 'Light'})`
              : theme === 'dark'
                ? 'Dark Mode'
                : 'Light Mode'}
          </span>
        </div>

        <div
          role="radiogroup"
          aria-label="Choose StudySprint theme mode"
          className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3"
        >
          {THEME_CHOICES.map(({ id, label, subtitle, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  radioButtonRefs.current[id] = el;
                }}
                type="button"
                role="radio"
                data-theme-mode={id}
                aria-checked={active}
                onClick={() => {
                  onSetTheme(id);
                  setOptionsHighlighted(true);
                }}
                className={`flex items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  active
                    ? 'border-indigo-500 bg-gradient-to-br from-indigo-500/12 via-teal-500/10 to-orange-500/10 shadow-xs'
                    : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12] dark:hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      active
                        ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {label}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {subtitle}
                    </p>
                  </div>
                </div>

                {active && (
                  <Check className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800/80">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Changes apply immediately. Press{' '}
            <kbd className="rounded border border-zinc-300 bg-zinc-100 px-1 py-0.5 font-mono-tabular text-[11px] font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              Enter
            </kbd>{' '}
            after choosing a mode or click Accept to open StudySprint.
          </p>
          <button
            type="button"
            onClick={completeAndReturnToHome}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-4 py-2.5 text-center text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 sm:min-h-[40px] sm:w-auto sm:py-2 sm:whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5 shrink-0" />
            <span>
              {isInitialGate
                ? 'Accept Terms & Continue to StudySprint'
                : 'Accept & Return to Dashboard'}
            </span>
          </button>
        </div>
      </section>
    </div>
  );
};
