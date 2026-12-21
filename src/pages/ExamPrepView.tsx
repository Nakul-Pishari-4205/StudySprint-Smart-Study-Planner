import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookMarked,
  Brain,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChapterStatus,
  ExamCountdown,
  NavSection,
  PlannedStudyBlock,
  StudyTask,
  SubjectPreferencesMap,
  SyllabusChapter,
  WeekdayNumber,
} from '../types/study';
import type { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import {
  daysBetweenLocalDates,
  formatMinutesAsDuration,
  formatReadableDate,
  getLocalDateString,
} from '../utils/dateUtils';
import { SubjectBadge } from '../components/SubjectBadge';
import { downloadIcsFile } from '../utils/icsExport';
import type { AIAssistantInitialContext } from './AIAssistantView';

interface ExamPrepViewProps {
  exams: ExamCountdown[];
  chapters: SyllabusChapter[];
  tasks: StudyTask[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  quizAnalytics?: QuizAnalyticsSummary;
  isOnline?: boolean;
  onAddExam: (name: string, date: string, subject: string) => void;
  onDeleteExam: (id: string) => void;
  onUpdateChapterStatus: (chapterId: string, status: ChapterStatus) => void;
  onToggleChapterImportant: (chapterId: string) => void;
  onLaunchAI: (context: AIAssistantInitialContext) => void;
  onStartMockExam?: (exam: ExamCountdown, linkedChapterTitles: string[]) => void;
  onAddMultiplePlannerBlocks?: (
    blocks: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>>
  ) => void;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
  onNavigate: (section: NavSection) => void;
}

const CHAPTER_STATUS_OPTIONS: Array<{
  value: ChapterStatus;
  label: string;
  weight: number; // Relative priority weight for time distribution
  colorClass: string;
}> = [
  {
    value: 'not-started',
    label: 'Not Started',
    weight: 1.8,
    colorClass: 'text-zinc-600 dark:text-zinc-400',
  },
  {
    value: 'learning',
    label: 'Learning',
    weight: 1.3,
    colorClass: 'text-indigo-700 dark:text-indigo-300',
  },
  {
    value: 'needs-revision',
    label: 'Needs Revision',
    weight: 1.5,
    colorClass: 'text-amber-700 dark:text-amber-300',
  },
  {
    value: 'completed',
    label: 'Completed',
    weight: 0.4,
    colorClass: 'text-teal-700 dark:text-teal-300',
  },
  {
    value: 'fully-revised',
    label: 'Fully Revised',
    weight: 0,
    colorClass: 'text-emerald-700 dark:text-emerald-400',
  },
];

function getStatusWeight(status: ChapterStatus): number {
  return CHAPTER_STATUS_OPTIONS.find((s) => s.value === status)?.weight ?? 1;
}

export const ExamPrepView: React.FC<ExamPrepViewProps> = ({
  exams,
  chapters,
  tasks,
  availableSubjects,
  subjectPreferences,
  quizAnalytics,
  isOnline = true,
  onAddExam,
  onDeleteExam,
  onUpdateChapterStatus,
  onToggleChapterImportant,
  onLaunchAI,
  onStartMockExam,
  onAddMultiplePlannerBlocks,
  onNotify,
  onNavigate,
}) => {
  const todayStr = getLocalDateString();

  const sortedExams = useMemo(
    () => [...exams].sort((a, b) => a.date.localeCompare(b.date)),
    [exams]
  );

  const [selectedExamId, setSelectedExamId] = useState<string>(sortedExams[0]?.id ?? '');
  const [dailyHours, setDailyHours] = useState<number>(2);
  const [showAddExam, setShowAddExam] = useState<boolean>(sortedExams.length === 0);
  const [examName, setExamName] = useState<string>('');
  const [examDate, setExamDate] = useState<string>(todayStr);
  const [examSubject, setExamSubject] = useState<string>(availableSubjects[0] ?? 'Mathematics');
  const [statusFilter, setStatusFilter] = useState<ChapterStatus | 'all' | 'attention'>('all');
  const [aiScheduleBusy, setAiScheduleBusy] = useState<boolean>(false);

  const activeExam = useMemo(() => {
    if (sortedExams.length === 0) return null;
    return sortedExams.find((e) => e.id === selectedExamId) ?? sortedExams[0];
  }, [sortedExams, selectedExamId]);

  const activeDaysLeft = activeExam
    ? daysBetweenLocalDates(todayStr, activeExam.date)
    : 0;

  const linkedChapters = useMemo(() => {
    if (!activeExam) return [];
    const targetSubject = activeExam.subject.trim().toLowerCase();
    if (!targetSubject) return [...chapters];
    return chapters.filter((c) => c.subjectName.trim().toLowerCase() === targetSubject);
  }, [activeExam, chapters]);

  const statusCounts = useMemo(() => {
    const counts: Record<ChapterStatus, number> = {
      'not-started': 0,
      learning: 0,
      'needs-revision': 0,
      completed: 0,
      'fully-revised': 0,
    };
    for (const c of linkedChapters) {
      counts[c.status] = (counts[c.status] ?? 0) + 1;
    }
    return counts;
  }, [linkedChapters]);

  const readinessPercent = useMemo(() => {
    if (linkedChapters.length === 0) return 0;
    const score = linkedChapters.reduce((sum, ch) => {
      if (ch.status === 'fully-revised') return sum + 1;
      if (ch.status === 'completed') return sum + 0.8;
      if (ch.status === 'needs-revision') return sum + 0.55;
      if (ch.status === 'learning') return sum + 0.35;
      return sum;
    }, 0);
    return Math.round((score / linkedChapters.length) * 100);
  }, [linkedChapters]);

  const chaptersNeedingAttention = useMemo(() => {
    return linkedChapters
      .filter((c) => c.status !== 'fully-revised')
      .sort((a, b) => {
        if (a.important !== b.important) return a.important ? -1 : 1;
        const wDiff = getStatusWeight(b.status) - getStatusWeight(a.status);
        if (wDiff !== 0) return wDiff;
        return a.confidence - b.confidence;
      });
  }, [linkedChapters]);

  const filteredChapters = useMemo(() => {
    if (statusFilter === 'all') return linkedChapters;
    if (statusFilter === 'attention') return chaptersNeedingAttention;
    return linkedChapters.filter((c) => c.status === statusFilter);
  }, [linkedChapters, chaptersNeedingAttention, statusFilter]);

  // Remaining-time distributor across unfinished chapters
  const timePlan = useMemo(() => {
    const effectiveDays = Math.max(1, activeDaysLeft);
    const totalAvailableMinutes = Math.round(effectiveDays * dailyHours * 60);
    const pending = linkedChapters
      .map((ch) => {
        const base = getStatusWeight(ch.status);
        if (base === 0) return null;
        const difficultyBoost = 0.8 + ch.difficulty * 0.15;
        const lowConfBoost = 0.8 + (6 - ch.confidence) * 0.15;
        const importantBoost = ch.important ? 1.35 : 1;
        const priorityScore = base * difficultyBoost * lowConfBoost * importantBoost;
        return { chapter: ch, priorityScore };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const totalScore = pending.reduce((sum, item) => sum + item.priorityScore, 0);
    const allocations = pending
      .sort((a, b) => b.priorityScore - a.priorityScore)
      .map((item) => ({
        chapter: item.chapter,
        allocatedMinutes:
          totalScore > 0
            ? Math.max(15, Math.round((item.priorityScore / totalScore) * totalAvailableMinutes))
            : 0,
        sharePercent:
          totalScore > 0 ? Math.round((item.priorityScore / totalScore) * 100) : 0,
      }));

    return {
      effectiveDays,
      totalAvailableMinutes,
      allocations,
    };
  }, [activeDaysLeft, dailyHours, linkedChapters]);

  const linkedTasks = useMemo(() => {
    if (!activeExam) return [];
    const targetSubj = activeExam.subject.trim().toLowerCase();
    return tasks.filter((t) => {
      if (t.completed) return false;
      if (t.examId === activeExam.id) return true;
      return Boolean(targetSubj) && t.subject.trim().toLowerCase() === targetSubj;
    });
  }, [activeExam, tasks]);

  const linkedWeakTopics = useMemo(() => {
    if (!quizAnalytics || !activeExam) return [];
    const targetSubj = activeExam.subject.trim().toLowerCase();
    if (!targetSubj) return quizAnalytics.weakTopics.slice(0, 5);
    return quizAnalytics.weakTopics
      .filter((wt) => wt.subject.trim().toLowerCase() === targetSubj)
      .slice(0, 5);
  }, [quizAnalytics, activeExam]);

  const handleCreateExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || !examDate) return;
    onAddExam(examName.trim(), examDate, examSubject);
    setExamName('');
    setShowAddExam(false);
  };

  const handleSendDistributorToPlanner = () => {
    if (!activeExam || !onAddMultiplePlannerBlocks || timePlan.allocations.length === 0) return;
    const todayDow = new Date().getDay();
    const newBlocks: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>> = [];
    timePlan.allocations.slice(0, 6).forEach((alloc, idx) => {
      const targetDow = ((todayDow + idx) % 7) as WeekdayNumber;
      const startHour = 17 + (idx % 2);
      newBlocks.push({
        dayOfWeek: targetDow,
        startTime: `${String(startHour).padStart(2, '0')}:00`,
        durationMinutes: Math.max(25, Math.min(90, Math.round(alloc.allocatedMinutes / 2) || 45)),
        subject: alloc.chapter.subjectName,
        topic: `${activeExam.name}: ${alloc.chapter.title}`,
        priority: alloc.chapter.important || alloc.chapter.status === 'not-started' ? 'high' : 'medium',
        blockType: 'study',
      });
    });
    onAddMultiplePlannerBlocks(newBlocks);
  };

  const handleGenerateAISchedule = async () => {
    if (!activeExam || !onAddMultiplePlannerBlocks || aiScheduleBusy) return;
    if (!isOnline) {
      onNotify?.('error', 'AI Smart Schedule needs Online mode.');
      return;
    }
    setAiScheduleBusy(true);
    try {
      const response = await fetch('/api/ai/suggest-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          availableHoursPerDay: Math.max(1, Math.min(6, Math.round(dailyHours))),
          startHour: 17,
          exams: [{ name: activeExam.name, date: activeExam.date, subject: activeExam.subject }],
          chapters: linkedChapters.slice(0, 15).map((c) => ({
            title: c.title,
            subject: c.subjectName,
            status: c.status,
            difficulty: c.difficulty,
            confidence: c.confidence,
          })),
          weakTopics: linkedWeakTopics.map((w) => w.topic),
          subjects: activeExam.subject ? [activeExam.subject] : availableSubjects,
        }),
      });
      const data = (await response.json()) as {
        blocks?: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>>;
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.blocks) || data.blocks.length === 0) {
        throw new Error(data.error || 'Could not generate a weekly schedule right now.');
      }
      onAddMultiplePlannerBlocks(data.blocks);
    } catch (error) {
      onNotify?.(
        'error',
        error instanceof Error ? error.message : 'Unable to build AI schedule.'
      );
    } finally {
      setAiScheduleBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Exam Prep Hub
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Track exam countdowns, syllabus readiness, weak topics, and distribute your
            remaining preparation hours across chapters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const count = downloadIcsFile({
                exams,
                calendarName: 'StudySprint Exam Countdowns',
                filename: `studysprint-exams-${getLocalDateString()}.ics`,
              });
              if (count > 0) {
                onNotify?.(
                  'success',
                  `Exported ${count} exam reminder${count === 1 ? '' : 's'} (.ics) with 24h alerts.`
                );
              } else {
                onNotify?.(
                  'info',
                  'Schedule at least one exam first to export calendar reminders.'
                );
              }
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export .ics</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddExam((prev) => !prev)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 shrink-0"
          >
            {showAddExam ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showAddExam ? 'Close Form' : 'Add Exam'}</span>
          </button>
        </div>
      </div>

      {/* Add Exam Inline Form */}
      {showAddExam && (
        <form
          onSubmit={handleCreateExam}
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]"
        >
          <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Schedule an Examination
          </h2>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              required
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Exam name (e.g. Midterm, Final)"
              className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:col-span-2"
            />
            <select
              value={examSubject}
              onChange={(e) => setExamSubject(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              <option value="">All Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddExam(false)}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
            >
              Save Exam
            </button>
          </div>
        </form>
      )}

      {/* Exam Selector Strip */}
      {sortedExams.length === 0 ? (
        <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800/90 dark:bg-[#141418]">
          <GraduationCap className="mx-auto h-10 w-10 text-zinc-400" />
          <h2 className="mt-3 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            No exams scheduled yet
          </h2>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Add your upcoming exam above to connect its syllabus chapters, readiness tracking,
            and daily study time allocation.
          </p>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {sortedExams.map((exam) => {
              const daysLeft = daysBetweenLocalDates(todayStr, exam.date);
              const isSelected = activeExam?.id === exam.id;
              const urgencyClass =
                daysLeft < 0
                  ? 'text-zinc-500'
                  : daysLeft <= 7
                    ? 'text-red-600 dark:text-red-400'
                    : daysLeft <= 21
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-teal-600 dark:text-teal-400';

              return (
                <div
                  key={exam.id}
                  className={`group relative rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-orange-500/70 bg-orange-500/5 dark:border-orange-500/60 dark:bg-orange-500/10'
                      : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#141418] dark:hover:border-zinc-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedExamId(exam.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2 pr-6">
                      <p className="truncate font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {exam.name}
                      </p>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {exam.subject || 'All Subjects'}
                      </span>
                      <span className={`font-mono-tabular text-xs font-bold ${urgencyClass}`}>
                        {daysLeft < 0
                          ? 'Passed'
                          : daysLeft === 0
                            ? 'Today'
                            : `${daysLeft}d left`}
                      </span>
                    </div>
                    <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
                      {formatReadableDate(exam.date)}
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-label={`Delete exam ${exam.name}`}
                    onClick={() => onDeleteExam(exam.id)}
                    className="absolute right-2.5 top-2.5 rounded p-1 text-zinc-400 opacity-0 transition-opacity hover:bg-red-500/10 hover:text-red-600 group-hover:opacity-100 focus:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          {activeExam && (
            <>
              {/* Active Exam Readiness Summary */}
              <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
                <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 md:flex-row md:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
                        {activeExam.name}
                      </h2>
                      {activeExam.subject && (
                        <SubjectBadge
                          subject={activeExam.subject}
                          preferences={subjectPreferences}
                        />
                      )}
                    </div>
                    <p className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                      <CalendarClock className="h-3.5 w-3.5 text-orange-500" />
                      <span>
                        {formatReadableDate(activeExam.date)} ·{' '}
                        {activeDaysLeft < 0
                          ? `${Math.abs(activeDaysLeft)} days ago`
                          : activeDaysLeft === 0
                            ? 'Exam is today!'
                            : `${activeDaysLeft} days remaining`}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 font-mono-tabular">
                    <div>
                      <p className="text-[11px] text-zinc-500">Readiness</p>
                      <p className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                        {readinessPercent}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500">Needs Attention</p>
                      <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
                        {chaptersNeedingAttention.length}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-zinc-500">Open Tasks</p>
                      <p className="text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                        {linkedTasks.length}
                      </p>
                    </div>
                    {onStartMockExam && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartMockExam(
                            activeExam,
                            linkedChapters.map((c) => c.title)
                          )
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                      >
                        <GraduationCap className="h-4 w-4" />
                        <span>Start Mock Exam</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Bar & Status Breakdown */}
                <div className="mt-4">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 via-teal-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${readinessPercent}%` }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-mono-tabular text-xs">
                    {CHAPTER_STATUS_OPTIONS.map((opt) => (
                      <span key={opt.value} className={opt.colorClass}>
                        {opt.label}: <strong>{statusCounts[opt.value]}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </section>

              {/* Two-Column Core Workspace: Syllabus Readiness + Time Distributor */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Left 2 Columns: Linked Chapters */}
                <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                    <div>
                      <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                        Syllabus Chapters ({filteredChapters.length})
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Update status right here or launch AI tutoring, quizzes, and flashcards.
                      </p>
                    </div>

                    <select
                      value={statusFilter}
                      onChange={(e) =>
                        setStatusFilter(e.target.value as ChapterStatus | 'all' | 'attention')
                      }
                      className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                    >
                      <option value="all">All Chapters ({linkedChapters.length})</option>
                      <option value="attention">
                        Needs Attention ({chaptersNeedingAttention.length})
                      </option>
                      {CHAPTER_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label} ({statusCounts[opt.value]})
                        </option>
                      ))}
                    </select>
                  </div>

                  {linkedChapters.length === 0 ? (
                    <div className="py-10 text-center">
                      <BookMarked className="mx-auto h-8 w-8 text-zinc-400" />
                      <p className="mt-2.5 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        No syllabus chapters linked yet
                      </p>
                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Add chapters for {activeExam.subject || 'your subjects'} in My Subjects
                        to track readiness and auto-distribute study time.
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('subjects')}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                      >
                        <span>Manage Syllabus</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3 divide-y divide-zinc-200 dark:divide-zinc-800/80">
                      {filteredChapters.map((ch) => (
                        <div
                          key={ch.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => onToggleChapterImportant(ch.id)}
                                aria-label={
                                  ch.important
                                    ? 'Remove important mark'
                                    : 'Mark chapter important'
                                }
                                className={`shrink-0 transition-colors ${
                                  ch.important
                                    ? 'text-amber-500'
                                    : 'text-zinc-300 hover:text-amber-400 dark:text-zinc-600'
                                }`}
                              >
                                <Star
                                  className="h-4 w-4"
                                  fill={ch.important ? 'currentColor' : 'none'}
                                />
                              </button>
                              <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                                {ch.title}
                              </p>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 pl-6 font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
                              <span>{ch.branch || ch.subjectName}</span>
                              <span>·</span>
                              <span>Diff {ch.difficulty}/5</span>
                              <span>·</span>
                              <span>Conf {ch.confidence}/5</span>
                              {ch.topics.length > 0 && (
                                <>
                                  <span>·</span>
                                  <span>
                                    {ch.topics.filter((t) => t.completed).length}/
                                    {ch.topics.length} topics
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                            <select
                              aria-label={`Status for ${ch.title}`}
                              value={ch.status}
                              onChange={(e) =>
                                onUpdateChapterStatus(ch.id, e.target.value as ChapterStatus)
                              }
                              className="rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                            >
                              {CHAPTER_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              title="Ask AI Tutor"
                              onClick={() =>
                                onLaunchAI({
                                  tab: 'tutor',
                                  subject: ch.subjectName,
                                  chapter: ch.title,
                                  prompt: `Teach me "${ch.title}" step by step for my upcoming ${activeExam.name} exam.`,
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-400"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Generate Quiz Questions"
                              onClick={() =>
                                onLaunchAI({
                                  tab: 'quiz',
                                  subject: ch.subjectName,
                                  chapter: ch.title,
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-orange-500/30 bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 dark:text-orange-400"
                            >
                              <Brain className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              title="Generate Flashcards"
                              onClick={() =>
                                onLaunchAI({
                                  tab: 'flashcards',
                                  subject: ch.subjectName,
                                  chapter: ch.title,
                                })
                              }
                              className="flex h-7 w-7 items-center justify-center rounded-md border border-teal-500/30 bg-teal-500/10 text-teal-600 hover:bg-teal-500/20 dark:text-teal-400"
                            >
                              <Layers className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Right Column: Time Distributor + Weak Topics */}
                <div className="space-y-6">
                  <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        <Clock className="h-4 w-4 text-teal-500" />
                        <span>Time Distributor</span>
                      </h3>
                      <span className="font-mono-tabular text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                        {formatMinutesAsDuration(timePlan.totalAvailableMinutes)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Split your remaining {timePlan.effectiveDays}d by chapter priority,
                      difficulty, and confidence.
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                      <label htmlFor="exam-daily-hours" className="text-zinc-600 dark:text-zinc-400">
                        Hours/day for this exam
                      </label>
                      <select
                        id="exam-daily-hours"
                        value={dailyHours}
                        onChange={(e) => setDailyHours(Number(e.target.value))}
                        className="rounded-md border border-zinc-300 bg-zinc-50 px-2 py-1 font-mono-tabular font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                      >
                        <option value={0.5}>0.5h</option>
                        <option value={1}>1h</option>
                        <option value={1.5}>1.5h</option>
                        <option value={2}>2h</option>
                        <option value={3}>3h</option>
                        <option value={4}>4h</option>
                        <option value={5}>5h</option>
                      </select>
                    </div>

                    {timePlan.allocations.length === 0 ? (
                      <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>All linked chapters are fully revised!</span>
                      </div>
                    ) : (
                      <ul className="mt-4 space-y-2.5">
                        {timePlan.allocations.slice(0, 7).map((alloc) => (
                          <li key={alloc.chapter.id} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                                {alloc.chapter.title}
                              </span>
                              <span className="font-mono-tabular shrink-0 text-zinc-600 dark:text-zinc-400">
                                {formatMinutesAsDuration(alloc.allocatedMinutes)}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                              <div
                                className="h-full rounded-full bg-teal-500"
                                style={{ width: `${Math.max(4, alloc.sharePercent)}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {onAddMultiplePlannerBlocks && (
                      <div className="mt-4 flex flex-col gap-2 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
                        {timePlan.allocations.length > 0 && (
                          <button
                            type="button"
                            onClick={handleSendDistributorToPlanner}
                            className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
                          >
                            <CalendarClock className="h-3.5 w-3.5" />
                            <span>Add Plan to Planner</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={aiScheduleBusy || !isOnline}
                          onClick={() => void handleGenerateAISchedule()}
                          className="inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-300"
                        >
                          {aiScheduleBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {aiScheduleBusy ? 'Building Schedule…' : 'AI Smart Schedule'}
                          </span>
                        </button>
                      </div>
                    )}
                  </section>

                  <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
                    <div className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        <AlertTriangle className="h-4 w-4 text-amber-500" />
                        <span>Weak Quiz Topics</span>
                      </h3>
                      <button
                        type="button"
                        onClick={() => onNavigate('quiz')}
                        className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        Practice
                      </button>
                    </div>
                    {linkedWeakTopics.length === 0 ? (
                      <p className="mt-2.5 text-xs text-zinc-500 dark:text-zinc-400">
                        No weak topics flagged for {activeExam.subject || 'this exam'} yet.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {linkedWeakTopics.map((wt) => (
                          <li
                            key={`${wt.subject}-${wt.topic}`}
                            className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200/80 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-[#0E0E12]"
                          >
                            <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                              {wt.topic}
                            </span>
                            <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                              {Math.round(wt.accuracyPercent)}%
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};
