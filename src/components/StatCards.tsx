import React, { useEffect, useRef, useState } from 'react';
import {
  BookCheck,
  Check,
  Clock,
  Flame,
  Gauge,
  Pencil,
  Target,
  X,
} from 'lucide-react';
import { DashboardAnalytics } from '../utils/analytics';
import { formatHoursClean, formatMinutesAsDuration } from '../utils/dateUtils';

interface StatCardsProps {
  analytics: DashboardAnalytics;
  availableSubjects: string[];
  subjectSessionGoals: Record<string, number>;
  onUpdateGoalHours: (newGoalHours: number) => void;
  onUpdateCompletionTarget: (newTargetPercent: number) => void;
  onSetSubjectSessionGoal: (subject: string, targetSessions: number) => void;
  onRemoveSubjectSessionGoal: (subject: string) => void;
}

export const StatCards: React.FC<StatCardsProps> = ({
  analytics,
  availableSubjects,
  subjectSessionGoals,
  onUpdateGoalHours,
  onUpdateCompletionTarget,
  onSetSubjectSessionGoal,
  onRemoveSubjectSessionGoal,
}) => {
  const cappedPercent = Math.min(100, analytics.goalCompletionPercent);
  const targetMarkerPercent = Math.min(
    100,
    Math.max(1, analytics.weeklyGoalCompletionTarget)
  );
  const [goalBarPulsing, setGoalBarPulsing] = useState(false);
  const prevMinutesRef = useRef(analytics.totalMinutesLast7Days);

  useEffect(() => {
    if (analytics.totalMinutesLast7Days > prevMinutesRef.current) {
      setGoalBarPulsing(true);
      const timer = window.setTimeout(() => setGoalBarPulsing(false), 1450);
      prevMinutesRef.current = analytics.totalMinutesLast7Days;
      return () => window.clearTimeout(timer);
    }
    prevMinutesRef.current = analytics.totalMinutesLast7Days;
    return undefined;
  }, [analytics.totalMinutesLast7Days]);

  // 1. Inline editor state for 7-day Study Hours Goal
  const [editingHoursGoal, setEditingHoursGoal] = useState(false);
  const [hoursGoalInput, setHoursGoalInput] = useState(
    String(analytics.weeklyGoalHours)
  );
  const [hoursGoalError, setHoursGoalError] = useState('');

  useEffect(() => {
    if (!editingHoursGoal) {
      setHoursGoalInput(String(analytics.weeklyGoalHours));
    }
  }, [analytics.weeklyGoalHours, editingHoursGoal]);

  // 2. Inline editor state for Specific Subject Session Goal
  const subjectOptions = Array.from(
    new Set([...availableSubjects, ...Object.keys(subjectSessionGoals)])
  );
  const [editingSubjectSessions, setEditingSubjectSessions] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState(
    subjectOptions[0] ?? 'Mathematics'
  );
  const [subjectSessionsInput, setSubjectSessionsInput] = useState('3');
  const [subjectSessionsError, setSubjectSessionsError] = useState('');

  useEffect(() => {
    const fallback = subjectOptions[0] ?? 'Mathematics';
    const active = subjectOptions.includes(selectedSubject)
      ? selectedSubject
      : fallback;
    if (active !== selectedSubject) {
      setSelectedSubject(active);
    }
    const existingVal = subjectSessionGoals[active];
    if (!editingSubjectSessions) {
      setSubjectSessionsInput(existingVal ? String(existingVal) : '3');
    }
  }, [
    availableSubjects,
    subjectSessionGoals,
    selectedSubject,
    editingSubjectSessions,
  ]);

  // 3. Inline editor state for Weekly Goal Completion Target (%)
  const [editingCompletionTarget, setEditingCompletionTarget] = useState(false);
  const [completionTargetInput, setCompletionTargetInput] = useState(
    String(analytics.weeklyGoalCompletionTarget)
  );
  const [completionTargetError, setCompletionTargetError] = useState('');

  useEffect(() => {
    if (!editingCompletionTarget) {
      setCompletionTargetInput(String(analytics.weeklyGoalCompletionTarget));
    }
  }, [analytics.weeklyGoalCompletionTarget, editingCompletionTarget]);

  const handleSaveHoursGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(hoursGoalInput.trim());
    const rounded = Math.round(parsed * 100) / 100;
    if (!hoursGoalInput.trim() || !Number.isFinite(parsed) || rounded <= 0) {
      setHoursGoalError('Enter > 0 hrs');
      return;
    }
    if (rounded > 168) {
      setHoursGoalError('Max 168 hrs');
      return;
    }
    setHoursGoalError('');
    onUpdateGoalHours(rounded);
    setEditingHoursGoal(false);
  };

  const handleSaveSubjectSessions = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubj = selectedSubject.trim();
    if (!cleanSubj) {
      setSubjectSessionsError('Pick a subject');
      return;
    }
    const parsed = Number(subjectSessionsInput.trim());
    if (
      !subjectSessionsInput.trim() ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 50
    ) {
      setSubjectSessionsError('Enter 1–50 sessions');
      return;
    }
    setSubjectSessionsError('');
    onSetSubjectSessionGoal(cleanSubj, parsed);
    setEditingSubjectSessions(false);
  };

  const handleSaveCompletionTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(completionTargetInput.trim());
    const rounded = Math.round(parsed * 10) / 10;
    if (
      !completionTargetInput.trim() ||
      !Number.isFinite(parsed) ||
      rounded < 1 ||
      rounded > 200
    ) {
      setCompletionTargetError('Enter 1–200%');
      return;
    }
    setCompletionTargetError('');
    onUpdateCompletionTarget(rounded);
    setEditingCompletionTarget(false);
  };

  const sessionGoalsList = analytics.subjectSessionGoalProgress;
  const activeSubjectHasGoal = Boolean(subjectSessionGoals[selectedSubject]);

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {/* 1. Study Hours (Last 7 Days) + Editable 7-Day Study Hours Goal */}
      <div
        data-box-detail="kpi-7d-hours"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span>Study Hours (Last 7 Days)</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setHoursGoalInput(String(analytics.weeklyGoalHours));
                setHoursGoalError('');
                setEditingHoursGoal((prev) => !prev);
              }}
              aria-label="Edit 7-day study hours goal"
              title="Edit 7-day study hours goal"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-700 transition-colors hover:border-orange-500/40 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:text-orange-400"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit Goal</span>
            </button>
            <Clock className="h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            {formatHoursClean(analytics.totalHoursLast7Days)} hrs
          </span>
          <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
            / {formatHoursClean(analytics.weeklyGoalHours)}h goal
          </span>
        </div>

        <p className="mt-1.5 text-xs text-zinc-500 font-mono-tabular">
          {analytics.totalMinutesLast7Days > 0
            ? `${formatMinutesAsDuration(analytics.totalMinutesLast7Days)} total logged`
            : 'No sessions in last 7 days'}
        </p>

        {editingHoursGoal && (
          <form
            onSubmit={handleSaveHoursGoal}
            noValidate
            className="mt-3 space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800"
          >
            <label
              htmlFor="kpi-hours-goal-input"
              className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
            >
              7-Day Study Hours Goal
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="kpi-hours-goal-input"
                type="number"
                step="0.5"
                min="0.5"
                max="168"
                value={hoursGoalInput}
                onChange={(e) => {
                  setHoursGoalInput(e.target.value);
                  if (hoursGoalError) setHoursGoalError('');
                }}
                className="min-h-[34px] w-full min-w-0 rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <button
                type="submit"
                aria-label="Save 7-day study hours goal"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md bg-orange-600 px-2.5 text-xs font-semibold text-white hover:bg-orange-500"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingHoursGoal(false)}
                aria-label="Cancel editing hours goal"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md border border-zinc-300 bg-zinc-50 px-2 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {hoursGoalError && (
              <p className="text-[11px] text-red-600 dark:text-red-400" role="alert">
                {hoursGoalError}
              </p>
            )}
          </form>
        )}
      </div>

      {/* 2. Study Sessions (Last 7 Days) + Editable Subject Session Goals */}
      <div
        data-box-detail="kpi-7d-sessions"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span>Study Sessions (Last 7 Days)</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const existing = subjectSessionGoals[selectedSubject];
                setSubjectSessionsInput(existing ? String(existing) : '3');
                setSubjectSessionsError('');
                setEditingSubjectSessions((prev) => !prev);
              }}
              aria-label="Edit subject session goal"
              title="Set target sessions for a specific subject"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-700 transition-colors hover:border-teal-500/40 hover:text-teal-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:text-teal-400"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit Subject</span>
            </button>
            <BookCheck className="h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
          </div>
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            {analytics.sessionsCountLast7Days}
          </span>
          <span className="text-xs text-zinc-600 dark:text-zinc-400">
            {analytics.sessionsCountLast7Days === 1 ? 'session' : 'sessions'}
          </span>
        </div>

        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-500">
          <Flame className="h-3.5 w-3.5 shrink-0 text-orange-500" />
          <span className="font-mono-tabular truncate">
            {sessionGoalsList.length > 0
              ? `${sessionGoalsList
                  .slice(0, 2)
                  .map(
                    (g) => `${g.subject}: ${g.completedSessions}/${g.targetSessions}`
                  )
                  .join(' · ')}${
                  sessionGoalsList.length > 2
                    ? ` (+${sessionGoalsList.length - 2})`
                    : ''
                }`
              : `${analytics.studyStreakDays}d streak · best ${analytics.longestStudyStreakDays}d`}
          </span>
        </p>

        {editingSubjectSessions && (
          <form
            onSubmit={handleSaveSubjectSessions}
            noValidate
            className="mt-3 space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800"
          >
            <label
              htmlFor="kpi-subject-session-select"
              className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
            >
              Target Sessions for Subject (7d)
            </label>
            <select
              id="kpi-subject-session-select"
              value={selectedSubject}
              onChange={(e) => {
                const subj = e.target.value;
                setSelectedSubject(subj);
                const val = subjectSessionGoals[subj];
                setSubjectSessionsInput(val ? String(val) : '3');
                setSubjectSessionsError('');
              }}
              className="min-h-[34px] w-full rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              {subjectOptions.length === 0 ? (
                <option value="Mathematics">Mathematics</option>
              ) : (
                subjectOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                    {subjectSessionGoals[subj]
                      ? ` (${subjectSessionGoals[subj]}/wk)`
                      : ''}
                  </option>
                ))
              )}
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                max="50"
                step="1"
                aria-label="Target sessions count"
                value={subjectSessionsInput}
                onChange={(e) => {
                  setSubjectSessionsInput(e.target.value);
                  if (subjectSessionsError) setSubjectSessionsError('');
                }}
                className="min-h-[34px] w-full min-w-0 rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <button
                type="submit"
                aria-label="Save subject session goal"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md bg-teal-600 px-2.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              {activeSubjectHasGoal && (
                <button
                  type="button"
                  onClick={() => onRemoveSubjectSessionGoal(selectedSubject)}
                  aria-label={`Remove ${selectedSubject} session goal`}
                  title="Remove goal for this subject"
                  className="flex h-[34px] shrink-0 items-center justify-center rounded-md border border-red-500/30 bg-red-500/10 px-2 text-xs text-red-600 hover:bg-red-500/20 dark:text-red-400"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingSubjectSessions(false)}
                aria-label="Close subject session goal editor"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md border border-zinc-300 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                Done
              </button>
            </div>
            {sessionGoalsList.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {sessionGoalsList.map((item) => (
                  <button
                    key={item.subject}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(item.subject);
                      setSubjectSessionsInput(String(item.targetSessions));
                      setSubjectSessionsError('');
                    }}
                    className={`rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium transition-colors ${
                      selectedSubject === item.subject
                        ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-teal-500/40 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-400'
                    }`}
                  >
                    {item.subject}: {item.completedSessions}/{item.targetSessions}
                  </button>
                ))}
              </div>
            )}
            {subjectSessionsError && (
              <p className="text-[11px] text-red-600 dark:text-red-400" role="alert">
                {subjectSessionsError}
              </p>
            )}
          </form>
        )}
      </div>

      {/* 3. Average Confidence (strictly computed, read-only) */}
      <div
        data-box-detail="kpi-avg-confidence"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
      >
        <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span>Average Confidence</span>
          <Gauge className="h-4 w-4 text-orange-500 dark:text-orange-400" />
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            {analytics.averageConfidenceAllTime !== null
              ? analytics.averageConfidenceAllTime.toFixed(1)
              : '—'}
          </span>
          {analytics.averageConfidenceAllTime !== null && (
            <span className="font-mono-tabular text-sm text-zinc-500 dark:text-zinc-400">
              / 5
            </span>
          )}
        </div>
        <p className="mt-1.5 text-xs text-zinc-500">
          {analytics.averageConfidenceLast7Days !== null
            ? `${analytics.averageConfidenceLast7Days.toFixed(1)}/5 over last 7 days`
            : 'Across recorded sessions'}
        </p>
      </div>

      {/* 4. Weekly Goal Completion + Editable Completion Target (%) */}
      <div
        data-box-detail="kpi-goal-completion"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
          <span>Weekly Goal Completion</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCompletionTargetInput(
                  String(analytics.weeklyGoalCompletionTarget)
                );
                setCompletionTargetError('');
                setEditingCompletionTarget((prev) => !prev);
              }}
              aria-label="Edit weekly goal completion target percentage"
              title="Edit weekly goal completion target (%)"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-700 transition-colors hover:border-indigo-500/40 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:text-indigo-400"
            >
              <Pencil className="h-3 w-3" />
              <span>Edit %</span>
            </button>
            <Target className="h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-baseline gap-2">
          <span className="font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            {analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%
          </span>
          <span className="font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
            target {analytics.weeklyGoalCompletionTarget}%
          </span>
        </div>

        <div
          className={`relative mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800 ${
            goalBarPulsing ? 'ss-goal-bar-glow' : ''
          }`}
        >
          <div
            className={`h-full rounded-full transition-all duration-700 ease-out ${
              analytics.goalCompletionTargetReached
                ? 'bg-emerald-500'
                : 'bg-orange-500'
            }`}
            style={{ width: `${cappedPercent}%` }}
          />
          {analytics.weeklyGoalCompletionTarget < 100 && (
            <div
              className="absolute inset-y-0 w-0.5 bg-indigo-500 dark:bg-indigo-300"
              style={{ left: `${targetMarkerPercent}%` }}
              title={`Completion target: ${analytics.weeklyGoalCompletionTarget}%`}
            />
          )}
        </div>

        {editingCompletionTarget && (
          <form
            onSubmit={handleSaveCompletionTarget}
            noValidate
            className="mt-3 space-y-2 border-t border-zinc-200 pt-3 dark:border-zinc-800"
          >
            <label
              htmlFor="kpi-completion-target-input"
              className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
            >
              Desired Completion Target (%)
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="kpi-completion-target-input"
                type="number"
                step="5"
                min="1"
                max="200"
                value={completionTargetInput}
                onChange={(e) => {
                  setCompletionTargetInput(e.target.value);
                  if (completionTargetError) setCompletionTargetError('');
                }}
                className="min-h-[34px] w-full min-w-0 rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <button
                type="submit"
                aria-label="Save completion target percentage"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md bg-indigo-600 px-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingCompletionTarget(false)}
                aria-label="Cancel editing completion target"
                className="flex h-[34px] shrink-0 items-center justify-center rounded-md border border-zinc-300 bg-zinc-50 px-2 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {completionTargetError && (
              <p className="text-[11px] text-red-600 dark:text-red-400" role="alert">
                {completionTargetError}
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
};
