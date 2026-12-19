import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  FlashcardDeck,
  FlashcardDeckInput,
  FlashcardInput,
  FlashcardItem,
} from '../types/study';

interface DeckModalProps {
  open: boolean;
  editingDeck: FlashcardDeck | null;
  availableSubjects: string[];
  onClose: () => void;
  onSubmit: (input: FlashcardDeckInput) => void;
}

export const FlashcardDeckModal: React.FC<DeckModalProps> = ({
  open,
  editingDeck,
  availableSubjects,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState(availableSubjects[0] ?? 'Mathematics');
  const [customSubject, setCustomSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingDeck) {
      setTitle(editingDeck.title);
      if (availableSubjects.includes(editingDeck.subject)) {
        setSubject(editingDeck.subject);
        setCustomSubject('');
      } else {
        setSubject('__custom__');
        setCustomSubject(editingDeck.subject);
      }
      setChapter(editingDeck.chapter);
      setDescription(editingDeck.description ?? '');
    } else {
      setTitle('');
      setSubject(availableSubjects[0] ?? 'Mathematics');
      setCustomSubject('');
      setChapter('');
      setDescription('');
    }
    setError('');
  }, [open, editingDeck, availableSubjects]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanSubject = (
      subject === '__custom__' ? customSubject : subject
    ).trim();
    if (!cleanTitle) {
      setError('Deck title is required.');
      return;
    }
    if (!cleanSubject) {
      setError('Subject is required.');
      return;
    }
    onSubmit({
      title: cleanTitle,
      subject: cleanSubject,
      chapter: chapter.trim() || 'General',
      description: description.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deck-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
          <h2
            id="deck-modal-title"
            className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {editingDeck ? 'Edit Flashcard Deck' : 'Create Flashcard Deck'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deck modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="deck-title-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Deck Title
            </label>
            <input
              id="deck-title-input"
              type="text"
              maxLength={80}
              placeholder="e.g. Organic Reactions & Mechanisms"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="deck-subject-select"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Subject
              </label>
              <select
                id="deck-subject-select"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {availableSubjects.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value="__custom__">+ Custom subject...</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="deck-chapter-input"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Chapter / Topic
              </label>
              <input
                id="deck-chapter-input"
                type="text"
                maxLength={80}
                placeholder="e.g. Chapter 4: Hydrocarbons"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>
          </div>

          {subject === '__custom__' && (
            <div>
              <label
                htmlFor="deck-custom-subject"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Custom Subject Name
              </label>
              <input
                id="deck-custom-subject"
                type="text"
                maxLength={50}
                placeholder="e.g. Economics"
                value={customSubject}
                onChange={(e) => setCustomSubject(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="deck-desc-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Description (Optional)
            </label>
            <textarea
              id="deck-desc-input"
              rows={2}
              maxLength={200}
              placeholder="Key definitions, formulas, or exam focus..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
            >
              {editingDeck ? 'Save Deck' : 'Create Deck'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface FlashcardModalProps {
  open: boolean;
  editingCard: FlashcardItem | null;
  decks: FlashcardDeck[];
  presetDeckId?: string;
  onClose: () => void;
  onSubmit: (input: FlashcardInput) => void;
}

export const FlashcardModal: React.FC<FlashcardModalProps> = ({
  open,
  editingCard,
  decks,
  presetDeckId,
  onClose,
  onSubmit,
}) => {
  const [deckId, setDeckId] = useState<string>('');
  const [front, setFront] = useState<string>('');
  const [back, setBack] = useState<string>('');
  const [hint, setHint] = useState<string>('');
  const [chapter, setChapter] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    if (editingCard) {
      setDeckId(editingCard.deckId);
      setFront(editingCard.front);
      setBack(editingCard.back);
      setHint(editingCard.hint ?? '');
      setChapter(editingCard.chapter);
    } else {
      const targetDeck =
        decks.find((d) => d.id === presetDeckId) ?? decks[0] ?? null;
      setDeckId(targetDeck?.id ?? '');
      setFront('');
      setBack('');
      setHint('');
      setChapter(targetDeck?.chapter ?? '');
    }
    setError('');
  }, [open, editingCard, decks, presetDeckId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const selectedDeck = decks.find((d) => d.id === deckId) ?? decks[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDeck) {
      setError('Please create a deck first.');
      return;
    }
    if (!front.trim()) {
      setError('Front question/prompt is required.');
      return;
    }
    if (!back.trim()) {
      setError('Back answer/explanation is required.');
      return;
    }

    onSubmit({
      deckId: selectedDeck.id,
      subject: selectedDeck.subject,
      chapter: chapter.trim() || selectedDeck.chapter || 'General',
      front: front.trim(),
      back: back.trim(),
      hint: hint.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-[2px] dark:bg-black/75 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="flashcard-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418] sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
          <h2
            id="flashcard-modal-title"
            className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100"
          >
            {editingCard ? 'Edit Flashcard' : 'Add Flashcard'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close flashcard modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="card-deck-select"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Deck
              </label>
              <select
                id="card-deck-select"
                value={selectedDeck?.id ?? ''}
                onChange={(e) => {
                  const next = decks.find((d) => d.id === e.target.value);
                  setDeckId(e.target.value);
                  if (next && !editingCard) setChapter(next.chapter);
                }}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              >
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.subject})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="card-chapter-input"
                className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Chapter / Topic
              </label>
              <input
                id="card-chapter-input"
                type="text"
                maxLength={80}
                placeholder="e.g. Quadratic Roots"
                value={chapter}
                onChange={(e) => setChapter(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="card-front-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Front (Prompt / Question)
            </label>
            <textarea
              id="card-front-input"
              rows={3}
              placeholder="Write the concept, formula name, or prompt to recall..."
              value={front}
              onChange={(e) => setFront(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="card-back-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Back (Answer / Key Explanation)
            </label>
            <textarea
              id="card-back-input"
              rows={3}
              placeholder="Write the exact answer or explanation..."
              value={back}
              onChange={(e) => setBack(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="card-hint-input"
              className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Memory Hint (Optional)
            </label>
            <input
              id="card-hint-input"
              type="text"
              maxLength={140}
              placeholder="Optional cue shown before flipping..."
              value={hint}
              onChange={(e) => setHint(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
            >
              {editingCard ? 'Save Card' : 'Add Flashcard'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
