import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { ConfidenceLevel, StudySession, StudySessionInput } from '../types/study';
import { SessionForm } from './SessionForm';

interface SessionFormModalProps {
  open: boolean;
  editingSession: StudySession | null;
  presetDate?: string;
  presetSubject?: string;
  presetMinutes?: number;
  presetTopic?: string;
  presetConfidence?: ConfidenceLevel;
  presetReflectionNote?: string;
  existingSubjects: string[];
  onClose: () => void;
  onSubmit: (data: StudySessionInput) => void;
  onOpenSubjectManager?: () => void;
}

export const SessionFormModal: React.FC<SessionFormModalProps> = ({
  open,
  editingSession,
  presetDate,
  presetSubject,
  presetMinutes,
  presetTopic,
  presetConfidence,
  presetReflectionNote,
  existingSubjects,
  onClose,
  onSubmit,
  onOpenSubjectManager,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-4 shadow-2xl dark:border-zinc-800 dark:bg-[#141418] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80 sm:mb-5 sm:gap-4 sm:pb-4">
          <div>
            <h2
              id="session-modal-title"
              className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {editingSession ? 'Edit Study Session' : 'Log Study Session'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              {editingSession
                ? 'Update session details and recalculate your progress immediately.'
                : 'Record your study duration, subject, and confidence rating.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <SessionForm
          initialSession={editingSession}
          presetDate={presetDate}
          presetSubject={presetSubject}
          presetMinutes={presetMinutes}
          presetTopic={presetTopic}
          presetConfidence={presetConfidence}
          presetReflectionNote={presetReflectionNote}
          existingSubjects={existingSubjects}
          onSubmit={onSubmit}
          onCancel={onClose}
          onOpenSubjectManager={onOpenSubjectManager}
        />
      </div>
    </div>
  );
};
