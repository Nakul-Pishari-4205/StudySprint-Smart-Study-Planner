import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  FileEdit,
  MessageSquareText,
  Sparkles,
  X,
} from 'lucide-react';
import { ConfidenceLevel } from '../types/study';
import { PendingFocusLog } from '../hooks/useFocusTimer';
import { CONFIDENCE_LABELS } from '../utils/analytics';

interface FocusCompletionModalProps {
  pendingFocusLog: PendingFocusLog | null;
  onSaveDirect: (details: {
    confidence: ConfidenceLevel;
    reflectionNote: string;
  }) => void;
  onOpenFullForm: (details: {
    confidence: ConfidenceLevel;
    reflectionNote: string;
  }) => void;
  onDismiss: () => void;
}

const REFLECTION_PROMPTS = [
  'Key concept clicked',
  'Need extra review',
  'Finished target problems',
] as const;

const MAX_REFLECTION_LENGTH = 600;

export const FocusCompletionModal: React.FC<FocusCompletionModalProps> = ({
  pendingFocusLog,
  onSaveDirect,
  onOpenFullForm,
  onDismiss,
}) => {
  const [confidence, setConfidence] = useState<ConfidenceLevel>(4);
  const [reflectionNote, setReflectionNote] = useState('');

  useEffect(() => {
    if (pendingFocusLog) {
      setConfidence(4);
      setReflectionNote('');
    }
  }, [pendingFocusLog]);

  useEffect(() => {
    if (!pendingFocusLog) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pendingFocusLog, onDismiss]);

  if (!pendingFocusLog) return null;

  const appendPrompt = (prompt: string) => {
    setReflectionNote((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return prompt;
      if (trimmed.toLowerCase().includes(prompt.toLowerCase())) return prev;
      const next = `${trimmed} · ${prompt}`;
      return next.slice(0, MAX_REFLECTION_LENGTH);
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="focus-completion-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <div className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="focus-completion-modal-title"
                className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50"
              >
                Focus Session Complete
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                Completed{' '}
                <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                  {pendingFocusLog.minutes}{' '}
                  {pendingFocusLog.minutes === 1 ? 'minute' : 'minutes'}
                </span>{' '}
                on{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {pendingFocusLog.subject}
                </span>
                {pendingFocusLog.topic ? ` · ${pendingFocusLog.topic}` : ''}.
              </p>
              {pendingFocusLog.blockId && (
                <p className="mt-1 inline-flex items-center gap-1 rounded bg-teal-500/10 px-1.5 py-0.5 text-[11px] font-medium text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Linked planner block will be marked complete</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close focus session dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="mt-4 space-y-4">
          {/* Confidence Rating */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Confidence Rating
              </span>
              <span className="font-mono-tabular text-xs font-medium text-orange-600 dark:text-orange-400">
                {confidence}/5 · {CONFIDENCE_LABELS[confidence]}
              </span>
            </div>
            <div
              role="group"
              aria-label="Session confidence rating"
              className="grid grid-cols-5 gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]"
            >
              {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((level) => {
                const selected = confidence === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setConfidence(level)}
                    aria-pressed={selected}
                    className={`min-h-[34px] rounded-md font-mono-tabular text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      selected
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-zinc-600 hover:bg-white hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick-Reflection Note Input */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="focus-completion-reflection"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <MessageSquareText
                  className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400"
                  aria-hidden="true"
                />
                <span>Quick Reflection Note</span>
                <span className="font-normal text-zinc-500">(optional)</span>
              </label>
              <span className="font-mono-tabular text-[11px] text-zinc-500">
                {reflectionNote.length}/{MAX_REFLECTION_LENGTH}
              </span>
            </div>

            <textarea
              id="focus-completion-reflection"
              value={reflectionNote}
              onChange={(e) => setReflectionNote(e.target.value)}
              rows={3}
              maxLength={MAX_REFLECTION_LENGTH}
              placeholder="What clicked, what felt tough, or what should you tackle next?"
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />

            <div className="mt-2 flex flex-wrap gap-1.5">
              {REFLECTION_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => appendPrompt(prompt)}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:border-teal-500/40 hover:bg-teal-500/10 hover:text-teal-700 dark:border-zinc-700/80 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:border-teal-400/40 dark:hover:bg-teal-500/15 dark:hover:text-teal-300"
                >
                  + {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-col-reverse gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800/80 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex min-h-[38px] items-center justify-center rounded-lg px-3 py-2 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            Dismiss
          </button>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={() =>
                onOpenFullForm({
                  confidence,
                  reflectionNote: reflectionNote.trim(),
                })
              }
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Full Form</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onSaveDirect({
                  confidence,
                  reflectionNote: reflectionNote.trim(),
                })
              }
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Session</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
