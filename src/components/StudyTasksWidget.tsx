import React, { useEffect, useRef, useState } from 'react';
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Plus,
  Square,
  Trash2,
} from 'lucide-react';
import { StudyTask, SubjectPreferencesMap } from '../types/study';
import { SubjectBadge } from './SubjectBadge';

interface StudyTasksWidgetProps {
  tasks: StudyTask[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  onAddTask: (title: string, subject: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearCompletedTasks: () => void;
}

export const StudyTasksWidget: React.FC<StudyTasksWidgetProps> = ({
  tasks,
  availableSubjects,
  subjectPreferences,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearCompletedTasks,
}) => {
  const [titleInput, setTitleInput] = useState('');
  const [subjectInput, setSubjectInput] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(() =>
    tasks.some((t) => !t.completed)
  );
  const [pulsingTaskIds, setPulsingTaskIds] = useState<Record<string, boolean>>({});
  const pulseTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = pulseTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const handleToggleWithPulse = (taskId: string, currentlyCompleted: boolean) => {
    if (!currentlyCompleted) {
      setPulsingTaskIds((prev) => ({ ...prev, [taskId]: true }));
      if (pulseTimersRef.current[taskId]) {
        window.clearTimeout(pulseTimersRef.current[taskId]);
      }
      pulseTimersRef.current[taskId] = window.setTimeout(() => {
        setPulsingTaskIds((prev) => {
          const next = { ...prev };
          delete next[taskId];
          return next;
        });
        delete pulseTimersRef.current[taskId];
      }, 560);
    }
    onToggleTask(taskId);
  };

  const completedCount = tasks.filter((t) => t.completed).length;
  const pendingCount = tasks.length - completedCount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = titleInput.trim();
    if (!trimmed) {
      setError('Enter a study task or topic to add.');
      return;
    }
    setError('');
    onAddTask(trimmed, subjectInput.trim());
    setTitleInput('');
  };

  return (
    <section
      aria-labelledby="study-tasks-heading"
      data-box-detail="study-tasks"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      <div
        className={`flex flex-col justify-between gap-3 sm:flex-row sm:items-center ${
          expanded
            ? 'border-b border-zinc-200 pb-4 dark:border-zinc-800/80'
            : ''
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <CheckSquare className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2
              id="study-tasks-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Daily Study Checklist
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            {tasks.length === 0
              ? 'Break study sprints into bite-sized actionable tasks saved locally.'
              : `${pendingCount} pending · ${completedCount} completed`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
          {expanded && completedCount > 0 && (
            <button
              type="button"
              onClick={onClearCompletedTasks}
              className="font-sans font-semibold text-indigo-600 hover:text-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap"
            >
              Clear Completed
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <span>
              {completedCount} / {tasks.length} done
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <>
          {/* Add Task Form */}
          <form onSubmit={handleSubmit} noValidate className="mt-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            maxLength={90}
            aria-label="New study task"
            placeholder="e.g. Solve 15 calculus practice problems"
            value={titleInput}
            onChange={(e) => {
              setTitleInput(e.target.value);
              if (error) setError('');
            }}
            className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
          />
          <select
            aria-label="Task subject (optional)"
            value={subjectInput}
            onChange={(e) => setSubjectInput(e.target.value)}
            className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 sm:w-44"
          >
            <option value="">General / Any</option>
            {availableSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Task</span>
          </button>
        </div>
        {error && (
          <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        )}
      </form>

      {/* Task List */}
      <div className="mt-4">
        {tasks.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              Your checklist is clear
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Add topics or problem sets above to track your daily study targets.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
            {tasks.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0 sm:gap-3"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => handleToggleWithPulse(task.id, task.completed)}
                    aria-label={
                      task.completed
                        ? `Mark "${task.title}" incomplete`
                        : `Mark "${task.title}" completed`
                    }
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-all duration-200 ease-out active:scale-90 hover:bg-zinc-100 hover:text-teal-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-teal-400 ${
                      pulsingTaskIds[task.id] && task.completed
                        ? 'ss-check-pulse-teal'
                        : ''
                    }`}
                  >
                    {task.completed ? (
                      <CheckSquare
                        className={`h-4 w-4 text-teal-600 dark:text-teal-400 ${
                          pulsingTaskIds[task.id] ? 'ss-check-icon-pop' : ''
                        }`}
                      />
                    ) : (
                      <Square className="h-4 w-4" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm ${
                        task.completed
                          ? 'line-through text-zinc-400 dark:text-zinc-500'
                          : 'font-medium text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {task.title}
                    </p>
                    {task.subject && (
                      <div className="mt-1 sm:hidden">
                        <SubjectBadge
                          subject={task.subject}
                          preferences={subjectPreferences}
                          size="sm"
                        />
                      </div>
                    )}
                  </div>

                  {task.subject && (
                    <div className="hidden sm:block shrink-0">
                      <SubjectBadge
                        subject={task.subject}
                        preferences={subjectPreferences}
                        size="sm"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteTask(task.id)}
                  aria-label={`Delete task "${task.title}"`}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-red-500/15 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
            )}
          </div>
        </>
      )}
    </section>
  );
};
