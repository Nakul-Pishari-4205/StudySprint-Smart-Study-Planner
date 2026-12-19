import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpDown,
  ArrowUpZA,
  BookPlus,
  Check,
  Flame,
  GraduationCap,
  GripVertical,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  StudySession,
  SubjectColorKey,
  SubjectIconKey,
  SubjectPreferencesMap,
} from '../types/study';
import { CLASS_SUBJECT_GROUPS } from '../utils/classSubjects';
import { SUBJECT_COLORS, SUBJECT_ICONS } from '../utils/subjectStyles';
import { SubjectBadge } from './SubjectBadge';

interface SubjectManagerModalProps {
  open: boolean;
  selectedSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  subjectSessionGoals: Record<string, number>;
  sessions: StudySession[];
  onClose: () => void;
  onAddSubjects: (
    subjects: string[],
    customStyle?: { color: SubjectColorKey; icon: SubjectIconKey }
  ) => void;
  onRemoveSubject: (subject: string) => void;
  onRemoveSubjects: (subjects: string[]) => void;
  onReorderSubjects: (subjects: string[]) => void;
  onClearAllSubjects: () => void;
  onResetDefaultSubjects: () => void;
  onSetSubjectSessionGoal: (subject: string, targetSessions: number) => void;
  onRemoveSubjectSessionGoal: (subject: string) => void;
  onOpenLogSession: () => void;
}

export const SubjectManagerModal: React.FC<SubjectManagerModalProps> = ({
  open,
  selectedSubjects,
  subjectPreferences,
  subjectSessionGoals,
  sessions,
  onClose,
  onAddSubjects,
  onRemoveSubject,
  onRemoveSubjects,
  onReorderSubjects,
  onClearAllSubjects,
  onResetDefaultSubjects,
  onSetSubjectSessionGoal,
  onRemoveSubjectSessionGoal,
  onOpenLogSession,
}) => {
  const [customInput, setCustomInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [showStylePicker, setShowStylePicker] = useState(false);
  const [pickedColor, setPickedColor] = useState<SubjectColorKey>('indigo');
  const [pickedIcon, setPickedIcon] = useState<SubjectIconKey>('book-marked');
  const [activeClassId, setActiveClassId] = useState<string>(
    CLASS_SUBJECT_GROUPS[2].id
  );
  const [editingGoalSubject, setEditingGoalSubject] = useState<string | null>(
    null
  );
  const [goalSessionsInput, setGoalSessionsInput] = useState('3');
  const [goalSessionsError, setGoalSessionsError] = useState('');
  const [reorderMode, setReorderMode] = useState(false);
  const [draggedSubject, setDraggedSubject] = useState<string | null>(null);
  const [dragOverSubject, setDragOverSubject] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const selectedLowerSet = useMemo(
    () => new Set(selectedSubjects.map((s) => s.toLowerCase())),
    [selectedSubjects]
  );

  const sessionCountBySubject = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sessions) {
      const key = s.subject.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [sessions]);

  const subjectGoalMapLower = useMemo(() => {
    const map = new Map<string, number>();
    for (const [subj, count] of Object.entries(subjectSessionGoals)) {
      map.set(subj.trim().toLowerCase(), count);
    }
    return map;
  }, [subjectSessionGoals]);

  useEffect(() => {
    if (!open) {
      setEditingGoalSubject(null);
      setGoalSessionsError('');
      setReorderMode(false);
      setDraggedSubject(null);
      setDragOverSubject(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSortSubjects = (mode: 'az' | 'za' | 'logged') => {
    const sorted = [...selectedSubjects].sort((a, b) => {
      if (mode === 'az') {
        return a.localeCompare(b, undefined, { sensitivity: 'base' });
      }
      if (mode === 'za') {
        return b.localeCompare(a, undefined, { sensitivity: 'base' });
      }
      const countDiff =
        (sessionCountBySubject.get(b.toLowerCase()) ?? 0) -
        (sessionCountBySubject.get(a.toLowerCase()) ?? 0);
      return countDiff !== 0
        ? countDiff
        : a.localeCompare(b, undefined, { sensitivity: 'base' });
    });
    onReorderSubjects(sorted);
  };

  const handleMoveSubject = (subj: string, direction: -1 | 1) => {
    const idx = selectedSubjects.indexOf(subj);
    if (idx < 0) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= selectedSubjects.length) return;
    const next = [...selectedSubjects];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onReorderSubjects(next);
  };

  const handleDropOnSubject = (targetSubj: string) => {
    if (!draggedSubject || draggedSubject === targetSubj) {
      setDraggedSubject(null);
      setDragOverSubject(null);
      return;
    }
    const fromIdx = selectedSubjects.indexOf(draggedSubject);
    const toIdx = selectedSubjects.indexOf(targetSubj);
    if (fromIdx >= 0 && toIdx >= 0) {
      const next = [...selectedSubjects];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      onReorderSubjects(next);
    }
    setDraggedSubject(null);
    setDragOverSubject(null);
  };

  const handleOpenGoalEditor = (subj: string) => {
    if (editingGoalSubject === subj) {
      setEditingGoalSubject(null);
      setGoalSessionsError('');
      return;
    }
    const existing = subjectGoalMapLower.get(subj.trim().toLowerCase());
    setEditingGoalSubject(subj);
    setGoalSessionsInput(existing ? String(existing) : '3');
    setGoalSessionsError('');
  };

  const handleSaveSubjectGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingGoalSubject) return;
    const parsed = Number(goalSessionsInput.trim());
    if (
      !goalSessionsInput.trim() ||
      !Number.isFinite(parsed) ||
      !Number.isInteger(parsed) ||
      parsed < 1 ||
      parsed > 50
    ) {
      setGoalSessionsError('Enter a whole number from 1 to 50 sessions.');
      return;
    }
    setGoalSessionsError('');
    onSetSubjectSessionGoal(editingGoalSubject, parsed);
    setEditingGoalSubject(null);
  };

  const activeClassGroup =
    CLASS_SUBJECT_GROUPS.find((g) => g.id === activeClassId) ??
    CLASS_SUBJECT_GROUPS[0];

  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = customInput
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);

    if (parts.length === 0) {
      setInputError('Please enter at least one subject name.');
      return;
    }

    if (parts.some((p) => p.toLowerCase() === 'other')) {
      setInputError('"Other" is reserved. Please enter a specific subject name.');
      return;
    }

    const freshSubjects: string[] = [];
    const seen = new Set<string>(selectedLowerSet);

    for (const part of parts) {
      if (part.length > 60) {
        setInputError(`"${part.slice(0, 20)}..." exceeds 60 characters.`);
        return;
      }
      const lower = part.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        freshSubjects.push(part);
      }
    }

    if (freshSubjects.length === 0) {
      setInputError('Already in your active subject list.');
      return;
    }

    onAddSubjects(
      freshSubjects,
      showStylePicker && freshSubjects.length === 1
        ? { color: pickedColor, icon: pickedIcon }
        : undefined
    );
    setCustomInput('');
    setInputError('');
  };

  const handleToggleClassSubject = (subject: string) => {
    if (selectedLowerSet.has(subject.toLowerCase())) {
      const exactMatch =
        selectedSubjects.find(
          (s) => s.toLowerCase() === subject.toLowerCase()
        ) ?? subject;
      onRemoveSubject(exactMatch);
    } else {
      onAddSubjects([subject]);
    }
  };

  const handleAddAllInClass = () => {
    const missing = activeClassGroup.subjects.filter(
      (s) => !selectedLowerSet.has(s.toLowerCase())
    );
    if (missing.length > 0) {
      onAddSubjects(missing);
    }
  };

  const handleRemoveAllInClass = () => {
    const classSet = new Set(
      activeClassGroup.subjects.map((s) => s.toLowerCase())
    );
    const toRemove = selectedSubjects.filter((s) =>
      classSet.has(s.toLowerCase())
    );
    if (toRemove.length > 0) {
      onRemoveSubjects(toRemove);
    }
  };

  const allInClassSelected = activeClassGroup.subjects.every((s) =>
    selectedLowerSet.has(s.toLowerCase())
  );
  const anyInClassSelected = activeClassGroup.subjects.some((s) =>
    selectedLowerSet.has(s.toLowerCase())
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="subject-manager-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-4 py-3.5 dark:border-zinc-800/80 sm:px-6 sm:py-4">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 via-teal-500 to-orange-500 text-white shadow-xs">
              <BookPlus className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="subject-manager-title"
                className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Add &amp; Manage Subjects
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Add any custom subject, select subjects from your class, or remove
                subjects you do not study.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close subject manager"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* 1. Add Any Custom Subject */}
          <form
            onSubmit={handleAddCustomSubmit}
            noValidate
            className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="custom-subject-manager-input"
                className="text-xs font-semibold text-zinc-800 dark:text-zinc-200"
              >
                Add Any Custom Subject
              </label>
              <button
                type="button"
                onClick={() => setShowStylePicker((prev) => !prev)}
                className="text-xs font-medium text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400"
              >
                {showStylePicker ? 'Hide badge color/icon' : 'Customize badge color/icon'}
              </button>
            </div>

            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="custom-subject-manager-input"
                type="text"
                maxLength={180}
                value={customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  if (inputError) setInputError('');
                }}
                placeholder="Type any subject (e.g. Physics, French, Python, or comma-separated)"
                className={`min-h-[42px] flex-1 rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-[#141418] dark:text-zinc-100 dark:placeholder:text-zinc-600 ${
                  inputError
                    ? 'border-red-500/80'
                    : 'border-zinc-300 dark:border-zinc-700'
                }`}
              />
              <button
                type="submit"
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Add Subject</span>
              </button>
            </div>

            {inputError && (
              <p
                className="mt-1.5 text-xs text-red-600 dark:text-red-400"
                role="alert"
              >
                {inputError}
              </p>
            )}

            {showStylePicker && (
              <div className="mt-3 space-y-2.5 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Badge Color
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SUBJECT_COLORS.map((c) => (
                      <button
                        key={c.key}
                        type="button"
                        onClick={() => setPickedColor(c.key)}
                        aria-label={`Select ${c.label} color`}
                        title={c.label}
                        className={`flex h-7 w-7 items-center justify-center rounded-full border transition-transform ${
                          c.swatchClass
                        } ${
                          pickedColor === c.key
                            ? 'scale-110 border-zinc-900 ring-2 ring-indigo-500 dark:border-white'
                            : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                      >
                        {pickedColor === c.key && (
                          <Check className="h-3.5 w-3.5 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1.5 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Badge Icon
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SUBJECT_ICONS.map((item) => {
                      const IconComp = item.Icon;
                      const selected = pickedIcon === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setPickedIcon(item.key)}
                          aria-label={item.label}
                          title={item.label}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors ${
                            selected
                              ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400 dark:hover:bg-zinc-800'
                          }`}
                        >
                          <IconComp className="h-4 w-4" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </form>

          {/* 2. Your Active Subjects */}
          <section aria-labelledby="active-subjects-heading">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3
                  id="active-subjects-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                >
                  Your Active Subjects
                </h3>
                <span className="rounded-md bg-teal-500/15 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                  {selectedSubjects.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onResetDefaultSubjects}
                  className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Defaults</span>
                </button>
                {selectedSubjects.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearAllSubjects}
                    className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-700 transition-colors hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-300"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Remove All</span>
                  </button>
                )}
              </div>
            </div>

            {selectedSubjects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 px-4 py-5 text-center text-xs text-zinc-600 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-400">
                No active subjects selected yet. Type any custom subject above or
                pick subjects from your class below.
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedSubjects.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-[#0E0E12]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        Sort:
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSortSubjects('az')}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-indigo-500/40 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:text-indigo-400"
                      >
                        <ArrowDownAZ className="h-3 w-3" />
                        <span>A–Z</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSortSubjects('za')}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-indigo-500/40 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:text-indigo-400"
                      >
                        <ArrowUpZA className="h-3 w-3" />
                        <span>Z–A</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSortSubjects('logged')}
                        className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-orange-500/40 hover:text-orange-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:text-orange-400"
                      >
                        <Flame className="h-3 w-3" />
                        <span>Most Logged</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setReorderMode((prev) => !prev)}
                      aria-pressed={reorderMode}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-md border px-2.5 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                        reorderMode
                          ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                          : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <ArrowUpDown className="h-3 w-3" />
                      <span>{reorderMode ? 'Done Reordering' : 'Reorder'}</span>
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {reorderMode
                    ? 'Drag rows or use the up/down arrows to arrange subjects in your preferred order.'
                    : 'Drag any subject chip (or use Sort / Reorder) to change its order, or click Sessions to set a 7-day target.'}
                </p>

                {reorderMode ? (
                  <div className="space-y-1.5">
                    {selectedSubjects.map((subj, idx) => {
                      const loggedCount =
                        sessionCountBySubject.get(subj.toLowerCase()) ?? 0;
                      const targetCount = subjectGoalMapLower.get(
                        subj.toLowerCase()
                      );
                      const isDragging = draggedSubject === subj;
                      const isDropTarget =
                        dragOverSubject === subj && draggedSubject !== subj;
                      const isEditingThis = editingGoalSubject === subj;

                      return (
                        <div
                          key={subj}
                          draggable
                          onDragStart={(e) => {
                            setDraggedSubject(subj);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', subj);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverSubject !== subj) {
                              setDragOverSubject(subj);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSubject === subj) {
                              setDragOverSubject(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropOnSubject(subj);
                          }}
                          onDragEnd={() => {
                            setDraggedSubject(null);
                            setDragOverSubject(null);
                          }}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition-all ${
                            isDragging
                              ? 'opacity-45'
                              : isDropTarget
                                ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/35'
                                : isEditingThis
                                  ? 'border-teal-500 bg-teal-500/10'
                                  : 'border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-[#0E0E12]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <button
                              type="button"
                              aria-label={`Reorder ${subj}. Drag or use arrow keys.`}
                              onKeyDown={(e) => {
                                if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                                  e.preventDefault();
                                  handleMoveSubject(subj, -1);
                                } else if (
                                  e.key === 'ArrowDown' ||
                                  e.key === 'ArrowRight'
                                ) {
                                  e.preventDefault();
                                  handleMoveSubject(subj, 1);
                                }
                              }}
                              className="flex h-7 w-6 shrink-0 cursor-grab items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              <GripVertical className="h-4 w-4" />
                            </button>
                            <SubjectBadge
                              subject={subj}
                              preferences={subjectPreferences}
                            />
                            {loggedCount > 0 && (
                              <span
                                className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400"
                                title={`${loggedCount} logged session${loggedCount === 1 ? '' : 's'}`}
                              >
                                ({loggedCount})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenGoalEditor(subj)}
                              aria-label={`Edit weekly session target for ${subj}`}
                              className={`inline-flex min-h-[28px] items-center gap-1 rounded px-2 py-0.5 font-mono-tabular text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                                targetCount
                                  ? 'bg-teal-500/15 text-teal-700 hover:bg-teal-500/25 dark:text-teal-300'
                                  : 'border border-zinc-300 bg-white text-zinc-600 hover:border-teal-500/50 hover:text-teal-700 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400 dark:hover:text-teal-300'
                              }`}
                            >
                              <Target className="h-3 w-3 shrink-0" />
                              <span>
                                {targetCount ? `${targetCount}/wk` : 'Sessions'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveSubject(subj, -1)}
                              disabled={idx === 0}
                              aria-label={`Move ${subj} up`}
                              title="Move up"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMoveSubject(subj, 1)}
                              disabled={idx === selectedSubjects.length - 1}
                              aria-label={`Move ${subj} down`}
                              title="Move down"
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-300 bg-white text-zinc-600 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingGoalSubject === subj) {
                                  setEditingGoalSubject(null);
                                }
                                onRemoveSubject(subj);
                              }}
                              aria-label={`Remove ${subj}`}
                              title={`Remove ${subj}`}
                              className="flex h-7 w-7 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-zinc-400 dark:hover:text-red-400"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedSubjects.map((subj) => {
                      const loggedCount =
                        sessionCountBySubject.get(subj.toLowerCase()) ?? 0;
                      const targetCount = subjectGoalMapLower.get(
                        subj.toLowerCase()
                      );
                      const isEditingThis = editingGoalSubject === subj;
                      const isDragging = draggedSubject === subj;
                      const isDropTarget =
                        dragOverSubject === subj && draggedSubject !== subj;

                      return (
                        <div
                          key={subj}
                          draggable={selectedSubjects.length > 1}
                          onDragStart={(e) => {
                            setDraggedSubject(subj);
                            e.dataTransfer.effectAllowed = 'move';
                            e.dataTransfer.setData('text/plain', subj);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dragOverSubject !== subj) {
                              setDragOverSubject(subj);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverSubject === subj) {
                              setDragOverSubject(null);
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropOnSubject(subj);
                          }}
                          onDragEnd={() => {
                            setDraggedSubject(null);
                            setDragOverSubject(null);
                          }}
                          className={`inline-flex flex-wrap items-center gap-1.5 rounded-lg border py-1 pl-1 pr-1 transition-all ${
                            isDragging
                              ? 'opacity-45'
                              : isDropTarget
                                ? 'border-indigo-500 bg-indigo-500/10 ring-2 ring-indigo-500/35'
                                : isEditingThis
                                  ? 'border-teal-500 bg-teal-500/10'
                                  : 'border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-[#0E0E12]'
                          }`}
                        >
                          {selectedSubjects.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Reorder ${subj}. Drag or use arrow keys.`}
                              title="Drag to reorder (or use arrow keys)"
                              onKeyDown={(e) => {
                                if (
                                  e.key === 'ArrowLeft' ||
                                  e.key === 'ArrowUp'
                                ) {
                                  e.preventDefault();
                                  handleMoveSubject(subj, -1);
                                } else if (
                                  e.key === 'ArrowRight' ||
                                  e.key === 'ArrowDown'
                                ) {
                                  e.preventDefault();
                                  handleMoveSubject(subj, 1);
                                }
                              }}
                              className="flex h-6 w-5 shrink-0 cursor-grab items-center justify-center rounded text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-700 active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              <GripVertical className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <SubjectBadge
                            subject={subj}
                            preferences={subjectPreferences}
                          />
                          {loggedCount > 0 && (
                            <span
                              className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400"
                              title={`${loggedCount} logged session${loggedCount === 1 ? '' : 's'}`}
                            >
                              ({loggedCount})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenGoalEditor(subj)}
                            aria-label={`Edit weekly session target for ${subj}`}
                            title={`Set weekly sessions wanted for ${subj}`}
                            className={`inline-flex min-h-[24px] items-center gap-1 rounded px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                              targetCount
                                ? 'bg-teal-500/15 text-teal-700 hover:bg-teal-500/25 dark:text-teal-300'
                                : 'border border-zinc-300 bg-white text-zinc-600 hover:border-teal-500/50 hover:text-teal-700 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-400 dark:hover:text-teal-300'
                            }`}
                          >
                            <Target className="h-3 w-3 shrink-0" />
                            <span>
                              {targetCount ? `${targetCount}/wk` : 'Sessions'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingGoalSubject === subj) {
                                setEditingGoalSubject(null);
                              }
                              onRemoveSubject(subj);
                            }}
                            aria-label={`Remove ${subj}`}
                            title={`Remove ${subj}`}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-zinc-400 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {editingGoalSubject && (
                  <form
                    onSubmit={handleSaveSubjectGoal}
                    noValidate
                    className="rounded-xl border border-teal-500/40 bg-teal-500/5 p-3 dark:bg-teal-500/10"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="subject-manager-goal-input"
                        className="text-xs font-semibold text-zinc-800 dark:text-zinc-100"
                      >
                        Sessions wanted for {editingGoalSubject} (Last 7 Days)
                      </label>
                      {subjectGoalMapLower.has(
                        editingGoalSubject.trim().toLowerCase()
                      ) && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveSubjectSessionGoal(editingGoalSubject);
                            setEditingGoalSubject(null);
                            setGoalSessionsError('');
                          }}
                          className="text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
                        >
                          Remove Session Target
                        </button>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        id="subject-manager-goal-input"
                        type="number"
                        min="1"
                        max="50"
                        step="1"
                        value={goalSessionsInput}
                        onChange={(e) => {
                          setGoalSessionsInput(e.target.value);
                          if (goalSessionsError) setGoalSessionsError('');
                        }}
                        className="min-h-[38px] w-24 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-mono-tabular text-zinc-900 focus:outline-none focus:ring-2 focus:ring-teal-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100"
                      />
                      <span className="text-xs text-zinc-600 dark:text-zinc-400">
                        sessions / 7 days
                      </span>
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="submit"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Save Target</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGoalSubject(null);
                            setGoalSessionsError('');
                          }}
                          className="min-h-[36px] rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    {goalSessionsError && (
                      <p
                        className="mt-1.5 text-xs text-red-600 dark:text-red-400"
                        role="alert"
                      >
                        {goalSessionsError}
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}
          </section>

          {/* 3. Select Subjects by Class / Stream */}
          <section aria-labelledby="class-subjects-heading">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h3
                  id="class-subjects-heading"
                  className="text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300"
                >
                  Select Subjects by Class / Level
                </h3>
              </div>
            </div>

            {/* Class Tabs */}
            <div
              role="tablist"
              aria-label="Class and academic levels"
              className="mb-3 flex flex-wrap gap-1.5"
            >
              {CLASS_SUBJECT_GROUPS.map((group) => {
                const isSelectedTab = group.id === activeClassGroup.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelectedTab}
                    onClick={() => setActiveClassId(group.id)}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                      isSelectedTab
                        ? 'border-teal-500 bg-teal-500/12 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {group.label}
                  </button>
                );
              })}
            </div>

            {/* Active Class Subjects Panel */}
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {activeClassGroup.label} — {activeClassGroup.subtitle}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Click any subject to add or remove it from your list.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAddAllInClass}
                    disabled={allInClassSelected}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/10 px-2.5 py-1 text-[11px] font-semibold text-teal-700 transition-colors hover:bg-teal-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-teal-300"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Add All</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveAllInClass}
                    disabled={!anyInClassSelected}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <X className="h-3 w-3" />
                    <span>Remove Class</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {activeClassGroup.subjects.map((subj) => {
                  const isAdded = selectedLowerSet.has(subj.toLowerCase());
                  return (
                    <button
                      key={subj}
                      type="button"
                      aria-pressed={isAdded}
                      onClick={() => handleToggleClassSubject(subj)}
                      className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                        isAdded
                          ? 'border-teal-500 bg-teal-500/15 text-teal-800 hover:bg-teal-500/20 dark:bg-teal-500/20 dark:text-teal-200'
                          : 'border-zinc-300 bg-white text-zinc-700 hover:border-zinc-400 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {isAdded ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-300" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      )}
                      <span>{subj}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse gap-2 border-t border-zinc-200 bg-zinc-50/70 px-4 py-3 dark:border-zinc-800/80 dark:bg-[#101014] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Active subjects appear directly when you click{' '}
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">
              Log Session
            </span>
            .
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLogSession();
              }}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Log Session</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
