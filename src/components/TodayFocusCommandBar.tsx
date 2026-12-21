import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Brain,
  CheckSquare,
  Clock,
  FileSearch,
  FileText,
  Flame,
  Layers,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  ExamCountdown,
  NavSection,
  StudyNoteInput,
  StudySessionInput,
  StudyTask,
} from '../types/study';
import type { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import { daysBetweenLocalDates, getLocalDateString } from '../utils/dateUtils';

type CaptureMode = 'task' | 'note' | 'session';

interface TodayFocusCommandBarProps {
  availableSubjects: string[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  dueFlashcardsCount: number;
  notesCount?: number;
  quizAnalytics?: QuizAnalyticsSummary;
  weakestSubject: {
    subject: string;
    averageConfidence: number;
  } | null;
  onStartFocusTimer: (subject: string, minutes?: number) => void;
  onAddTask: (title: string, subject: string) => void;
  onSaveQuickNote?: (input: StudyNoteInput) => void;
  onQuickLogSession: (input: StudySessionInput) => void;
  onNavigate: (section: NavSection) => void;
}

export const TodayFocusCommandBar: React.FC<TodayFocusCommandBarProps> = ({
  availableSubjects,
  exams,
  tasks,
  dueFlashcardsCount,
  notesCount = 0,
  quizAnalytics,
  weakestSubject,
  onStartFocusTimer,
  onAddTask,
  onSaveQuickNote,
  onQuickLogSession,
  onNavigate,
}) => {
  const todayStr = getLocalDateString();
  const fallbackSubject = availableSubjects[0] || 'General';

  const priorityPlan = useMemo(() => {
    const nearestExam = exams
      .map((e) => ({
        exam: e,
        daysLeft: daysBetweenLocalDates(todayStr, e.date),
      }))
      .filter((x) => x.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0];

    const weakTopic = quizAnalytics?.weakTopics[0];
    const openUrgentTask = tasks.find(
      (t) => !t.completed && t.dueDate && daysBetweenLocalDates(todayStr, t.dueDate) <= 3
    );

    if (nearestExam && nearestExam.daysLeft <= 14) {
      const targetSubject = nearestExam.exam.subject || fallbackSubject;
      return {
        kicker:
          nearestExam.daysLeft === 0
            ? 'Exam Today'
            : `Exam Priority · ${nearestExam.daysLeft}d left`,
        headline: `${nearestExam.exam.name}${nearestExam.exam.subject ? ` (${nearestExam.exam.subject})` : ''}`,
        detail:
          weakTopic && (!nearestExam.exam.subject || weakTopic.subject === nearestExam.exam.subject)
            ? `Lowest recent accuracy in ${weakTopic.topic} (${weakTopic.accuracyPercent}%). Run a focused block before reviewing full papers.`
            : 'Lock in a focused revision sprint on unmastered chapters and high-yield recall.',
        subject: targetSubject,
        durationMinutes: 25,
        secondaryLabel: 'Exam Prep Hub',
        secondaryNav: 'exam-prep' as NavSection,
      };
    }

    if (dueFlashcardsCount > 0) {
      const focusSubject = weakestSubject?.subject || fallbackSubject;
      return {
        kicker: `Memory Queue · ${dueFlashcardsCount} due`,
        headline: `Clear your ${dueFlashcardsCount} spaced-repetition flashcards`,
        detail:
          'Active recall while retention is fresh keeps long-term memory curves steep with minimal effort.',
        subject: focusSubject,
        durationMinutes: 20,
        secondaryLabel: 'Review Cards',
        secondaryNav: 'flashcards' as NavSection,
      };
    }

    if (weakTopic) {
      return {
        kicker: `Weak Topic Alert · ${weakTopic.accuracyPercent}% accuracy`,
        headline: `${weakTopic.topic} · ${weakTopic.subject}`,
        detail:
          'Review core notes for 25 minutes, then re-test missed questions in Quiz Studio to raise accuracy above 75%.',
        subject: weakTopic.subject,
        durationMinutes: 25,
        secondaryLabel: 'Drill in Quiz Studio',
        secondaryNav: 'quiz' as NavSection,
      };
    }

    if (openUrgentTask) {
      return {
        kicker: 'Deadline Priority',
        headline: openUrgentTask.title,
        detail: `${openUrgentTask.subject} · Due ${openUrgentTask.dueDate}. Knock this out first to keep the rest of your day clear.`,
        subject: openUrgentTask.subject,
        durationMinutes: 25,
        secondaryLabel: 'View Tasks',
        secondaryNav: 'tasks' as NavSection,
      };
    }

    const suggestedSubject = weakestSubject?.subject || fallbackSubject;
    return {
      kicker: 'Today Focus Sprint',
      headline: weakestSubject
        ? `Boost confidence in ${weakestSubject.subject}`
        : `Start a focused sprint in ${suggestedSubject}`,
      detail: weakestSubject
        ? `Currently your lowest confidence area (${weakestSubject.averageConfidence.toFixed(1)}/5). One 25-minute deep block shifts your momentum.`
        : 'Pick your top topic and kick off a distraction-free 25-minute Pomodoro session.',
      subject: suggestedSubject,
      durationMinutes: 25,
      secondaryLabel: 'Open Planner',
      secondaryNav: 'planner' as NavSection,
    };
  }, [
    exams,
    todayStr,
    fallbackSubject,
    quizAnalytics,
    tasks,
    dueFlashcardsCount,
    weakestSubject,
  ]);

  const [captureMode, setCaptureMode] = useState<CaptureMode>('task');
  const [captureText, setCaptureText] = useState('');
  const [captureSubject, setCaptureSubject] = useState<string>(
    priorityPlan.subject || fallbackSubject
  );
  const [captureMinutes, setCaptureMinutes] = useState<number>(25);

  const effectiveSubject = availableSubjects.includes(captureSubject)
    ? captureSubject
    : fallbackSubject;

  const handleCaptureSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = captureText.trim();
    if (!text) return;

    if (captureMode === 'task') {
      onAddTask(text, effectiveSubject);
    } else if (captureMode === 'note') {
      onSaveQuickNote?.({
        title: text.slice(0, 70),
        subject: effectiveSubject,
        chapter: '',
        folder: 'Quick Capture',
        content: `## ${text}\n\nCaptured on ${todayStr}`,
        important: false,
      });
    } else {
      const validMins = Math.max(5, Math.min(240, Math.round(captureMinutes || 25)));
      onQuickLogSession({
        date: todayStr,
        subject: effectiveSubject,
        topic: text,
        minutes: validMins,
        confidence: 4,
      });
    }

    setCaptureText('');
  };

  return (
    <section
      aria-label="Today Focus Plan and Quick Capture"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Top Row: Single Clear Daily Priority + One-Click Action */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-orange-600 dark:text-orange-400">
            <Flame className="h-3.5 w-3.5 shrink-0" />
            <span>{priorityPlan.kicker}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-xl">
            {priorityPlan.headline}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-sm">
            {priorityPlan.detail}
          </p>

          {/* Quiet Typographic Quick-Jump Links (zero-pill discipline) */}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            <button
              type="button"
              onClick={() => onNavigate('notes')}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 underline-offset-2 hover:text-orange-600 hover:underline dark:text-zinc-300 dark:hover:text-orange-400 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span>Notes ({notesCount})</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('pdf-study')}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 underline-offset-2 hover:text-orange-600 hover:underline dark:text-zinc-300 dark:hover:text-orange-400 whitespace-nowrap"
            >
              <FileSearch className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Document Hub</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('flashcards')}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 underline-offset-2 hover:text-orange-600 hover:underline dark:text-zinc-300 dark:hover:text-orange-400 whitespace-nowrap"
            >
              <Layers className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>Flashcards ({dueFlashcardsCount} due)</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('quiz')}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 underline-offset-2 hover:text-orange-600 hover:underline dark:text-zinc-300 dark:hover:text-orange-400 whitespace-nowrap"
            >
              <Brain className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Quiz Studio</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('ai-assistant')}
              className="inline-flex items-center gap-1 font-medium text-zinc-700 underline-offset-2 hover:text-orange-600 hover:underline dark:text-zinc-300 dark:hover:text-orange-400 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
              <span>AI Tutor</span>
            </button>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate(priorityPlan.secondaryNav)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <span>{priorityPlan.secondaryLabel}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() =>
              onStartFocusTimer(priorityPlan.subject, priorityPlan.durationMinutes)
            }
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>
              Start {priorityPlan.durationMinutes}m · {priorityPlan.subject}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Unified Quick-Capture Bar (Task / Note / Log Minutes) */}
      <form
        onSubmit={handleCaptureSubmit}
        className="mt-4 flex flex-col gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800/80 md:flex-row md:items-center"
      >
        <div
          role="group"
          aria-label="Quick capture mode"
          className="inline-flex shrink-0 items-center rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
        >
          <button
            type="button"
            onClick={() => setCaptureMode('task')}
            aria-pressed={captureMode === 'task'}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              captureMode === 'task'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Quick Task</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureMode('note')}
            aria-pressed={captureMode === 'note'}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              captureMode === 'note'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Quick Note</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureMode('session')}
            aria-pressed={captureMode === 'session'}
            className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
              captureMode === 'session'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Quick Log</span>
          </button>
        </div>

        <input
          type="text"
          value={captureText}
          onChange={(e) => setCaptureText(e.target.value)}
          maxLength={140}
          placeholder={
            captureMode === 'task'
              ? 'Capture a task (e.g. Solve 10 calculus integrals)...'
              : captureMode === 'note'
                ? 'Save a quick lecture takeaway straight to Notes...'
                : 'What topic did you just finish studying?'
          }
          aria-label="Quick capture input"
          className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:text-sm"
        />

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <select
            aria-label="Quick capture subject"
            value={effectiveSubject}
            onChange={(e) => setCaptureSubject(e.target.value)}
            className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-2 text-xs font-medium text-zinc-800 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
          >
            {availableSubjects.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>

          {captureMode === 'session' && (
            <label className="flex items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300">
              <input
                type="number"
                min={5}
                max={240}
                value={captureMinutes}
                onChange={(e) => setCaptureMinutes(Number(e.target.value) || 25)}
                aria-label="Minutes studied"
                className="w-12 bg-transparent text-right font-mono-tabular font-semibold text-zinc-900 focus:outline-none dark:text-zinc-100"
              />
              <span>min</span>
            </label>
          )}

          <button
            type="submit"
            disabled={!captureText.trim()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 disabled:opacity-45 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>
              {captureMode === 'task'
                ? 'Add Task'
                : captureMode === 'note'
                  ? 'Save Note'
                  : 'Log Session'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
};
