import type {
  ExamCountdown,
  FlashcardItem,
  QuizAttemptRecord,
  StudySession,
  SubjectGradeTarget,
  SyllabusChapter,
} from '../types/study';
import { daysBetweenLocalDates, getLocalDateString } from './dateUtils';

export interface ExamReadinessResult {
  exam: ExamCountdown;
  daysLeft: number;
  readinessScore: number; // 0..100
  predictedPercent: number; // 40..99
  predictedLetter: string;
  status: 'on-track' | 'needs-focus' | 'at-risk';
  syllabusPercent: number;
  quizPercent: number | null;
  flashcardPercent: number | null;
  recentHours: number;
  recommendation: string;
}

export function percentToLetterGrade(percent: number): string {
  if (percent >= 93) return 'A';
  if (percent >= 90) return 'A-';
  if (percent >= 87) return 'B+';
  if (percent >= 83) return 'B';
  if (percent >= 80) return 'B-';
  if (percent >= 77) return 'C+';
  if (percent >= 73) return 'C';
  if (percent >= 70) return 'C-';
  if (percent >= 60) return 'D';
  return 'F';
}

export function percentToGpaPoints(percent: number): number {
  if (percent >= 93) return 4.0;
  if (percent >= 90) return 3.7;
  if (percent >= 87) return 3.3;
  if (percent >= 83) return 3.0;
  if (percent >= 80) return 2.7;
  if (percent >= 77) return 2.3;
  if (percent >= 73) return 2.0;
  if (percent >= 70) return 1.7;
  if (percent >= 60) return 1.0;
  return 0.0;
}

export function computeExamReadiness(params: {
  exams: ExamCountdown[];
  chapters: SyllabusChapter[];
  sessions: StudySession[];
  quizAttempts: QuizAttemptRecord[];
  flashcards: FlashcardItem[];
  subjectGradeTargets?: SubjectGradeTarget[];
}): ExamReadinessResult[] {
  const today = getLocalDateString();
  const { exams, chapters, sessions, quizAttempts, flashcards, subjectGradeTargets = [] } = params;

  return exams
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((exam) => {
      const daysLeft = daysBetweenLocalDates(today, exam.date);
      const subjectLower = exam.subject.trim().toLowerCase();
      const matchSubj = (s: string) =>
        !subjectLower || s.trim().toLowerCase() === subjectLower;

      const relChapters = chapters.filter((c) => matchSubj(c.subjectName));
      const syllabusPercent =
        relChapters.length > 0
          ? Math.round(
              (relChapters.reduce((sum, ch) => {
                if (ch.status === 'fully-revised') return sum + 1;
                if (ch.status === 'completed') return sum + 0.85;
                if (ch.status === 'needs-revision') return sum + 0.6;
                if (ch.status === 'learning') return sum + 0.35;
                return sum;
              }, 0) /
                relChapters.length) *
                100
            )
          : 50;

      const relAttempts = quizAttempts.filter(
        (a) =>
          (exam.id && a.examId === exam.id) ||
          matchSubj(a.subjectFilter) ||
          a.subjectFilter === 'All Subjects'
      );
      const quizPercent =
        relAttempts.length > 0
          ? Math.round(
              relAttempts.reduce((sum, a) => sum + a.accuracyPercent, 0) /
                relAttempts.length
            )
          : null;

      const relCards = flashcards.filter((c) => matchSubj(c.subject));
      const flashcardPercent =
        relCards.length > 0
          ? Math.round(
              (relCards.filter((c) => c.repetitions >= 2 && c.intervalDays >= 3).length /
                relCards.length) *
                100
            )
          : null;

      const recentSessions = sessions.filter((s) => {
        const age = daysBetweenLocalDates(s.date, today);
        return age >= 0 && age <= 14 && matchSubj(s.subject);
      });
      const recentMinutes = recentSessions.reduce((sum, s) => sum + s.minutes, 0);
      const recentHours = Math.round((recentMinutes / 60) * 10) / 10;
      const hoursScore = Math.min(100, Math.round((recentHours / 6) * 100));

      const avgConfidence =
        recentSessions.length > 0
          ? recentSessions.reduce((sum, s) => sum + s.confidence, 0) /
            recentSessions.length
          : 3;
      const confidenceScore = Math.round((avgConfidence / 5) * 100);

      let weightedSum = syllabusPercent * 0.35 + hoursScore * 0.2 + confidenceScore * 0.15;
      let totalWeight = 0.7;
      if (quizPercent !== null) {
        weightedSum += quizPercent * 0.2;
        totalWeight += 0.2;
      }
      if (flashcardPercent !== null) {
        weightedSum += flashcardPercent * 0.1;
        totalWeight += 0.1;
      }
      const readinessScore = Math.max(
        5,
        Math.min(100, Math.round(weightedSum / totalWeight))
      );

      const gradeTarget = subjectGradeTargets.find(
        (g) => g.subject.trim().toLowerCase() === subjectLower
      );
      const baselineCurrent = gradeTarget?.currentPercent ?? 72;
      const examWeight = (gradeTarget?.examWeightPercent ?? 40) / 100;
      const predictedExamScore = 52 + readinessScore * 0.46;
      const predictedPercent = Math.round(
        Math.max(
          40,
          Math.min(
            99,
            baselineCurrent * (1 - examWeight) + predictedExamScore * examWeight
          )
        )
      );

      const status: ExamReadinessResult['status'] =
        readinessScore >= 75
          ? 'on-track'
          : readinessScore >= 50 || daysLeft > 14
            ? 'needs-focus'
            : 'at-risk';

      let recommendation = 'Maintain steady spaced repetition and one timed mock exam.';
      if (relChapters.length > 0 && syllabusPercent < 60) {
        recommendation = 'Finish remaining syllabus chapters first to unlock your highest score gains.';
      } else if (quizPercent !== null && quizPercent < 70) {
        recommendation = 'Focus on weak Quiz Studio topics and run a timed mock exam.';
      } else if (recentHours < 2 && daysLeft <= 10) {
        recommendation = 'Schedule two 45-minute deep focus blocks in the next 48 hours.';
      } else if (flashcardPercent !== null && flashcardPercent < 50) {
        recommendation = 'Clear your due SM-2 flashcards to lock in core definitions and formulas.';
      }

      return {
        exam,
        daysLeft,
        readinessScore,
        predictedPercent,
        predictedLetter: percentToLetterGrade(predictedPercent),
        status,
        syllabusPercent,
        quizPercent,
        flashcardPercent,
        recentHours,
        recommendation,
      };
    });
}

export function computeProjectedGpa(targets: SubjectGradeTarget[]): {
  gpa: number | null;
  totalCredits: number;
} {
  if (targets.length === 0) return { gpa: null, totalCredits: 0 };
  let weightedPts = 0;
  let totalCredits = 0;
  for (const t of targets) {
    const credits = Math.max(0.5, t.creditWeight || 1);
    const pct = t.currentPercent ?? t.targetPercent;
    weightedPts += percentToGpaPoints(pct) * credits;
    totalCredits += credits;
  }
  if (totalCredits === 0) return { gpa: null, totalCredits: 0 };
  return {
    gpa: Math.round((weightedPts / totalCredits) * 100) / 100,
    totalCredits,
  };
}

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
  accent: 'indigo' | 'teal' | 'orange' | 'emerald' | 'amber' | 'rose';
}

export interface GamificationSummary {
  totalXp: number;
  level: number;
  levelTitle: string;
  xpIntoLevel: number;
  xpForNextLevel: number;
  levelProgressPercent: number;
  badges: BadgeItem[];
  unlockedCount: number;
  dailyMicroGoals: Array<{
    id: string;
    label: string;
    current: number;
    target: number;
    done: boolean;
  }>;
  challengeBonusXp: number;
}

const LEVEL_TITLES = [
  'Starter Scholar',
  'Focused Learner',
  'Momentum Builder',
  'Deep Thinker',
  'Exam Strategist',
  'Master Sprinter',
  'Academic Champion',
];

export function computeGamification(params: {
  sessions: StudySession[];
  quizAttempts: QuizAttemptRecord[];
  flashcards: FlashcardItem[];
  chapters: SyllabusChapter[];
  studyStreakDays: number;
  dailyStreakGoalMinutes: number;
  customChallengesCompletedCount?: number;
}): GamificationSummary {
  const {
    sessions,
    quizAttempts,
    flashcards,
    chapters,
    studyStreakDays,
    dailyStreakGoalMinutes,
    customChallengesCompletedCount = 0,
  } = params;
  const today = getLocalDateString();

  const totalMinutes = sessions.reduce((sum, s) => sum + s.minutes, 0);
  const masteredCards = flashcards.filter(
    (c) => c.repetitions >= 2 && c.intervalDays >= 3
  ).length;
  const revisedChapters = chapters.filter(
    (c) => c.status === 'completed' || c.status === 'fully-revised'
  ).length;
  const mockExamsCount = quizAttempts.filter((a) => a.mode === 'mock-exam').length;
  const highScoreQuizzes = quizAttempts.filter((a) => a.accuracyPercent >= 80).length;
  const challengeBonusXp = Math.max(0, customChallengesCompletedCount) * 75;

  const totalXp = Math.round(
    totalMinutes * 2 +
      quizAttempts.length * 40 +
      highScoreQuizzes * 25 +
      mockExamsCount * 60 +
      masteredCards * 15 +
      revisedChapters * 50 +
      studyStreakDays * 20 +
      challengeBonusXp
  );

  const xpPerLevel = 500;
  const level = Math.floor(totalXp / xpPerLevel) + 1;
  const xpIntoLevel = totalXp % xpPerLevel;
  const levelProgressPercent = Math.round((xpIntoLevel / xpPerLevel) * 100);
  const levelTitle =
    LEVEL_TITLES[Math.min(LEVEL_TITLES.length - 1, Math.floor((level - 1) / 2))];

  const todayMinutes = sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.minutes, 0);
  const todayQuizzes = quizAttempts.filter((a) => a.date === today).length;
  const todayReviewed = flashcards.filter(
    (c) => c.lastReviewedAt && c.lastReviewedAt.startsWith(today)
  ).length;

  const badges: BadgeItem[] = [
    {
      id: 'first-sprint',
      title: 'First Sprint',
      description: 'Log your first study session.',
      unlocked: sessions.length >= 1,
      progressText: `${Math.min(1, sessions.length)}/1 session`,
      accent: 'orange',
    },
    {
      id: 'ten-hour-club',
      title: '10-Hour Club',
      description: 'Complete 10 total hours of study.',
      unlocked: totalMinutes >= 600,
      progressText: `${Math.min(10, Math.round((totalMinutes / 60) * 10) / 10)}/10h`,
      accent: 'indigo',
    },
    {
      id: 'streak-7',
      title: '7-Day Flame',
      description: 'Maintain a 7-day study streak.',
      unlocked: studyStreakDays >= 7,
      progressText: `${Math.min(7, studyStreakDays)}/7 days`,
      accent: 'rose',
    },
    {
      id: 'quiz-ace',
      title: 'Quiz Ace',
      description: 'Score 80%+ on 3 quizzes or mock exams.',
      unlocked: highScoreQuizzes >= 3,
      progressText: `${Math.min(3, highScoreQuizzes)}/3 aces`,
      accent: 'emerald',
    },
    {
      id: 'mock-master',
      title: 'Mock Exam Pro',
      description: 'Complete a timed Mock Exam.',
      unlocked: mockExamsCount >= 1,
      progressText: `${Math.min(1, mockExamsCount)}/1 mock exam`,
      accent: 'amber',
    },
    {
      id: 'card-scholar',
      title: 'Memory Builder',
      description: 'Master 15 flashcards with SM-2.',
      unlocked: masteredCards >= 15,
      progressText: `${Math.min(15, masteredCards)}/15 cards`,
      accent: 'teal',
    },
    {
      id: 'syllabus-finisher',
      title: 'Syllabus Finisher',
      description: 'Complete or revise 5 chapters.',
      unlocked: revisedChapters >= 5,
      progressText: `${Math.min(5, revisedChapters)}/5 chapters`,
      accent: 'indigo',
    },
    {
      id: 'level-5',
      title: 'Momentum Tier',
      description: 'Reach Level 5 through consistent study.',
      unlocked: level >= 5,
      progressText: `Level ${Math.min(5, level)}/5`,
      accent: 'orange',
    },
  ];

  const dailyMicroGoals = [
    {
      id: 'daily-mins',
      label: `Study ${dailyStreakGoalMinutes} min today`,
      current: todayMinutes,
      target: dailyStreakGoalMinutes,
      done: todayMinutes >= dailyStreakGoalMinutes,
    },
    {
      id: 'daily-cards',
      label: 'Review 5 flashcards today',
      current: todayReviewed,
      target: 5,
      done: todayReviewed >= 5,
    },
    {
      id: 'daily-quiz',
      label: 'Finish 1 quiz or mock exam',
      current: todayQuizzes,
      target: 1,
      done: todayQuizzes >= 1,
    },
  ];

  return {
    totalXp,
    level,
    levelTitle,
    xpIntoLevel,
    xpForNextLevel: xpPerLevel,
    levelProgressPercent,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
    dailyMicroGoals,
    challengeBonusXp,
  };
}

export interface PeakHourBucket {
  label: string;
  range: string;
  minutes: number;
  sessions: number;
}

export function computePeakHoursHeatmap(sessions: StudySession[]): {
  grid: number[][]; // 7 days (0=Mon..6=Sun) x 6 time buckets (00-04, 04-08, 08-12, 12-16, 16-20, 20-24)
  buckets: PeakHourBucket[];
  bestBucket: PeakHourBucket | null;
  maxCell: number;
} {
  const bucketDefs = [
    { label: 'Late Night', range: '12am–4am' },
    { label: 'Early', range: '4am–8am' },
    { label: 'Morning', range: '8am–12pm' },
    { label: 'Afternoon', range: '12pm–4pm' },
    { label: 'Evening', range: '4pm–8pm' },
    { label: 'Night', range: '8pm–12am' },
  ];

  const grid: number[][] = Array.from({ length: 7 }, () => Array(6).fill(0));
  const bucketTotals = Array(6).fill(0);
  const bucketCounts = Array(6).fill(0);

  for (const s of sessions) {
    const parsed = new Date(`${s.date}T12:00:00`);
    const monIdx = (parsed.getDay() + 6) % 7;
    let hour = s.loggedAtHour;
    if (hour === undefined || !Number.isFinite(hour)) {
      const created = new Date(s.createdAt);
      hour = Number.isNaN(created.getTime()) ? 17 : created.getHours();
    }
    const bucketIdx = Math.max(0, Math.min(5, Math.floor(hour / 4)));
    grid[monIdx][bucketIdx] += s.minutes;
    bucketTotals[bucketIdx] += s.minutes;
    bucketCounts[bucketIdx] += 1;
  }

  let maxCell = 0;
  for (const row of grid) {
    for (const val of row) {
      if (val > maxCell) maxCell = val;
    }
  }

  const buckets: PeakHourBucket[] = bucketDefs.map((def, idx) => ({
    label: def.label,
    range: def.range,
    minutes: bucketTotals[idx],
    sessions: bucketCounts[idx],
  }));

  const bestBucket =
    sessions.length > 0
      ? buckets.reduce((best, cur) => (cur.minutes > best.minutes ? cur : best), buckets[0])
      : null;

  return { grid, buckets, bestBucket, maxCell };
}

export function renderMilestoneSummaryCanvas(
  canvas: HTMLCanvasElement,
  params: {
    studentName: string;
    level: number;
    levelTitle: string;
    totalXp: number;
    streakDays: number;
    hoursThisWeek: number;
    weeklyGoalHours: number;
    badgesUnlocked: number;
    avgReadiness: number | null;
  }
): void {
  const width = 960;
  const height = 540;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep gradient card background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0E0E14');
  bg.addColorStop(0.5, '#17172A');
  bg.addColorStop(1, '#1A1320');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Accent orbs
  const orb1 = ctx.createRadialGradient(140, 80, 10, 140, 80, 260);
  orb1.addColorStop(0, 'rgba(79,70,229,0.28)');
  orb1.addColorStop(1, 'rgba(79,70,229,0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(840, 440, 10, 840, 440, 280);
  orb2.addColorStop(0, 'rgba(234,88,12,0.26)');
  orb2.addColorStop(1, 'rgba(234,88,12,0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);

  // Border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Header
  ctx.fillStyle = '#FB923C';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('STUDYSPRINT  ·  MILESTONE SUMMARY', 64, 82);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.fillText(params.studentName || 'StudySprint Scholar', 64, 144);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText(
    `Level ${params.level}  ·  ${params.levelTitle}  ·  ${params.totalXp.toLocaleString()} XP`,
    64,
    182
  );

  // KPI Tiles
  const tiles = [
    { label: 'STUDY STREAK', value: `${params.streakDays} Days`, color: '#FB923C' },
    {
      label: 'THIS WEEK',
      value: `${params.hoursThisWeek.toFixed(1)} / ${params.weeklyGoalHours}h`,
      color: '#2DD4BF',
    },
    { label: 'BADGES UNLOCKED', value: `${params.badgesUnlocked} / 8`, color: '#818CF8' },
    {
      label: 'EXAM READINESS',
      value: params.avgReadiness !== null ? `${params.avgReadiness}%` : '—',
      color: '#34D399',
    },
  ];

  tiles.forEach((tile, idx) => {
    const x = 64 + idx * 212;
    const y = 248;
    const w = 196;
    const h = 152;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = tile.color;
    ctx.fillRect(x, y, w, 5);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(tile.label, x + 20, y + 48);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(tile.value, x + 20, y + 106);
  });

  // Footer
  ctx.fillStyle = '#71717A';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(
    `Generated ${getLocalDateString()}  ·  Plan Smarter. Study Better. Achieve More.`,
    64,
    472
  );
}
