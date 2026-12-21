import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Edit3,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AcademicTaskCategory,
  ExamCountdown,
  StudyTask,
  StudyTaskInput,
  SubjectPreferencesMap,
  SyllabusChapter,
  TaskPriority,
  TaskRecurrence,
} from '../types/study';
import {
  daysBetweenLocalDates,
  formatReadableDate,
  getLocalDateString,
} from '../utils/dateUtils';
import { generateId } from '../utils/storage';
import { SubjectBadge } from '../components/SubjectBadge';

interface TasksViewProps {
  tasks: StudyTask[];
  chapters: SyllabusChapter[];
  exams: ExamCountdown[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  onCreateTask: (input: StudyTaskInput) => void;
  onUpdateTask: (id: string, input: StudyTaskInput) => void;
  onToggleTask: (id: string) => void;
  onToggleSubstep: (taskId: string, substepId: string) => void;
  onAddSubstep: (taskId: string, title: string) => void;
  onDeleteSubstep: (taskId: string, substepId: string) => void;
  onDeleteTask: (id: string) => void;
  onClearCompletedTasks: () => void;
}

const TASK_CATEGORIES: AcademicTaskCategory[] = [
  'Homework',
  'Assignment',
  'School Project',
  'Practical Record',
  'Portfolio',
  'Competition Prep',
  'Personal Goal',
];

const PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

const RECURRENCES: Array<{ id: TaskRecurrence; label: string }> = [
  { id: 'none', label: 'One-time' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  chapters,
  exams,
  availableSubjects,
  subjectPreferences,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onToggleSubstep,
  onAddSubstep,
  onDeleteSubstep,
  onDeleteTask,
  onClearCompletedTasks,
}) => {
  const todayStr = getLocalDateString();

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'overdue' | 'due-soon' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [priorityFilter, setPriorityFilter] = useState<string>('All');
  const [subjectFilter, setSubjectFilter] = useState<string>('All');

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(availableSubjects[0] ?? '');
  const [category, setCategory] = useState<AcademicTaskCategory>('Homework');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [chapterId, setChapterId] = useState('');
  const [examId, setExamId] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  // Substep expansion & inputs
  const [expandedTaskIds, setExpandedTaskIds] = useState<Record<string, boolean>>({});
  const [substepInputs, setSubstepInputs] = useState<Record<string, string>>({});

  // Transient completion pulse feedback
  const [pulsingTaskIds, setPulsingTaskIds] = useState<Record<string, boolean>>({});
  const pulseTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = pulseTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  const handleToggleTaskWithPulse = (taskId: string, currentlyCompleted: boolean) => {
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

  const stats = useMemo(() => {
    const open = tasks.filter((t) => !t.completed);
    const overdue = open.filter(
      (t) => t.dueDate && daysBetweenLocalDates(todayStr, t.dueDate) < 0
    );
    const dueSoon = open.filter((t) => {
      if (!t.dueDate) return false;
      const diff = daysBetweenLocalDates(todayStr, t.dueDate);
      return diff >= 0 && diff <= 2;
    });
    const completed = tasks.filter((t) => t.completed);
    return {
      openCount: open.length,
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      completedCount: completed.length,
    };
  }, [tasks, todayStr]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...tasks]
      .filter((task) => {
        if (q) {
          const hay = `${task.title} ${task.subject} ${task.category ?? ''} ${task.notes ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (subjectFilter !== 'All' && task.subject !== subjectFilter) {
          return false;
        }
        if (
          categoryFilter !== 'All' &&
          (task.category ?? 'Homework') !== categoryFilter
        ) {
          return false;
        }
        if (
          priorityFilter !== 'All' &&
          (task.priority ?? 'medium') !== priorityFilter
        ) {
          return false;
        }
        if (statusFilter === 'open' && task.completed) return false;
        if (statusFilter === 'completed' && !task.completed) return false;
        if (statusFilter === 'overdue') {
          if (
            task.completed ||
            !task.dueDate ||
            daysBetweenLocalDates(todayStr, task.dueDate) >= 0
          ) {
            return false;
          }
        }
        if (statusFilter === 'due-soon') {
          if (task.completed || !task.dueDate) return false;
          const diff = daysBetweenLocalDates(todayStr, task.dueDate);
          if (diff < 0 || diff > 2) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const aDue = a.dueDate ?? '9999-12-31';
        const bDue = b.dueDate ?? '9999-12-31';
        if (aDue !== bDue) return aDue.localeCompare(bDue);
        const priRank: Record<TaskPriority, number> = {
          high: 0,
          medium: 1,
          low: 2,
        };
        const aP = priRank[a.priority ?? 'medium'];
        const bP = priRank[b.priority ?? 'medium'];
        if (aP !== bP) return aP - bP;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [
    tasks,
    searchQuery,
    statusFilter,
    categoryFilter,
    priorityFilter,
    subjectFilter,
    todayStr,
  ]);

  const subjectOptions = useMemo(() => {
    const set = new Set(availableSubjects);
    for (const t of tasks) {
      if (t.subject.trim()) set.add(t.subject.trim());
    }
    return Array.from(set);
  }, [availableSubjects, tasks]);

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setSubject(availableSubjects[0] ?? '');
    setCategory('Homework');
    setPriority('medium');
    setDueDate(todayStr);
    setRecurrence('none');
    setChapterId('');
    setExamId('');
    setNotes('');
    setError('');
    setShowForm(true);
  };

  const openEditForm = (task: StudyTask) => {
    setEditingId(task.id);
    setTitle(task.title);
    setSubject(task.subject);
    setCategory(task.category ?? 'Homework');
    setPriority(task.priority ?? 'medium');
    setDueDate(task.dueDate ?? '');
    setRecurrence(task.recurrence ?? 'none');
    setChapterId(task.chapterId ?? '');
    setExamId(task.examId ?? '');
    setNotes(task.notes ?? '');
    setError('');
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a task title.');
      return;
    }
    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    const payload: StudyTaskInput = {
      title: cleanTitle,
      subject: subject.trim(),
      category,
      priority,
      dueDate: dueDate || undefined,
      recurrence,
      chapterId: chapterId || undefined,
      examId: examId || undefined,
      notes: notes.trim() || undefined,
      substeps: existing?.substeps,
    };
    if (editingId) {
      onUpdateTask(editingId, payload);
    } else {
      onCreateTask(payload);
    }
    setShowForm(false);
    setEditingId(null);
  };

  const chapterMap = useMemo(
    () => new Map(chapters.map((c) => [c.id, c])),
    [chapters]
  );
  const examMap = useMemo(
    () => new Map(exams.map((e) => [e.id, e])),
    [exams]
  );

  const matchingChapters = useMemo(() => {
    if (!subject) return chapters;
    return chapters.filter(
      (c) => c.subjectName.toLowerCase() === subject.toLowerCase()
    );
  }, [chapters, subject]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-orange-600 dark:text-orange-400">
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Academic Deadlines &amp; Deliverables</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Tasks &amp; Assignments
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Track homework, projects, practical records, due dates, priorities,
            and recurring study goals in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {stats.completedCount > 0 && (
            <button
              type="button"
              onClick={onClearCompletedTasks}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              Clear Completed ({stats.completedCount})
            </button>
          )}
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Open</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {stats.openCount}
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Overdue</p>
          <p
            className={`mt-1 font-mono-tabular text-2xl font-bold ${
              stats.overdueCount > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-zinc-900 dark:text-zinc-50'
            }`}
          >
            {stats.overdueCount}
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Due in 48h</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400">
            {stats.dueSoonCount}
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Completed</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-teal-600 dark:text-teal-400">
            {stats.completedCount}
          </p>
        </div>
      </div>

      {/* Add / Edit Task Form */}
      {showForm && (
        <section className="ss-glow-box rounded-xl border border-orange-500/40 bg-white p-5 dark:bg-[#141418]">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {editingId ? 'Edit Task' : 'Add Academic Task'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              aria-label="Close task form"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Title
              </label>
              <input
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError('');
                }}
                placeholder="e.g. Submit Physics Optics lab record"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Subject
              </label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                <option value="">General</option>
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Category
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as AcademicTaskCategory)
                }
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {TASK_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p.charAt(0).toUpperCase() + p.slice(1)} Priority
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Due Date (optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Recurrence
              </label>
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {RECURRENCES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Link Chapter (optional)
              </label>
              <select
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                <option value="">None</option>
                {matchingChapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.subjectName}: {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Link Exam (optional)
              </label>
              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                <option value="">None</option>
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.date})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Details / Notes (optional)
              </label>
              <input
                type="text"
                maxLength={240}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Rubric requirements, page numbers, or submission link reminder"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            {error && (
              <p className="text-xs text-red-600 dark:text-red-400 sm:col-span-2 lg:col-span-3" role="alert">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[40px] rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
              >
                {editingId ? 'Save Task' : 'Create Task'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar */}
      <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks, categories, or notes..."
              className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as 'all' | 'open' | 'overdue' | 'due-soon' | 'completed'
                )
              }
              className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
            >
              <option value="all">All Status</option>
              <option value="open">Open</option>
              <option value="overdue">Overdue</option>
              <option value="due-soon">Due in 48h</option>
              <option value="completed">Completed</option>
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
            >
              <option value="All">All Categories</option>
              {TASK_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
            >
              <option value="All">All Priorities</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              aria-label="Filter by subject"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
            >
              <option value="All">All Subjects</option>
              {subjectOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Task List */}
        <div className="mt-4 divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-800/80 dark:border-zinc-800/80">
          {filteredTasks.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
                No tasks match your filters
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Add assignments, lab records, or daily goals to stay ahead of
                deadlines.
              </p>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const dueDiff = task.dueDate
                ? daysBetweenLocalDates(todayStr, task.dueDate)
                : null;
              const isOverdue = !task.completed && dueDiff !== null && dueDiff < 0;
              const isDueSoon =
                !task.completed && dueDiff !== null && dueDiff >= 0 && dueDiff <= 2;
              const priorityLabel = (task.priority ?? 'medium').toUpperCase();
              const priorityClass =
                task.priority === 'high'
                  ? 'text-red-600 dark:text-red-400'
                  : task.priority === 'low'
                    ? 'text-zinc-500 dark:text-zinc-400'
                    : 'text-amber-600 dark:text-amber-400';
              const substeps = task.substeps ?? [];
              const doneSubsteps = substeps.filter((s) => s.completed).length;
              const isExpanded = Boolean(expandedTaskIds[task.id]);
              const linkedChapter = task.chapterId
                ? chapterMap.get(task.chapterId)
                : undefined;
              const linkedExam = task.examId ? examMap.get(task.examId) : undefined;

              return (
                <div key={task.id} className="py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskWithPulse(task.id, task.completed)}
                        aria-label={
                          task.completed
                            ? `Mark ${task.title} incomplete`
                            : `Mark ${task.title} complete`
                        }
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-all duration-200 ease-out active:scale-90 ${
                          task.completed
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-zinc-400 hover:border-orange-500 dark:border-zinc-600'
                        } ${pulsingTaskIds[task.id] && task.completed ? 'ss-check-pulse-teal-solid' : ''}`}
                      >
                        {task.completed && (
                          <Check
                            className={`h-3.5 w-3.5 ${
                              pulsingTaskIds[task.id] ? 'ss-check-icon-pop' : ''
                            }`}
                          />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span
                            className={`text-sm font-semibold ${
                              task.completed
                                ? 'text-zinc-400 line-through dark:text-zinc-500'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {task.title}
                          </span>
                          {task.subject && (
                            <SubjectBadge
                              subject={task.subject}
                              preferences={subjectPreferences}
                              size="sm"
                            />
                          )}
                        </div>

                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
                          <span>{task.category ?? 'Homework'}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-semibold ${priorityClass}`}>
                            {priorityLabel}
                          </span>
                          {task.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  isOverdue
                                    ? 'font-semibold text-red-600 dark:text-red-400'
                                    : isDueSoon
                                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                                      : ''
                                }
                              >
                                {isOverdue
                                  ? `Overdue (${formatReadableDate(task.dueDate)})`
                                  : dueDiff === 0
                                    ? 'Due Today'
                                    : dueDiff === 1
                                      ? 'Due Tomorrow'
                                      : `Due ${formatReadableDate(task.dueDate)}`}
                              </span>
                            </>
                          )}
                          {task.recurrence && task.recurrence !== 'none' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 capitalize">
                                <Repeat className="h-3 w-3" />
                                {task.recurrence}
                              </span>
                            </>
                          )}
                          {substeps.length > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {doneSubsteps}/{substeps.length} steps
                              </span>
                            </>
                          )}
                          {linkedChapter && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{linkedChapter.title}</span>
                            </>
                          )}
                          {linkedExam && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>Exam: {linkedExam.name}</span>
                            </>
                          )}
                        </p>

                        {task.notes && (
                          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                            {task.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedTaskIds((prev) => ({
                            ...prev,
                            [task.id]: !isExpanded,
                          }))
                        }
                        aria-expanded={isExpanded}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                      >
                        <span>Steps</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3 w-3" />
                        ) : (
                          <ChevronDown className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(task)}
                        aria-label={`Edit ${task.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteTask(task.id)}
                        aria-label={`Delete ${task.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="ml-8 mt-3 space-y-2 border-t border-dashed border-zinc-200 pt-2.5 dark:border-zinc-800">
                      {substeps.map((step) => (
                        <div
                          key={step.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleSubstep(task.id, step.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left"
                          >
                            <span
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                step.completed
                                  ? 'border-teal-600 bg-teal-600 text-white'
                                  : 'border-zinc-400 dark:border-zinc-600'
                              }`}
                            >
                              {step.completed && <Check className="h-3 w-3" />}
                            </span>
                            <span
                              className={
                                step.completed
                                  ? 'text-zinc-400 line-through dark:text-zinc-500'
                                  : 'text-zinc-800 dark:text-zinc-200'
                              }
                            >
                              {step.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSubstep(task.id, step.id)}
                            aria-label={`Delete step ${step.title}`}
                            className="rounded p-1 text-zinc-400 hover:text-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={substepInputs[task.id] ?? ''}
                          onChange={(e) =>
                            setSubstepInputs((prev) => ({
                              ...prev,
                              [task.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              const val = (substepInputs[task.id] ?? '').trim();
                              if (!val) return;
                              onAddSubstep(task.id, val);
                              setSubstepInputs((prev) => ({
                                ...prev,
                                [task.id]: '',
                              }));
                            }
                          }}
                          placeholder="Add a substep..."
                          className="min-h-[34px] flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = (substepInputs[task.id] ?? '').trim();
                            if (!val) return;
                            onAddSubstep(task.id, val);
                            setSubstepInputs((prev) => ({
                              ...prev,
                              [task.id]: '',
                            }));
                          }}
                          className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-100 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 whitespace-nowrap"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};

// Re-export helper ID reference if needed by parent tests
export { generateId };
