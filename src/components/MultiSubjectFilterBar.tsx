import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { SubjectPreferencesMap } from '../types/study';
import { SubjectBadge } from './SubjectBadge';

interface MultiSubjectFilterBarProps {
  subjects: string[];
  selectedSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  onToggleSubject: (subject: string) => void;
  onClearAll: () => void;
  subjectCounts?: Record<string, number>;
  totalCount?: number;
  countLabel?: string;
  title?: string;
  description?: string;
  compact?: boolean;
  ariaLabel?: string;
}

export const MultiSubjectFilterBar: React.FC<MultiSubjectFilterBarProps> = ({
  subjects,
  selectedSubjects,
  subjectPreferences,
  onToggleSubject,
  onClearAll,
  subjectCounts,
  totalCount,
  countLabel = 'records',
  title = 'Quick Multi-Subject Filter',
  description = 'Toggle one or more subjects to compare or isolate study metrics.',
  compact = false,
  ariaLabel = 'Multi-subject filter toggle bar',
}) => {
  if (subjects.length === 0) {
    return null;
  }

  const normalizedSelected = new Set(
    selectedSubjects.map((s) => s.trim().toLowerCase())
  );
  const activeCount = selectedSubjects.length;
  const isAllActive = activeCount === 0;

  const filterButtons = (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        onClick={onClearAll}
        aria-pressed={isAllActive}
        className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
          isAllActive
            ? 'border-orange-500/70 bg-orange-500/15 text-orange-700 ring-2 ring-orange-500/60 shadow-xs dark:border-orange-400/70 dark:bg-orange-500/20 dark:text-orange-200 dark:ring-orange-400/60'
            : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800'
        }`}
      >
        <span>All Subjects</span>
        {totalCount !== undefined && (
          <span
            className={`rounded px-1 text-[10px] font-mono-tabular leading-4 ${
              isAllActive
                ? 'bg-orange-500/20 text-orange-800 dark:bg-orange-400/25 dark:text-orange-100'
                : 'bg-black/5 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
            }`}
          >
            {totalCount}
          </span>
        )}
      </button>

      {subjects.map((subj) => {
        const isActive = normalizedSelected.has(subj.trim().toLowerCase());
        const itemCount = subjectCounts?.[subj];
        return (
          <SubjectBadge
            key={subj}
            subject={subj}
            preferences={subjectPreferences}
            size="sm"
            count={itemCount}
            active={isActive}
            onClick={() => onToggleSubject(subj)}
            title={
              isActive
                ? `Remove ${subj} from multi-subject filter`
                : `Add ${subj} to multi-subject filter`
            }
            ariaLabel={
              isActive
                ? `Remove ${subj} from subject filter`
                : `Add ${subj} to subject filter`
            }
          />
        );
      })}
    </div>
  );

  if (compact) {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-zinc-600 dark:text-zinc-400">
            {isAllActive ? (
              <span>
                Click subjects to multi-select (showing all {subjects.length}{' '}
                subjects)
              </span>
            ) : (
              <span className="font-medium text-orange-700 dark:text-orange-300">
                Filtering {activeCount} of {subjects.length}{' '}
                {subjects.length === 1 ? 'subject' : 'subjects'}
              </span>
            )}
          </span>
          {!isAllActive && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear ({activeCount})</span>
            </button>
          )}
        </div>
        {filterButtons}
      </div>
    );
  }

  return (
    <section
      aria-label={ariaLabel}
      className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:px-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="h-3.5 w-3.5 shrink-0 text-orange-500 dark:text-orange-400" />
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {title}
            </h2>
            {!isAllActive && (
              <span className="font-mono-tabular text-xs font-medium text-orange-700 dark:text-orange-300">
                · {activeCount} selected
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {description}
            {totalCount !== undefined && (
              <span className="ml-1.5 font-mono-tabular text-zinc-500 dark:text-zinc-500">
                ({totalCount} {countLabel})
              </span>
            )}
          </p>
        </div>

        {!isAllActive && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to All ({activeCount})</span>
          </button>
        )}
      </div>

      {filterButtons}
    </section>
  );
};
