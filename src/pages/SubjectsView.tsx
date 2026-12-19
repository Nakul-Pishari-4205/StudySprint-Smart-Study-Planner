import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  CalendarPlus,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  Layers,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {
  AcademicSubject,
  AcademicSubjectInput,
  ChapterStatus,
  ConfidenceLevel,
  FlashcardDeck,
  StudyNote,
  StudyTask,
  SubjectCategory,
  SubjectPreferencesMap,
  SyllabusChapter,
  SyllabusChapterInput,
  SyllabusTopic,
} from '../types/study';
import { generateId } from '../utils/storage';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SubjectBadge } from '../components/SubjectBadge';

interface SubjectsViewProps {
  subjects: AcademicSubject[];
  chapters: SyllabusChapter[];
  notes: StudyNote[];
  flashcardDecks: FlashcardDeck[];
  tasks: StudyTask[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  onAddSubject: (input: AcademicSubjectInput) => AcademicSubject;
  onUpdateSubject: (id: string, input: AcademicSubjectInput) => void;
  onDeleteSubject: (id: string) => void;
  onAddChapter: (input: SyllabusChapterInput) => void;
  onUpdateChapter: (id: string, updates: Partial<SyllabusChapter>) => void;
  onDeleteChapter: (id: string) => void;
  onSyncFromActiveSubjects: () => void;
  onLoadStarterBranches: () => void;
  onQuickCreateNote: (subjectName: string, chapterTitle: string, chapterId: string) => void;
  onQuickCreateDeck: (subjectName: string, chapterTitle: string) => void;
  onQuickScheduleBlock: (subjectName: string, chapterTitle: string) => void;
}

const SUBJECT_CATEGORIES: SubjectCategory[] = [
  'Core',
  'Language',
  'Elective',
  'Lab',
  'Exam Prep',
  'Other',
];

const CHAPTER_STATUS_OPTIONS: Array<{
  id: ChapterStatus;
  label: string;
  textClass: string;
}> = [
  { id: 'not-started', label: 'Not Started', textClass: 'text-zinc-500 dark:text-zinc-400' },
  { id: 'learning', label: 'Learning', textClass: 'text-sky-700 dark:text-sky-400' },
  { id: 'completed', label: 'Completed', textClass: 'text-emerald-700 dark:text-emerald-400' },
  { id: 'needs-revision', label: 'Needs Revision', textClass: 'text-amber-700 dark:text-amber-400' },
  { id: 'fully-revised', label: 'Fully Revised', textClass: 'text-teal-700 dark:text-teal-400' },
];

function getStatusMeta(status: ChapterStatus) {
  return (
    CHAPTER_STATUS_OPTIONS.find((s) => s.id === status) ??
    CHAPTER_STATUS_OPTIONS[0]
  );
}

function getChapterCompletionPercent(chapter: SyllabusChapter): number {
  if (chapter.topics.length > 0) {
    const done = chapter.topics.filter((t) => t.completed).length;
    return Math.round((done / chapter.topics.length) * 100);
  }
  switch (chapter.status) {
    case 'fully-revised':
    case 'completed':
      return 100;
    case 'needs-revision':
      return 80;
    case 'learning':
      return 45;
    default:
      return 0;
  }
}

export const SubjectsView: React.FC<SubjectsViewProps> = ({
  subjects,
  chapters,
  notes,
  flashcardDecks,
  tasks,
  availableSubjects,
  subjectPreferences,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onAddChapter,
  onUpdateChapter,
  onDeleteChapter,
  onSyncFromActiveSubjects,
  onLoadStarterBranches,
  onQuickCreateNote,
  onQuickCreateDeck,
  onQuickScheduleBlock,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [branchFilter, setBranchFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<ChapterStatus | 'all'>('all');
  const [importantOnly, setImportantOnly] = useState(false);

  // Subject form modal-like inline panel
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjName, setSubjName] = useState('');
  const [subjCategory, setSubjCategory] = useState<SubjectCategory>('Core');
  const [subjDescription, setSubjDescription] = useState('');
  const [subjBranchesText, setSubjBranchesText] = useState('');
  const [subjTargetGrade, setSubjTargetGrade] = useState('');
  const [subjError, setSubjError] = useState('');

  // Chapter form
  const [showChapterForm, setShowChapterForm] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapTitle, setChapTitle] = useState('');
  const [chapBranch, setChapBranch] = useState('');
  const [chapStatus, setChapStatus] = useState<ChapterStatus>('not-started');
  const [chapDifficulty, setChapDifficulty] = useState<ConfidenceLevel>(3);
  const [chapConfidence, setChapConfidence] = useState<ConfidenceLevel>(3);
  const [chapImportant, setChapImportant] = useState(false);
  const [chapNotesSummary, setChapNotesSummary] = useState('');
  const [chapError, setChapError] = useState('');

  // Inline topic input per chapter
  const [topicInputs, setTopicInputs] = useState<Record<string, string>>({});
  const [expandedChapters, setExpandedChapters] = useState<Record<string, boolean>>({});

  // Confirm dialogs
  const [subjectToDelete, setSubjectToDelete] = useState<AcademicSubject | null>(null);
  const [chapterToDelete, setChapterToDelete] = useState<SyllabusChapter | null>(null);

  const activeSubject = useMemo(() => {
    if (subjects.length === 0) return null;
    return (
      subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0]
    );
  }, [subjects, selectedSubjectId]);

  const chaptersForActive = useMemo(() => {
    if (!activeSubject) return [];
    return chapters.filter((c) => {
      if (c.subjectId !== activeSubject.id) return false;
      if (branchFilter !== 'All' && (c.branch || '') !== branchFilter) {
        return false;
      }
      if (statusFilter !== 'all' && c.status !== statusFilter) {
        return false;
      }
      if (importantOnly && !c.important) {
        return false;
      }
      return true;
    });
  }, [activeSubject, chapters, branchFilter, statusFilter, importantOnly]);

  const overallStats = useMemo(() => {
    const totalChapters = chapters.length;
    const completed = chapters.filter(
      (c) => c.status === 'completed' || c.status === 'fully-revised'
    ).length;
    const needsRevision = chapters.filter(
      (c) => c.status === 'needs-revision'
    ).length;
    const importantCount = chapters.filter((c) => c.important).length;
    const pct =
      totalChapters > 0
        ? Math.round(
            chapters.reduce((sum, c) => sum + getChapterCompletionPercent(c), 0) /
              totalChapters
          )
        : 0;
    return { totalChapters, completed, needsRevision, importantCount, pct };
  }, [chapters]);

  const activeCounts = useMemo(() => {
    if (!activeSubject) {
      return { notes: 0, decks: 0, tasks: 0, progress: 0 };
    }
    const lowerName = activeSubject.name.toLowerCase();
    const subjectChapters = chapters.filter((c) => c.subjectId === activeSubject.id);
    const progress =
      subjectChapters.length > 0
        ? Math.round(
            subjectChapters.reduce(
              (sum, c) => sum + getChapterCompletionPercent(c),
              0
            ) / subjectChapters.length
          )
        : 0;
    return {
      notes: notes.filter((n) => n.subject.toLowerCase() === lowerName).length,
      decks: flashcardDecks.filter((d) => d.subject.toLowerCase() === lowerName)
        .length,
      tasks: tasks.filter(
        (t) => !t.completed && t.subject.toLowerCase() === lowerName
      ).length,
      progress,
    };
  }, [activeSubject, chapters, notes, flashcardDecks, tasks]);

  const missingActiveSubjectsCount = useMemo(() => {
    const existing = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
    return availableSubjects.filter(
      (name) => name.trim() && !existing.has(name.trim().toLowerCase())
    ).length;
  }, [subjects, availableSubjects]);

  const openNewSubjectForm = () => {
    setEditingSubjectId(null);
    setSubjName('');
    setSubjCategory('Core');
    setSubjDescription('');
    setSubjBranchesText('');
    setSubjTargetGrade('');
    setSubjError('');
    setShowSubjectForm(true);
  };

  const openEditSubjectForm = (subject: AcademicSubject) => {
    setEditingSubjectId(subject.id);
    setSubjName(subject.name);
    setSubjCategory(subject.category);
    setSubjDescription(subject.description ?? '');
    setSubjBranchesText(subject.branches.join(', '));
    setSubjTargetGrade(subject.targetGrade ?? '');
    setSubjError('');
    setShowSubjectForm(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = subjName.trim();
    if (!cleanName) {
      setSubjError('Enter a subject name.');
      return;
    }
    const duplicate = subjects.some(
      (s) =>
        s.id !== editingSubjectId &&
        s.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      setSubjError('A subject with this name already exists.');
      return;
    }
    const branches = Array.from(
      new Set(
        subjBranchesText
          .split(',')
          .map((b) => b.trim())
          .filter(Boolean)
      )
    );
    const payload: AcademicSubjectInput = {
      name: cleanName,
      category: subjCategory,
      description: subjDescription.trim() || undefined,
      branches,
      targetGrade: subjTargetGrade.trim() || undefined,
    };

    if (editingSubjectId) {
      onUpdateSubject(editingSubjectId, payload);
    } else {
      const created = onAddSubject(payload);
      setSelectedSubjectId(created.id);
      setBranchFilter('All');
    }
    setShowSubjectForm(false);
    setEditingSubjectId(null);
  };

  const openNewChapterForm = () => {
    if (!activeSubject) return;
    setEditingChapterId(null);
    setChapTitle('');
    setChapBranch(
      branchFilter !== 'All'
        ? branchFilter
        : activeSubject.branches[0] ?? ''
    );
    setChapStatus('not-started');
    setChapDifficulty(3);
    setChapConfidence(3);
    setChapImportant(false);
    setChapNotesSummary('');
    setChapError('');
    setShowChapterForm(true);
  };

  const openEditChapterForm = (chapter: SyllabusChapter) => {
    setEditingChapterId(chapter.id);
    setChapTitle(chapter.title);
    setChapBranch(chapter.branch ?? '');
    setChapStatus(chapter.status);
    setChapDifficulty(chapter.difficulty);
    setChapConfidence(chapter.confidence);
    setChapImportant(chapter.important);
    setChapNotesSummary(chapter.notesSummary ?? '');
    setChapError('');
    setShowChapterForm(true);
  };

  const handleSaveChapter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubject) return;
    const cleanTitle = chapTitle.trim();
    if (!cleanTitle) {
      setChapError('Enter a chapter title.');
      return;
    }
    if (editingChapterId) {
      onUpdateChapter(editingChapterId, {
        title: cleanTitle,
        branch: chapBranch.trim() || undefined,
        status: chapStatus,
        difficulty: chapDifficulty,
        confidence: chapConfidence,
        important: chapImportant,
        notesSummary: chapNotesSummary.trim() || undefined,
      });
    } else {
      onAddChapter({
        subjectId: activeSubject.id,
        subjectName: activeSubject.name,
        branch: chapBranch.trim() || undefined,
        title: cleanTitle,
        status: chapStatus,
        difficulty: chapDifficulty,
        confidence: chapConfidence,
        important: chapImportant,
        notesSummary: chapNotesSummary.trim() || undefined,
        topics: [],
      });
    }
    setShowChapterForm(false);
    setEditingChapterId(null);
  };

  const handleAddTopicToChapter = (chapter: SyllabusChapter) => {
    const raw = (topicInputs[chapter.id] ?? '').trim();
    if (!raw) return;
    const nextTopic: SyllabusTopic = {
      id: generateId('topic'),
      title: raw,
      completed: false,
    };
    onUpdateChapter(chapter.id, {
      topics: [...chapter.topics, nextTopic],
    });
    setTopicInputs((prev) => ({ ...prev, [chapter.id]: '' }));
    setExpandedChapters((prev) => ({ ...prev, [chapter.id]: true }));
  };

  const handleToggleTopic = (chapter: SyllabusChapter, topicId: string) => {
    const nextTopics = chapter.topics.map((t) =>
      t.id === topicId ? { ...t, completed: !t.completed } : t
    );
    const allDone =
      nextTopics.length > 0 && nextTopics.every((t) => t.completed);
    onUpdateChapter(chapter.id, {
      topics: nextTopics,
      ...(allDone && chapter.status === 'not-started'
        ? { status: 'completed' as ChapterStatus }
        : {}),
    });
  };

  const handleDeleteTopic = (chapter: SyllabusChapter, topicId: string) => {
    onUpdateChapter(chapter.id, {
      topics: chapter.topics.filter((t) => t.id !== topicId),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <BookMarked className="h-3.5 w-3.5" />
            <span>Syllabus &amp; Subject Hierarchy</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            My Subjects
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Organize subjects, branches, chapters, and topic checklists linked
            to your notes, flashcards, and planner.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {missingActiveSubjectsCount > 0 && (
            <button
              type="button"
              onClick={onSyncFromActiveSubjects}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>Sync Active ({missingActiveSubjectsCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={openNewSubjectForm}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Subject</span>
          </button>
        </div>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Subjects</p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {subjects.length}
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Syllabus Progress
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-teal-600 dark:text-teal-400">
            {overallStats.pct}%
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Completed Chapters
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {overallStats.completed}
            <span className="text-sm font-normal text-zinc-500">
              /{overallStats.totalChapters}
            </span>
          </p>
        </div>
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Needs Revision
          </p>
          <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400">
            {overallStats.needsRevision}
          </p>
        </div>
      </div>

      {/* Inline Add/Edit Subject Panel */}
      {showSubjectForm && (
        <section className="ss-glow-box rounded-xl border border-orange-500/40 bg-white p-5 dark:bg-[#141418]">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {editingSubjectId ? 'Edit Subject' : 'Create Subject'}
            </h2>
            <button
              type="button"
              onClick={() => setShowSubjectForm(false)}
              aria-label="Close subject form"
              className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <form onSubmit={handleSaveSubject} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Subject Name
              </label>
              <input
                type="text"
                maxLength={60}
                value={subjName}
                onChange={(e) => {
                  setSubjName(e.target.value);
                  if (subjError) setSubjError('');
                }}
                placeholder="e.g. Science, Mathematics"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Category
              </label>
              <select
                value={subjCategory}
                onChange={(e) => setSubjCategory(e.target.value as SubjectCategory)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {SUBJECT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Optional Branches (comma-separated)
              </label>
              <input
                type="text"
                value={subjBranchesText}
                onChange={(e) => setSubjBranchesText(e.target.value)}
                placeholder="e.g. Physics, Chemistry, Biology"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Description (optional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={subjDescription}
                onChange={(e) => setSubjDescription(e.target.value)}
                placeholder="Exam focus, textbook, or syllabus notes"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Target Grade (optional)
              </label>
              <input
                type="text"
                maxLength={20}
                value={subjTargetGrade}
                onChange={(e) => setSubjTargetGrade(e.target.value)}
                placeholder="e.g. A+ or 95%"
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            {subjError && (
              <p className="text-xs text-red-600 dark:text-red-400 sm:col-span-2" role="alert">
                {subjError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
              <button
                type="button"
                onClick={() => setShowSubjectForm(false)}
                className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
              >
                {editingSubjectId ? 'Save Changes' : 'Create Subject'}
              </button>
            </div>
          </form>
        </section>
      )}

      {subjects.length === 0 ? (
        <section className="ss-glow-box rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-[#141418]">
          <BookMarked className="mx-auto h-8 w-8 text-zinc-400" />
          <h2 className="mt-3 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            No structured subjects yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-600 dark:text-zinc-400">
            Import your active StudySprint subjects or load a starter syllabus
            pack (with Science branches like Physics, Chemistry, and Biology).
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {availableSubjects.length > 0 && (
              <button
                type="button"
                onClick={onSyncFromActiveSubjects}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                <span>Import Active Subjects ({availableSubjects.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLoadStarterBranches}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Load Starter Syllabus Pack</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Subject List Rail */}
          <aside className="space-y-2.5 lg:col-span-4">
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Your Subjects ({subjects.length})
              </p>
              <button
                type="button"
                onClick={onLoadStarterBranches}
                className="text-[11px] font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                + Starter Pack
              </button>
            </div>

            <div className="space-y-2">
              {subjects.map((subject) => {
                const isSelected = activeSubject?.id === subject.id;
                const subjChapters = chapters.filter(
                  (c) => c.subjectId === subject.id
                );
                const avgPct =
                  subjChapters.length > 0
                    ? Math.round(
                        subjChapters.reduce(
                          (sum, c) => sum + getChapterCompletionPercent(c),
                          0
                        ) / subjChapters.length
                      )
                    : 0;
                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubjectId(subject.id);
                      setBranchFilter('All');
                      setStatusFilter('all');
                      setImportantOnly(false);
                      setShowChapterForm(false);
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10 dark:bg-[#191920]'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#141418] dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SubjectBadge
                        subject={subject.name}
                        preferences={subjectPreferences}
                        size="sm"
                      />
                      <span className="font-mono-tabular text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        {avgPct}%
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {subject.category} · {subjChapters.length}{' '}
                      {subjChapters.length === 1 ? 'chapter' : 'chapters'}
                      {subject.branches.length > 0
                        ? ` · ${subject.branches.length} branches`
                        : ''}
                    </p>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-teal-500 transition-all duration-300"
                        style={{ width: `${avgPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Active Subject Detail & Chapters */}
          {activeSubject && (
            <section className="space-y-4 lg:col-span-8">
              <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
                <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <SubjectBadge
                        subject={activeSubject.name}
                        preferences={subjectPreferences}
                        size="md"
                      />
                      <span className="text-xs text-zinc-500 dark:text-zinc-400">
                        {activeSubject.category}
                        {activeSubject.targetGrade
                          ? ` · Target ${activeSubject.targetGrade}`
                          : ''}
                      </span>
                    </div>
                    {activeSubject.description && (
                      <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                        {activeSubject.description}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400 font-mono-tabular">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-zinc-400" />
                        {activeCounts.notes} notes
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5 text-zinc-400" />
                        {activeCounts.decks} decks
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CheckSquare className="h-3.5 w-3.5 text-zinc-400" />
                        {activeCounts.tasks} open tasks
                      </span>
                      <span>{activeCounts.progress}% complete</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditSubjectForm(activeSubject)}
                      aria-label={`Edit ${activeSubject.name}`}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubjectToDelete(activeSubject)}
                      aria-label={`Delete ${activeSubject.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Filters + Add Chapter */}
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeSubject.branches.length > 0 && (
                      <select
                        aria-label="Filter by branch"
                        value={branchFilter}
                        onChange={(e) => setBranchFilter(e.target.value)}
                        className="min-h-[36px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                      >
                        <option value="All">All Branches</option>
                        {activeSubject.branches.map((branch) => (
                          <option key={branch} value={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    )}

                    <select
                      aria-label="Filter by chapter status"
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as ChapterStatus | 'all')
                      }
                      className="min-h-[36px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                    >
                      <option value="all">All Statuses</option>
                      {CHAPTER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      aria-pressed={importantOnly}
                      onClick={() => setImportantOnly((v) => !v)}
                      className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        importantOnly
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300'
                      }`}
                    >
                      <Star className="h-3.5 w-3.5" />
                      <span>Important</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={openNewChapterForm}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Chapter</span>
                  </button>
                </div>

                {/* Inline Add/Edit Chapter Form */}
                {showChapterForm && (
                  <form
                    onSubmit={handleSaveChapter}
                    className="mt-4 grid grid-cols-1 gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800 sm:grid-cols-2"
                  >
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Chapter Title
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={chapTitle}
                        onChange={(e) => {
                          setChapTitle(e.target.value);
                          if (chapError) setChapError('');
                        }}
                        placeholder="e.g. Ch 3 · Quadratic Equations"
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      />
                    </div>

                    {activeSubject.branches.length > 0 && (
                      <div>
                        <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Branch
                        </label>
                        <select
                          value={chapBranch}
                          onChange={(e) => setChapBranch(e.target.value)}
                          className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="">General</option>
                          {activeSubject.branches.map((branch) => (
                            <option key={branch} value={branch}>
                              {branch}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Status
                      </label>
                      <select
                        value={chapStatus}
                        onChange={(e) =>
                          setChapStatus(e.target.value as ChapterStatus)
                        }
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      >
                        {CHAPTER_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Difficulty (1–5)
                      </label>
                      <select
                        value={chapDifficulty}
                        onChange={(e) =>
                          setChapDifficulty(
                            Number(e.target.value) as ConfidenceLevel
                          )
                        }
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} / 5
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Confidence (1–5)
                      </label>
                      <select
                        value={chapConfidence}
                        onChange={(e) =>
                          setChapConfidence(
                            Number(e.target.value) as ConfidenceLevel
                          )
                        }
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} / 5
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Key Focus Summary (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={chapNotesSummary}
                        onChange={(e) => setChapNotesSummary(e.target.value)}
                        placeholder="Formulas, exam weightage, or tricky concepts"
                        className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 sm:col-span-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={chapImportant}
                          onChange={(e) => setChapImportant(e.target.checked)}
                          className="h-4 w-4 rounded border-zinc-300 accent-orange-600"
                        />
                        <span>Mark chapter as high-priority / important</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowChapterForm(false)}
                          className="min-h-[36px] rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="min-h-[36px] rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                        >
                          {editingChapterId ? 'Save Chapter' : 'Add Chapter'}
                        </button>
                      </div>
                    </div>
                    {chapError && (
                      <p className="text-xs text-red-600 dark:text-red-400 sm:col-span-2" role="alert">
                        {chapError}
                      </p>
                    )}
                  </form>
                )}

                {/* Chapter Rows */}
                <div className="mt-4 divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-800/80 dark:border-zinc-800/80">
                  {chaptersForActive.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
                        No chapters match this view
                      </p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Add a chapter to break {activeSubject.name} into clear
                        topics and revision milestones.
                      </p>
                    </div>
                  ) : (
                    chaptersForActive.map((chapter) => {
                      const statusMeta = getStatusMeta(chapter.status);
                      const pct = getChapterCompletionPercent(chapter);
                      const isExpanded = Boolean(expandedChapters[chapter.id]);
                      const completedTopics = chapter.topics.filter(
                        (t) => t.completed
                      ).length;

                      return (
                        <div key={chapter.id} className="py-4">
                          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateChapter(chapter.id, {
                                      important: !chapter.important,
                                    })
                                  }
                                  aria-label={
                                    chapter.important
                                      ? 'Remove important mark'
                                      : 'Mark chapter important'
                                  }
                                  className={
                                    chapter.important
                                      ? 'text-amber-500'
                                      : 'text-zinc-400 hover:text-amber-500'
                                  }
                                >
                                  <Star
                                    className={`h-4 w-4 ${
                                      chapter.important ? 'fill-amber-500' : ''
                                    }`}
                                  />
                                </button>
                                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  {chapter.title}
                                </h3>
                                {chapter.branch && (
                                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                    · {chapter.branch}
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-zinc-500 dark:text-zinc-400">
                                <span className={`font-medium ${statusMeta.textClass}`}>
                                  {statusMeta.label}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>Difficulty {chapter.difficulty}/5</span>
                                <span aria-hidden="true">·</span>
                                <span>Confidence {chapter.confidence}/5</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {chapter.topics.length > 0
                                    ? `${completedTopics}/${chapter.topics.length} topics (${pct}%)`
                                    : `${pct}%`}
                                </span>
                              </p>

                              {chapter.notesSummary && (
                                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                                  {chapter.notesSummary}
                                </p>
                              )}

                              <div className="mt-2 h-1.5 max-w-sm overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                                <div
                                  className="h-full rounded-full bg-teal-500 transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                aria-label={`Status for ${chapter.title}`}
                                value={chapter.status}
                                onChange={(e) =>
                                  onUpdateChapter(chapter.id, {
                                    status: e.target.value as ChapterStatus,
                                  })
                                }
                                className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                              >
                                {CHAPTER_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedChapters((prev) => ({
                                    ...prev,
                                    [chapter.id]: !isExpanded,
                                  }))
                                }
                                aria-expanded={isExpanded}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                              >
                                <span>Topics</span>
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditChapterForm(chapter)}
                                aria-label={`Edit ${chapter.title}`}
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setChapterToDelete(chapter)}
                                aria-label={`Delete ${chapter.title}`}
                                className="flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Quick Cross-Links */}
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() =>
                                onQuickCreateNote(
                                  activeSubject.name,
                                  chapter.title,
                                  chapter.id
                                )
                              }
                              className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
                            >
                              <FileText className="h-3.5 w-3.5" />
                              <span>Create Note</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onQuickCreateDeck(activeSubject.name, chapter.title)
                              }
                              className="inline-flex items-center gap-1 font-medium text-indigo-700 hover:underline dark:text-indigo-400"
                            >
                              <Layers className="h-3.5 w-3.5" />
                              <span>Create Deck</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onQuickScheduleBlock(
                                  activeSubject.name,
                                  chapter.title
                                )
                              }
                              className="inline-flex items-center gap-1 font-medium text-orange-700 hover:underline dark:text-orange-400"
                            >
                              <CalendarPlus className="h-3.5 w-3.5" />
                              <span>Schedule Review</span>
                            </button>
                          </div>

                          {/* Topics Checklist */}
                          {isExpanded && (
                            <div className="mt-3 space-y-2 border-t border-dashed border-zinc-200 pt-3 dark:border-zinc-800">
                              {chapter.topics.map((topic) => (
                                <div
                                  key={topic.id}
                                  className="flex items-center justify-between gap-2 text-xs"
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleTopic(chapter, topic.id)
                                    }
                                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                  >
                                    <span
                                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                        topic.completed
                                          ? 'border-teal-600 bg-teal-600 text-white'
                                          : 'border-zinc-400 dark:border-zinc-600'
                                      }`}
                                    >
                                      {topic.completed && (
                                        <Check className="h-3 w-3" />
                                      )}
                                    </span>
                                    <span
                                      className={`truncate ${
                                        topic.completed
                                          ? 'text-zinc-400 line-through dark:text-zinc-500'
                                          : 'text-zinc-800 dark:text-zinc-200'
                                      }`}
                                    >
                                      {topic.title}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteTopic(chapter, topic.id)
                                    }
                                    aria-label={`Remove topic ${topic.title}`}
                                    className="rounded p-1 text-zinc-400 hover:text-red-500"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ))}

                              <div className="flex gap-2 pt-1">
                                <input
                                  type="text"
                                  value={topicInputs[chapter.id] ?? ''}
                                  onChange={(e) =>
                                    setTopicInputs((prev) => ({
                                      ...prev,
                                      [chapter.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddTopicToChapter(chapter);
                                    }
                                  }}
                                  placeholder="Add a syllabus topic and press Enter..."
                                  className="min-h-[36px] flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddTopicToChapter(chapter)}
                                  className="min-h-[36px] rounded-lg border border-zinc-300 bg-zinc-100 px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700 whitespace-nowrap"
                                >
                                  Add Topic
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(subjectToDelete)}
        title={`Delete ${subjectToDelete?.name ?? 'Subject'}?`}
        description="This removes the subject and all syllabus chapters inside it. Your study sessions, notes, and flashcard decks remain safe."
        confirmLabel="Delete Subject"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (subjectToDelete) {
            onDeleteSubject(subjectToDelete.id);
            if (selectedSubjectId === subjectToDelete.id) {
              setSelectedSubjectId('');
            }
          }
          setSubjectToDelete(null);
        }}
        onCancel={() => setSubjectToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(chapterToDelete)}
        title="Delete Chapter?"
        description={`Remove "${chapterToDelete?.title ?? ''}" and its topic checklist?`}
        confirmLabel="Delete Chapter"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (chapterToDelete) {
            onDeleteChapter(chapterToDelete.id);
          }
          setChapterToDelete(null);
        }}
        onCancel={() => setChapterToDelete(null)}
      />
    </div>
  );
};
