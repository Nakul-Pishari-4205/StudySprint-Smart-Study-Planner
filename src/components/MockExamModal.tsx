import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  GraduationCap,
  Loader2,
  Plus,
  Send,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ExamCountdown,
  QuizAttemptRecord,
  QuizDifficulty,
  QuizQuestion,
  QuizQuestionInput,
  QuizQuestionResult,
  SubjectPreferencesMap,
} from '../types/study';
import { buildWeakTopicsFromResults } from '../utils/quizAnalytics';
import {
  deterministicShuffle,
  evaluateQuizResponse,
  formatResultUserAnswer,
  getQuizFormatMeta,
  type QuizUserResponse,
} from '../utils/quizFormats';
import { getLocalDateString } from '../utils/dateUtils';
import { generateId } from '../utils/storage';
import { SubjectBadge } from './SubjectBadge';
import { QuizFormatQuestionBody } from './QuizFormatQuestionBody';

interface MockExamModalProps {
  open: boolean;
  onClose: () => void;
  exam?: ExamCountdown | null;
  linkedChapters?: string[];
  availableSubjects: string[];
  quizBank: QuizQuestion[];
  subjectPreferences: SubjectPreferencesMap;
  isOnline: boolean;
  onCompleteAttempt: (attempt: QuizAttemptRecord) => void;
  onSaveGeneratedQuestions?: (questions: QuizQuestionInput[]) => void;
}

type Stage = 'config' | 'running' | 'results';

interface WrongAnswerCoaching {
  questionId: string;
  topic: string;
  whyWrong: string;
  keyConcept: string;
  memoryTip: string;
}

function formatClock(secs: number): string {
  const safe = Math.max(0, secs);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const MockExamModal: React.FC<MockExamModalProps> = ({
  open,
  onClose,
  exam,
  linkedChapters = [],
  availableSubjects,
  quizBank,
  subjectPreferences,
  isOnline,
  onCompleteAttempt,
  onSaveGeneratedQuestions,
}) => {
  const [stage, setStage] = useState<Stage>('config');
  const [source, setSource] = useState<'bank' | 'ai'>('bank');
  const [subject, setSubject] = useState<string>(
    exam?.subject || availableSubjects[0] || 'All'
  );
  const [questionCount, setQuestionCount] = useState<number>(8);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(15);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [generating, setGenerating] = useState<boolean>(false);
  const [configError, setConfigError] = useState<string>('');

  // Running exam state
  const [paper, setPaper] = useState<QuizQuestion[]>([]);
  const [paperIsAI, setPaperIsAI] = useState<boolean>(false);
  const [savedPaperToBank, setSavedPaperToBank] = useState<boolean>(false);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [responses, setResponses] = useState<Record<string, QuizUserResponse>>({});
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [secondsLeft, setSecondsLeft] = useState<number>(15 * 60);
  const startedAtRef = useRef<number>(Date.now());
  const submittedRef = useRef<boolean>(false);

  // Results & AI coach state
  const [attempt, setAttempt] = useState<QuizAttemptRecord | null>(null);
  const [coachingBusy, setCoachingBusy] = useState<boolean>(false);
  const [coachingError, setCoachingError] = useState<string>('');
  const [coachingItems, setCoachingItems] = useState<WrongAnswerCoaching[]>([]);

  // Reset modal cleanly when reopened or exam changes
  useEffect(() => {
    if (!open) return;
    setStage('config');
    setSubject(exam?.subject || (quizBank[0]?.subject ?? availableSubjects[0] ?? 'All'));
    setConfigError('');
    setGenerating(false);
    setPaper([]);
    setPaperIsAI(false);
    setSavedPaperToBank(false);
    setCurrentIndex(0);
    setResponses({});
    setFlaggedIds(new Set());
    setAttempt(null);
    setCoachingItems([]);
    setCoachingError('');
    submittedRef.current = false;

    // Prefer bank when enough questions exist, otherwise suggest AI if online
    const matchingBank = quizBank.filter(
      (q) => !exam?.subject || q.subject.toLowerCase() === exam.subject.toLowerCase()
    );
    setSource(matchingBank.length >= 3 ? 'bank' : isOnline ? 'ai' : 'bank');
  }, [open, exam?.id, exam?.subject, quizBank, availableSubjects, isOnline]);

  const matchingBankQuestions = useMemo(() => {
    if (subject === 'All' || !subject) return quizBank;
    return quizBank.filter((q) => q.subject.toLowerCase() === subject.toLowerCase());
  }, [quizBank, subject]);

  const subjectChoices = useMemo(() => {
    const set = new Set<string>(availableSubjects);
    for (const q of quizBank) {
      if (q.subject.trim()) set.add(q.subject.trim());
    }
    return Array.from(set);
  }, [availableSubjects, quizBank]);

  const finalizeExam = () => {
    if (submittedRef.current || paper.length === 0) return;
    submittedRef.current = true;

    const results: QuizQuestionResult[] = paper.map((q) => {
      const rawResp = responses[q.id] ?? {};
      const effectiveResp: QuizUserResponse =
        q.format === 'ordering' && !rawResp.orderingAnswer && q.orderingItems
          ? {
              ...rawResp,
              orderingAnswer: deterministicShuffle(q.orderingItems, `${q.id}-order`),
            }
          : rawResp;
      return evaluateQuizResponse(q, effectiveResp).resultPayload;
    });

    const correctCount = results.filter((r) => r.isCorrect).length;
    const totalQuestions = results.length;
    const accuracyPercent = Math.round((correctCount / Math.max(1, totalQuestions)) * 100);
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - startedAtRef.current) / 1000)
    );
    const sessionTopics = buildWeakTopicsFromResults(results, paper);
    const weakTopics = sessionTopics.filter((t) => t.accuracyPercent < 75);

    const record: QuizAttemptRecord = {
      id: generateId('mock'),
      date: getLocalDateString(),
      subjectFilter: subject === 'All' ? 'All' : subject,
      ...(exam?.id ? { examId: exam.id } : {}),
      ...(exam?.name ? { examName: exam.name } : {}),
      timeLimitMinutes,
      flaggedCount: flaggedIds.size,
      mode: 'mock-exam',
      totalQuestions,
      correctCount,
      accuracyPercent,
      durationSeconds,
      weakTopics,
      questionResults: results,
      completedAt: new Date().toISOString(),
    };

    setAttempt(record);
    setStage('results');
    onCompleteAttempt(record);
  };

  // Countdown timer when running
  useEffect(() => {
    if (!open || stage !== 'running') return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          window.setTimeout(() => finalizeExam(), 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  });

  const handleStartExam = async () => {
    setConfigError('');

    if (source === 'bank') {
      if (matchingBankQuestions.length === 0) {
        setConfigError(
          'No questions in your Question Bank match this subject. Switch to "Generate Paper with AI" or choose All Subjects.'
        );
        return;
      }
      const shuffled = [...matchingBankQuestions].sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, Math.min(questionCount, shuffled.length));
      setPaper(selected);
      setPaperIsAI(false);
      setSavedPaperToBank(true);
      setCurrentIndex(0);
      setSecondsLeft(timeLimitMinutes * 60);
      startedAtRef.current = Date.now();
      submittedRef.current = false;
      setStage('running');
      return;
    }

    if (!isOnline) {
      setConfigError('Generating a fresh mock exam paper requires Online mode.');
      return;
    }

    setGenerating(true);
    try {
      const response = await fetch('/api/ai/generate-mock-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          examName: exam?.name || `${subject} Mock Exam`,
          subject: subject === 'All' ? availableSubjects[0] || 'General' : subject,
          chapters: linkedChapters.slice(0, 15),
          questionCount,
          difficulty,
        }),
      });
      const data = (await response.json()) as {
        questions?: QuizQuestionInput[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Could not generate a mock exam paper right now.');
      }

      const nowIso = new Date().toISOString();
      const hydrated: QuizQuestion[] = data.questions.map((item, idx) => ({
        ...item,
        id: `ai-mock-${Date.now()}-${idx}`,
        attemptsCount: 0,
        correctCount: 0,
        createdAt: nowIso,
      }));
      setPaper(hydrated);
      setPaperIsAI(true);
      setSavedPaperToBank(false);
      setCurrentIndex(0);
      setSecondsLeft(timeLimitMinutes * 60);
      startedAtRef.current = Date.now();
      submittedRef.current = false;
      setStage('running');
    } catch (error) {
      setConfigError(
        error instanceof Error ? error.message : 'Unable to generate mock exam paper.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleExplainMistakes = async () => {
    if (!attempt || coachingBusy) return;
    if (!isOnline) {
      setCoachingError('AI Wrong-Answer Coach needs Online mode.');
      return;
    }
    const wrongPayload = attempt.questionResults
      .filter((r) => !r.isCorrect)
      .slice(0, 10)
      .map((r) => {
        const q = paper.find((item) => item.id === r.questionId);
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
        coaching?: WrongAnswerCoaching[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.coaching)) {
        throw new Error(data.error || 'Could not load AI explanations.');
      }
      setCoachingItems(data.coaching);
    } catch (error) {
      setCoachingError(
        error instanceof Error ? error.message : 'Unable to reach AI Coach right now.'
      );
    } finally {
      setCoachingBusy(false);
    }
  };

  const handleSavePaperToBank = () => {
    if (!onSaveGeneratedQuestions || savedPaperToBank || !paperIsAI) return;
    const inputs: QuizQuestionInput[] = paper.map((q) => ({
      subject: q.subject,
      topic: q.topic,
      format: q.format,
      prompt: q.prompt,
      options: q.options,
      correctOptionIndex: q.correctOptionIndex,
      correctOptionIndices: q.correctOptionIndices,
      acceptedAnswers: q.acceptedAnswers,
      numericAnswer: q.numericAnswer,
      numericTolerance: q.numericTolerance,
      matchingPairs: q.matchingPairs,
      orderingItems: q.orderingItems,
      assertionText: q.assertionText,
      reasonText: q.reasonText,
      expectedAnswer: q.expectedAnswer,
      explanation: q.explanation,
      difficulty: q.difficulty,
    }));
    onSaveGeneratedQuestions(inputs);
    setSavedPaperToBank(true);
  };

  if (!open) return null;

  const currentQuestion = paper[currentIndex] ?? null;
  const isAnswered = (q: QuizQuestion) => {
    const r = responses[q.id];
    if (!r) return false;
    switch (q.format) {
      case 'mcq':
      case 'true-false':
      case 'assertion-reason':
        return r.selectedOptionIndex !== undefined && r.selectedOptionIndex !== null;
      case 'multi-select':
        return (r.selectedOptionIndices?.length ?? 0) > 0;
      case 'numeric':
        return (
          r.numericInput !== undefined &&
          r.numericInput !== null &&
          String(r.numericInput).trim() !== ''
        );
      case 'matching':
        return (
          Boolean(q.matchingPairs?.length) &&
          (r.matchingAnswer ?? []).filter((v) => Boolean(v && v.trim())).length ===
            (q.matchingPairs?.length ?? 0)
        );
      case 'ordering':
        return Boolean(r.orderingAnswer && r.orderingAnswer.length > 0);
      case 'fill-blank':
      case 'recall':
      default:
        return (r.textInput ?? '').trim().length > 0;
    }
  };
  const answeredCount = paper.filter(isAnswered).length;
  const timeLow = secondsLeft <= 120;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Timed Mock Exam"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#121216]">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-orange-600/15 text-orange-600 dark:text-orange-400">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-bold text-zinc-900 dark:text-zinc-50">
                {exam?.name ? `${exam.name} — Mock Exam` : 'Timed Mock Exam'}
              </h2>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                {stage === 'config'
                  ? 'Simulate exam conditions with countdown timer and question navigator'
                  : stage === 'running'
                    ? `${answeredCount} of ${paper.length} answered · ${flaggedIds.size} flagged`
                    : 'Exam submitted and saved to your history'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {stage === 'running' && (
              <div
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono-tabular text-sm font-bold ${
                  timeLow
                    ? 'border-red-500/50 bg-red-500/15 text-red-700 dark:text-red-300'
                    : 'border-zinc-300 bg-zinc-50 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatClock(secondsLeft)}</span>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close mock exam"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* STAGE 1: CONFIG */}
          {stage === 'config' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSource('bank')}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    source === 'bank'
                      ? 'border-orange-500 bg-orange-500/10'
                      : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12]'
                  }`}
                >
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    From Question Bank (Offline Ready)
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Pulls {matchingBankQuestions.length} matching questions saved in your Quiz
                    Studio.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSource('ai')}
                  className={`rounded-xl border p-4 text-left transition-colors ${
                    source === 'ai'
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12]'
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    <Sparkles className="h-4 w-4 text-indigo-500" />
                    <span>Generate Fresh Paper with AI</span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Builds a balanced paper covering your syllabus chapters (Online mode).
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Subject
                  </label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  >
                    {source === 'bank' && <option value="All">All Subjects</option>}
                    {subjectChoices.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Questions
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  >
                    <option value={5}>5 questions</option>
                    <option value={8}>8 questions</option>
                    <option value={10}>10 questions</option>
                    <option value={12}>12 questions</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Time Limit
                  </label>
                  <select
                    value={timeLimitMinutes}
                    onChange={(e) => setTimeLimitMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  >
                    <option value={5}>5 minutes</option>
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>
              </div>

              {source === 'ai' && (
                <div className="space-y-2.5 rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                      Difficulty Level
                    </span>
                    <div className="inline-flex gap-1.5">
                      {(['easy', 'medium', 'hard'] as const).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setDifficulty(level)}
                          className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                            difficulty === level
                              ? 'bg-indigo-600 text-white'
                              : 'border border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                  {linkedChapters.length > 0 && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      Covering {linkedChapters.length} linked syllabus chapters:{' '}
                      <span className="font-medium text-zinc-800 dark:text-zinc-200">
                        {linkedChapters.slice(0, 5).join(', ')}
                        {linkedChapters.length > 5 ? '…' : ''}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {configError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{configError}</span>
                </div>
              )}
            </div>
          )}

          {/* STAGE 2: RUNNING */}
          {stage === 'running' && currentQuestion && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
              {/* Main Question Area */}
              <div className="space-y-5 lg:col-span-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
                      Q{currentIndex + 1} / {paper.length}
                    </span>
                    <SubjectBadge
                      subject={currentQuestion.subject}
                      preferences={subjectPreferences}
                      size="sm"
                    />
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${getQuizFormatMeta(currentQuestion.format).badgeClass}`}
                    >
                      {getQuizFormatMeta(currentQuestion.format).label}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {currentQuestion.topic}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setFlaggedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(currentQuestion.id)) next.delete(currentQuestion.id);
                        else next.add(currentQuestion.id);
                        return next;
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      flaggedIds.has(currentQuestion.id)
                        ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        : 'border-zinc-300 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>{flaggedIds.has(currentQuestion.id) ? 'Flagged' : 'Flag'}</span>
                  </button>
                </div>

                <h3 className="font-display text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
                  {currentQuestion.prompt}
                </h3>

                <QuizFormatQuestionBody
                  question={currentQuestion}
                  response={responses[currentQuestion.id] ?? {}}
                  onChangeResponse={(nextResp) =>
                    setResponses((prev) => ({
                      ...prev,
                      [currentQuestion.id]: nextResp,
                    }))
                  }
                  mode="mock-exam"
                />

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-semibold text-zinc-700 disabled:opacity-40 dark:border-zinc-700 dark:text-zinc-300"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Previous</span>
                  </button>

                  {currentIndex < paper.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => Math.min(paper.length - 1, i + 1))}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={finalizeExam}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Submit Exam</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Right Question Navigator */}
              <aside className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Question Navigator
                </p>
                <div className="mt-3 grid grid-cols-5 gap-1.5 lg:grid-cols-4">
                  {paper.map((q, idx) => {
                    const answered = isAnswered(q);
                    const flagged = flaggedIds.has(q.id);
                    const active = idx === currentIndex;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`relative flex h-9 items-center justify-center rounded-lg border font-mono-tabular text-xs font-bold transition-colors ${
                          active
                            ? 'border-orange-500 bg-orange-600 text-white'
                            : flagged
                              ? 'border-amber-500 bg-amber-500/20 text-amber-800 dark:text-amber-200'
                              : answered
                                ? 'border-teal-500/50 bg-teal-500/15 text-teal-800 dark:text-teal-300'
                                : 'border-zinc-300 bg-white text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 space-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <p>Teal: Answered ({answeredCount})</p>
                  <p>Amber: Flagged ({flaggedIds.size})</p>
                </div>
              </aside>
            </div>
          )}

          {/* STAGE 3: RESULTS & AI WRONG-ANSWER COACH */}
          {stage === 'results' && attempt && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <p className="text-[11px] text-zinc-500">Score</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                    {attempt.correctCount} / {attempt.totalQuestions}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <p className="text-[11px] text-zinc-500">Accuracy</p>
                  <p
                    className={`mt-1 font-mono-tabular text-2xl font-bold ${
                      attempt.accuracyPercent >= 75
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {attempt.accuracyPercent}%
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <p className="text-[11px] text-zinc-500">Time Taken</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                    {formatClock(attempt.durationSeconds)}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <p className="text-[11px] text-zinc-500">Flagged</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {attempt.flaggedCount ?? 0}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {attempt.correctCount < attempt.totalQuestions && (
                  <button
                    type="button"
                    disabled={coachingBusy || !isOnline}
                    onClick={() => void handleExplainMistakes()}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {coachingBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span>
                      {coachingBusy
                        ? 'Coaching your mistakes…'
                        : 'Explain My Mistakes with AI'}
                    </span>
                  </button>
                )}

                {paperIsAI && onSaveGeneratedQuestions && (
                  <button
                    type="button"
                    disabled={savedPaperToBank}
                    onClick={handleSavePaperToBank}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 disabled:opacity-50 dark:text-teal-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{savedPaperToBank ? 'Paper Saved to Bank' : 'Save Paper to Quiz Bank'}</span>
                  </button>
                )}
              </div>

              {coachingError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{coachingError}</span>
                </div>
              )}

              {attempt.weakTopics.length > 0 && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4" />
                    <span>Topics to Revise (&lt; 75% accuracy)</span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {attempt.weakTopics.map((wt) => (
                      <span
                        key={`${wt.subject}-${wt.topic}`}
                        className="rounded-md border border-amber-500/30 bg-white/70 px-2.5 py-1 text-xs font-medium text-amber-900 dark:bg-black/30 dark:text-amber-200"
                      >
                        {wt.topic} ({Math.round(wt.accuracyPercent)}%)
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {paper.map((q, idx) => {
                  const res = attempt.questionResults[idx];
                  const coach = coachingItems.find((c) => c.questionId === q.id);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-4 ${
                        res?.isCorrect
                          ? 'border-emerald-500/30 bg-emerald-500/5'
                          : 'border-red-500/30 bg-red-500/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${getQuizFormatMeta(q.format).badgeClass}`}
                          >
                            {getQuizFormatMeta(q.format).shortLabel}
                          </span>
                          <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {idx + 1}. {q.prompt}
                          </p>
                        </div>
                        {res?.isCorrect ? (
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                        ) : (
                          <XCircle className="h-5 w-5 shrink-0 text-red-500" />
                        )}
                      </div>
                      {res && (
                        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                          <strong>Your Answer:</strong> {formatResultUserAnswer(res, q)}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                        <strong>Expected:</strong> {q.expectedAnswer}
                      </p>
                      {q.explanation && (
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          {q.explanation}
                        </p>
                      )}
                      {coach && (
                        <div className="mt-3 space-y-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-950 dark:text-indigo-200">
                          <p>
                            <strong>Why it tripped you up:</strong> {coach.whyWrong}
                          </p>
                          <p>
                            <strong>Key Concept:</strong> {coach.keyConcept}
                          </p>
                          <p>
                            <strong>Memory Tip:</strong> {coach.memoryTip}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-200 px-5 py-3.5 dark:border-zinc-800">
          {stage === 'config' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={generating}
                onClick={() => void handleStartExam()}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
              >
                {generating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <GraduationCap className="h-4 w-4" />
                )}
                <span>{generating ? 'Generating Exam Paper…' : 'Start Timed Exam'}</span>
              </button>
            </>
          )}

          {stage === 'running' && (
            <button
              type="button"
              onClick={finalizeExam}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Finish &amp; Submit Now</span>
            </button>
          )}

          {stage === 'results' && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-500"
            >
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
