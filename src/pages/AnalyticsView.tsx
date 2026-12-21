import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpDown,
  BarChart3,
  Brain,
  CalendarCheck2,
  Check,
  FileDown,
  GraduationCap,
  Layers,
  Palette,
  Plus,
  Radar as RadarIcon,
  RotateCcw,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  ConfidenceLevel,
  ExamCountdown,
  FlashcardItem,
  PlannedStudyBlock,
  QuizAttemptRecord,
  StudySession,
  SubjectPreferencesMap,
  SyllabusChapter,
} from '../types/study';
import {
  CONFIDENCE_LABELS,
  DashboardAnalytics,
  computeAnalytics,
  computeFivePillarAnalytics,
} from '../utils/analytics';
import { DailyStreakMaintenanceChart } from '../components/DailyStreakMaintenanceChart';
import { MonthlyCalendarHeatmap } from '../components/MonthlyCalendarHeatmap';
import { MultiSubjectFilterBar } from '../components/MultiSubjectFilterBar';
import { PeakFocusHoursChart } from '../components/PeakFocusHoursChart';
import {
  formatHoursClean,
  formatMinutesAsDuration,
  formatReadableDate,
} from '../utils/dateUtils';
import {
  exportWeeklySummaryPdf,
  type PdfAccentTheme,
  type PdfReportCardOptions,
} from '../utils/pdfReport';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectChart } from '../components/SubjectChart';
import { WeeklyActivityCalendar } from '../components/WeeklyActivityCalendar';

interface AnalyticsViewProps {
  analytics: DashboardAnalytics;
  sessions: StudySession[];
  plannerBlocks?: PlannedStudyBlock[];
  flashcards?: FlashcardItem[];
  quizAttempts?: QuizAttemptRecord[];
  exams?: ExamCountdown[];
  chapters?: SyllabusChapter[];
  availableSubjects?: string[];
  selectedSubjectFilters?: string[];
  onToggleSubjectFilter?: (subject: string) => void;
  onClearSubjectFilters?: () => void;
  weeklyGoalHours?: number;
  weeklyGoalCompletionTarget?: number;
  subjectSessionGoals?: Record<string, number>;
  isDark?: boolean;
  subjectPreferences: SubjectPreferencesMap;
  dailyStreakGoalMinutes?: number;
  streakFreezeDates?: string[];
  onOpenNewSession: () => void;
  onOpenNewSessionForDate?: (dateStr: string) => void;
  onExportPdf?: (filename: string) => void;
  onExportReportCardPdf?: (options?: PdfReportCardOptions) => void;
}

const CONFIDENCE_COLORS = [
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#84cc16',
  '#10b981',
];

const PDF_THEME_CHOICES: {
  id: PdfAccentTheme;
  name: string;
  desc: string;
  headerHex: string;
  accentHex: string;
}[] = [
  {
    id: 'indigo',
    name: 'Midnight Indigo',
    desc: 'Deep navy header with indigo & teal accents',
    headerHex: '#0f172a',
    accentHex: '#6366f1',
  },
  {
    id: 'emerald',
    name: 'Emerald Forest',
    desc: 'Deep emerald banner with fresh green tones',
    headerHex: '#064e3b',
    accentHex: '#10b981',
  },
  {
    id: 'orange',
    name: 'Sunset Amber',
    desc: 'Warm dark brown header with amber & orange highlights',
    headerHex: '#431407',
    accentHex: '#f97316',
  },
  {
    id: 'violet',
    name: 'Royal Violet',
    desc: 'Deep plum background with vibrant purple & pink tones',
    headerHex: '#2e1065',
    accentHex: '#8b5cf6',
  },
  {
    id: 'crimson',
    name: 'Crimson Ruby',
    desc: 'Bold crimson header with warm ruby & red accents',
    headerHex: '#4c0519',
    accentHex: '#f43f5e',
  },
  {
    id: 'slate',
    name: 'Monochrome Slate',
    desc: 'Minimal high-contrast graphite & cool slate palette',
    headerHex: '#18181b',
    accentHex: '#64748b',
  },
];

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  analytics,
  sessions,
  plannerBlocks = [],
  flashcards = [],
  quizAttempts = [],
  exams = [],
  chapters = [],
  availableSubjects = [],
  selectedSubjectFilters,
  onToggleSubjectFilter,
  onClearSubjectFilters,
  weeklyGoalHours,
  weeklyGoalCompletionTarget,
  subjectSessionGoals = {},
  isDark = true,
  subjectPreferences,
  dailyStreakGoalMinutes = 15,
  streakFreezeDates = [],
  onOpenNewSession,
  onOpenNewSessionForDate,
  onExportPdf,
  onExportReportCardPdf,
}) => {
  const [subjectScope, setSubjectScope] = useState<'7d' | 'all'>('7d');
  const [localSubjectFilters, setLocalSubjectFilters] = useState<string[]>([]);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [sortField, setSortField] = useState<
    | 'subject'
    | 'sessionsCount'
    | 'totalMinutes'
    | 'averageConfidence'
    | 'lastStudiedDate'
  >('totalMinutes');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [customPdfModalOpen, setCustomPdfModalOpen] = useState(false);
  const [pdfTheme, setPdfTheme] = useState<PdfAccentTheme>('indigo');
  const [pdfIncludeKpi, setPdfIncludeKpi] = useState(true);
  const [pdfIncludeSubjects, setPdfIncludeSubjects] = useState(true);
  const [pdfIncludeHistory, setPdfIncludeHistory] = useState(true);
  const [pdfIncludeCoach, setPdfIncludeCoach] = useState(true);
  const [pdfStudentName, setPdfStudentName] = useState('');
  const [pdfCustomSubtitle, setPdfCustomSubtitle] = useState('');

  const { filterSubjects, subjectCounts } = useMemo(() => {
    const counts: Record<string, number> = {};
    const canonicalByLower = new Map<string, string>();

    const register = (raw: string | undefined | null) => {
      const trimmed = raw?.trim();
      if (!trimmed || trimmed.toLowerCase() === 'all') return;
      const lower = trimmed.toLowerCase();
      if (!canonicalByLower.has(lower)) {
        canonicalByLower.set(lower, trimmed);
      }
    };

    for (const s of sessions) {
      register(s.subject);
      const canonical =
        canonicalByLower.get(s.subject.trim().toLowerCase()) ?? s.subject;
      counts[canonical] = (counts[canonical] ?? 0) + 1;
    }
    for (const b of plannerBlocks) {
      if (b.blockType !== 'break') register(b.subject);
    }
    for (const c of flashcards) register(c.subject);
    for (const q of quizAttempts) {
      register(q.subjectFilter);
      for (const r of q.questionResults) register(r.subject);
    }
    for (const e of exams) register(e.subject);
    for (const ch of chapters) register(ch.subjectName);
    for (const s of availableSubjects) register(s);

    const list = Array.from(canonicalByLower.values()).sort((a, b) =>
      a.localeCompare(b)
    );
    return { filterSubjects: list, subjectCounts: counts };
  }, [
    sessions,
    plannerBlocks,
    flashcards,
    quizAttempts,
    exams,
    chapters,
    availableSubjects,
  ]);

  const rawSubjectFilters = selectedSubjectFilters ?? localSubjectFilters;

  const activeSubjectFilters = useMemo(() => {
    if (filterSubjects.length === 0) return [];
    const allowedMap = new Map(
      filterSubjects.map((s) => [s.trim().toLowerCase(), s])
    );
    return rawSubjectFilters
      .map((s) => allowedMap.get(s.trim().toLowerCase()))
      .filter((s): s is string => Boolean(s));
  }, [rawSubjectFilters, filterSubjects]);

  const activeSubjectSet = useMemo(
    () => new Set(activeSubjectFilters.map((s) => s.trim().toLowerCase())),
    [activeSubjectFilters]
  );

  const isSubjectSelected = (subject: string) =>
    activeSubjectSet.has(subject.trim().toLowerCase());

  const toggleSubjectFilter = (subject: string) => {
    if (onToggleSubjectFilter) {
      onToggleSubjectFilter(subject);
      return;
    }
    const targetLower = subject.trim().toLowerCase();
    setLocalSubjectFilters((prev) => {
      const exists = prev.some((s) => s.trim().toLowerCase() === targetLower);
      if (exists) {
        return prev.filter((s) => s.trim().toLowerCase() !== targetLower);
      }
      return [...prev, subject];
    });
  };

  const clearSubjectFilters = () => {
    if (onClearSubjectFilters) {
      onClearSubjectFilters();
      return;
    }
    setLocalSubjectFilters([]);
  };

  const isFilteredBySubject = activeSubjectSet.size > 0;

  const filteredSessions = useMemo(
    () =>
      isFilteredBySubject
        ? sessions.filter((s) =>
            activeSubjectSet.has(s.subject.trim().toLowerCase())
          )
        : sessions,
    [sessions, isFilteredBySubject, activeSubjectSet]
  );

  const filteredPlannerBlocks = useMemo(
    () =>
      isFilteredBySubject
        ? plannerBlocks.filter(
            (b) =>
              b.blockType !== 'break' &&
              activeSubjectSet.has(b.subject.trim().toLowerCase())
          )
        : plannerBlocks,
    [plannerBlocks, isFilteredBySubject, activeSubjectSet]
  );

  const filteredFlashcards = useMemo(
    () =>
      isFilteredBySubject
        ? flashcards.filter((c) =>
            activeSubjectSet.has(c.subject.trim().toLowerCase())
          )
        : flashcards,
    [flashcards, isFilteredBySubject, activeSubjectSet]
  );

  const filteredQuizAttempts = useMemo(
    () =>
      isFilteredBySubject
        ? quizAttempts.filter(
            (q) =>
              activeSubjectSet.has(q.subjectFilter.trim().toLowerCase()) ||
              q.questionResults.some((r) =>
                activeSubjectSet.has(r.subject.trim().toLowerCase())
              )
          )
        : quizAttempts,
    [quizAttempts, isFilteredBySubject, activeSubjectSet]
  );

  const filteredExams = useMemo(
    () =>
      isFilteredBySubject
        ? exams.filter((e) =>
            activeSubjectSet.has(e.subject.trim().toLowerCase())
          )
        : exams,
    [exams, isFilteredBySubject, activeSubjectSet]
  );

  const filteredChapters = useMemo(
    () =>
      isFilteredBySubject
        ? chapters.filter((c) =>
            activeSubjectSet.has(c.subjectName.trim().toLowerCase())
          )
        : chapters,
    [chapters, isFilteredBySubject, activeSubjectSet]
  );

  const effectiveAnalytics = useMemo(() => {
    if (!isFilteredBySubject) return analytics;
    return computeAnalytics(
      filteredSessions,
      weeklyGoalHours ?? analytics.weeklyGoalHours,
      new Date(),
      weeklyGoalCompletionTarget ?? analytics.weeklyGoalCompletionTarget,
      subjectSessionGoals,
      dailyStreakGoalMinutes,
      streakFreezeDates
    );
  }, [
    isFilteredBySubject,
    analytics,
    filteredSessions,
    weeklyGoalHours,
    weeklyGoalCompletionTarget,
    subjectSessionGoals,
    dailyStreakGoalMinutes,
    streakFreezeDates,
  ]);

  const atLeastOneSectionSelected =
    pdfIncludeKpi || pdfIncludeSubjects || pdfIncludeHistory || pdfIncludeCoach;

  const handleExportCustomPdf = () => {
    if (!onExportReportCardPdf) return;
    onExportReportCardPdf({
      theme: pdfTheme,
      studentName: pdfStudentName.trim() || undefined,
      subtitle: pdfCustomSubtitle.trim() || undefined,
      includeKpiCards: pdfIncludeKpi,
      includeSubjectTable: pdfIncludeSubjects,
      includeSessionHistory: pdfIncludeHistory,
      includeCoachAdvice: pdfIncludeCoach,
    });
    setCustomPdfModalOpen(false);
  };

  const handleExportWeeklyPdf = () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const filename = exportWeeklySummaryPdf(
        effectiveAnalytics,
        filteredSessions
      );
      onExportPdf?.(filename);
    } finally {
      window.setTimeout(() => setIsExportingPdf(false), 400);
    }
  };

  const handleSort = (
    field:
      | 'subject'
      | 'sessionsCount'
      | 'totalMinutes'
      | 'averageConfidence'
      | 'lastStudiedDate'
  ) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'subject' ? 'asc' : 'desc');
    }
  };

  const sortedSubjectPerformance = [
    ...effectiveAnalytics.subjectStatsAllTime,
  ].sort((a, b) => {
    const mult = sortDir === 'asc' ? 1 : -1;
    if (sortField === 'subject') {
      return a.subject.localeCompare(b.subject) * mult;
    }
    if (sortField === 'lastStudiedDate') {
      return a.lastStudiedDate.localeCompare(b.lastStudiedDate) * mult;
    }
    return (a[sortField] - b[sortField]) * mult;
  });

  const activeSubjectData =
    subjectScope === '7d'
      ? effectiveAnalytics.subjectStatsLast7Days
      : effectiveAnalytics.subjectStatsAllTime;

  const radarConfidenceData = effectiveAnalytics.subjectStatsAllTime.map(
    (st) => ({
      subject:
        st.subject.length > 11 ? `${st.subject.slice(0, 10)}…` : st.subject,
      fullSubject: st.subject,
      confidence: st.averageConfidence,
      sessionsCount: st.sessionsCount,
    })
  );

  const cappedProgress = Math.min(100, effectiveAnalytics.goalCompletionPercent);

  const gridStroke = isDark ? '#27272a' : '#e4e4e7';
  const polarStroke = isDark ? '#3f3f46' : '#d4d4d8';
  const tickColor = isDark ? '#a1a1aa' : '#52525b';
  const tooltipStyle = {
    backgroundColor: isDark ? '#18181b' : '#ffffff',
    borderColor: isDark ? '#3f3f46' : '#e4e4e7',
    borderRadius: '8px',
    fontSize: '12px',
    color: isDark ? '#f4f4f5' : '#18181b',
  };

  const fivePillars = useMemo(
    () =>
      computeFivePillarAnalytics({
        analytics: effectiveAnalytics,
        plannerBlocks: filteredPlannerBlocks,
        flashcards: filteredFlashcards,
        quizAttempts: filteredQuizAttempts,
        exams: filteredExams,
        chapters: filteredChapters,
      }),
    [
      effectiveAnalytics,
      filteredPlannerBlocks,
      filteredFlashcards,
      filteredQuizAttempts,
      filteredExams,
      filteredChapters,
    ]
  );

  const hasAnyAnalyticsData =
    sessions.length > 0 ||
    plannerBlocks.length > 0 ||
    flashcards.length > 0 ||
    quizAttempts.length > 0 ||
    exams.length > 0;

  const hasFilteredAnalyticsData =
    filteredSessions.length > 0 ||
    filteredPlannerBlocks.length > 0 ||
    filteredFlashcards.length > 0 ||
    filteredQuizAttempts.length > 0 ||
    filteredExams.length > 0;

  if (!hasAnyAnalyticsData) {
    return (
      <div className="space-y-6">
        <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800/80">
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Five-pillar study intelligence: time &amp; momentum, confidence &amp; mastery,
            planner adherence, flashcard retention, and exam readiness.
          </p>
        </div>

        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#141418]">
          <BarChart3 className="mx-auto h-10 w-10 text-zinc-400 dark:text-zinc-600" />
          <h2 className="mt-4 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            No study data available yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            Log your first study session, build planner blocks, or take a quiz
            to unlock all five analytics pillars.
          </p>
          <button
            type="button"
            onClick={onOpenNewSession}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <Plus className="h-4 w-4" />
            <span>Log First Session</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Analytics
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Five-pillar telemetry across logged study time, confidence mastery,
            planner adherence, spaced repetition, and quiz/exam readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            disabled={isExportingPdf}
            onClick={handleExportWeeklyPdf}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-gradient-to-r from-indigo-600 via-teal-600 to-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition-opacity hover:opacity-95 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 shrink-0" />
            <span>{isExportingPdf ? 'Exporting PDF…' : 'Export Weekly PDF'}</span>
          </button>

          {onExportReportCardPdf && (
            <div className="inline-flex items-center rounded-lg border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-[#141418] shadow-xs">
              <button
                type="button"
                onClick={() => onExportReportCardPdf()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-l-lg px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                title="Quick export standard PDF Report Card"
              >
                <FileDown className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span>Report Card PDF</span>
              </button>
              <div className="h-5 w-px bg-zinc-200 dark:bg-zinc-700" />
              <button
                type="button"
                onClick={() => setCustomPdfModalOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-r-lg px-2.5 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white whitespace-nowrap"
                title="Customize accent colors and selectable study metrics"
              >
                <Palette className="h-3.5 w-3.5 text-indigo-500" />
                <span>Customize</span>
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#141418]">
            <button
              type="button"
              onClick={() => setSubjectScope('7d')}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subjectScope === '7d'
                  ? 'bg-orange-600 text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => setSubjectScope('all')}
              className={`min-h-[34px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subjectScope === 'all'
                  ? 'bg-orange-600 text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              All Time
            </button>
          </div>
        </div>
      </div>

      {/* Quick Multi-Subject Filter Toggle Bar */}
      <MultiSubjectFilterBar
        subjects={filterSubjects}
        selectedSubjects={activeSubjectFilters}
        subjectPreferences={subjectPreferences}
        onToggleSubject={toggleSubjectFilter}
        onClearAll={clearSubjectFilters}
        subjectCounts={subjectCounts}
        totalCount={sessions.length}
        countLabel="sessions logged"
        title="Multi-Subject Analytics Filter"
        description="Toggle multiple subjects simultaneously to isolate KPIs, focus hours, confidence charts, and pillar breakdowns."
        ariaLabel="Multi-subject analytics filter toggle bar"
      />

      {!hasFilteredAnalyticsData ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#141418]">
          <BarChart3 className="mx-auto h-9 w-9 text-zinc-400 dark:text-zinc-600" />
          <h2 className="mt-3 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
            No study activity recorded for the selected subjects
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-zinc-600 dark:text-zinc-400">
            {activeSubjectFilters.join(', ')} — try adding more subjects or
            resetting to view all subjects.
          </p>
          <button
            type="button"
            onClick={clearSubjectFilters}
            className="mt-4 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Show All Subjects</span>
          </button>
        </div>
      ) : (
        <>
          {/* Five Analytics Pillars Overview Bar */}
          <section
            aria-label="Five Analytics Pillars Overview"
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
          >
            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-600 dark:text-orange-400">
                Pillar 1 · Momentum
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {formatHoursClean(effectiveAnalytics.totalHoursLast7Days)}h / {formatHoursClean(effectiveAnalytics.weeklyGoalHours)}h
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                {effectiveAnalytics.studyStreakDays}d streak · {effectiveAnalytics.activeDaysLast7Days}/7 days
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                Pillar 2 · Mastery
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {effectiveAnalytics.averageConfidenceAllTime !== null
                  ? `${effectiveAnalytics.averageConfidenceAllTime.toFixed(1)} / 5`
                  : '—'}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                {effectiveAnalytics.subjectStatsAllTime.length} subjects tracked
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-600 dark:text-teal-400">
                Pillar 3 · Adherence
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {fivePillars.adherence.adherencePercent !== null
                  ? `${fivePillars.adherence.adherencePercent}%`
                  : '—'}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                {fivePillars.adherence.completedCount}/{fivePillars.adherence.totalBlocks} blocks done (7d)
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                Pillar 4 · Retention
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {fivePillars.flashcardRetention.retentionPercent !== null
                  ? `${fivePillars.flashcardRetention.retentionPercent}%`
                  : '—'}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                {fivePillars.flashcardRetention.masteredCards} mastered · {fivePillars.flashcardRetention.dueCards} due
              </p>
            </div>

            <div className="col-span-2 rounded-xl border border-zinc-200 bg-white p-3.5 sm:col-span-1 dark:border-zinc-800/90 dark:bg-[#141418]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                Pillar 5 · Exam &amp; Quiz
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {fivePillars.examAndQuiz.averageAccuracy !== null
                  ? `${fivePillars.examAndQuiz.averageAccuracy}% avg`
                  : '—'}
              </p>
              <p className="mt-0.5 font-mono-tabular text-[11px] text-zinc-500">
                {fivePillars.examAndQuiz.totalAttempts} quizzes · {fivePillars.examAndQuiz.upcomingExams.length} upcoming
              </p>
            </div>
          </section>

      {/* 1. Study-Session History Summary Cards (Pillar 1) */}
      <section
        aria-label="Study Session History Summary"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <div
          data-box-detail="analytics-total-time"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
        >
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Total Logged Time
          </p>
          <p className="mt-2 font-mono-tabular text-xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            {formatHoursClean(effectiveAnalytics.totalHoursAllTime)} hrs
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-zinc-500">
            {formatMinutesAsDuration(effectiveAnalytics.totalMinutesAllTime)} all time
          </p>
        </div>

        <div
          data-box-detail="analytics-total-sessions"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
        >
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Total Sessions
          </p>
          <p className="mt-2 font-mono-tabular text-xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            {filteredSessions.length}
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-zinc-500">
            {effectiveAnalytics.sessionsCountLast7Days} in last 7 days
          </p>
        </div>

        <div
          data-box-detail="analytics-avg-length"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
        >
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Avg Session Length
          </p>
          <p className="mt-2 font-mono-tabular text-xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            {effectiveAnalytics.averageSessionMinutesAllTime}m
          </p>
          <p className="mt-1 text-xs text-zinc-500">Per recorded session</p>
        </div>

        <div
          data-box-detail="analytics-subjects-covered"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
        >
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Subjects Covered
          </p>
          <p className="mt-2 font-mono-tabular text-xl font-bold text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            {effectiveAnalytics.subjectStatsAllTime.length}
          </p>
          <p className="mt-1 font-mono-tabular text-xs text-zinc-500">
            {effectiveAnalytics.activeDaysLast7Days}/7 active days this week
          </p>
        </div>
      </section>

      {/* 2. Study Time by Subject & Daily Study Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SubjectChart
          data={activeSubjectData}
          subjectPreferences={subjectPreferences}
          isDark={isDark}
          title={
            subjectScope === '7d'
              ? 'Study Time by Subject (Last 7 Days)'
              : 'Study Time by Subject (All Time)'
          }
          subtitle="Total minutes studied across each subject"
          onEmptyAction={onOpenNewSession}
          height={280}
        />

        {/* Daily Study Activity Last 7 Days */}
        <div
          data-box-detail="analytics-daily-activity"
          className="flex flex-col ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Daily Study Activity (Last 7 Days)
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Minutes studied per calendar day including today
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
              {effectiveAnalytics.activeDaysLast7Days}/7 days
            </span>
          </div>

          <div className="min-w-0 flex-1" style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={effectiveAnalytics.dailyActivityLast7Days}
                margin={{ top: 8, right: 12, left: -12, bottom: 16 }}
              >
                <defs>
                  <linearGradient
                    id="studyActivityGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `${v}m`}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullLabel ?? ''
                  }
                  formatter={(value: unknown, _name: unknown, item: { payload?: { sessions?: number } }) => {
                    const mins = Number(value ?? 0);
                    const count = item?.payload?.sessions ?? 0;
                    return [
                      `${formatMinutesAsDuration(mins)} (${count} ${count === 1 ? 'session' : 'sessions'})`,
                      'Studied',
                    ];
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="minutes"
                  stroke="#f97316"
                  strokeWidth={2}
                  fill="url(#studyActivityGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 2b. Dedicated Peak Focus Hours Deep-Dive */}
      <PeakFocusHoursChart
        sessions={filteredSessions}
        subjectPreferences={subjectPreferences}
        isDark={isDark}
      />

      {/* 3. Dedicated Subject Confidence Radar Chart & Confidence Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Subject Confidence Radar Chart */}
        <section
          aria-labelledby="confidence-radar-heading"
          data-box-detail="analytics-confidence-radar"
          className="flex flex-col ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <RadarIcon className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                <h2
                  id="confidence-radar-heading"
                  className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Subject Confidence Radar
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Average confidence rating (1–5) compared across all studied
                subjects
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
              {radarConfidenceData.length}{' '}
              {radarConfidenceData.length === 1 ? 'subject' : 'subjects'}
            </span>
          </div>

          {radarConfidenceData.length < 3 ? (
            <div className="flex flex-1 flex-col justify-between rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-[#0F0F13]">
              <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Record sessions across at least{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-200">
                  3 subjects
                </span>{' '}
                to render a multi-axis radar polygon. Current recorded
                averages:
              </p>
              <div className="mt-4 space-y-2">
                {effectiveAnalytics.subjectStatsAllTime.map((st) => (
                  <div
                    key={st.subject}
                    className="flex items-center justify-between rounded-md border border-zinc-200 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-[#141418]"
                  >
                    <SubjectBadge
                      subject={st.subject}
                      preferences={subjectPreferences}
                      size="sm"
                      active={isSubjectSelected(st.subject)}
                      onClick={() => toggleSubjectFilter(st.subject)}
                    />
                    <span className="font-mono-tabular font-semibold text-orange-600 dark:text-orange-400">
                      {st.averageConfidence.toFixed(1)} / 5
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex-1" style={{ height: 290 }}>
              <ResponsiveContainer width="100%" height={290}>
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="64%"
                  data={radarConfidenceData}
                >
                  <PolarGrid stroke={polarStroke} />
                  <PolarAngleAxis
                    dataKey="subject"
                    tick={{ fill: tickColor, fontSize: 10 }}
                  />
                  <PolarRadiusAxis
                    angle={90}
                    domain={[0, 5]}
                    tickCount={6}
                    tick={{ fill: tickColor, fontSize: 10 }}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(
                      value: unknown,
                      _name: unknown,
                      item: {
                        payload?: { fullSubject?: string; sessionsCount?: number };
                      }
                    ) => {
                      const avg = Number(value ?? 0).toFixed(2);
                      const subj = item?.payload?.fullSubject ?? '';
                      const count = item?.payload?.sessionsCount ?? 0;
                      return [
                        `${avg} / 5 (${count} ${count === 1 ? 'session' : 'sessions'})`,
                        subj,
                      ];
                    }}
                  />
                  <Radar
                    name="Avg Confidence"
                    dataKey="confidence"
                    stroke="#f97316"
                    strokeWidth={2.25}
                    fill="#f97316"
                    fillOpacity={isDark ? 0.34 : 0.24}
                  />
                </RadarChart>
              </ResponsiveContainer>
              {effectiveAnalytics.subjectStatsAllTime.length > 0 && (() => {
                const byConf = [...effectiveAnalytics.subjectStatsAllTime].sort((a, b) => {
                  if (b.averageConfidence !== a.averageConfidence) {
                    return b.averageConfidence - a.averageConfidence;
                  }
                  if (b.totalMinutes !== a.totalMinutes) {
                    return b.totalMinutes - a.totalMinutes;
                  }
                  return a.subject.localeCompare(b.subject);
                });
                const strongest = byConf[0];
                const weakest = effectiveAnalytics.weakestSubject ?? byConf[byConf.length - 1];
                return (
                  <p className="mt-2 border-t border-zinc-200 pt-2.5 text-center font-mono-tabular text-xs text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
                    <span>
                      Highest: {strongest.subject} (
                      {strongest.averageConfidence.toFixed(1)}/5)
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      Lowest: {weakest.subject} (
                      {weakest.averageConfidence.toFixed(1)}/5)
                    </span>
                  </p>
                );
              })()}
            </div>
          )}
        </section>

        {/* Confidence Distribution */}
        <div
          data-box-detail="analytics-confidence-dist"
          className="flex flex-col ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Confidence Distribution
            </h3>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Number of study sessions at each confidence rating (1–5)
            </p>
          </div>

          <div className="min-w-0 flex-1" style={{ height: 290 }}>
            <ResponsiveContainer width="100%" height={290}>
              <BarChart
                data={effectiveAnalytics.confidenceDistribution}
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={gridStroke}
                  vertical={false}
                />
                <XAxis
                  dataKey="rating"
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: tickColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{
                    fill: isDark
                      ? 'rgba(255,255,255,0.03)'
                      : 'rgba(0,0,0,0.04)',
                  }}
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, _name: unknown, item: { payload?: { label?: string } }) => [
                    `${Number(value ?? 0)} sessions`,
                    `Rating (${item?.payload?.label ?? ''})`,
                  ]}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {effectiveAnalytics.confidenceDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.rating}
                      fill={CONFIDENCE_COLORS[idx % CONFIDENCE_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. Weekly Target Progress & Consistency Calendar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div
          data-box-detail="analytics-weekly-target"
          className="flex flex-col justify-between ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Weekly Target Progress
            </h3>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              {formatHoursClean(effectiveAnalytics.totalHoursLast7Days)} of{' '}
              {formatHoursClean(effectiveAnalytics.weeklyGoalHours)} hours completed in
              the last 7 days
            </p>

            <div className="mt-4">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
                <span className="text-zinc-800 dark:text-zinc-300">
                  {effectiveAnalytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%
                  complete
                </span>
                <span className="text-zinc-600 dark:text-zinc-400">
                  {formatHoursClean(effectiveAnalytics.remainingGoalHours)} hrs remaining
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className={`h-full rounded-full ${
                    effectiveAnalytics.goalAchieved ? 'bg-emerald-500' : 'bg-orange-500'
                  }`}
                  style={{ width: `${cappedProgress}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="mb-2.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Weekly Summary
            </h4>
            <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-zinc-50 px-4 text-xs dark:divide-zinc-800/70 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Active Study Days (7d)
                </span>
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                  {effectiveAnalytics.activeDaysLast7Days} / 7 days
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Current / Longest Streak
                </span>
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                  {effectiveAnalytics.studyStreakDays}d /{' '}
                  {effectiveAnalytics.longestStudyStreakDays}d
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-zinc-600 dark:text-zinc-400">
                  7-Day Avg Confidence
                </span>
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                  {effectiveAnalytics.averageConfidenceLast7Days !== null
                    ? `${effectiveAnalytics.averageConfidenceLast7Days.toFixed(1)} / 5`
                    : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div
          data-box-detail="analytics-activity-calendar"
          className="flex flex-col justify-between ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              7-Day Study Activity Calendar
            </h3>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Highlights days with recorded study sessions over the past week
            </p>
          </div>
          <div className="mt-5">
            <WeeklyActivityCalendar days={effectiveAnalytics.dailyActivityLast7Days} />
          </div>
        </div>
      </div>

      {/* 4b. Dedicated Daily Streak Maintenance Chart (Last 30 Days) */}
      <DailyStreakMaintenanceChart
        days={effectiveAnalytics.dailyActivityLast30Days}
        dailyStreakGoalMinutes={dailyStreakGoalMinutes}
        streakFreezeDates={streakFreezeDates}
        currentStreakDays={effectiveAnalytics.studyStreakDays}
        longestStreakDays={effectiveAnalytics.longestStudyStreakDays}
        isDark={isDark}
        onOpenNewSessionForDate={onOpenNewSessionForDate}
      />

      {/* 4c. Monthly Calendar Heatmap & Streak History */}
      <MonthlyCalendarHeatmap
        sessions={filteredSessions}
        dailyStreakGoalMinutes={dailyStreakGoalMinutes}
        streakFreezeDates={streakFreezeDates}
        currentStreakDays={effectiveAnalytics.studyStreakDays}
        longestStreakDays={effectiveAnalytics.longestStudyStreakDays}
        onOpenNewSessionForDate={onOpenNewSessionForDate}
      />

      {/* 5. Detailed Subject Performance Breakdown Table */}
      <section
        aria-labelledby="subject-performance-heading"
        data-box-detail="analytics-subject-table"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2
              id="subject-performance-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Subject Performance Breakdown
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Complete overview of average confidence, total study time, and
              session count for every recorded subject. Click column headers to
              sort.
            </p>
          </div>
          <span className="font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
            {sortedSubjectPerformance.length}{' '}
            {sortedSubjectPerformance.length === 1 ? 'subject' : 'subjects'}
          </span>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800/80 md:block">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#101014] dark:text-zinc-400">
                  <th className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => handleSort('subject')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:hover:text-zinc-100"
                    >
                      <span>Subject</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('sessionsCount')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:hover:text-zinc-100"
                    >
                      <span>Sessions</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('totalMinutes')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:hover:text-zinc-100"
                    >
                      <span>Total Time</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">Share</th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('averageConfidence')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:hover:text-zinc-100"
                    >
                      <span>Avg Confidence</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleSort('lastStudiedDate')}
                      className="inline-flex items-center gap-1 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:hover:text-zinc-100"
                    >
                      <span>Last Studied</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800/60">
                {sortedSubjectPerformance.map((st) => {
                  const sharePct =
                    effectiveAnalytics.totalMinutesAllTime > 0
                      ? Math.round(
                          (st.totalMinutes / effectiveAnalytics.totalMinutesAllTime) * 100
                        )
                      : 0;
                  const roundedConfLevel = Math.min(
                    5,
                    Math.max(1, Math.round(st.averageConfidence))
                  ) as ConfidenceLevel;
                  const recencyText =
                    st.daysSinceLastStudied === 0
                      ? 'Today'
                      : st.daysSinceLastStudied === 1
                        ? '1d ago'
                        : `${st.daysSinceLastStudied}d ago`;

                  return (
                    <tr
                      key={st.subject}
                      className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                    >
                      <td className="px-4 py-3">
                        <SubjectBadge
                          subject={st.subject}
                          preferences={subjectPreferences}
                          size="sm"
                          active={isSubjectSelected(st.subject)}
                          onClick={() => toggleSubjectFilter(st.subject)}
                          title={
                            isSubjectSelected(st.subject)
                              ? `Remove ${st.subject} from multi-subject filter`
                              : `Filter Analytics by ${st.subject}`
                          }
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-zinc-800 dark:text-zinc-200">
                        {st.sessionsCount}
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-zinc-800 dark:text-zinc-200 whitespace-nowrap">
                        <span>{formatMinutesAsDuration(st.totalMinutes)}</span>
                        <span className="ml-1.5 text-xs text-zinc-500">
                          ({formatHoursClean(st.totalHours)}h)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                        {sharePct}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                        <span
                          className={
                            st.averageConfidence < 2.5
                              ? 'font-semibold text-red-600 dark:text-red-400'
                              : st.averageConfidence < 3.5
                                ? 'font-semibold text-orange-600 dark:text-orange-300'
                                : 'font-semibold text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {st.averageConfidence.toFixed(1)}/5
                        </span>
                        <span className="ml-1.5 text-xs text-zinc-500">
                          {CONFIDENCE_LABELS[roundedConfLevel]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                        <span>{formatReadableDate(st.lastStudiedDate)}</span>
                        <span
                          className={`ml-1.5 ${
                            st.daysSinceLastStudied >= 3
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-500'
                          }`}
                        >
                          · {recencyText}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-zinc-200 bg-zinc-50 text-xs font-semibold text-zinc-700 dark:border-zinc-800 dark:bg-[#101014] dark:text-zinc-300">
                  <td className="px-4 py-3">
                    {isFilteredBySubject
                      ? `Selected Subjects (${effectiveAnalytics.subjectStatsAllTime.length})`
                      : 'All Subjects Total'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    {effectiveAnalytics.subjectStatsAllTime.reduce(
                      (sum, st) => sum + st.sessionsCount,
                      0
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                    {formatMinutesAsDuration(effectiveAnalytics.totalMinutesAllTime)} (
                    {formatHoursClean(effectiveAnalytics.totalHoursAllTime)}h)
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular">100%</td>
                  <td className="px-4 py-3 text-right font-mono-tabular">
                    {effectiveAnalytics.averageConfidenceAllTime !== null
                      ? `${effectiveAnalytics.averageConfidenceAllTime.toFixed(1)}/5`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-zinc-500">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Mobile Cards */}
        <div className="space-y-3 md:hidden">
          {sortedSubjectPerformance.map((st) => {
            const sharePct =
              effectiveAnalytics.totalMinutesAllTime > 0
                ? Math.round(
                    (st.totalMinutes / effectiveAnalytics.totalMinutesAllTime) * 100
                  )
                : 0;
            const recencyText =
              st.daysSinceLastStudied === 0
                ? 'Today'
                : st.daysSinceLastStudied === 1
                  ? '1d ago'
                  : `${st.daysSinceLastStudied}d ago`;

            return (
              <div
                key={st.subject}
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13]"
              >
                <div className="flex items-center justify-between gap-2">
                  <SubjectBadge
                    subject={st.subject}
                    preferences={subjectPreferences}
                    size="sm"
                    active={isSubjectSelected(st.subject)}
                    onClick={() => toggleSubjectFilter(st.subject)}
                  />
                  <span className="font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                    {sharePct}% of total
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800/70">
                  <div>
                    <p className="text-zinc-500">Sessions</p>
                    <p className="mt-0.5 font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                      {st.sessionsCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Total Time</p>
                    <p className="mt-0.5 font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                      {formatMinutesAsDuration(st.totalMinutes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-500">Avg Conf.</p>
                    <p
                      className={`mt-0.5 font-mono-tabular font-semibold ${
                        st.averageConfidence < 2.5
                          ? 'text-red-600 dark:text-red-400'
                          : st.averageConfidence < 3.5
                            ? 'text-orange-600 dark:text-orange-300'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {st.averageConfidence.toFixed(1)}/5
                    </p>
                  </div>
                </div>

                <p className="mt-2 font-mono-tabular text-[11px] text-zinc-500">
                  Last studied: {formatReadableDate(st.lastStudiedDate)} ·{' '}
                  <span
                    className={
                      st.daysSinceLastStudied >= 3
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-zinc-500'
                    }
                  >
                    {recencyText}
                  </span>
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pillar 3 & Pillar 4: Planner Schedule Adherence & Flashcard SM-2 Retention */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pillar 3: Planner Schedule Adherence */}
        <section
          aria-labelledby="pillar-adherence-heading"
          className="flex flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <CalendarCheck2 className="h-4 w-4 text-teal-500" />
                <h2
                  id="pillar-adherence-heading"
                  className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Pillar 3 · Planner Schedule Adherence
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Weekly planned study minutes vs actual logged sessions (last 7 days)
              </p>
            </div>
            <span className="rounded-md border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 font-mono-tabular text-xs font-semibold text-teal-700 dark:text-teal-300">
              {fivePillars.adherence.adherencePercent !== null
                ? `${fivePillars.adherence.adherencePercent}% done`
                : 'No blocks'}
            </span>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2.5">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
              <p className="text-[11px] text-zinc-500">Study Blocks</p>
              <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
                {fivePillars.adherence.completedCount}/{fivePillars.adherence.totalBlocks}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
              <p className="text-[11px] text-zinc-500">Planned / Wk</p>
              <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
                {formatMinutesAsDuration(fivePillars.adherence.plannedMinutesTotal)}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
              <p className="text-[11px] text-zinc-500">Actual (7d)</p>
              <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
                {formatMinutesAsDuration(effectiveAnalytics.totalMinutesLast7Days)}
              </p>
            </div>
          </div>

          {fivePillars.adherence.subjectComparisons.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0F0F13] dark:text-zinc-400">
              Add weekly blocks in Study Planner or log study sessions to compare planned vs actual subject focus.
            </div>
          ) : (
            <div className="min-w-0 flex-1" style={{ height: 240 }}>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={fivePillars.adherence.subjectComparisons.map((item) => ({
                    ...item,
                    shortSubject:
                      item.subject.length > 10
                        ? `${item.subject.slice(0, 9)}…`
                        : item.subject,
                  }))}
                  margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                  <XAxis
                    dataKey="shortSubject"
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: tickColor, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v: number) => `${v}m`}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown, name: unknown) => [
                      formatMinutesAsDuration(Number(value ?? 0)),
                      name === 'plannedMinutes' ? 'Planned' : 'Actual (7d)',
                    ]}
                  />
                  <Bar
                    dataKey="plannedMinutes"
                    name="plannedMinutes"
                    fill="#6366f1"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="actualMinutes"
                    name="actualMinutes"
                    fill="#14b8a6"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Pillar 4: Flashcard SM-2 Retention */}
        <section
          aria-labelledby="pillar-retention-heading"
          className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div>
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-500" />
                  <h2
                    id="pillar-retention-heading"
                    className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    Pillar 4 · Flashcard SM-2 Retention
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  Spaced repetition maturity, ease stability, and pending reviews
                </p>
              </div>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono-tabular text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {fivePillars.flashcardRetention.retentionPercent !== null
                  ? `${fivePillars.flashcardRetention.retentionPercent}% retained`
                  : 'No reviews yet'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
                <p className="text-[11px] text-zinc-500">Total Cards</p>
                <p className="mt-0.5 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {fivePillars.flashcardRetention.totalCards}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
                <p className="text-[11px] text-zinc-500">Due Today</p>
                <p className="mt-0.5 font-mono-tabular text-lg font-bold text-amber-600 dark:text-amber-400">
                  {fivePillars.flashcardRetention.dueCards}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
                <p className="text-[11px] text-zinc-500">Mastered</p>
                <p className="mt-0.5 font-mono-tabular text-lg font-bold text-emerald-600 dark:text-emerald-400">
                  {fivePillars.flashcardRetention.masteredCards}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0F0F13]">
                <p className="text-[11px] text-zinc-500">Avg Ease</p>
                <p className="mt-0.5 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100">
                  {fivePillars.flashcardRetention.averageEaseFactor !== null
                    ? fivePillars.flashcardRetention.averageEaseFactor.toFixed(2)
                    : '—'}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">
                  Long-term mastery share (21d+ interval or 3+ streaks)
                </span>
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-200">
                  {fivePillars.flashcardRetention.totalCards > 0
                    ? `${Math.round((fivePillars.flashcardRetention.masteredCards / fivePillars.flashcardRetention.totalCards) * 100)}%`
                    : '0%'}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{
                    width: `${
                      fivePillars.flashcardRetention.totalCards > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (fivePillars.flashcardRetention.masteredCards /
                                fivePillars.flashcardRetention.totalCards) *
                                100
                            )
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 dark:border-zinc-800/80 dark:bg-[#0F0F13] dark:text-zinc-400">
              {fivePillars.flashcardRetention.totalCards === 0 ? (
                <span>Create or import flashcard decks to track your SM-2 forgetting curve here.</span>
              ) : (
                <span>
                  <strong className="font-mono-tabular text-zinc-900 dark:text-zinc-200">
                    {fivePillars.flashcardRetention.reviewedCards}
                  </strong>{' '}
                  of{' '}
                  <strong className="font-mono-tabular text-zinc-900 dark:text-zinc-200">
                    {fivePillars.flashcardRetention.totalCards}
                  </strong>{' '}
                  cards reviewed at least once. Ease factors above{' '}
                  <span className="font-mono-tabular">2.50</span> indicate rapid recall.
                </span>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Pillar 5: Quiz Trajectory & Upcoming Exam Readiness */}
      <section
        aria-labelledby="pillar-exam-heading"
        className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-amber-500" />
              <h2
                id="pillar-exam-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Pillar 5 · Quiz Accuracy Trajectory &amp; Exam Readiness
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Recent Quiz Studio &amp; Mock Exam accuracy trend paired with syllabus readiness
            </p>
          </div>
          {fivePillars.examAndQuiz.trendDelta !== null && (
            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-mono-tabular text-xs font-semibold ${
                fivePillars.examAndQuiz.trendDelta >= 0
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>
                {fivePillars.examAndQuiz.trendDelta >= 0 ? '+' : ''}
                {fivePillars.examAndQuiz.trendDelta}% trend
              </span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Quiz Accuracy Trajectory */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <Brain className="h-3.5 w-3.5 text-indigo-500" />
                <span>Quiz &amp; Mock Exam Score Trend</span>
              </h3>
              <span className="font-mono-tabular text-xs text-zinc-500">
                Latest:{' '}
                {fivePillars.examAndQuiz.latestAccuracy !== null
                  ? `${fivePillars.examAndQuiz.latestAccuracy}%`
                  : '—'}
              </span>
            </div>

            {fivePillars.examAndQuiz.recentAttempts.length === 0 ? (
              <div className="flex h-44 items-center justify-center text-center text-xs text-zinc-500 dark:text-zinc-400">
                Complete a Quiz Studio practice run or Mock Exam to chart score progression.
              </div>
            ) : (
              <div style={{ height: 190 }}>
                <ResponsiveContainer width="100%" height={190}>
                  <AreaChart
                    data={fivePillars.examAndQuiz.recentAttempts}
                    margin={{ top: 8, right: 10, left: -16, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient id="quizTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: tickColor, fontSize: 10 }}
                      axisLine={{ stroke: gridStroke }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fill: tickColor, fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v: number) => `${v}%`}
                    />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value: unknown) => [`${Number(value ?? 0)}%`, 'Accuracy']}
                    />
                    <Area
                      type="monotone"
                      dataKey="accuracyPercent"
                      stroke="#6366f1"
                      strokeWidth={2}
                      fill="url(#quizTrendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Upcoming Exams Readiness */}
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Upcoming Exams Syllabus &amp; Readiness
              </h3>
              <span className="font-mono-tabular text-xs text-zinc-500">
                {fivePillars.examAndQuiz.upcomingExams.length} upcoming
              </span>
            </div>

            {fivePillars.examAndQuiz.upcomingExams.length === 0 ? (
              <div className="flex h-44 items-center justify-center text-center text-xs text-zinc-500 dark:text-zinc-400">
                Add exam dates in Exam Prep Hub or Goals to track countdown readiness here.
              </div>
            ) : (
              <div className="space-y-3">
                {fivePillars.examAndQuiz.upcomingExams.map((exam) => (
                  <div
                    key={exam.id}
                    className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#141418]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {exam.name}
                        </p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {exam.subject} · {exam.chaptersDone}/{exam.chaptersTotal} chapters completed
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                          exam.daysLeft <= 3
                            ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                            : exam.daysLeft <= 7
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-zinc-200/70 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                        }`}
                      >
                        {exam.daysLeft === 0 ? 'Today' : `${exam.daysLeft}d left`}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-amber-500 transition-all"
                          style={{ width: `${Math.min(100, exam.readinessPercent)}%` }}
                        />
                      </div>
                      <span className="font-mono-tabular text-[11px] font-semibold text-zinc-700 dark:text-zinc-300">
                        {exam.readinessPercent}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
        </>
      )}

      {/* Customize PDF Report Card Modal */}
      {customPdfModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="customize-pdf-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCustomPdfModalOpen(false);
          }}
        >
          <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
                  <Palette className="h-5 w-5" />
                </div>
                <div>
                  <h3
                    id="customize-pdf-title"
                    className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-50"
                  >
                    Customize PDF Report Card
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Select your accent color palette and choose which study metrics to include.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCustomPdfModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              {/* Color Theme Selector */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-2.5">
                  1. Accent Color Theme
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PDF_THEME_CHOICES.map((choice) => {
                    const isSelected = pdfTheme === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => setPdfTheme(choice.id)}
                        className={`group relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/50 shadow-xs dark:border-orange-500 dark:bg-orange-950/20 ring-1 ring-orange-500'
                            : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-800/60 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-4 w-4 rounded-full border border-black/10 shadow-xs shrink-0"
                              style={{ backgroundColor: choice.accentHex }}
                            />
                            <span
                              className="h-4 w-4 rounded-full border border-black/10 shadow-xs shrink-0"
                              style={{ backgroundColor: choice.headerHex }}
                            />
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                          )}
                        </div>
                        <span className="mt-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {choice.name}
                        </span>
                        <span className="text-[10px] text-zinc-500 dark:text-zinc-400 line-clamp-1">
                          {choice.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Study Metrics / Sections to Include */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 mb-2.5">
                  2. Selectable Study Metrics &amp; Sections
                </label>
                <div className="space-y-2">
                  <label className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdfIncludeKpi}
                      onChange={(e) => setPdfIncludeKpi(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-500 dark:border-zinc-700"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Executive KPI Cards
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        Total study hours, weekly goal progress %, average confidence level, and study consistency days.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdfIncludeSubjects}
                      onChange={(e) => setPdfIncludeSubjects(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-500 dark:border-zinc-700"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Subject Performance Breakdown Table
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        Per-subject hours, sessions count, percentage of study time, confidence ratings, and last active dates.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdfIncludeHistory}
                      onChange={(e) => setPdfIncludeHistory(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-500 dark:border-zinc-700"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Recent Study Session History Log
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        Chronological table of completed study sessions with dates, subjects, durations, and session tags/notes.
                      </div>
                    </div>
                  </label>

                  <label className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pdfIncludeCoach}
                      onChange={(e) => setPdfIncludeCoach(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-orange-600 focus:ring-orange-500 dark:border-zinc-700"
                    />
                    <div className="text-xs">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Smart Coach Advice &amp; Weekly Analysis
                      </div>
                      <div className="text-zinc-500 dark:text-zinc-400">
                        Strengths, focus areas, study momentum suggestions, and actionable guidance for the upcoming week.
                      </div>
                    </div>
                  </label>
                </div>
                {!atLeastOneSectionSelected && (
                  <p className="mt-2 text-xs text-rose-500">
                    Please select at least one study metric section to include in the report.
                  </p>
                )}
              </div>

              {/* Personalization Fields */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="pdf-student-name"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Student Name (Optional)
                  </label>
                  <input
                    id="pdf-student-name"
                    type="text"
                    value={pdfStudentName}
                    onChange={(e) => setPdfStudentName(e.target.value)}
                    placeholder="e.g. Alex Morgan"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="pdf-custom-subtitle"
                    className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1"
                  >
                    Report Subtitle (Optional)
                  </label>
                  <input
                    id="pdf-custom-subtitle"
                    type="text"
                    value={pdfCustomSubtitle}
                    onChange={(e) => setPdfCustomSubtitle(e.target.value)}
                    placeholder="e.g. Midterm Progress Audit"
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  />
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCustomPdfModalOpen(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!atLeastOneSectionSelected}
                onClick={handleExportCustomPdf}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-orange-500 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <FileDown className="h-4 w-4" />
                <span>Download Customized PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
