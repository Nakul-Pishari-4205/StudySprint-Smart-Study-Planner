import type { QuizQuestion, QuizQuestionFormat, QuizQuestionResult } from '../types/study';

export interface QuizFormatMeta {
  id: QuizQuestionFormat;
  label: string;
  shortLabel: string;
  category: 'objective' | 'subjective';
  description: string;
  badgeClass: string;
}

export const ASSERTION_REASON_DEFAULT_OPTIONS = [
  'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A',
  'Both Assertion (A) and Reason (R) are true, but R is NOT the correct explanation of A',
  'Assertion (A) is true, but Reason (R) is false',
  'Assertion (A) is false, but Reason (R) is true',
];

export const QUIZ_FORMATS: QuizFormatMeta[] = [
  {
    id: 'mcq',
    label: 'Multiple Choice',
    shortLabel: 'MCQ',
    category: 'objective',
    description: 'Single best option from 2–6 choices',
    badgeClass: 'border-orange-500/35 bg-orange-500/10 text-orange-700 dark:text-orange-300',
  },
  {
    id: 'multi-select',
    label: 'Multi-Select',
    shortLabel: 'Multi',
    category: 'objective',
    description: 'Select all correct options cleanly',
    badgeClass: 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  {
    id: 'true-false',
    label: 'True / False',
    shortLabel: 'T / F',
    category: 'objective',
    description: 'Fast binary concept verification',
    badgeClass: 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  {
    id: 'fill-blank',
    label: 'Fill in the Blank',
    shortLabel: 'Blank',
    category: 'objective',
    description: 'Exact term or formula completion',
    badgeClass: 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  {
    id: 'numeric',
    label: 'Numerical Value',
    shortLabel: 'Numeric',
    category: 'objective',
    description: 'Numeric answer with optional tolerance',
    badgeClass: 'border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300',
  },
  {
    id: 'matching',
    label: 'Match Pairs',
    shortLabel: 'Match',
    category: 'objective',
    description: 'Connect left stems to right pairs',
    badgeClass: 'border-violet-500/35 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  },
  {
    id: 'ordering',
    label: 'Sequence / Ordering',
    shortLabel: 'Order',
    category: 'objective',
    description: 'Arrange steps or timeline events in order',
    badgeClass: 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  {
    id: 'assertion-reason',
    label: 'Assertion & Reason',
    shortLabel: 'A / R',
    category: 'objective',
    description: 'Evaluate causal reasoning between two statements',
    badgeClass: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300',
  },
  {
    id: 'recall',
    label: 'Active Recall',
    shortLabel: 'Recall',
    category: 'subjective',
    description: 'Unaided open recall with scratchpad',
    badgeClass: 'border-indigo-500/35 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300',
  },
];

export const QUIZ_FORMAT_MAP: Record<QuizQuestionFormat, QuizFormatMeta> = QUIZ_FORMATS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<QuizQuestionFormat, QuizFormatMeta>
);

export function getQuizFormatMeta(format: QuizQuestionFormat): QuizFormatMeta {
  return QUIZ_FORMAT_MAP[format] ?? QUIZ_FORMAT_MAP.mcq;
}

export function isObjectiveFormat(format: QuizQuestionFormat): boolean {
  return getQuizFormatMeta(format).category === 'objective';
}

export function normalizeTextAnswer(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ');
}

export interface QuizUserResponse {
  selectedOptionIndex?: number | null;
  selectedOptionIndices?: number[];
  textInput?: string;
  numericInput?: string | number | null;
  matchingAnswer?: string[];
  orderingAnswer?: string[];
  manualRecallCorrect?: boolean;
}

export function evaluateQuizResponse(
  question: QuizQuestion,
  response: QuizUserResponse
): { isCorrect: boolean; userAnswerSummary: string; resultPayload: QuizQuestionResult } {
  const base = {
    questionId: question.id,
    subject: question.subject,
    topic: question.topic,
    format: question.format,
  };

  switch (question.format) {
    case 'mcq':
    case 'true-false':
    case 'assertion-reason': {
      const idx = response.selectedOptionIndex ?? undefined;
      const expectedIdx = question.correctOptionIndex ?? 0;
      const isCorrect = idx !== undefined && idx === expectedIdx;
      const chosenText =
        idx !== undefined && question.options?.[idx]
          ? question.options[idx]
          : 'No option selected';
      return {
        isCorrect,
        userAnswerSummary: chosenText,
        resultPayload: {
          ...base,
          isCorrect,
          ...(idx !== undefined ? { selectedOptionIndex: idx } : {}),
        },
      };
    }

    case 'multi-select': {
      const picked = Array.from(new Set(response.selectedOptionIndices ?? [])).sort(
        (a, b) => a - b
      );
      const expected = Array.from(
        new Set(
          question.correctOptionIndices && question.correctOptionIndices.length > 0
            ? question.correctOptionIndices
            : question.correctOptionIndex !== undefined
              ? [question.correctOptionIndex]
              : [0]
        )
      ).sort((a, b) => a - b);

      const isCorrect =
        picked.length === expected.length &&
        picked.every((val, i) => val === expected[i]);

      const chosenLabels = picked
        .map((i) => question.options?.[i])
        .filter((v): v is string => Boolean(v));
      return {
        isCorrect,
        userAnswerSummary:
          chosenLabels.length > 0 ? chosenLabels.join(', ') : 'No options selected',
        resultPayload: {
          ...base,
          isCorrect,
          ...(picked.length > 0 ? { selectedOptionIndices: picked } : {}),
        },
      };
    }

    case 'fill-blank': {
      const raw = (response.textInput ?? '').trim();
      const norm = normalizeTextAnswer(raw);
      const candidates = Array.from(
        new Set([question.expectedAnswer, ...(question.acceptedAnswers ?? [])])
      )
        .map((a) => normalizeTextAnswer(a))
        .filter(Boolean);
      const isCorrect = norm.length > 0 && candidates.includes(norm);
      return {
        isCorrect,
        userAnswerSummary: raw || 'Blank answer',
        resultPayload: {
          ...base,
          isCorrect,
          ...(raw ? { recalledText: raw } : {}),
        },
      };
    }

    case 'numeric': {
      const rawStr =
        typeof response.numericInput === 'number'
          ? String(response.numericInput)
          : (response.numericInput ?? response.textInput ?? '').trim();
      const parsed = rawStr !== '' ? Number(rawStr) : NaN;
      const target =
        typeof question.numericAnswer === 'number'
          ? question.numericAnswer
          : Number(question.expectedAnswer);
      const tol =
        typeof question.numericTolerance === 'number' && question.numericTolerance >= 0
          ? question.numericTolerance
          : 0.01;
      const isCorrect =
        Number.isFinite(parsed) &&
        Number.isFinite(target) &&
        Math.abs(parsed - target) <= tol + 1e-9;

      return {
        isCorrect,
        userAnswerSummary: rawStr || 'No number entered',
        resultPayload: {
          ...base,
          isCorrect,
          ...(Number.isFinite(parsed) ? { numericInput: parsed } : {}),
          ...(rawStr ? { recalledText: rawStr } : {}),
        },
      };
    }

    case 'matching': {
      const pairs = question.matchingPairs ?? [];
      const userRight = response.matchingAnswer ?? [];
      const isCorrect =
        pairs.length > 0 &&
        pairs.every(
          (pair, idx) =>
            normalizeTextAnswer(userRight[idx] ?? '') === normalizeTextAnswer(pair.right)
        );
      const summary = pairs
        .map((p, idx) => `${p.left} -> ${userRight[idx] || '?'}`)
        .join('; ');
      return {
        isCorrect,
        userAnswerSummary: summary || 'Not matched',
        resultPayload: {
          ...base,
          isCorrect,
          ...(userRight.length > 0 ? { matchingAnswer: userRight } : {}),
        },
      };
    }

    case 'ordering': {
      const expectedOrder = question.orderingItems ?? [];
      const userOrder = response.orderingAnswer ?? [];
      const isCorrect =
        expectedOrder.length > 0 &&
        userOrder.length === expectedOrder.length &&
        expectedOrder.every(
          (item, idx) => normalizeTextAnswer(userOrder[idx] ?? '') === normalizeTextAnswer(item)
        );
      return {
        isCorrect,
        userAnswerSummary:
          userOrder.length > 0 ? userOrder.join(' -> ') : 'Order unchanged',
        resultPayload: {
          ...base,
          isCorrect,
          ...(userOrder.length > 0 ? { orderingAnswer: userOrder } : {}),
        },
      };
    }

    case 'recall':
    default: {
      const typed = (response.textInput ?? '').trim();
      const autoCheck =
        response.manualRecallCorrect !== undefined
          ? response.manualRecallCorrect
          : typed.length > 0 &&
            question.expectedAnswer
              .toLowerCase()
              .split(/\s+/)
              .filter((w) => w.length > 3)
              .some((w) => typed.toLowerCase().includes(w));
      return {
        isCorrect: autoCheck,
        userAnswerSummary: typed || 'Blank answer',
        resultPayload: {
          ...base,
          isCorrect: autoCheck,
          ...(typed ? { recalledText: typed } : {}),
        },
      };
    }
  }
}

/**
 * Deterministic-seed shuffle using item hash so order stays stable within a session render
 */
export function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  if (arr.length <= 1) return arr;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const j = Math.abs(hash) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  // Ensure shuffled ordering doesn't trivially match original when length >= 2
  const identical = arr.every((val, idx) => val === items[idx]);
  if (identical && arr.length >= 2) {
    const first = arr[0];
    arr[0] = arr[1];
    arr[1] = first;
  }
  return arr;
}

export function formatResultUserAnswer(
  result: QuizQuestionResult,
  question?: QuizQuestion
): string {
  switch (result.format) {
    case 'mcq':
    case 'true-false':
    case 'assertion-reason':
      if (result.selectedOptionIndex !== undefined && question?.options?.[result.selectedOptionIndex]) {
        return question.options[result.selectedOptionIndex];
      }
      return 'No option selected';
    case 'multi-select':
      if (result.selectedOptionIndices && result.selectedOptionIndices.length > 0) {
        return result.selectedOptionIndices
          .map((i) => question?.options?.[i] ?? `Option ${i + 1}`)
          .join(', ');
      }
      return 'No options selected';
    case 'numeric':
      return result.numericInput !== undefined
        ? String(result.numericInput)
        : result.recalledText || 'No number entered';
    case 'matching':
      if (result.matchingAnswer && question?.matchingPairs) {
        return question.matchingPairs
          .map((p, i) => `${p.left} -> ${result.matchingAnswer?.[i] || '?'}`)
          .join('; ');
      }
      return 'No matches selected';
    case 'ordering':
      return result.orderingAnswer?.join(' -> ') || 'No sequence submitted';
    case 'fill-blank':
    case 'recall':
    default:
      return result.recalledText || 'Blank answer';
  }
}
