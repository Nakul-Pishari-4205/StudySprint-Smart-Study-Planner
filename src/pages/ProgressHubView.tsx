import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Flame,
  GraduationCap,
  Plus,
  Snowflake,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  CustomStudyChallenge,
  ExamCountdown,
  FlashcardItem,
  QuizAttemptRecord,
  StudySession,
  StudySettings,
  SubjectGradeTarget,
  SyllabusChapter,
} from '../types/study';
import {
  computeExamReadiness,
  computeGamification,
  computeProjectedGpa,
  percentToLetterGrade,
  renderMilestoneSummaryCanvas,
} from '../utils/readinessAndGamification';
import { daysBetweenLocalDates, getLocalDateString } from '../utils/dateUtils';

interface ProgressHubViewProps {
  studentName: string;
  exams: ExamCountdown[];
  chapters: SyllabusChapter[];
  sessions: StudySession[];
  quizAttempts: QuizAttemptRecord[];
  flashcards: FlashcardItem[];
  settings: StudySettings;
  studyStreakDays: number;
  hoursThisWeek: number;
  onUpdateSettings: (partial: Partial<StudySettings>) => void;
  onNavigateToExamPrep: () => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ACCENT_CLASSES: Record<string, string> = {
  orange: 'border-orange-500/35 bg-orange-500/10 text-orange-600 dark:text-orange-300',
  indigo: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300',
  teal: 'border-teal-500/35 bg-teal-500/10 text-teal-600 dark:text-teal-300',
  emerald: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300',
  amber: 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300',
  rose: 'border-rose-500/35 bg-rose-500/10 text-rose-600 dark:text-rose-300',
};

export const ProgressHubView: React.FC<ProgressHubViewProps> = ({
  studentName,
  exams,
  chapters,
  sessions,
  quizAttempts,
  flashcards,
  settings,
  studyStreakDays,
  hoursThisWeek,
  onUpdateSettings,
  onNavigateToExamPrep,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [newSubject, setNewSubject] = useState(settings.selectedSubjects[0] ?? 'Mathematics');
  const [newTargetPct, setNewTargetPct] = useState(90);
  const [newCurrentPct, setNewCurrentPct] = useState(82);
  const [newCredits, setNewCredits] = useState(4);
  const [newExamWeight, setNewExamWeight] = useState(40);

  const [challengeTitle, setChallengeTitle] = useState('');
  const [challengeMetric, setChallengeMetric] = useState<CustomStudyChallenge['metric']>('minutes');
  const [challengeTarget, setChallengeTarget] = useState(120);
  const [challengePeriod, setChallengePeriod] = useState<CustomStudyChallenge['period']>('weekly');

  const gradeTargets = settings.subjectGradeTargets ?? [];
  const customChallenges = settings.customChallenges ?? [];
  const streakFreezes = settings.streakFreezes ?? 2;
  const streakFreezeDates = settings.streakFreezeDates ?? [];
  const today = getLocalDateString();
  const freezeUsedToday = streakFreezeDates.includes(today);

  const readinessResults = useMemo(
    () =>
      computeExamReadiness({
        exams,
        chapters,
        sessions,
        quizAttempts,
        flashcards,
        subjectGradeTargets: gradeTargets,
      }),
    [exams, chapters, sessions, quizAttempts, flashcards, gradeTargets]
  );

  const avgReadiness = useMemo(() => {
    if (readinessResults.length === 0) return null;
    return Math.round(
      readinessResults.reduce((sum, r) => sum + r.readinessScore, 0) /
        readinessResults.length
    );
  }, [readinessResults]);

  const gpaSummary = useMemo(() => computeProjectedGpa(gradeTargets), [gradeTargets]);

  const getChallengeProgress = (c: CustomStudyChallenge) => {
    const windowDays = c.period === 'daily' ? 0 : c.period === 'weekend' ? 2 : 6;
    const inWindow = (dateStr: string) => {
      const age = daysBetweenLocalDates(dateStr, today);
      return age >= 0 && age <= windowDays;
    };
    if (c.metric === 'minutes') {
      return Math.round(
        sessions.filter((s) => inWindow(s.date)).reduce((sum, s) => sum + s.minutes, 0)
      );
    }
    if (c.metric === 'sessions') {
      return sessions.filter((s) => inWindow(s.date)).length;
    }
    if (c.metric === 'quizzes') {
      return quizAttempts.filter((a) => inWindow(a.date)).length;
    }
    return flashcards.filter(
      (f) => f.lastReviewedAt && inWindow(f.lastReviewedAt.slice(0, 10))
    ).length;
  };

  const completedChallengesCount = useMemo(
    () =>
      customChallenges.filter(
        (c) => getChallengeProgress(c) >= Math.max(1, c.targetValue)
      ).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [customChallenges, sessions, quizAttempts, flashcards, today]
  );

  const gamification = useMemo(
    () =>
      computeGamification({
        sessions,
        quizAttempts,
        flashcards,
        chapters,
        studyStreakDays,
        dailyStreakGoalMinutes: settings.dailyStreakGoalMinutes,
        customChallengesCompletedCount: completedChallengesCount,
      }),
    [
      sessions,
      quizAttempts,
      flashcards,
      chapters,
      studyStreakDays,
      settings.dailyStreakGoalMinutes,
      completedChallengesCount,
    ]
  );

  // Re-render live milestone summary card canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    renderMilestoneSummaryCanvas(canvasRef.current, {
      studentName,
      level: gamification.level,
      levelTitle: gamification.levelTitle,
      totalXp: gamification.totalXp,
      streakDays: studyStreakDays,
      hoursThisWeek,
      weeklyGoalHours: settings.weeklyGoalHours,
      badgesUnlocked: gamification.unlockedCount,
      avgReadiness,
    });
  }, [
    studentName,
    gamification,
    studyStreakDays,
    hoursThisWeek,
    settings.weeklyGoalHours,
    avgReadiness,
  ]);

  const handleDownloadMilestoneCard = () => {
    if (!canvasRef.current) return;
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `studysprint-milestone-${today}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    onNotify('success', 'Milestone summary PNG downloaded.');
  };

  const handleUseStreakFreeze = () => {
    if (freezeUsedToday) {
      onNotify('info', 'Streak freeze is already active for today.');
      return;
    }
    if (streakFreezes <= 0) {
      onNotify('error', 'No streak freezes remaining.');
      return;
    }
    onUpdateSettings({
      streakFreezes: streakFreezes - 1,
      streakFreezeDates: [...streakFreezeDates, today],
    });
    onNotify('success', 'Streak freeze activated for today. Your streak is protected!');
  };

  const handleAddOrUpdateGradeTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubject = newSubject.trim();
    if (!cleanSubject) return;
    const nextItem: SubjectGradeTarget = {
      subject: cleanSubject,
      targetPercent: Math.max(0, Math.min(100, Number(newTargetPct) || 90)),
      currentPercent: Math.max(0, Math.min(100, Number(newCurrentPct) || 80)),
      creditWeight: Math.max(0.5, Math.min(20, Number(newCredits) || 4)),
      examWeightPercent: Math.max(0, Math.min(100, Number(newExamWeight) || 40)),
    };
    const filtered = gradeTargets.filter(
      (g) => g.subject.toLowerCase() !== cleanSubject.toLowerCase()
    );
    onUpdateSettings({ subjectGradeTargets: [...filtered, nextItem] });
    onNotify('success', `Saved grade target for ${cleanSubject}.`);
  };

  const handleDeleteGradeTarget = (subject: string) => {
    onUpdateSettings({
      subjectGradeTargets: gradeTargets.filter((g) => g.subject !== subject),
    });
  };

  const handleAddChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    const title = challengeTitle.trim();
    if (!title) return;
    const created: CustomStudyChallenge = {
      id: `ch-${Date.now()}`,
      title,
      metric: challengeMetric,
      targetValue: Math.max(1, Number(challengeTarget) || 1),
      period: challengePeriod,
      createdAt: new Date().toISOString(),
    };
    onUpdateSettings({ customChallenges: [...customChallenges, created] });
    setChallengeTitle('');
    onNotify('success', `Added challenge "${title}".`);
  };

  const handleDeleteChallenge = (id: string) => {
    onUpdateSettings({
      customChallenges: customChallenges.filter((c) => c.id !== id),
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Readiness, GPA & XP Hub
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Track predicted exam scores, target GPA, study XP levels, badges, and shareable milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadMilestoneCard}
          className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500"
        >
          <Download className="h-4 w-4" />
          <span>Download Milestone PNG</span>
        </button>
      </div>

      {/* Top Level XP & Streak Freeze Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418] lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-orange-500 text-white shadow-sm">
                <Trophy className="h-6 w-6" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Level {gamification.level} · {gamification.levelTitle}
                </p>
                <p className="font-display text-2xl font-bold text-zinc-900 font-mono-tabular dark:text-white">
                  {gamification.totalXp.toLocaleString()} XP
                </p>
                {gamification.challengeBonusXp > 0 && (
                  <p className="mt-0.5 font-mono-tabular text-[11px] font-medium text-teal-600 dark:text-teal-400">
                    Includes +{gamification.challengeBonusXp} XP from completed challenges
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Next level</p>
              <p className="font-mono-tabular text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                {gamification.xpIntoLevel} / {gamification.xpForNextLevel} XP
              </p>
            </div>
          </div>
          <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-400 to-orange-500 transition-all duration-500"
              style={{ width: `${gamification.levelProgressPercent}%` }}
            />
          </div>

          {/* Daily Micro-Goals */}
          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {gamification.dailyMicroGoals.map((goal) => (
              <div
                key={goal.id}
                className={`rounded-xl border p-3 ${
                  goal.done
                    ? 'border-emerald-500/40 bg-emerald-500/10'
                    : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E12]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                    {goal.label}
                  </span>
                  {goal.done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                </div>
                <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
                  {goal.current} / {goal.target}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Streak Freeze & GPA Card */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                <Flame className="h-4 w-4 text-orange-500" />
                Active Streak
              </span>
              <span className="font-mono-tabular text-lg font-bold text-orange-600 dark:text-orange-400">
                {studyStreakDays} days
              </span>
            </div>
            <div className="mt-3 rounded-xl border border-sky-500/30 bg-sky-500/10 p-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                  <Snowflake className="h-4 w-4" />
                  Streak Freezes
                </span>
                <span className="font-mono-tabular text-sm font-bold text-sky-700 dark:text-sky-200">
                  {streakFreezes} left
                </span>
              </div>
              <button
                type="button"
                onClick={handleUseStreakFreeze}
                disabled={freezeUsedToday || streakFreezes <= 0}
                className="mt-2.5 w-full rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {freezeUsedToday ? 'Freeze Active Today' : 'Protect Today with Freeze'}
              </button>
              <p className="mt-2 text-[11px] leading-snug text-sky-800/85 dark:text-sky-200/80">
                {freezeUsedToday
                  ? 'Protected today — resting today keeps your active streak intact.'
                  : streakFreezes > 0
                    ? `Protects your current streak on planned rest days (${streakFreezeDates.length} total used).`
                    : 'No freezes left — stay on target daily to keep your streak going.'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <GraduationCap className="h-4 w-4 text-indigo-500" />
                Projected GPA
              </span>
              <span className="font-mono-tabular text-xl font-bold text-zinc-900 dark:text-white">
                {gpaSummary.gpa !== null ? gpaSummary.gpa.toFixed(2) : '—'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {gpaSummary.totalCredits > 0
                ? `Across ${gpaSummary.totalCredits} weighted credits (4.0 scale)`
                : 'Add grade targets below to estimate your GPA.'}
            </p>
          </div>
        </div>
      </div>

      {/* Exam Readiness Score & Grade Predictor */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              <TrendingUp className="h-5 w-5 text-teal-500" />
              Exam Readiness & Grade Predictor
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Blends syllabus completion, recent study hours, confidence, quiz accuracy, and SM-2 mastery.
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToExamPrep}
            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Open Exam Prep Hub
          </button>
        </div>

        {readinessResults.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            No exams added yet. Create an exam countdown in Exam Prep Hub to unlock live readiness predictions.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {readinessResults.map((r) => (
              <div
                key={r.exam.id}
                className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {r.exam.name}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {r.exam.subject} · {r.daysLeft >= 0 ? `${r.daysLeft}d left` : 'Past exam'}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono-tabular text-lg font-bold text-zinc-900 dark:text-white">
                      {r.readinessScore}%
                    </span>
                    <p className="text-[11px] font-medium text-teal-600 dark:text-teal-400">
                      Est. {r.predictedPercent}% ({r.predictedLetter})
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    className={`h-full rounded-full ${
                      r.status === 'on-track'
                        ? 'bg-emerald-500'
                        : r.status === 'needs-focus'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${r.readinessScore}%` }}
                  />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                  <div>
                    Syllabus: <span className="font-mono-tabular font-semibold">{r.syllabusPercent}%</span>
                  </div>
                  <div>
                    Quizzes:{' '}
                    <span className="font-mono-tabular font-semibold">
                      {r.quizPercent !== null ? `${r.quizPercent}%` : '—'}
                    </span>
                  </div>
                  <div>
                    Recent: <span className="font-mono-tabular font-semibold">{r.recentHours}h</span>
                  </div>
                </div>
                <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                  {r.recommendation}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Target Grade & GPA Tracker */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
          <Target className="h-5 w-5 text-indigo-500" />
          Target Grade & GPA Tracker
        </h2>
        <form
          onSubmit={handleAddOrUpdateGradeTarget}
          className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-6"
        >
          <input
            type="text"
            list="grade-subject-options"
            value={newSubject}
            onChange={(e) => setNewSubject(e.target.value)}
            placeholder="Subject"
            className="col-span-2 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:col-span-2"
          />
          <datalist id="grade-subject-options">
            {settings.selectedSubjects.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          <input
            type="number"
            min={0}
            max={100}
            value={newCurrentPct}
            onChange={(e) => setNewCurrentPct(Number(e.target.value))}
            placeholder="Current %"
            aria-label="Current percentage"
            className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-2 font-mono-tabular text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={newTargetPct}
            onChange={(e) => setNewTargetPct(Number(e.target.value))}
            placeholder="Target %"
            aria-label="Target percentage"
            className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-2 font-mono-tabular text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
          />
          <input
            type="number"
            min={0.5}
            max={20}
            step={0.5}
            value={newCredits}
            onChange={(e) => setNewCredits(Number(e.target.value))}
            placeholder="Credits"
            aria-label="Credit weight"
            className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-2 font-mono-tabular text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
          />
          <div className="flex gap-1.5">
            <input
              type="number"
              min={0}
              max={100}
              value={newExamWeight}
              onChange={(e) => setNewExamWeight(Number(e.target.value))}
              placeholder="Exam %"
              aria-label="Exam weight percent"
              className="w-full min-w-0 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-2 font-mono-tabular text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-3 text-white hover:bg-indigo-500"
              aria-label="Save grade target"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </form>

        {gradeTargets.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th className="py-2 pr-3 font-medium">Subject</th>
                  <th className="px-2 py-2 font-medium">Current</th>
                  <th className="px-2 py-2 font-medium">Target</th>
                  <th className="px-2 py-2 font-medium">Credits</th>
                  <th className="px-2 py-2 font-medium">Exam Weight</th>
                  <th className="px-2 py-2 font-medium">Gap</th>
                  <th className="py-2 pl-2 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/70 dark:divide-zinc-800/70">
                {gradeTargets.map((g) => {
                  const cur = g.currentPercent ?? 0;
                  const gap = g.targetPercent - cur;
                  return (
                    <tr key={g.subject}>
                      <td className="py-2.5 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                        {g.subject}
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular">
                        {cur}% ({percentToLetterGrade(cur)})
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular">
                        {g.targetPercent}% ({percentToLetterGrade(g.targetPercent)})
                      </td>
                      <td className="px-2 py-2.5 font-mono-tabular">{g.creditWeight}</td>
                      <td className="px-2 py-2.5 font-mono-tabular">
                        {g.examWeightPercent ?? 40}%
                      </td>
                      <td
                        className={`px-2 py-2.5 font-mono-tabular font-semibold ${
                          gap <= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {gap <= 0 ? 'On target' : `+${gap}%`}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteGradeTarget(g.subject)}
                          className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-rose-500 dark:hover:bg-zinc-800"
                          aria-label={`Remove ${g.subject}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Badges & Custom Challenges */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418] lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              <Award className="h-5 w-5 text-orange-500" />
              Badges ({gamification.unlockedCount}/{gamification.badges.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {gamification.badges.map((badge) => (
              <div
                key={badge.id}
                className={`rounded-xl border p-3.5 transition-opacity ${
                  badge.unlocked
                    ? ACCENT_CLASSES[badge.accent]
                    : 'border-zinc-200 bg-zinc-50/50 opacity-65 dark:border-zinc-800 dark:bg-[#0E0E12]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {badge.title}
                  </span>
                  <span className="font-mono-tabular text-[11px]">
                    {badge.unlocked ? 'Unlocked' : badge.progressText}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                  {badge.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418] lg:col-span-5">
          <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
            <Sparkles className="h-5 w-5 text-teal-500" />
            Custom Challenges
          </h2>
          <form onSubmit={handleAddChallenge} className="mb-4 space-y-2">
            <input
              type="text"
              value={challengeTitle}
              onChange={(e) => setChallengeTitle(e.target.value)}
              placeholder="e.g. Weekend Sprint: 180 min"
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                value={challengeMetric}
                onChange={(e) =>
                  setChallengeMetric(e.target.value as CustomStudyChallenge['metric'])
                }
                className="rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
              >
                <option value="minutes">Minutes</option>
                <option value="sessions">Sessions</option>
                <option value="quizzes">Quizzes</option>
                <option value="flashcards">Flashcards</option>
              </select>
              <input
                type="number"
                min={1}
                value={challengeTarget}
                onChange={(e) => setChallengeTarget(Number(e.target.value))}
                className="rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1.5 font-mono-tabular text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
              />
              <select
                value={challengePeriod}
                onChange={(e) =>
                  setChallengePeriod(e.target.value as CustomStudyChallenge['period'])
                }
                className="rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1.5 text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
              >
                <option value="daily">Daily</option>
                <option value="weekend">Weekend</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500"
            >
              Add Study Challenge
            </button>
          </form>

          <div className="space-y-2.5">
            {customChallenges.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No custom challenges yet. Create one above to keep momentum high.
              </p>
            ) : (
              customChallenges.map((c) => {
                const cur = getChallengeProgress(c);
                const targetVal = Math.max(1, c.targetValue);
                const pct = Math.min(100, Math.round((cur / targetVal) * 100));
                const done = cur >= targetVal;
                return (
                  <div
                    key={c.id}
                    className={`rounded-xl border p-3 ${
                      done
                        ? 'border-emerald-500/45 bg-emerald-500/10'
                        : 'border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-[#0E0E12]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {c.title}
                        </span>
                        {done && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Completed · +75 XP
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteChallenge(c.id)}
                        className="text-zinc-400 hover:text-rose-500"
                        aria-label={`Delete ${c.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-500">
                      <span className="capitalize">{c.period}</span>
                      <span className="font-mono-tabular">
                        {cur} / {c.targetValue} {c.metric}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                      <div
                        className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-teal-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Shareable Milestone Summary Card */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-semibold text-zinc-900 dark:text-white">
              Shareable Milestone Summary
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Preview your live PNG card and save it to share your progress.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadMilestoneCard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save PNG</span>
          </button>
        </div>
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-[#0E0E14] dark:border-zinc-800">
          <canvas
            ref={canvasRef}
            className="h-auto w-full max-w-3xl"
            aria-label="Shareable milestone summary preview"
          />
        </div>
      </section>
    </div>
  );
};
