import {
  QuizAttemptRecord,
  QuizQuestion,
  QuizQuestionFormat,
  QuizQuestionResult,
  QuizSubjectBreakdown,
  QuizTopicBreakdown,
} from '../types/study';
import { isObjectiveFormat, QUIZ_FORMATS } from './quizFormats';

export interface QuizFormatStats {
  format: QuizQuestionFormat;
  count: number;
  answeredCount: number;
  correctCount: number;
  accuracyPercent: number | null;
}

export interface QuizAnalyticsSummary {
  totalQuestions: number;
  mcqCount: number;
  recallCount: number;
  objectiveCount: number;
  totalAttempts: number;
  totalAnsweredCount: number;
  totalCorrectCount: number;
  overallAccuracyPercent: number | null;
  mcqAccuracyPercent: number | null;
  recallAccuracyPercent: number | null;
  formatStats: QuizFormatStats[];
  topicBreakdowns: QuizTopicBreakdown[];
  weakTopics: QuizTopicBreakdown[];
  strongTopics: QuizTopicBreakdown[];
  subjectBreakdowns: QuizSubjectBreakdown[];
  weakQuestionIds: string[];
}

export function buildWeakTopicsFromResults(
  results: QuizQuestionResult[],
  allQuestions: QuizQuestion[]
): QuizTopicBreakdown[] {
  const questionCountByKey = new Map<string, number>();
  for (const q of allQuestions) {
    const key = `${q.subject.toLowerCase()}::${q.topic.toLowerCase()}`;
    questionCountByKey.set(key, (questionCountByKey.get(key) ?? 0) + 1);
  }

  const map = new Map<
    string,
    {
      subject: string;
      topic: string;
      attempts: number;
      correct: number;
    }
  >();

  for (const r of results) {
    const key = `${r.subject.toLowerCase()}::${r.topic.toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.attempts += 1;
      if (r.isCorrect) existing.correct += 1;
    } else {
      map.set(key, {
        subject: r.subject,
        topic: r.topic,
        attempts: 1,
        correct: r.isCorrect ? 1 : 0,
      });
    }
  }

  const breakdowns: QuizTopicBreakdown[] = [];
  for (const [key, item] of map.entries()) {
    const accuracyPercent = Math.round((item.correct / item.attempts) * 100);
    const status: QuizTopicBreakdown['status'] =
      accuracyPercent < 60
        ? 'weak'
        : accuracyPercent < 80
          ? 'needs-review'
          : 'strong';
    breakdowns.push({
      subject: item.subject,
      topic: item.topic,
      attemptsCount: item.attempts,
      correctCount: item.correct,
      missedCount: item.attempts - item.correct,
      accuracyPercent,
      questionCount: questionCountByKey.get(key) ?? item.attempts,
      status,
    });
  }

  return breakdowns.sort((a, b) => {
    if (a.accuracyPercent !== b.accuracyPercent) {
      return a.accuracyPercent - b.accuracyPercent;
    }
    return b.missedCount - a.missedCount;
  });
}

export function computeQuizAnalytics(
  questions: QuizQuestion[],
  attempts: QuizAttemptRecord[]
): QuizAnalyticsSummary {
  let mcqCount = 0;
  let recallCount = 0;
  let objectiveCount = 0;
  let totalAnsweredCount = 0;
  let totalCorrectCount = 0;
  let mcqAnswered = 0;
  let mcqCorrect = 0;
  let recallAnswered = 0;
  let recallCorrect = 0;

  const formatMap = new Map<
    QuizQuestionFormat,
    { count: number; answered: number; correct: number }
  >();
  for (const fmt of QUIZ_FORMATS) {
    formatMap.set(fmt.id, { count: 0, answered: 0, correct: 0 });
  }

  const weakQuestionIds: string[] = [];

  const topicMap = new Map<
    string,
    {
      subject: string;
      topic: string;
      attempts: number;
      correct: number;
      questionCount: number;
    }
  >();

  const subjectMap = new Map<
    string,
    {
      subject: string;
      attempts: number;
      correct: number;
      questionCount: number;
    }
  >();

  for (const q of questions) {
    const isObj = isObjectiveFormat(q.format);
    if (isObj) {
      objectiveCount += 1;
      mcqCount += 1;
    } else {
      recallCount += 1;
    }

    const fmtBucket = formatMap.get(q.format) ?? { count: 0, answered: 0, correct: 0 };
    fmtBucket.count += 1;
    fmtBucket.answered += q.attemptsCount;
    fmtBucket.correct += q.correctCount;
    formatMap.set(q.format, fmtBucket);

    totalAnsweredCount += q.attemptsCount;
    totalCorrectCount += q.correctCount;

    if (isObj) {
      mcqAnswered += q.attemptsCount;
      mcqCorrect += q.correctCount;
    } else {
      recallAnswered += q.attemptsCount;
      recallCorrect += q.correctCount;
    }

    if (
      q.attemptsCount > 0 &&
      (q.lastResult === 'incorrect' || q.correctCount / q.attemptsCount < 0.7)
    ) {
      weakQuestionIds.push(q.id);
    }

    const topicKey = `${q.subject.toLowerCase()}::${q.topic.toLowerCase()}`;
    const existingTopic = topicMap.get(topicKey);
    if (existingTopic) {
      existingTopic.attempts += q.attemptsCount;
      existingTopic.correct += q.correctCount;
      existingTopic.questionCount += 1;
    } else {
      topicMap.set(topicKey, {
        subject: q.subject,
        topic: q.topic,
        attempts: q.attemptsCount,
        correct: q.correctCount,
        questionCount: 1,
      });
    }

    const subjKey = q.subject.toLowerCase();
    const existingSubj = subjectMap.get(subjKey);
    if (existingSubj) {
      existingSubj.attempts += q.attemptsCount;
      existingSubj.correct += q.correctCount;
      existingSubj.questionCount += 1;
    } else {
      subjectMap.set(subjKey, {
        subject: q.subject,
        attempts: q.attemptsCount,
        correct: q.correctCount,
        questionCount: 1,
      });
    }
  }

  const formatStats: QuizFormatStats[] = QUIZ_FORMATS.map((fmt) => {
    const entry = formatMap.get(fmt.id) ?? { count: 0, answered: 0, correct: 0 };
    return {
      format: fmt.id,
      count: entry.count,
      answeredCount: entry.answered,
      correctCount: entry.correct,
      accuracyPercent:
        entry.answered > 0 ? Math.round((entry.correct / entry.answered) * 100) : null,
    };
  });

  const topicBreakdowns: QuizTopicBreakdown[] = [];
  for (const item of topicMap.values()) {
    if (item.attempts === 0) continue;
    const accuracyPercent = Math.round((item.correct / item.attempts) * 100);
    const status: QuizTopicBreakdown['status'] =
      accuracyPercent < 60
        ? 'weak'
        : accuracyPercent < 80
          ? 'needs-review'
          : 'strong';
    topicBreakdowns.push({
      subject: item.subject,
      topic: item.topic,
      attemptsCount: item.attempts,
      correctCount: item.correct,
      missedCount: item.attempts - item.correct,
      accuracyPercent,
      questionCount: item.questionCount,
      status,
    });
  }

  topicBreakdowns.sort((a, b) => {
    if (a.accuracyPercent !== b.accuracyPercent) {
      return a.accuracyPercent - b.accuracyPercent;
    }
    return b.missedCount - a.missedCount;
  });

  const weakTopics = topicBreakdowns.filter((t) => t.accuracyPercent < 75);
  const strongTopics = topicBreakdowns.filter((t) => t.accuracyPercent >= 75);

  const subjectBreakdowns: QuizSubjectBreakdown[] = [];
  for (const item of subjectMap.values()) {
    const accuracyPercent =
      item.attempts > 0 ? Math.round((item.correct / item.attempts) * 100) : 0;
    subjectBreakdowns.push({
      subject: item.subject,
      attemptsCount: item.attempts,
      correctCount: item.correct,
      accuracyPercent,
      questionCount: item.questionCount,
    });
  }
  subjectBreakdowns.sort((a, b) => {
    if (a.attemptsCount === 0 && b.attemptsCount > 0) return 1;
    if (b.attemptsCount === 0 && a.attemptsCount > 0) return -1;
    return a.accuracyPercent - b.accuracyPercent;
  });

  return {
    totalQuestions: questions.length,
    mcqCount,
    recallCount,
    objectiveCount,
    totalAttempts: attempts.length,
    totalAnsweredCount,
    totalCorrectCount,
    overallAccuracyPercent:
      totalAnsweredCount > 0
        ? Math.round((totalCorrectCount / totalAnsweredCount) * 100)
        : null,
    mcqAccuracyPercent:
      mcqAnswered > 0 ? Math.round((mcqCorrect / mcqAnswered) * 100) : null,
    recallAccuracyPercent:
      recallAnswered > 0
        ? Math.round((recallCorrect / recallAnswered) * 100)
        : null,
    formatStats,
    topicBreakdowns,
    weakTopics,
    strongTopics,
    subjectBreakdowns,
    weakQuestionIds,
  };
}
