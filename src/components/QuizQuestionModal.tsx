import React, { useEffect, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import {
  QuizDifficulty,
  QuizMatchingPair,
  QuizQuestion,
  QuizQuestionFormat,
  QuizQuestionInput,
} from '../types/study';
import { ASSERTION_REASON_DEFAULT_OPTIONS, QUIZ_FORMATS } from '../utils/quizFormats';

interface QuizQuestionModalProps {
  open: boolean;
  editingQuestion: QuizQuestion | null;
  availableSubjects: string[];
  existingTopics: string[];
  onClose: () => void;
  onSubmit: (input: QuizQuestionInput) => void;
}

export const QuizQuestionModal: React.FC<QuizQuestionModalProps> = ({
  open,
  editingQuestion,
  availableSubjects,
  existingTopics,
  onClose,
  onSubmit,
}) => {
  const defaultSubject = availableSubjects[0] || 'Mathematics';

  const [subject, setSubject] = useState<string>(defaultSubject);
  const [topic, setTopic] = useState<string>('');
  const [format, setFormat] = useState<QuizQuestionFormat>('mcq');
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [prompt, setPrompt] = useState<string>('');

  // Single MCQ / Multi-Select / Assertion-Reason options
  const [options, setOptions] = useState<string[]>(['', '', '', '']);
  const [correctOptionIndex, setCorrectOptionIndex] = useState<number>(0);
  const [correctOptionIndices, setCorrectOptionIndices] = useState<number[]>([0]);

  // True / False
  const [trueFalseIdx, setTrueFalseIdx] = useState<number>(0);

  // Fill-in-the-blank & Recall
  const [expectedAnswer, setExpectedAnswer] = useState<string>('');
  const [acceptedAnswersRaw, setAcceptedAnswersRaw] = useState<string>('');

  // Numeric
  const [numericAnswerStr, setNumericAnswerStr] = useState<string>('');
  const [numericToleranceStr, setNumericToleranceStr] = useState<string>('0');

  // Matching pairs
  const [matchingPairs, setMatchingPairs] = useState<QuizMatchingPair[]>([
    { left: '', right: '' },
    { left: '', right: '' },
    { left: '', right: '' },
  ]);

  // Ordering sequence
  const [orderingItems, setOrderingItems] = useState<string[]>(['', '', '']);

  // Assertion-Reason
  const [assertionText, setAssertionText] = useState<string>('');
  const [reasonText, setReasonText] = useState<string>('');

  const [explanation, setExplanation] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingQuestion) {
      setSubject(editingQuestion.subject);
      setTopic(editingQuestion.topic);
      setFormat(editingQuestion.format);
      setDifficulty(editingQuestion.difficulty);
      setPrompt(editingQuestion.prompt);
      const baseOpts = editingQuestion.options ?? ['', '', '', ''];
      setOptions(
        baseOpts.length >= 2
          ? baseOpts
          : [baseOpts[0] ?? '', baseOpts[1] ?? '', '', '']
      );
      setCorrectOptionIndex(editingQuestion.correctOptionIndex ?? 0);
      setCorrectOptionIndices(
        editingQuestion.correctOptionIndices && editingQuestion.correctOptionIndices.length > 0
          ? editingQuestion.correctOptionIndices
          : [editingQuestion.correctOptionIndex ?? 0]
      );
      setTrueFalseIdx(editingQuestion.correctOptionIndex === 1 ? 1 : 0);
      setExpectedAnswer(editingQuestion.expectedAnswer);
      setAcceptedAnswersRaw((editingQuestion.acceptedAnswers ?? []).join(', '));
      setNumericAnswerStr(
        editingQuestion.numericAnswer !== undefined
          ? String(editingQuestion.numericAnswer)
          : ''
      );
      setNumericToleranceStr(
        editingQuestion.numericTolerance !== undefined
          ? String(editingQuestion.numericTolerance)
          : '0'
      );
      setMatchingPairs(
        editingQuestion.matchingPairs && editingQuestion.matchingPairs.length >= 2
          ? editingQuestion.matchingPairs
          : [
              { left: '', right: '' },
              { left: '', right: '' },
              { left: '', right: '' },
            ]
      );
      setOrderingItems(
        editingQuestion.orderingItems && editingQuestion.orderingItems.length >= 2
          ? editingQuestion.orderingItems
          : ['', '', '']
      );
      setAssertionText(editingQuestion.assertionText ?? '');
      setReasonText(editingQuestion.reasonText ?? '');
      setExplanation(editingQuestion.explanation ?? '');
    } else {
      setSubject(availableSubjects[0] || 'Mathematics');
      setTopic('');
      setFormat('mcq');
      setDifficulty('medium');
      setPrompt('');
      setOptions(['', '', '', '']);
      setCorrectOptionIndex(0);
      setCorrectOptionIndices([0]);
      setTrueFalseIdx(0);
      setExpectedAnswer('');
      setAcceptedAnswersRaw('');
      setNumericAnswerStr('');
      setNumericToleranceStr('0');
      setMatchingPairs([
        { left: '', right: '' },
        { left: '', right: '' },
        { left: '', right: '' },
      ]);
      setOrderingItems(['', '', '']);
      setAssertionText('');
      setReasonText('');
      setExplanation('');
    }
  }, [open, editingQuestion, availableSubjects]);

  if (!open) return null;

  const handleFormatSwitch = (nextFmt: QuizQuestionFormat) => {
    setFormat(nextFmt);
    setError('');
    if (nextFmt === 'assertion-reason') {
      if (!prompt.trim()) {
        setPrompt('Evaluate the following Assertion (A) and Reason (R):');
      }
      if (options.every((o) => !o.trim())) {
        setOptions([...ASSERTION_REASON_DEFAULT_OPTIONS]);
      }
    }
  };

  const handleOptionChange = (idx: number, val: string) => {
    setOptions((prev) => prev.map((item, i) => (i === idx ? val : item)));
  };

  const handleAddOptionSlot = () => {
    if (options.length >= 6) return;
    setOptions((prev) => [...prev, '']);
  };

  const handleRemoveOptionSlot = (idx: number) => {
    if (options.length <= 2) return;
    const next = options.filter((_, i) => i !== idx);
    setOptions(next);
    if (correctOptionIndex === idx) setCorrectOptionIndex(0);
    else if (correctOptionIndex > idx) setCorrectOptionIndex(correctOptionIndex - 1);
    setCorrectOptionIndices((prev) => {
      const remapped = prev
        .filter((n) => n !== idx)
        .map((n) => (n > idx ? n - 1 : n));
      return remapped.length > 0 ? remapped : [0];
    });
  };

  const toggleMultiCorrect = (idx: number) => {
    setCorrectOptionIndices((prev) => {
      if (prev.includes(idx)) {
        return prev.length > 1 ? prev.filter((n) => n !== idx) : prev;
      }
      return [...prev, idx].sort((a, b) => a - b);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSubject = subject.trim();
    const cleanTopic = topic.trim() || 'General Concepts';
    const cleanPrompt = prompt.trim();
    const cleanExplanation = explanation.trim();

    if (!cleanSubject) {
      setError('Select or enter a subject.');
      return;
    }
    if (!cleanPrompt) {
      setError('Enter the question prompt.');
      return;
    }

    if (format === 'mcq') {
      const cleanedOptions = options.map((o) => o.trim()).filter(Boolean);
      if (cleanedOptions.length < 2) {
        setError('Provide at least 2 answer choices.');
        return;
      }
      const chosenRaw = options[correctOptionIndex]?.trim() ?? '';
      if (!chosenRaw) {
        setError('Mark a non-empty option as correct.');
        return;
      }
      const safeIndex = Math.max(0, cleanedOptions.indexOf(chosenRaw));
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'mcq',
        prompt: cleanPrompt,
        options: cleanedOptions,
        correctOptionIndex: safeIndex,
        expectedAnswer: cleanedOptions[safeIndex],
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'multi-select') {
      const cleanedOptions = options.map((o) => o.trim()).filter(Boolean);
      if (cleanedOptions.length < 2) {
        setError('Provide at least 2 answer choices.');
        return;
      }
      const validIndices = correctOptionIndices
        .map((i) => {
          const val = options[i]?.trim();
          return val ? cleanedOptions.indexOf(val) : -1;
        })
        .filter((idx) => idx >= 0);
      if (validIndices.length === 0) {
        setError('Select at least 1 non-empty correct option.');
        return;
      }
      const uniqueSorted = Array.from(new Set(validIndices)).sort((a, b) => a - b);
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'multi-select',
        prompt: cleanPrompt,
        options: cleanedOptions,
        correctOptionIndices: uniqueSorted,
        expectedAnswer: uniqueSorted.map((i) => cleanedOptions[i]).join(', '),
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'true-false') {
      const tfOptions = ['True', 'False'];
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'true-false',
        prompt: cleanPrompt,
        options: tfOptions,
        correctOptionIndex: trueFalseIdx,
        expectedAnswer: tfOptions[trueFalseIdx],
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'fill-blank') {
      const cleanMain = expectedAnswer.trim();
      const extraAlts = acceptedAnswersRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const allAccepted = Array.from(
        new Set([...(cleanMain ? [cleanMain] : []), ...extraAlts])
      );
      if (allAccepted.length === 0) {
        setError('Enter the expected word or phrase for the blank.');
        return;
      }
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'fill-blank',
        prompt: cleanPrompt,
        acceptedAnswers: allAccepted,
        expectedAnswer: allAccepted[0],
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'numeric') {
      const parsedVal = Number(numericAnswerStr.trim());
      if (numericAnswerStr.trim() === '' || !Number.isFinite(parsedVal)) {
        setError('Enter a valid finite number as the expected answer.');
        return;
      }
      const tol = Number(numericToleranceStr.trim());
      const safeTol = Number.isFinite(tol) && tol >= 0 ? tol : 0;
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'numeric',
        prompt: cleanPrompt,
        numericAnswer: parsedVal,
        numericTolerance: safeTol,
        expectedAnswer: String(parsedVal),
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'matching') {
      const cleanPairs = matchingPairs
        .map((p) => ({ left: p.left.trim(), right: p.right.trim() }))
        .filter((p) => p.left && p.right);
      if (cleanPairs.length < 2) {
        setError('Provide at least 2 complete left-to-right matching pairs.');
        return;
      }
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'matching',
        prompt: cleanPrompt,
        matchingPairs: cleanPairs,
        expectedAnswer: cleanPairs.map((p) => `${p.left} -> ${p.right}`).join('; '),
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'ordering') {
      const cleanSteps = orderingItems.map((s) => s.trim()).filter(Boolean);
      if (cleanSteps.length < 2) {
        setError('Provide at least 2 sequence items in the correct order.');
        return;
      }
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'ordering',
        prompt: cleanPrompt,
        orderingItems: cleanSteps,
        expectedAnswer: cleanSteps.join(' -> '),
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    if (format === 'assertion-reason') {
      const cleanA = assertionText.trim();
      const cleanR = reasonText.trim();
      if (!cleanA || !cleanR) {
        setError('Enter both Assertion (A) and Reason (R) statements.');
        return;
      }
      const arOpts = ASSERTION_REASON_DEFAULT_OPTIONS;
      const safeIdx = Math.max(0, Math.min(arOpts.length - 1, correctOptionIndex));
      onSubmit({
        subject: cleanSubject,
        topic: cleanTopic,
        format: 'assertion-reason',
        prompt: cleanPrompt,
        assertionText: cleanA,
        reasonText: cleanR,
        options: arOpts,
        correctOptionIndex: safeIdx,
        expectedAnswer: arOpts[safeIdx],
        explanation: cleanExplanation || undefined,
        difficulty,
      });
      return;
    }

    // Active Recall
    const cleanAnswer = expectedAnswer.trim();
    if (!cleanAnswer) {
      setError('Enter the expected active-recall answer.');
      return;
    }

    onSubmit({
      subject: cleanSubject,
      topic: cleanTopic,
      format: 'recall',
      prompt: cleanPrompt,
      expectedAnswer: cleanAnswer,
      explanation: cleanExplanation || undefined,
      difficulty,
    });
  };

  const subjectList = Array.from(
    new Set([...availableSubjects, ...(subject ? [subject] : [])])
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quiz-question-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418] sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
          <div>
            <h2
              id="quiz-question-modal-title"
              className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100"
            >
              {editingQuestion ? 'Edit Practice Question' : 'Add Practice Question'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Choose from 9 exam-simulator formats including MCQ, Multi-Select, Numeric, Match, Ordering, and Assertion-Reason.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {/* Format Selector Grid */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              Question Format (9 Supported)
            </span>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {QUIZ_FORMATS.map((fmt) => {
                const selected = format === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => handleFormatSwitch(fmt.id)}
                    className={`min-h-[36px] rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-orange-500 bg-orange-600 text-white'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {fmt.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Subject, Topic, Difficulty */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="quiz-subject-select"
                className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Subject
              </label>
              <select
                id="quiz-subject-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {subjectList.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="quiz-topic-input"
                className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Topic / Chapter
              </label>
              <input
                id="quiz-topic-input"
                type="text"
                list="quiz-existing-topics"
                maxLength={80}
                placeholder="e.g. Quadratic Equations"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <datalist id="quiz-existing-topics">
                {existingTopics.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="quiz-difficulty-select"
                className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Difficulty
              </label>
              <select
                id="quiz-difficulty-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as QuizDifficulty)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          {/* Prompt */}
          <div>
            <label
              htmlFor="quiz-prompt-input"
              className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Question Prompt
            </label>
            <textarea
              id="quiz-prompt-input"
              rows={2}
              maxLength={800}
              placeholder={
                format === 'fill-blank'
                  ? 'Use ____ where the missing phrase belongs...'
                  : 'Write a clear exam-style question or instruction...'
              }
              value={prompt}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (error) setError('');
              }}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          {/* Format-Specific Editors */}
          {(format === 'mcq' || format === 'multi-select') && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  {format === 'mcq'
                    ? 'Answer Choices (select single correct)'
                    : 'Answer Choices (check all correct answers)'}
                </span>
                {options.length < 6 && (
                  <button
                    type="button"
                    onClick={handleAddOptionSlot}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-500 dark:text-orange-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Option</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {options.map((opt, idx) => {
                  const isCorrect =
                    format === 'mcq'
                      ? correctOptionIndex === idx
                      : correctOptionIndices.includes(idx);
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <div key={idx} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          format === 'mcq'
                            ? setCorrectOptionIndex(idx)
                            : toggleMultiCorrect(idx)
                        }
                        aria-label={`Mark option ${letter} as correct`}
                        aria-pressed={isCorrect}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xs font-bold transition-colors ${
                          isCorrect
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400'
                        }`}
                      >
                        {isCorrect ? <Check className="h-4 w-4" /> : letter}
                      </button>

                      <input
                        type="text"
                        maxLength={240}
                        placeholder={`Option ${letter}`}
                        value={opt}
                        onChange={(e) => {
                          handleOptionChange(idx, e.target.value);
                          if (error) setError('');
                        }}
                        className={`min-h-[40px] w-full flex-1 rounded-lg border px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:text-zinc-100 ${
                          isCorrect
                            ? 'border-emerald-500/60 bg-emerald-500/[0.06] dark:bg-emerald-500/[0.08]'
                            : 'border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-[#0E0E12]'
                        }`}
                      />

                      {options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveOptionSlot(idx)}
                          aria-label={`Remove option ${letter}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {format === 'true-false' && (
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Correct Answer
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {['True', 'False'].map((label, idx) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setTrueFalseIdx(idx)}
                    className={`min-h-[42px] rounded-lg border text-xs font-bold transition-colors ${
                      trueFalseIdx === idx
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-zinc-300 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {format === 'fill-blank' && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Primary Exact Answer
                </label>
                <input
                  type="text"
                  value={expectedAnswer}
                  onChange={(e) => setExpectedAnswer(e.target.value)}
                  placeholder="e.g. Le Chatelier's Principle"
                  className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Additional Accepted Variants (comma-separated, optional)
                </label>
                <input
                  type="text"
                  value={acceptedAnswersRaw}
                  onChange={(e) => setAcceptedAnswersRaw(e.target.value)}
                  placeholder="e.g. Le Chatelier, Le Chateliers"
                  className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {format === 'numeric' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Exact Numerical Answer
                </label>
                <input
                  type="number"
                  step="any"
                  value={numericAnswerStr}
                  onChange={(e) => setNumericAnswerStr(e.target.value)}
                  placeholder="e.g. 9.81 or -4"
                  className="font-mono-tabular min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Tolerance (+/-)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={numericToleranceStr}
                  onChange={(e) => setNumericToleranceStr(e.target.value)}
                  placeholder="0 or 0.05"
                  className="font-mono-tabular min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {format === 'matching' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Matching Pairs (Left Stem -&gt; Right Partner)
                </span>
                {matchingPairs.length < 8 && (
                  <button
                    type="button"
                    onClick={() =>
                      setMatchingPairs((prev) => [...prev, { left: '', right: '' }])
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-500 dark:text-orange-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Pair</span>
                  </button>
                )}
              </div>
              {matchingPairs.map((pair, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-11 sm:items-center">
                  <input
                    type="text"
                    placeholder={`Left item ${idx + 1}`}
                    value={pair.left}
                    onChange={(e) =>
                      setMatchingPairs((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, left: e.target.value } : p))
                      )
                    }
                    className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:col-span-5"
                  />
                  <input
                    type="text"
                    placeholder={`Matching right ${idx + 1}`}
                    value={pair.right}
                    onChange={(e) =>
                      setMatchingPairs((prev) =>
                        prev.map((p, i) => (i === idx ? { ...p, right: e.target.value } : p))
                      )
                    }
                    className="min-h-[38px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 sm:col-span-5"
                  />
                  {matchingPairs.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMatchingPairs((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove pair ${idx + 1}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {format === 'ordering' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Correct Sequence (Top = Step 1)
                </span>
                {orderingItems.length < 8 && (
                  <button
                    type="button"
                    onClick={() => setOrderingItems((prev) => [...prev, ''])}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-500 dark:text-orange-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Step</span>
                  </button>
                )}
              </div>
              {orderingItems.map((step, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="font-mono-tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-300 bg-zinc-50 text-xs font-bold text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    placeholder={`Step ${idx + 1}`}
                    value={step}
                    onChange={(e) =>
                      setOrderingItems((prev) =>
                        prev.map((s, i) => (i === idx ? e.target.value : s))
                      )
                    }
                    className="min-h-[38px] flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  />
                  {orderingItems.length > 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        setOrderingItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label={`Remove step ${idx + 1}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {format === 'assertion-reason' && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Assertion (A) Statement
                </label>
                <textarea
                  rows={2}
                  value={assertionText}
                  onChange={(e) => setAssertionText(e.target.value)}
                  placeholder="Write Assertion statement A..."
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Reason (R) Statement
                </label>
                <textarea
                  rows={2}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder="Write Reason statement R..."
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-2.5 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Correct Logical Relationship
                </label>
                <select
                  value={correctOptionIndex}
                  onChange={(e) => setCorrectOptionIndex(Number(e.target.value))}
                  className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  {ASSERTION_REASON_DEFAULT_OPTIONS.map((opt, idx) => (
                    <option key={idx} value={idx}>
                      {String.fromCharCode(65 + idx)}. {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {format === 'recall' && (
            <div>
              <label
                htmlFor="quiz-expected-answer"
                className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Expected Answer / Key Recall Points
              </label>
              <textarea
                id="quiz-expected-answer"
                rows={3}
                maxLength={800}
                placeholder="Write the exact definition, formula, or core points you must recall..."
                value={expectedAnswer}
                onChange={(e) => {
                  setExpectedAnswer(e.target.value);
                  if (error) setError('');
                }}
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>
          )}

          {/* Optional Explanation */}
          <div>
            <label
              htmlFor="quiz-explanation-input"
              className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Explanation / Memory Hook{' '}
              <span className="font-normal text-zinc-500">(optional)</span>
            </label>
            <input
              id="quiz-explanation-input"
              type="text"
              maxLength={320}
              placeholder="Brief reason why the answer holds or common trap to avoid..."
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
            >
              {editingQuestion ? 'Save Changes' : 'Add Question'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
