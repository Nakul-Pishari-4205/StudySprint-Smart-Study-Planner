import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart2,
  BookOpen,
  Brain,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Edit3,
  Filter,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  QuizAttemptRecord,
  QuizPracticeMode,
  QuizQuestion,
  QuizQuestionFormat,
  QuizQuestionInput,
  QuizQuestionResult,
  SubjectPreferencesMap,
} from '../types/study';
import {
  QuizAnalyticsSummary,
  buildWeakTopicsFromResults,
} from '../utils/quizAnalytics';
import {
  deterministicShuffle,
  evaluateQuizResponse,
  formatResultUserAnswer,
  getQuizFormatMeta,
  QUIZ_FORMATS,
  type QuizUserResponse,
} from '../utils/quizFormats';
import { getLocalDateString } from '../utils/dateUtils';
import { generateId } from '../utils/storage';
import { SubjectBadge } from '../components/SubjectBadge';
import { QuizFormatQuestionBody } from '../components/QuizFormatQuestionBody';
import { QuizQuestionModal } from '../components/QuizQuestionModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

type QuizStudioTab = 'practice' | 'analytics' | 'bank';

interface QuizStudioViewProps {
  questions: QuizQuestion[];
  attempts: QuizAttemptRecord[];
  quizAnalytics: QuizAnalyticsSummary;
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  existingTopics: string[];
  onAddQuestion: (input: QuizQuestionInput) => void;
  onUpdateQuestion: (id: string, input: QuizQuestionInput) => void;
  onDeleteQuestion: (id: string) => void;
  onCompleteQuizAttempt: (attempt: QuizAttemptRecord) => void;
  onDeleteAttempt: (id: string) => void;
  onLoadSampleQuestions: () => void;
  onClearSampleQuestions: () => void;
  onOpenNewSession: (subject?: string, minutes?: number) => void;
  onScheduleRevisionBlock: (subject: string, topic: string) => void;
  onScheduleAllWeakTopics?: (items: Array<{ subject: string; topic: string }>) => void;
  onConvertQuestionToFlashcard?: (question: QuizQuestion) => void;
  onConvertMissedQuestionsToFlashcards?: (questionIds: string[]) => void;
  isOnline?: boolean;
  onStartMockExam?: (subject?: string) => void;
}

interface ActiveQuizRun {
  questions: QuizQuestion[];
  currentIndex: number;
  results: QuizQuestionResult[];
  mode: QuizPracticeMode;
  subjectFilter: string;
  topicFilter?: string;
  startedAtMs: number;
  // Per-question transient state
  response: QuizUserResponse;
  answerChecked: boolean;
  lastEvaluation: {
    isCorrect: boolean;
    userAnswerSummary: string;
    resultPayload: QuizQuestionResult;
  } | null;
  recallRevealed: boolean;
}

function formatClockSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const QuizStudioView: React.FC<QuizStudioViewProps> = ({
  questions,
  attempts,
  quizAnalytics,
  availableSubjects,
  subjectPreferences,
  existingTopics,
  onAddQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onCompleteQuizAttempt,
  onDeleteAttempt,
  onLoadSampleQuestions,
  onClearSampleQuestions,
  onOpenNewSession,
  onScheduleRevisionBlock,
  onScheduleAllWeakTopics,
  onConvertQuestionToFlashcard,
  onConvertMissedQuestionsToFlashcards,
  isOnline = true,
  onStartMockExam,
}) => {
  const [activeTab, setActiveTab] = useState<QuizStudioTab>('practice');

  // Practice Configurator State
  const [configSubject, setConfigSubject] = useState<string>('All');
  const [configTopic, setConfigTopic] = useState<string>('All');
  const [configMode, setConfigMode] = useState<QuizPracticeMode>('mixed');
  const [configFormatFilter, setConfigFormatFilter] = useState<'all' | QuizQuestionFormat>('all');
  const [configCount, setConfigCount] = useState<number>(10);

  // Active & Finished Run State
  const [activeRun, setActiveRun] = useState<ActiveQuizRun | null>(null);
  const [completedSummary, setCompletedSummary] =
    useState<QuizAttemptRecord | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  // Question Bank Filter & Modal State
  const [bankSearch, setBankSearch] = useState<string>('');
  const [bankSubject, setBankSubject] = useState<string>('All');
  const [bankFormat, setBankFormat] = useState<'all' | QuizQuestionFormat>('all');
  const [bankWeakOnly, setBankWeakOnly] = useState<boolean>(false);

  const [questionModalOpen, setQuestionModalOpen] = useState<boolean>(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(
    null
  );
  const [questionToDelete, setQuestionToDelete] = useState<QuizQuestion | null>(
    null
  );
  const [attemptToDelete, setAttemptToDelete] =
    useState<QuizAttemptRecord | null>(null);
  const [mistakeCoaching, setMistakeCoaching] = useState<
    Array<{
      questionId: string;
      topic: string;
      whyWrong: string;
      keyConcept: string;
      memoryTip: string;
    }>
  >([]);
  const [coachingBusy, setCoachingBusy] = useState(false);
  const [coachingError, setCoachingError] = useState('');

  const handleExplainSummaryMistakes = async () => {
    if (!completedSummary || coachingBusy) return;
    if (!isOnline) {
      setCoachingError('AI Wrong-Answer Coach needs Online mode.');
      return;
    }
    const wrongPayload = completedSummary.questionResults
      .filter((r) => !r.isCorrect)
      .slice(0, 10)
      .map((r) => {
        const q = questions.find((item) => item.id === r.questionId);
        return {
          questionId: r.questionId,
          subject: r.subject,
          topic: r.topic,
          prompt: q?.prompt || r.topic,
          userAnswer: formatResultUserAnswer(r, q),
          expectedAnswer: q?.expectedAnswer || '',
        };
      });
    if (wrongPayload.length === 0) return;

    setCoachingBusy(true);
    setCoachingError('');
    try {
      const response = await fetch('/api/ai/explain-mistakes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wrongAnswers: wrongPayload }),
      });
      const data = (await response.json()) as {
        coaching?: Array<{
          questionId: string;
          topic: string;
          whyWrong: string;
          keyConcept: string;
          memoryTip: string;
        }>;
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.coaching)) {
        throw new Error(data.error || 'Could not generate coaching.');
      }
      setMistakeCoaching(data.coaching);
    } catch (error) {
      setCoachingError(
        error instanceof Error ? error.message : 'Unable to reach AI Coach right now.'
      );
    } finally {
      setCoachingBusy(false);
    }
  };

  const hasSampleQuestions = useMemo(
    () => questions.some((q) => q.isSample),
    [questions]
  );

  // Available subjects derived from questions + active subjects
  const filterSubjects = useMemo(() => {
    const set = new Set<string>(availableSubjects);
    for (const q of questions) {
      set.add(q.subject);
    }
    return Array.from(set);
  }, [availableSubjects, questions]);

  // Available topics for current configSubject
  const configTopics = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (
        configSubject === 'All' ||
        q.subject.toLowerCase() === configSubject.toLowerCase()
      ) {
        set.add(q.topic);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [questions, configSubject]);

  useEffect(() => {
    if (configTopic !== 'All' && !configTopics.includes(configTopic)) {
      setConfigTopic('All');
    }
  }, [configTopics, configTopic]);

  // Eligible questions matching practice configurator
  const eligibleQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (
        configSubject !== 'All' &&
        q.subject.toLowerCase() !== configSubject.toLowerCase()
      ) {
        return false;
      }
      if (
        configTopic !== 'All' &&
        q.topic.toLowerCase() !== configTopic.toLowerCase()
      ) {
        return false;
      }
      if (configFormatFilter !== 'all' && q.format !== configFormatFilter) {
        return false;
      }
      if (configMode === 'mcq' && q.format !== 'mcq') return false;
      if (configMode === 'objective-only' && q.format === 'recall') return false;
      if (configMode === 'recall' && q.format !== 'recall') return false;
      if (configMode === 'weak-only') {
        const isWeak =
          q.attemptsCount > 0 &&
          (q.lastResult === 'incorrect' ||
            q.correctCount / q.attemptsCount < 0.75);
        if (!isWeak) return false;
      }
      return true;
    });
  }, [questions, configSubject, configTopic, configMode, configFormatFilter]);

  // Stopwatch during active quiz run
  useEffect(() => {
    if (!activeRun) {
      setElapsedSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - activeRun.startedAtMs) / 1000))
      );
    }, 500);
    return () => window.clearInterval(id);
  }, [activeRun]);

  const startQuizWithList = (
    pool: QuizQuestion[],
    meta: {
      mode: QuizPracticeMode;
      subjectFilter: string;
      topicFilter?: string;
    }
  ) => {
    if (pool.length === 0) return;
    // Prioritize weak/untested questions first, with light shuffle among equals
    const sorted = [...pool].sort((a, b) => {
      const scoreA =
        a.attemptsCount === 0
          ? 0.45
          : a.correctCount / Math.max(1, a.attemptsCount);
      const scoreB =
        b.attemptsCount === 0
          ? 0.45
          : b.correctCount / Math.max(1, b.attemptsCount);
      if (Math.abs(scoreA - scoreB) > 0.05) return scoreA - scoreB;
      return Math.random() - 0.5;
    });

    const chosen =
      configCount > 0 ? sorted.slice(0, configCount) : sorted;

    setCompletedSummary(null);
    setMistakeCoaching([]);
    setCoachingError('');
    setActiveTab('practice');
    setElapsedSeconds(0);
    setActiveRun({
      questions: chosen,
      currentIndex: 0,
      results: [],
      mode: meta.mode,
      subjectFilter: meta.subjectFilter,
      topicFilter: meta.topicFilter,
      startedAtMs: Date.now(),
      response: {},
      answerChecked: false,
      lastEvaluation: null,
      recallRevealed: false,
    });
  };

  const handleStartConfiguredQuiz = () => {
    startQuizWithList(eligibleQuestions, {
      mode: configFormatFilter !== 'all' ? configFormatFilter : configMode,
      subjectFilter: configSubject,
      topicFilter: configTopic === 'All' ? undefined : configTopic,
    });
  };

  const handleDrillTopic = (subject: string, topic: string) => {
    const topicPool = questions.filter(
      (q) =>
        q.subject.toLowerCase() === subject.toLowerCase() &&
        q.topic.toLowerCase() === topic.toLowerCase()
    );
    if (topicPool.length === 0) return;
    startQuizWithList(topicPool, {
      mode: 'mixed',
      subjectFilter: subject,
      topicFilter: topic,
    });
  };

  const currentQuestion = activeRun
    ? activeRun.questions[activeRun.currentIndex] ?? null
    : null;

  const finalizeOrAdvance = (result: QuizQuestionResult) => {
    if (!activeRun) return;
    const nextResults = [...activeRun.results, result];
    const isLast = activeRun.currentIndex + 1 >= activeRun.questions.length;

    if (!isLast) {
      setActiveRun({
        ...activeRun,
        currentIndex: activeRun.currentIndex + 1,
        results: nextResults,
        response: {},
        answerChecked: false,
        lastEvaluation: null,
        recallRevealed: false,
      });
      return;
    }

    const durationSec = Math.max(
      1,
      Math.round((Date.now() - activeRun.startedAtMs) / 1000)
    );
    const correctCount = nextResults.filter((r) => r.isCorrect).length;
    const totalQuestions = nextResults.length;
    const accuracyPercent = Math.round((correctCount / totalQuestions) * 100);
    const sessionTopics = buildWeakTopicsFromResults(nextResults, questions);
    const weakTopics = sessionTopics.filter((t) => t.accuracyPercent < 75);

    const attempt: QuizAttemptRecord = {
      id: generateId('quiza'),
      date: getLocalDateString(),
      subjectFilter: activeRun.subjectFilter,
      topicFilter: activeRun.topicFilter,
      mode: activeRun.mode,
      totalQuestions,
      correctCount,
      accuracyPercent,
      durationSeconds: durationSec,
      weakTopics,
      questionResults: nextResults,
      completedAt: new Date().toISOString(),
    };

    onCompleteQuizAttempt(attempt);
    setActiveRun(null);
    setCompletedSummary(attempt);
  };

  const handleInstantSelectSingle = (idx: number) => {
    if (!activeRun || !currentQuestion || activeRun.answerChecked) return;
    const nextResp: QuizUserResponse = { ...activeRun.response, selectedOptionIndex: idx };
    const evalRes = evaluateQuizResponse(currentQuestion, nextResp);
    setActiveRun({
      ...activeRun,
      response: nextResp,
      answerChecked: true,
      lastEvaluation: evalRes,
    });
  };

  const handleCheckInteractiveAnswer = () => {
    if (!activeRun || !currentQuestion || activeRun.answerChecked) return;
    const effectiveResp: QuizUserResponse =
      currentQuestion.format === 'ordering' &&
      !activeRun.response.orderingAnswer &&
      currentQuestion.orderingItems
        ? {
            ...activeRun.response,
            orderingAnswer: deterministicShuffle(
              currentQuestion.orderingItems,
              `${currentQuestion.id}-order`
            ),
          }
        : activeRun.response;
    const evalRes = evaluateQuizResponse(currentQuestion, effectiveResp);
    setActiveRun({
      ...activeRun,
      response: effectiveResp,
      answerChecked: true,
      lastEvaluation: evalRes,
    });
  };

  const handleNextAfterChecked = () => {
    if (!activeRun || !activeRun.answerChecked || !activeRun.lastEvaluation) return;
    finalizeOrAdvance(activeRun.lastEvaluation.resultPayload);
  };

  const handleGradeRecall = (isCorrect: boolean) => {
    if (!activeRun || !currentQuestion || !activeRun.recallRevealed) return;
    const evalRes = evaluateQuizResponse(currentQuestion, {
      ...activeRun.response,
      manualRecallCorrect: isCorrect,
    });
    finalizeOrAdvance(evalRes.resultPayload);
  };

  // Keyboard shortcuts during Active Quiz Run
  useEffect(() => {
    if (!activeRun || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable);

      const isSingleChoice =
        currentQuestion.format === 'mcq' ||
        currentQuestion.format === 'true-false' ||
        currentQuestion.format === 'assertion-reason';

      if (isSingleChoice) {
        const optionCount =
          currentQuestion.format === 'true-false'
            ? 2
            : currentQuestion.options?.length ?? 4;
        if (!activeRun.answerChecked && ['1', '2', '3', '4', '5', '6'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (idx < optionCount) {
            e.preventDefault();
            handleInstantSelectSingle(idx);
          }
        } else if (activeRun.answerChecked && e.key === 'Enter') {
          e.preventDefault();
          handleNextAfterChecked();
        }
      } else if (currentQuestion.format === 'recall') {
        if (!isTyping && e.key === ' ' && !activeRun.recallRevealed) {
          e.preventDefault();
          setActiveRun((prev) =>
            prev ? { ...prev, recallRevealed: true } : null
          );
        } else if (activeRun.recallRevealed && !isTyping) {
          if (e.key === '1') {
            e.preventDefault();
            handleGradeRecall(false);
          } else if (e.key === '2') {
            e.preventDefault();
            handleGradeRecall(true);
          }
        }
      } else if (e.key === 'Enter') {
        if (!activeRun.answerChecked) {
          e.preventDefault();
          handleCheckInteractiveAnswer();
        } else {
          e.preventDefault();
          handleNextAfterChecked();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Filtered Question Bank list
  const filteredBankQuestions = useMemo(() => {
    const qLower = bankSearch.trim().toLowerCase();
    return questions.filter((item) => {
      if (
        bankSubject !== 'All' &&
        item.subject.toLowerCase() !== bankSubject.toLowerCase()
      ) {
        return false;
      }
      if (bankFormat !== 'all' && item.format !== bankFormat) {
        return false;
      }
      if (bankWeakOnly) {
        const weak =
          item.attemptsCount > 0 &&
          (item.lastResult === 'incorrect' ||
            item.correctCount / item.attemptsCount < 0.75);
        if (!weak) return false;
      }
      if (qLower) {
        const match =
          item.prompt.toLowerCase().includes(qLower) ||
          item.topic.toLowerCase().includes(qLower) ||
          item.subject.toLowerCase().includes(qLower) ||
          item.expectedAnswer.toLowerCase().includes(qLower);
        if (!match) return false;
      }
      return true;
    });
  }, [questions, bankSearch, bankSubject, bankFormat, bankWeakOnly]);

  const allCombinedTopics = useMemo(() => {
    const set = new Set<string>(existingTopics);
    for (const q of questions) {
      if (q.topic) set.add(q.topic);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [existingTopics, questions]);

  return (
    <div className="space-y-6">
      {/* Sample Question Bank Banner */}
      {hasSampleQuestions && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-xs text-indigo-950 dark:text-indigo-200 sm:text-sm">
            <span className="font-semibold">Starter Question Bank loaded.</span>{' '}
            Sample items spanning all 9 interactive exam formats are active alongside your own questions.
          </div>
          <button
            type="button"
            onClick={onClearSampleQuestions}
            className="min-h-[36px] shrink-0 self-start rounded-lg border border-indigo-500/40 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 dark:bg-[#141418] dark:text-indigo-200 dark:hover:bg-indigo-500/20 sm:self-auto whitespace-nowrap"
          >
            Clear Sample Questions
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
            <Brain className="h-3.5 w-3.5" />
            <span>9-Format Exam Simulator &amp; Active Recall</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Quiz Studio
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Practise across 9 question formats including MCQ, Multi-Select, Fill-in-Blank, Numeric, Matching, Ordering, Assertion-Reason, and Recall.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onStartMockExam && (
            <button
              type="button"
              onClick={() =>
                onStartMockExam(configSubject === 'All' ? undefined : configSubject)
              }
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
            >
              <GraduationCap className="h-3.5 w-3.5" />
              <span>Timed Mock Exam</span>
            </button>
          )}
          {!hasSampleQuestions && (
            <button
              type="button"
              onClick={onLoadSampleQuestions}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              <span>Load Starter Bank</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingQuestion(null);
              setQuestionModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Question</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Overall Accuracy</span>
            <Target className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {quizAnalytics.overallAccuracyPercent !== null
              ? `${quizAnalytics.overallAccuracyPercent}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {quizAnalytics.totalAnsweredCount > 0
              ? `${quizAnalytics.totalCorrectCount}/${quizAnalytics.totalAnsweredCount} correct answers`
              : 'Complete a quiz to measure accuracy'}
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Question Bank</span>
            <Layers className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {quizAnalytics.totalQuestions}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
            {quizAnalytics.objectiveCount} Objective · {quizAnalytics.recallCount} Recall
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Weak Topics</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p
            className={`mt-2 font-mono-tabular text-2xl font-bold ${
              quizAnalytics.weakTopics.length > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-zinc-900 dark:text-zinc-50'
            }`}
          >
            {quizAnalytics.weakTopics.length}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {quizAnalytics.weakTopics.length > 0
              ? 'Topics scoring below 75%'
              : 'No topics below 75% yet'}
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Quizzes Completed</span>
            <Trophy className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {quizAnalytics.totalAttempts}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {attempts[0]
              ? `Latest: ${attempts[0].accuracyPercent}% on ${attempts[0].date}`
              : 'Saved locally in your browser'}
          </p>
        </div>
      </div>

      {/* Mode Switch Tabs */}
      {!activeRun && (
        <div
          role="tablist"
          aria-label="Quiz Studio sections"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5 dark:border-zinc-800/90 dark:bg-[#141418]"
        >
          {(
            [
              {
                id: 'practice',
                label: 'Practice & Active Recall',
                icon: Play,
              },
              {
                id: 'analytics',
                label: `Accuracy & Weak Topics (${quizAnalytics.weakTopics.length})`,
                icon: BarChart2,
              },
              {
                id: 'bank',
                label: `Question Bank (${questions.length})`,
                icon: BookOpen,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: PRACTICE & ACTIVE RECALL */}
      {activeTab === 'practice' && (
        <div className="space-y-6">
          {/* Active Quiz Session Runner */}
          {activeRun && currentQuestion && (
            <section
              aria-label="Active Quiz Session"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-7"
            >
              {/* Runner Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-tabular rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                    Question {activeRun.currentIndex + 1} / {activeRun.questions.length}
                  </span>
                  <SubjectBadge
                    subject={currentQuestion.subject}
                    preferences={subjectPreferences}
                    size="sm"
                  />
                  <span className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                    {currentQuestion.topic}
                  </span>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                      getQuizFormatMeta(currentQuestion.format).badgeClass
                    }`}
                  >
                    {getQuizFormatMeta(currentQuestion.format).label}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    <Clock className="h-3.5 w-3.5 text-teal-500" />
                    {formatClockSeconds(elapsedSeconds)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveRun(null)}
                    className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    Exit Quiz
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      ((activeRun.currentIndex +
                        (activeRun.answerChecked || activeRun.recallRevealed
                          ? 1
                          : 0)) /
                        activeRun.questions.length) *
                        100
                    )}%`,
                  }}
                />
              </div>

              {/* Question Prompt */}
              <div className="mt-6">
                <h2 className="font-display text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-50 sm:text-xl">
                  {currentQuestion.prompt}
                </h2>
              </div>

              {/* Unified 9-Format Interactive Body */}
              <div className="mt-5">
                <QuizFormatQuestionBody
                  question={currentQuestion}
                  response={activeRun.response}
                  onChangeResponse={(next) =>
                    setActiveRun((prev) =>
                      prev ? { ...prev, response: next } : null
                    )
                  }
                  mode="practice"
                  checked={activeRun.answerChecked}
                  onInstantSelectSingle={handleInstantSelectSingle}
                  recallRevealed={activeRun.recallRevealed}
                  onRevealRecall={() =>
                    setActiveRun((prev) =>
                      prev ? { ...prev, recallRevealed: true } : null
                    )
                  }
                  onGradeRecall={handleGradeRecall}
                />

                {/* Submit / Check Action for Interactive Formats (Multi-Select, Fill-Blank, Numeric, Matching, Ordering) */}
                {currentQuestion.format !== 'recall' &&
                  currentQuestion.format !== 'mcq' &&
                  currentQuestion.format !== 'true-false' &&
                  currentQuestion.format !== 'assertion-reason' &&
                  !activeRun.answerChecked && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-zinc-500">
                        Press <span className="font-mono-tabular">Enter</span> or click Check Answer when ready.
                      </span>
                      <button
                        type="button"
                        onClick={handleCheckInteractiveAnswer}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap shrink-0"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Check Answer</span>
                      </button>
                    </div>
                  )}

                {/* Instant Feedback Box for Objective Formats */}
                {currentQuestion.format !== 'recall' &&
                  activeRun.answerChecked &&
                  activeRun.lastEvaluation && (
                    <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div>
                          <p
                            className={`text-xs font-bold uppercase tracking-wide ${
                              activeRun.lastEvaluation.isCorrect
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {activeRun.lastEvaluation.isCorrect
                              ? 'Correct Answer!'
                              : 'Incorrect — Review Concept'}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                            {currentQuestion.explanation ||
                              `Expected answer: ${currentQuestion.expectedAnswer}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleNextAfterChecked}
                          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                        >
                          <span>
                            {activeRun.currentIndex + 1 >=
                            activeRun.questions.length
                              ? 'Finish Quiz'
                              : 'Next Question'}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
              </div>
            </section>
          )}

          {/* Post-Quiz Summary Screen */}
          {!activeRun && completedSummary && (
            <section
              aria-label="Quiz Completion Summary"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Practice Complete
                  </span>
                  <h2 className="mt-1 font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
                    Session Score: {completedSummary.correctCount} /{' '}
                    {completedSummary.totalQuestions} ({completedSummary.accuracyPercent}%)
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Completed in{' '}
                    <span className="font-mono-tabular font-semibold">
                      {formatClockSeconds(completedSummary.durationSeconds)}
                    </span>{' '}
                    · Filter: {completedSummary.subjectFilter}
                    {completedSummary.topicFilter
                      ? ` (${completedSummary.topicFilter})`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenNewSession(
                        completedSummary.subjectFilter !== 'All'
                          ? completedSummary.subjectFilter
                          : completedSummary.questionResults[0]?.subject,
                        Math.max(
                          1,
                          Math.round(completedSummary.durationSeconds / 60)
                        )
                      )
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Log Practice as Study Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedSummary(null)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>New Practice Setup</span>
                  </button>
                </div>
              </div>

              {completedSummary.weakTopics.length > 0 ? (
                <div className="mt-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                      Weak Topics Flagged in This Attempt (&lt; 75% accuracy):
                    </p>
                    {onScheduleAllWeakTopics && (
                      <button
                        type="button"
                        onClick={() =>
                          onScheduleAllWeakTopics(
                            completedSummary.weakTopics.map((wt) => ({
                              subject: wt.subject,
                              topic: wt.topic,
                            }))
                          )
                        }
                        className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-2.5 py-1 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/20 dark:text-amber-200 whitespace-nowrap"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        <span>Schedule All in Planner</span>
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {completedSummary.weakTopics.map((wt) => (
                      <div
                        key={`${wt.subject}-${wt.topic}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-amber-500/[0.07] p-3"
                      >
                        <div className="min-w-0">
                          <SubjectBadge
                            subject={wt.subject}
                            preferences={subjectPreferences}
                            size="sm"
                          />
                          <p className="mt-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {wt.topic}
                          </p>
                          <p className="font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-400">
                            {wt.correctCount}/{wt.attemptsCount} correct ·{' '}
                            {wt.accuracyPercent}%
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDrillTopic(wt.subject, wt.topic)}
                          className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
                        >
                          Re-Quiz
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.07] p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                  Strong run! Every topic tested in this session scored 75% or higher.
                </div>
              )}
              {completedSummary.correctCount < completedSummary.totalQuestions && (
                <div className="mt-4 space-y-3 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      Turn Mistakes Into Retention
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {onConvertMissedQuestionsToFlashcards && (
                        <button
                          type="button"
                          onClick={() => {
                            const missedIds = completedSummary.questionResults
                              .filter((r) => !r.isCorrect)
                              .map((r) => r.questionId);
                            if (missedIds.length > 0) {
                              onConvertMissedQuestionsToFlashcards(missedIds);
                            }
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/12 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 dark:text-teal-300 whitespace-nowrap"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>
                            Save{' '}
                            {
                              completedSummary.questionResults.filter(
                                (r) => !r.isCorrect
                              ).length
                            }{' '}
                            Missed as Flashcards
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={coachingBusy || !isOnline}
                        onClick={() => void handleExplainSummaryMistakes()}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                      >
                        {coachingBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {coachingBusy ? 'Analyzing…' : 'Explain My Mistakes with AI'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {coachingError && (
                    <p className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                      {coachingError}
                    </p>
                  )}

                  {mistakeCoaching.length > 0 && (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {mistakeCoaching.map((item) => (
                        <div
                          key={item.questionId}
                          className="space-y-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/[0.07] p-3.5 text-xs text-indigo-950 dark:text-indigo-100"
                        >
                          <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                            {item.topic}
                          </p>
                          <p>
                            <strong>Why missed:</strong> {item.whyWrong}
                          </p>
                          <p>
                            <strong>Key Concept:</strong> {item.keyConcept}
                          </p>
                          <p>
                            <strong>Memory Tip:</strong> {item.memoryTip}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Practice Configurator + Weak Topic Quick Launch */}
          {!activeRun && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Configurator */}
              <section
                aria-labelledby="quiz-config-heading"
                className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6 lg:col-span-7"
              >
                <div className="border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
                  <h2
                    id="quiz-config-heading"
                    className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                  >
                    Configure Practice Sprint
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Mix Multiple-Choice questions and Active Recall prompts, or focus solely on missed items.
                  </p>
                </div>

                {questions.length === 0 ? (
                  <div className="mt-5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-[#0E0E12]">
                    <Brain className="mx-auto h-8 w-8 text-orange-500" />
                    <h3 className="mt-3 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Your question bank is empty
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                      Add your own MCQ or Active Recall questions, or load 12 starter questions across Mathematics, Science, Computer Science, English, and Social Science.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={onLoadSampleQuestions}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Load 12 Starter Questions</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuestion(null);
                          setQuestionModalOpen(true);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Create Custom Question</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="quiz-cfg-subject"
                          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                        >
                          Subject
                        </label>
                        <select
                          id="quiz-cfg-subject"
                          value={configSubject}
                          onChange={(e) => setConfigSubject(e.target.value)}
                          className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="All">All Subjects</option>
                          {filterSubjects.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="quiz-cfg-topic"
                          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                        >
                          Topic Filter
                        </label>
                        <select
                          id="quiz-cfg-topic"
                          value={configTopic}
                          onChange={(e) => setConfigTopic(e.target.value)}
                          className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="All">All Topics</option>
                          {configTopics.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <span className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          Practice Mode
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: 'mixed', label: 'All Mixed' },
                              { id: 'objective-only', label: 'Objective Only' },
                              { id: 'recall', label: 'Active Recall' },
                              { id: 'weak-only', label: 'Weak Only' },
                            ] as const
                          ).map((modeOpt) => {
                            const selected = configMode === modeOpt.id;
                            return (
                              <button
                                key={modeOpt.id}
                                type="button"
                                onClick={() => setConfigMode(modeOpt.id)}
                                className={`min-h-[38px] rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                  selected
                                    ? 'border-orange-500 bg-orange-600 text-white'
                                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800'
                                }`}
                              >
                                {modeOpt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="quiz-cfg-format"
                          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                        >
                          Specific Question Format
                        </label>
                        <select
                          id="quiz-cfg-format"
                          value={configFormatFilter}
                          onChange={(e) =>
                            setConfigFormatFilter(e.target.value as 'all' | QuizQuestionFormat)
                          }
                          className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="all">All 9 Exam Formats</option>
                          {QUIZ_FORMATS.map((fmt) => (
                            <option key={fmt.id} value={fmt.id}>
                              {fmt.label} ({fmt.shortLabel})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                        Questions per Sprint
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {[5, 10, 15, 0].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setConfigCount(cnt)}
                            className={`font-mono-tabular min-h-[36px] rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                              configCount === cnt
                                ? 'border-indigo-500 bg-indigo-600 text-white'
                                : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {cnt === 0 ? 'All Matching' : `${cnt} Qs`}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
                      <span className="font-mono-tabular text-xs font-medium text-zinc-600 dark:text-zinc-400">
                        {eligibleQuestions.length} eligible{' '}
                        {eligibleQuestions.length === 1
                          ? 'question'
                          : 'questions'}{' '}
                        ready
                      </span>
                      <button
                        type="button"
                        disabled={eligibleQuestions.length === 0}
                        onClick={handleStartConfiguredQuiz}
                        className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                      >
                        <Play className="h-4 w-4" />
                        <span>Start Practice Quiz</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Weak Topics Quick-Drill Panel */}
              <section
                aria-labelledby="weak-topics-quick-heading"
                className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6 lg:col-span-5"
              >
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
                  <div>
                    <h2
                      id="weak-topics-quick-heading"
                      className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                    >
                      Weak-Topic Radar
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      Topics below 75% accuracy queued for targeted practice
                    </p>
                  </div>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                </div>

                {quizAnalytics.weakTopics.length === 0 ? (
                  <div className="mt-5 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-xs leading-relaxed text-zinc-600 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400">
                    {quizAnalytics.totalAnsweredCount === 0
                      ? 'Run your first practice sprint! Any topic where you miss answers or score under 75% will appear here automatically for quick re-drilling.'
                      : 'Great mastery — none of your tested topics are currently below 75% accuracy.'}
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {quizAnalytics.weakTopics.slice(0, 4).map((wt) => (
                      <div
                        key={`${wt.subject}::${wt.topic}`}
                        className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800/80 dark:bg-[#0E0E12]"
                      >
                        <div className="min-w-0">
                          <SubjectBadge
                            subject={wt.subject}
                            preferences={subjectPreferences}
                            size="sm"
                          />
                          <p className="mt-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {wt.topic}
                          </p>
                          <p className="font-mono-tabular text-[11px] font-semibold text-red-600 dark:text-red-400">
                            {wt.accuracyPercent}% ({wt.correctCount}/
                            {wt.attemptsCount})
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDrillTopic(wt.subject, wt.topic)}
                          className="shrink-0 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-500/20 dark:text-orange-300"
                        >
                          Drill Topic
                        </button>
                      </div>
                    ))}
                    {quizAnalytics.weakTopics.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                      >
                        <span>
                          View all {quizAnalytics.weakTopics.length} weak topics
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACCURACY & WEAK TOPICS */}
      {!activeRun && activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Format Comparison Strip */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Objective Formats Accuracy
              </span>
              <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-orange-600 dark:text-orange-400">
                {quizAnalytics.mcqAccuracyPercent !== null
                  ? `${quizAnalytics.mcqAccuracyPercent}%`
                  : 'No attempts'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Auto-graded accuracy across MCQ, Multi-Select, T/F, Fill-Blank, Numeric, Matching, Ordering, and A/R.
              </p>
            </div>

            <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                Active Recall Accuracy
              </span>
              <p className="mt-1.5 font-mono-tabular text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                {quizAnalytics.recallAccuracyPercent !== null
                  ? `${quizAnalytics.recallAccuracyPercent}%`
                  : 'No attempts'}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Measures unaided memory recall before revealing expected explanations.
              </p>
            </div>
          </div>

          {/* 9-Format Breakdown Grid */}
          <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Performance by Question Format
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
              {quizAnalytics.formatStats.map((fs) => {
                const meta = getQuizFormatMeta(fs.format);
                return (
                  <div
                    key={fs.format}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]"
                  >
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badgeClass}`}
                    >
                      {meta.shortLabel}
                    </span>
                    <p className="mt-2 font-mono-tabular text-lg font-bold text-zinc-900 dark:text-zinc-100">
                      {fs.accuracyPercent !== null ? `${fs.accuracyPercent}%` : '—'}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-zinc-500">
                      {fs.count} in bank · {fs.answeredCount} answered
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Weak-Topic Summaries */}
          <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Topic-by-Topic Accuracy &amp; Weak-Topic Summaries
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Sorted weakest-first so you can drill low-scoring topics or schedule revision blocks immediately.
                </p>
              </div>
              {onScheduleAllWeakTopics &&
                quizAnalytics.topicBreakdowns.some((t) => t.accuracyPercent < 75) && (
                  <button
                    type="button"
                    onClick={() =>
                      onScheduleAllWeakTopics(
                        quizAnalytics.topicBreakdowns
                          .filter((t) => t.accuracyPercent < 75)
                          .slice(0, 3)
                          .map((t) => ({ subject: t.subject, topic: t.topic }))
                      )
                    }
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 dark:text-teal-300 sm:self-auto whitespace-nowrap"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" />
                    <span>Auto-Schedule Weak Topics</span>
                  </button>
                )}
            </div>

            {quizAnalytics.topicBreakdowns.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
                Complete at least one quiz sprint to unlock topic-level accuracy summaries.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {quizAnalytics.topicBreakdowns.map((item) => {
                  const barColor =
                    item.accuracyPercent < 60
                      ? 'bg-red-500'
                      : item.accuracyPercent < 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-500';
                  const badgeLabel =
                    item.accuracyPercent < 60
                      ? 'Weak · Priority'
                      : item.accuracyPercent < 75
                        ? 'Needs Review'
                        : 'Strong';
                  const badgeStyle =
                    item.accuracyPercent < 60
                      ? 'border-red-500/35 bg-red-500/10 text-red-700 dark:text-red-300'
                      : item.accuracyPercent < 75
                        ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                        : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

                  return (
                    <div
                      key={`${item.subject}::${item.topic}`}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12] sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <SubjectBadge
                            subject={item.subject}
                            preferences={subjectPreferences}
                            size="sm"
                          />
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {item.topic}
                          </span>
                          <span
                            className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 max-w-xs flex-1 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${item.accuracyPercent}%` }}
                            />
                          </div>
                          <span className="font-mono-tabular text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                            {item.accuracyPercent}% ({item.correctCount}/
                            {item.attemptsCount})
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleDrillTopic(item.subject, item.topic)
                          }
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-500/20 dark:text-orange-300"
                        >
                          <Play className="h-3 w-3" />
                          <span>Practice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onScheduleRevisionBlock(item.subject, item.topic)
                          }
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
                        >
                          <CalendarPlus className="h-3 w-3" />
                          <span>Schedule Review</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Quiz Attempt History */}
          <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
            <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Recent Quiz Attempt History
            </h2>

            {attempts.length === 0 ? (
              <p className="mt-3 text-xs text-zinc-500">
                No completed quizzes logged yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {attempts.map((att) => (
                  <div
                    key={att.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12] sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                          {att.date}
                        </span>
                        <span className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                          {att.subjectFilter}
                          {att.topicFilter ? ` · ${att.topicFilter}` : ''}
                        </span>
                        <span className="text-[11px] uppercase tracking-wide text-zinc-500">
                          {att.mode}
                        </span>
                      </div>
                      {att.weakTopics.length > 0 && (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                          Weak topics:{' '}
                          {att.weakTopics.map((w) => w.topic).join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {att.correctCount}/{att.totalQuestions} (
                          {att.accuracyPercent}%)
                        </p>
                        <p className="font-mono-tabular text-[11px] text-zinc-500">
                          {formatClockSeconds(att.durationSeconds)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttemptToDelete(att)}
                        aria-label="Delete quiz attempt"
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: QUESTION BANK CRUD & FILTER */}
      {!activeRun && activeTab === 'bank' && (
        <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
          <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                placeholder="Search question prompt, topic, or answer..."
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <Filter className="h-3.5 w-3.5" />
              </div>
              <select
                aria-label="Filter bank by subject"
                value={bankSubject}
                onChange={(e) => setBankSubject(e.target.value)}
                className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
              >
                <option value="All">All Subjects</option>
                {filterSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter bank by format"
                value={bankFormat}
                onChange={(e) =>
                  setBankFormat(e.target.value as 'all' | QuizQuestionFormat)
                }
                className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
              >
                <option value="all">All 9 Formats</option>
                {QUIZ_FORMATS.map((fmt) => (
                  <option key={fmt.id} value={fmt.id}>
                    {fmt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setBankWeakOnly((prev) => !prev)}
                aria-pressed={bankWeakOnly}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  bankWeakOnly
                    ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                    : 'border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300'
                }`}
              >
                Weak Only
              </button>
            </div>
          </div>

          {filteredBankQuestions.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
              No practice questions match your current filters.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {filteredBankQuestions.map((item) => {
                const itemAcc =
                  item.attemptsCount > 0
                    ? Math.round(
                        (item.correctCount / item.attemptsCount) * 100
                      )
                    : null;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0E0E12] sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <SubjectBadge
                          subject={item.subject}
                          preferences={subjectPreferences}
                          size="sm"
                        />
                        <span className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                          {item.topic}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            getQuizFormatMeta(item.format).badgeClass
                          }`}
                        >
                          {getQuizFormatMeta(item.format).shortLabel}
                        </span>
                        <span className="text-[11px] capitalize text-zinc-500">
                          {item.difficulty}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        {item.prompt}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Answer: <span className="text-zinc-700 dark:text-zinc-300">{item.expectedAnswer}</span>
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                      <span className="font-mono-tabular text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                        {itemAcc !== null
                          ? `${itemAcc}% (${item.correctCount}/${item.attemptsCount})`
                          : 'Untested'}
                      </span>
                      <div className="flex items-center gap-1">
                        {onConvertQuestionToFlashcard && (
                          <button
                            type="button"
                            onClick={() => onConvertQuestionToFlashcard(item)}
                            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                          >
                            <Layers className="h-3 w-3" />
                            <span>To Card</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingQuestion(item);
                            setQuestionModalOpen(true);
                          }}
                          aria-label="Edit question"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuestionToDelete(item)}
                          aria-label="Delete question"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modals & Confirm Dialogs */}
      <QuizQuestionModal
        open={questionModalOpen}
        editingQuestion={editingQuestion}
        availableSubjects={filterSubjects}
        existingTopics={allCombinedTopics}
        onClose={() => {
          setQuestionModalOpen(false);
          setEditingQuestion(null);
        }}
        onSubmit={(input) => {
          if (editingQuestion) {
            onUpdateQuestion(editingQuestion.id, input);
          } else {
            onAddQuestion(input);
          }
          setQuestionModalOpen(false);
          setEditingQuestion(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(questionToDelete)}
        title="Delete Practice Question?"
        description={
          questionToDelete
            ? `Remove this ${questionToDelete.subject} (${questionToDelete.topic}) question from your Quiz Studio bank?`
            : ''
        }
        confirmLabel="Delete Question"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (questionToDelete) {
            onDeleteQuestion(questionToDelete.id);
          }
          setQuestionToDelete(null);
        }}
        onCancel={() => setQuestionToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(attemptToDelete)}
        title="Delete Quiz Attempt Record?"
        description="This removes this quiz attempt from your attempt history."
        confirmLabel="Delete Record"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (attemptToDelete) {
            onDeleteAttempt(attemptToDelete.id);
          }
          setAttemptToDelete(null);
        }}
        onCancel={() => setAttemptToDelete(null)}
      />
    </div>
  );
};
