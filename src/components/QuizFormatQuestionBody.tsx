import React, { useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Eye,
  XCircle,
} from 'lucide-react';
import type { QuizQuestion } from '../types/study';
import {
  ASSERTION_REASON_DEFAULT_OPTIONS,
  deterministicShuffle,
  normalizeTextAnswer,
  type QuizUserResponse,
} from '../utils/quizFormats';

interface QuizFormatQuestionBodyProps {
  question: QuizQuestion;
  response: QuizUserResponse;
  onChangeResponse: (next: QuizUserResponse) => void;
  mode: 'practice' | 'mock-exam';
  checked?: boolean;
  onInstantSelectSingle?: (idx: number) => void;
  recallRevealed?: boolean;
  onRevealRecall?: () => void;
  onGradeRecall?: (isCorrect: boolean) => void;
}

export const QuizFormatQuestionBody: React.FC<QuizFormatQuestionBodyProps> = ({
  question,
  response,
  onChangeResponse,
  mode,
  checked = false,
  onInstantSelectSingle,
  recallRevealed = false,
  onRevealRecall,
  onGradeRecall,
}) => {
  const format = question.format;

  const shuffledMatchingRights = useMemo(() => {
    if (format !== 'matching' || !question.matchingPairs) return [];
    return deterministicShuffle(
      question.matchingPairs.map((p) => p.right),
      `${question.id}-match`
    );
  }, [format, question.id, question.matchingPairs]);

  const initialOrderingItems = useMemo(() => {
    if (format !== 'ordering' || !question.orderingItems) return [];
    return deterministicShuffle(question.orderingItems, `${question.id}-order`);
  }, [format, question.id, question.orderingItems]);

  // 1, 3, 9: Single-choice objective formats (MCQ, True/False, Assertion-Reason)
  if (format === 'mcq' || format === 'true-false' || format === 'assertion-reason') {
    const choiceList =
      format === 'true-false'
        ? ['True', 'False']
        : format === 'assertion-reason'
          ? question.options && question.options.length >= 2
            ? question.options
            : ASSERTION_REASON_DEFAULT_OPTIONS
          : question.options ?? [];

    const correctIdx = question.correctOptionIndex ?? 0;

    return (
      <div className="space-y-4">
        {format === 'assertion-reason' && (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/[0.06] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                Assertion (A)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-900 dark:text-zinc-100 sm:text-sm">
                {question.assertionText || question.prompt}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/[0.06] p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Reason (R)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-900 dark:text-zinc-100 sm:text-sm">
                {question.reasonText || 'Evaluate whether the reason accurately explains A.'}
              </p>
            </div>
          </div>
        )}

        <div className={format === 'true-false' ? 'grid grid-cols-2 gap-3' : 'space-y-2.5'}>
          {choiceList.map((opt, idx) => {
            const letter = format === 'true-false' ? (idx === 0 ? 'T' : 'F') : String.fromCharCode(65 + idx);
            const isSelected = response.selectedOptionIndex === idx;
            const isCorrectOpt = idx === correctIdx;

            let style = isSelected
              ? 'border-orange-500 bg-orange-500/15 font-medium text-zinc-900 dark:text-zinc-50'
              : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-orange-500/60 hover:bg-orange-500/[0.05] dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:border-orange-500/50';

            if (checked) {
              if (isCorrectOpt) {
                style = 'border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200';
              } else if (isSelected && !isCorrectOpt) {
                style = 'border-red-500 bg-red-500/10 text-red-900 dark:text-red-200';
              } else {
                style = 'border-zinc-200/70 bg-zinc-50/50 text-zinc-400 dark:border-zinc-800/60 dark:bg-[#0E0E12]/60 dark:text-zinc-500';
              }
            }

            return (
              <button
                key={idx}
                type="button"
                disabled={checked}
                onClick={() => {
                  if (mode === 'practice' && onInstantSelectSingle) {
                    onInstantSelectSingle(idx);
                  } else {
                    onChangeResponse({ ...response, selectedOptionIndex: idx });
                  }
                }}
                className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${style}`}
              >
                <span className="flex items-center gap-3">
                  <span className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-current/25 text-xs font-bold">
                    {letter}
                  </span>
                  <span className="leading-snug">{opt}</span>
                </span>
                {checked && isCorrectOpt && (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                )}
                {checked && isSelected && !isCorrectOpt && (
                  <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 2: Multi-Select MCQ
  if (format === 'multi-select') {
    const picked = new Set(response.selectedOptionIndices ?? []);
    const expectedSet = new Set(
      question.correctOptionIndices && question.correctOptionIndices.length > 0
        ? question.correctOptionIndices
        : [0]
    );

    const toggleOption = (idx: number) => {
      if (checked) return;
      const next = new Set(picked);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      onChangeResponse({
        ...response,
        selectedOptionIndices: Array.from(next).sort((a, b) => a - b),
      });
    };

    return (
      <div className="space-y-2.5">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Select all options that apply.
        </p>
        {(question.options ?? []).map((opt, idx) => {
          const isSelected = picked.has(idx);
          const isExpected = expectedSet.has(idx);

          let rowStyle = isSelected
            ? 'border-amber-500 bg-amber-500/12 text-zinc-900 dark:text-zinc-50'
            : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:border-amber-500/50 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-200';

          if (checked) {
            if (isExpected && isSelected) {
              rowStyle = 'border-emerald-500 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200';
            } else if (isExpected && !isSelected) {
              rowStyle = 'border-amber-500 bg-amber-500/10 text-amber-900 dark:text-amber-200';
            } else if (!isExpected && isSelected) {
              rowStyle = 'border-red-500 bg-red-500/10 text-red-900 dark:text-red-200';
            } else {
              rowStyle = 'border-zinc-200/70 bg-zinc-50/50 text-zinc-400 dark:border-zinc-800/60 dark:bg-[#0E0E12]/60 dark:text-zinc-500';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={checked}
              aria-pressed={isSelected}
              onClick={() => toggleOption(idx)}
              className={`flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${rowStyle}`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                    isSelected
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : 'border-zinc-400 dark:border-zinc-600'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" />}
                </span>
                <span className="leading-snug">{opt}</span>
              </span>
              {checked && isExpected && (
                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                  {isSelected ? 'Correct' : 'Missed'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // 5: Fill in the Blank
  if (format === 'fill-blank') {
    return (
      <div className="space-y-3">
        <label
          htmlFor={`quiz-fill-blank-${question.id}`}
          className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
        >
          Type the missing term or phrase
        </label>
        <input
          id={`quiz-fill-blank-${question.id}`}
          type="text"
          disabled={checked}
          value={response.textInput ?? ''}
          onChange={(e) => onChangeResponse({ ...response, textInput: e.target.value })}
          placeholder="Enter exact answer..."
          className="min-h-[46px] w-full rounded-xl border border-zinc-300 bg-zinc-50 px-4 text-sm font-medium text-zinc-900 placeholder:text-zinc-400 focus:border-sky-500 focus:outline-none disabled:opacity-80 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
        />
        {checked && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Accepted answer:{' '}
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              {question.expectedAnswer}
            </span>
            {question.acceptedAnswers && question.acceptedAnswers.length > 1 && (
              <span className="text-zinc-500">
                {' '}
                (also accepted: {question.acceptedAnswers.filter((a) => a !== question.expectedAnswer).join(', ')})
              </span>
            )}
          </p>
        )}
      </div>
    );
  }

  // 6: Numerical Value
  if (format === 'numeric') {
    const valStr =
      response.numericInput !== undefined && response.numericInput !== null
        ? String(response.numericInput)
        : response.textInput ?? '';
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor={`quiz-numeric-${question.id}`}
            className="text-xs font-medium text-zinc-600 dark:text-zinc-400"
          >
            Enter Numerical Value
          </label>
          {typeof question.numericTolerance === 'number' && question.numericTolerance > 0 && (
            <span className="font-mono-tabular text-[11px] text-zinc-500">
              Tolerance: +/- {question.numericTolerance}
            </span>
          )}
        </div>
        <input
          id={`quiz-numeric-${question.id}`}
          type="number"
          step="any"
          disabled={checked}
          value={valStr}
          onChange={(e) =>
            onChangeResponse({
              ...response,
              numericInput: e.target.value,
              textInput: e.target.value,
            })
          }
          placeholder="e.g. 42 or -3.5"
          className="font-mono-tabular min-h-[46px] w-full max-w-xs rounded-xl border border-zinc-300 bg-zinc-50 px-4 text-base font-semibold text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none disabled:opacity-80 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
        />
        {checked && (
          <p className="text-xs text-zinc-600 dark:text-zinc-300">
            Exact Value:{' '}
            <span className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
              {question.numericAnswer ?? question.expectedAnswer}
            </span>
          </p>
        )}
      </div>
    );
  }

  // 7: Matching Pairs
  if (format === 'matching') {
    const pairs = question.matchingPairs ?? [];
    const currentAnswers = response.matchingAnswer ?? pairs.map(() => '');

    const handlePickMatch = (rowIdx: number, rightVal: string) => {
      if (checked) return;
      const next = [...currentAnswers];
      while (next.length < pairs.length) next.push('');
      next[rowIdx] = rightVal;
      onChangeResponse({ ...response, matchingAnswer: next });
    };

    return (
      <div className="space-y-3">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Match each item on the left with its correct partner on the right.
        </p>
        <div className="space-y-2.5">
          {pairs.map((pair, idx) => {
            const pickedVal = currentAnswers[idx] ?? '';
            const isRowCorrect =
              normalizeTextAnswer(pickedVal) === normalizeTextAnswer(pair.right);
            return (
              <div
                key={idx}
                className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                  checked
                    ? isRowCorrect
                      ? 'border-emerald-500/45 bg-emerald-500/10'
                      : 'border-red-500/45 bg-red-500/10'
                    : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E12]'
                }`}
              >
                <div className="min-w-0 flex-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100 sm:text-sm">
                  <span className="mr-2 font-mono-tabular text-zinc-400">{idx + 1}.</span>
                  {pair.left}
                </div>
                <select
                  aria-label={`Match for ${pair.left}`}
                  disabled={checked}
                  value={pickedVal}
                  onChange={(e) => handlePickMatch(idx, e.target.value)}
                  className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-900 focus:border-violet-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 sm:w-64"
                >
                  <option value="">Choose match...</option>
                  {shuffledMatchingRights.map((rightOpt, rIdx) => (
                    <option key={rIdx} value={rightOpt}>
                      {rightOpt}
                    </option>
                  ))}
                </select>
                {checked && !isRowCorrect && (
                  <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 sm:ml-2">
                    Correct: {pair.right}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // 8: Ordering / Sequence
  if (format === 'ordering') {
    const expectedOrder = question.orderingItems ?? [];
    const currentOrder =
      response.orderingAnswer && response.orderingAnswer.length === expectedOrder.length
        ? response.orderingAnswer
        : initialOrderingItems;

    const moveItem = (idx: number, delta: -1 | 1) => {
      if (checked) return;
      const targetIdx = idx + delta;
      if (targetIdx < 0 || targetIdx >= currentOrder.length) return;
      const next = [...currentOrder];
      const temp = next[idx];
      next[idx] = next[targetIdx];
      next[targetIdx] = temp;
      onChangeResponse({ ...response, orderingAnswer: next });
    };

    return (
      <div className="space-y-3">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          Use the Up / Down controls to arrange steps into the exact sequence.
        </p>
        <div className="space-y-2">
          {currentOrder.map((step, idx) => {
            const isSlotCorrect =
              normalizeTextAnswer(step) === normalizeTextAnswer(expectedOrder[idx] ?? '');
            return (
              <div
                key={`${step}-${idx}`}
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                  checked
                    ? isSlotCorrect
                      ? 'border-emerald-500/45 bg-emerald-500/10'
                      : 'border-red-500/45 bg-red-500/10'
                    : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E12]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded border border-zinc-300 bg-white text-xs font-bold text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {idx + 1}
                  </span>
                  <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 sm:text-sm">
                    {step}
                  </span>
                </div>

                {!checked && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveItem(idx, -1)}
                      aria-label={`Move step ${idx + 1} up`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === currentOrder.length - 1}
                      onClick={() => moveItem(idx, 1)}
                      aria-label={`Move step ${idx + 1} down`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 disabled:opacity-35 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {checked && (
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300">
            <span className="font-semibold">Correct order: </span>
            {expectedOrder.join(' -> ')}
          </div>
        )}
      </div>
    );
  }

  // 4: Active Recall Open Prompt
  if (mode === 'mock-exam') {
    return (
      <div>
        <label
          htmlFor={`mock-recall-${question.id}`}
          className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
        >
          Your Short Answer
        </label>
        <textarea
          id={`mock-recall-${question.id}`}
          rows={4}
          value={response.textInput ?? ''}
          onChange={(e) => onChangeResponse({ ...response, textInput: e.target.value })}
          placeholder="Write your concise answer or key formula..."
          className="w-full rounded-xl border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <label
          htmlFor="active-recall-scratchpad"
          className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
        >
          Recall Scratchpad{' '}
          <span className="text-zinc-400">
            (optional — jot your answer from memory before revealing)
          </span>
        </label>
        <textarea
          id="active-recall-scratchpad"
          rows={3}
          disabled={recallRevealed}
          placeholder="Write out formulas, definitions, or key points you remember..."
          value={response.textInput ?? ''}
          onChange={(e) => onChangeResponse({ ...response, textInput: e.target.value })}
          className="w-full rounded-xl border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-75 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
        />
      </div>

      {!recallRevealed ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500">
            Press <span className="font-mono-tabular">Space</span> (when not typing) or click Reveal Answer
          </span>
          <button
            type="button"
            onClick={onRevealRecall}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
          >
            <Eye className="h-4 w-4" />
            <span>Reveal Expected Answer</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-indigo-500/35 bg-indigo-500/[0.06] p-4 dark:bg-indigo-500/[0.08]">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
              Expected Answer
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-900 dark:text-zinc-100">
              {question.expectedAnswer}
            </p>
            {question.explanation && (
              <p className="mt-2 border-t border-indigo-500/20 pt-2 text-xs text-zinc-600 dark:text-zinc-300">
                {question.explanation}
              </p>
            )}
          </div>

          <div className="flex flex-col justify-between gap-2.5 border-t border-indigo-500/20 pt-3 sm:flex-row sm:items-center">
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              How accurate was your recall?
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onGradeRecall?.(false)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-500/20 dark:text-red-300 whitespace-nowrap shrink-0"
              >
                <XCircle className="h-4 w-4" />
                <span>Missed / Flag Weak (1)</span>
              </button>
              <button
                type="button"
                onClick={() => onGradeRecall?.(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Recalled Correctly (2)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
