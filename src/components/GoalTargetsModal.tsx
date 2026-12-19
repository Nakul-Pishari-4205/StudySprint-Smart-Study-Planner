import React, { useEffect, useState } from 'react';
import { BookCheck, Check, Clock, Percent, Plus, Target, X } from 'lucide-react';
import { SubjectPreferencesMap } from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import { formatHoursClean } from '../utils/dateUtils';
import { SubjectBadge } from './SubjectBadge';

interface GoalTargetsModalProps {
  open: boolean;
  analytics: DashboardAnalytics;
  availableSubjects: string[];
  subjectSessionGoals: Record<string, number>;
  subjectPreferences: SubjectPreferencesMap;
  onClose: () => void;
  onUpdateGoalHours: (newGoalHours: number) => void;
  onUpdateCompletionTarget: (newTargetPercent: number) => void;
  onSetSubjectSessionGoal: (subject: string, targetSessions: number) => void;
  onRemoveSubjectSessionGoal: (subject: string) => void;
}

export const GoalTargetsModal: React.FC<GoalTargetsModalProps> = ({
  open,
  analytics,
  availableSubjects,
  subjectSessionGoals,
  subjectPreferences,
  onClose,
  onUpdateGoalHours,
  onUpdateCompletionTarget,
  onSetSubjectSessionGoal,
  onRemoveSubjectSessionGoal,
}) => {
  const [hoursInput, setHoursInput] = useState(String(analytics.weeklyGoalHours));
  const [hoursError, setHoursError] = useState('');

  const [completionInput, setCompletionInput] = useState(
    String(analytics.weeklyGoalCompletionTarget)
  );
  const [completionError, setCompletionError] = useState('');

  const subjectOptions = Array.from(
    new Set([...availableSubjects, ...Object.keys(subjectSessionGoals)])
  );
  const [selectedSubject, setSelectedSubject] = useState(
    subjectOptions[0] ?? 'Mathematics'
  );
  const [sessionsInput, setSessionsInput] = useState('3');
  const [sessionsError, setSessionsError] = useState('');

  useEffect(() => {
    if (!open) return;
    setHoursInput(String(analytics.weeklyGoalHours));
    setHoursError('');
    setCompletionInput(String(analytics.weeklyGoalCompletionTarget));
    setCompletionError('');

    const fallback = subjectOptions[0] ?? 'Mathematics';
    const nextSubj = subjectOptions.includes(selectedSubject)
      ? selectedSubject
      : fallback;
    setSelectedSubject(nextSubj);
    const existingCount = subjectSessionGoals[nextSubj];
    setSessionsInput(existingCount ? String(existingCount) : '3');
    setSessionsError('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSaveHours = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(hoursInput.trim());
    const rounded = Math.round(parsed * 100) / 100;
    if (!hoursInput.trim() || !Number.isFinite(parsed) || rounded <= 0) {
      setHoursError('Weekly study hours goal must be greater than 0.');
      return;
    }
    if (rounded > 168) {
      setHoursError('Weekly study hours goal cannot exceed 168 hours.');
      return;
    }
    setHoursError('');
    onUpdateGoalHours(rounded);
  };

  const handleSaveCompletion = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(completionInput.trim());
    const rounded = Math.round(parsed * 10) / 10;
    if (
      !completionInput.trim() ||
      !Number.isFinite(parsed) ||
      rounded < 1 ||
      rounded > 200
    ) {
      setCompletionError('Completion target must be between 1% and 200%.');
      return;
    }
    setCompletionError('');
    onUpdateCompletionTarget(rounded);
  };

  const handleSaveSubjectSessions = (e: React.FormEvent) => {
    e.preventDefault();
    const subj = selectedSubject.trim();
    if (!subj) {
      setSessionsError('Please select a subject.');
      return;
    }
    const parsed = Number(sessionsInput.trim());
    if (
      !sessionsInput.trim() ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 50
    ) {
      setSessionsError('Enter a whole number from 1 to 50 sessions.');
      return;
    }
    setSessionsError('');
    onSetSubjectSessionGoal(subj, parsed);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-targets-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3.5 dark:border-zinc-800/80 sm:px-6 sm:py-4">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 via-teal-500 to-orange-500 text-white shadow-xs">
              <Target className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="goal-targets-modal-title"
                className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Edit Study Goal Targets
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Edit only your weekly targets below. Logged study totals remain
                strictly calculated from your sessions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal targets modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* 1. Study Hours Goal (Last 7 Days) */}
          <form
            onSubmit={handleSaveHours}
            noValidate
            className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Clock className="h-3.5 w-3.5 text-orange-500" />
              <label htmlFor="modal-hours-goal-input">
                Study Hours Goal (Last 7 Days)
              </label>
            </div>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="modal-hours-goal-input"
                type="number"
                step="0.5"
                min="0.5"
                max="168"
                value={hoursInput}
                onChange={(e) => {
                  setHoursInput(e.target.value);
                  if (hoursError) setHoursError('');
                }}
                className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Hours</span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[5, 10, 15, 20, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setHoursInput(String(preset));
                    setHoursError('');
                    onUpdateGoalHours(preset);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium font-mono-tabular transition-colors ${
                    analytics.weeklyGoalHours === preset
                      ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                      : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400'
                  }`}
                >
                  {preset}h
                </button>
              ))}
            </div>
            {hoursError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
                {hoursError}
              </p>
            )}
          </form>

          {/* 2. Weekly Goal Completion Target (%) */}
          <form
            onSubmit={handleSaveCompletion}
            noValidate
            className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Percent className="h-3.5 w-3.5 text-indigo-500" />
              <label htmlFor="modal-completion-goal-input">
                Weekly Goal Completion Target (%)
              </label>
            </div>
            <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
              <input
                id="modal-completion-goal-input"
                type="number"
                step="5"
                min="1"
                max="200"
                value={completionInput}
                onChange={(e) => {
                  setCompletionInput(e.target.value);
                  if (completionError) setCompletionError('');
                }}
                className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save %</span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[75, 80, 90, 100, 120].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setCompletionInput(String(pct));
                    setCompletionError('');
                    onUpdateCompletionTarget(pct);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium font-mono-tabular transition-colors ${
                    analytics.weeklyGoalCompletionTarget === pct
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                      : 'border-zinc-300 bg-white text-zinc-600 hover:text-zinc-900 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
            {completionError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
                {completionError}
              </p>
            )}
          </form>

          {/* 3. Target Sessions for a Specific Subject (Last 7 Days) */}
          <form
            onSubmit={handleSaveSubjectSessions}
            noValidate
            className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <BookCheck className="h-3.5 w-3.5 text-teal-500" />
              <span>Sessions Wanted for Specific Subject (7 Days)</span>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-12">
              <select
                aria-label="Select subject for session target"
                value={selectedSubject}
                onChange={(e) => {
                  const subj = e.target.value;
                  setSelectedSubject(subj);
                  const existing = subjectSessionGoals[subj];
                  setSessionsInput(existing ? String(existing) : '3');
                  setSessionsError('');
                }}
                className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100 sm:col-span-6"
              >
                {subjectOptions.length === 0 ? (
                  <option value="Mathematics">Mathematics</option>
                ) : (
                  subjectOptions.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))
                )}
              </select>

              <input
                type="number"
                min="1"
                max="50"
                step="1"
                aria-label="Target sessions count"
                value={sessionsInput}
                onChange={(e) => {
                  setSessionsInput(e.target.value);
                  if (sessionsError) setSessionsError('');
                }}
                className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100 sm:col-span-3"
              />

              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500 sm:col-span-3 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Set Target</span>
              </button>
            </div>

            {sessionsError && (
              <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
                {sessionsError}
              </p>
            )}

            {analytics.subjectSessionGoalProgress.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                {analytics.subjectSessionGoalProgress.map((item) => (
                  <div
                    key={item.subject}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white py-1 pl-1.5 pr-1 dark:border-zinc-800 dark:bg-[#141418]"
                  >
                    <SubjectBadge
                      subject={item.subject}
                      preferences={subjectPreferences}
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubject(item.subject);
                        setSessionsInput(String(item.targetSessions));
                      }}
                      className="font-mono-tabular text-[11px] font-semibold text-zinc-700 hover:text-teal-600 dark:text-zinc-300 dark:hover:text-teal-400"
                      title="Click to edit target"
                    >
                      {item.completedSessions}/{item.targetSessions}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSubjectSessionGoal(item.subject)}
                      aria-label={`Remove ${item.subject} session goal`}
                      className="flex h-5 w-5 items-center justify-center rounded text-zinc-400 hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </form>
        </div>

        {/* Footer (Read-only live status + Done) */}
        <div className="flex flex-col gap-2.5 border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800/80 dark:bg-[#101014] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-400">
            Logged (7d): {formatHoursClean(analytics.totalHoursLast7Days)}h ·{' '}
            {analytics.sessionsCountLast7Days} sessions ·{' '}
            {analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
