import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Brain,
  CalendarPlus,
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  Download,
  Edit3,
  Eye,
  Flame,
  FolderInput,
  FolderPlus,
  HelpCircle,
  Layers,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Users,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  FlashcardDeck,
  FlashcardDeckInput,
  FlashcardInput,
  FlashcardItem,
  FlashcardRating,
  QuizTopicBreakdown,
  SharedDeckRecord,
  SubjectPreferencesMap,
} from '../types/study';
import { getLocalDateString } from '../utils/dateUtils';
import {
  FlashcardStatsSummary,
  formatIntervalLabel,
  isCardDifficult,
  isCardDue,
  isCardMastered,
  previewSm2Intervals,
} from '../utils/spacedRepetition';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  FlashcardDeckModal,
  FlashcardModal,
} from '../components/FlashcardModal';
import { SubjectBadge } from '../components/SubjectBadge';
import { SharedDecksModal } from '../components/SharedDecksModal';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';

type FlashcardTab = 'queue' | 'decks' | 'difficult';

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      fields.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur.trim());
  return fields;
}

function parseFlashcardDelimitedText(
  rawText: string
): Array<{ front: string; back: string; hint?: string }> {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  const sample = lines[0];
  const delimiter = sample.includes('\t') ? '\t' : ',';
  const rows = lines.map((l) => parseDelimitedLine(l, delimiter));

  // Skip optional header line
  const first0 = (rows[0]?.[0] ?? '').toLowerCase();
  const first1 = (rows[0]?.[1] ?? '').toLowerCase();
  const isHeader =
    (first0 === 'front' || first0 === 'question' || first0 === 'prompt' || first0 === 'term') &&
    (first1 === 'back' || first1 === 'answer' || first1 === 'definition');

  const dataRows = isHeader ? rows.slice(1) : rows;
  const parsed: Array<{ front: string; back: string; hint?: string }> = [];
  for (const r of dataRows) {
    const front = (r[0] ?? '').trim();
    const back = (r[1] ?? '').trim();
    const hint = (r[2] ?? '').trim();
    if (front && back) {
      parsed.push({ front, back, ...(hint ? { hint } : {}) });
    }
  }
  return parsed;
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\n\r]/.test(value);
  const safe = value.replace(/"/g, '""');
  return needsQuotes ? `"${safe}"` : safe;
}

function downloadFlashcardsCsv(
  items: FlashcardItem[],
  filename: string
): void {
  const header = ['front', 'back', 'hint', 'subject', 'chapter'].join(',');
  const body = items.map((c) =>
    [
      escapeCsvCell(c.front),
      escapeCsvCell(c.back),
      escapeCsvCell(c.hint ?? ''),
      escapeCsvCell(c.subject),
      escapeCsvCell(c.chapter),
    ].join(',')
  );
  const blob = new Blob([`${header}\n${body.join('\n')}\n`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

interface FlashcardsViewProps {
  decks: FlashcardDeck[];
  cards: FlashcardItem[];
  stats: FlashcardStatsSummary;
  weakQuizTopics: QuizTopicBreakdown[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  onAddDeck: (input: FlashcardDeckInput) => void;
  onUpdateDeck: (id: string, input: FlashcardDeckInput) => void;
  onDeleteDeck: (id: string) => void;
  onAddCard: (input: FlashcardInput) => void;
  onUpdateCard: (id: string, input: FlashcardInput) => void;
  onDeleteCard: (id: string) => void;
  onBulkAddCards?: (
    deckId: string,
    items: Array<{ front: string; back: string; hint?: string }>
  ) => void;
  onBulkDeleteCards?: (ids: string[]) => void;
  onBulkMoveOrDuplicateCards?: (
    ids: string[],
    targetDeckId: string,
    duplicate?: boolean
  ) => void;
  onReviewCard: (cardId: string, rating: FlashcardRating) => void;
  onLoadSampleDecks: () => void;
  onClearSampleDecks: () => void;
  onConvertCardToQuiz: (card: FlashcardItem) => void;
  onOpenNewSession: (subject?: string, minutes?: number, topic?: string) => void;
  onScheduleRevisionBlock: (subject: string, topic: string) => void;
  authUser?: User | null;
  onImportSharedDeck?: (record: SharedDeckRecord) => Promise<void> | void;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

interface ReviewSessionState {
  queueIds: string[];
  currentIndex: number;
  revealed: boolean;
  showHint: boolean;
  startedAtMs: number;
  reviewedCount: number;
  ratings: Record<FlashcardRating, number>;
  lastSubject: string;
  cramMode?: boolean;
  cramCounts?: { gotIt: number; repeat: number };
}

export const FlashcardsView: React.FC<FlashcardsViewProps> = ({
  decks,
  cards,
  stats,
  weakQuizTopics,
  availableSubjects,
  subjectPreferences,
  onAddDeck,
  onUpdateDeck,
  onDeleteDeck,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onBulkAddCards,
  onBulkDeleteCards,
  onBulkMoveOrDuplicateCards,
  onReviewCard,
  onLoadSampleDecks,
  onClearSampleDecks,
  onConvertCardToQuiz,
  onOpenNewSession,
  onScheduleRevisionBlock,
  authUser = null,
  onImportSharedDeck,
  onNotify,
}) => {
  const todayStr = getLocalDateString();
  const [activeTab, setActiveTab] = useState<FlashcardTab>('queue');

  // Queue filter
  const [filterSubject, setFilterSubject] = useState<string>('All');
  const [filterDeckId, setFilterDeckId] = useState<string>('All');

  // Active review runner
  const [reviewSession, setReviewSession] =
    useState<ReviewSessionState | null>(null);
  const [completedSummary, setCompletedSummary] = useState<{
    reviewedCount: number;
    durationMinutes: number;
    ratings: Record<FlashcardRating, number>;
    subject: string;
    cramMode?: boolean;
    cramCounts?: { gotIt: number; repeat: number };
  } | null>(null);

  // Library search & bulk selection
  const [cardSearch, setCardSearch] = useState('');
  const [libraryDeckFilter, setLibraryDeckFilter] = useState('All');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [bulkTargetDeckId, setBulkTargetDeckId] = useState<string>('');

  // Bulk CSV/TSV Import modal
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [csvDeckId, setCsvDeckId] = useState<string>('');
  const [csvRawText, setCsvRawText] = useState('');

  // Modals & confirms
  const [deckModalOpen, setDeckModalOpen] = useState(false);
  const [editingDeck, setEditingDeck] = useState<FlashcardDeck | null>(null);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<FlashcardItem | null>(null);
  const [presetDeckId, setPresetDeckId] = useState<string | undefined>(
    undefined
  );
  const [deckToDelete, setDeckToDelete] = useState<FlashcardDeck | null>(null);
  const [cardToDelete, setCardToDelete] = useState<FlashcardItem | null>(null);
  const [sharedModalOpen, setSharedModalOpen] = useState(false);
  const [speakingSide, setSpeakingSide] = useState<'front' | 'back' | null>(null);
  const speechOk = useMemo(() => isSpeechSupported(), []);

  useEffect(() => {
    if (!bulkTargetDeckId && decks.length > 0) {
      setBulkTargetDeckId(decks[0].id);
    }
    if (!csvDeckId && decks.length > 0) {
      setCsvDeckId(decks[0].id);
    }
  }, [decks, bulkTargetDeckId, csvDeckId]);

  const parsedCsvCards = useMemo(
    () => parseFlashcardDelimitedText(csvRawText),
    [csvRawText]
  );

  useEffect(() => {
    stopSpeaking();
    setSpeakingSide(null);
  }, [reviewSession?.currentIndex, reviewSession?.revealed]);

  useEffect(() => () => stopSpeaking(), []);

  const toggleSpeakSide = (side: 'front' | 'back', text: string) => {
    if (speakingSide === side) {
      stopSpeaking();
      setSpeakingSide(null);
      return;
    }
    const ok = speakText(text, () => setSpeakingSide(null));
    if (ok) setSpeakingSide(side);
  };

  const hasSampleDecks = useMemo(
    () => decks.some((d) => d.isSample) || cards.some((c) => c.isSample),
    [decks, cards]
  );

  const subjectChoices = useMemo(() => {
    const set = new Set<string>(availableSubjects);
    for (const d of decks) set.add(d.subject);
    return Array.from(set);
  }, [availableSubjects, decks]);

  const filteredDueCards = useMemo(() => {
    return stats.dueCards.filter((card) => {
      if (
        filterSubject !== 'All' &&
        card.subject.toLowerCase() !== filterSubject.toLowerCase()
      ) {
        return false;
      }
      if (filterDeckId !== 'All' && card.deckId !== filterDeckId) {
        return false;
      }
      return true;
    });
  }, [stats.dueCards, filterSubject, filterDeckId]);

  const currentReviewCard = useMemo(() => {
    if (!reviewSession) return null;
    const id = reviewSession.queueIds[reviewSession.currentIndex];
    return cards.find((c) => c.id === id) ?? null;
  }, [reviewSession, cards]);

  const intervalPreviews = useMemo(() => {
    if (!currentReviewCard) return null;
    return previewSm2Intervals(currentReviewCard, todayStr);
  }, [currentReviewCard, todayStr]);

  const startReviewQueue = (
    targetCards: FlashcardItem[],
    cramMode = false
  ) => {
    if (targetCards.length === 0) return;
    setCompletedSummary(null);
    setActiveTab('queue');
    setReviewSession({
      queueIds: targetCards.map((c) => c.id),
      currentIndex: 0,
      revealed: false,
      showHint: false,
      startedAtMs: Date.now(),
      reviewedCount: 0,
      ratings: { again: 0, hard: 0, good: 0, easy: 0 },
      lastSubject: targetCards[0].subject,
      cramMode,
      cramCounts: { gotIt: 0, repeat: 0 },
    });
  };

  const handleCramDecision = (outcome: 'gotIt' | 'repeat') => {
    if (!reviewSession || !currentReviewCard || !reviewSession.revealed) return;
    const prevCounts = reviewSession.cramCounts ?? { gotIt: 0, repeat: 0 };
    const nextCounts = {
      ...prevCounts,
      [outcome]: prevCounts[outcome] + 1,
    };
    const nextReviewedCount = reviewSession.reviewedCount + 1;

    let nextQueue = [...reviewSession.queueIds];
    if (outcome === 'repeat' && nextQueue.length < 120) {
      nextQueue = [...nextQueue, currentReviewCard.id];
    }

    const nextIndex = reviewSession.currentIndex + 1;
    if (nextIndex >= nextQueue.length) {
      const durationMinutes = Math.max(
        1,
        Math.round((Date.now() - reviewSession.startedAtMs) / 60000)
      );
      setCompletedSummary({
        reviewedCount: nextReviewedCount,
        durationMinutes,
        ratings: reviewSession.ratings,
        subject: currentReviewCard.subject,
        cramMode: true,
        cramCounts: nextCounts,
      });
      setReviewSession(null);
      return;
    }

    setReviewSession({
      ...reviewSession,
      queueIds: nextQueue,
      currentIndex: nextIndex,
      revealed: false,
      showHint: false,
      reviewedCount: nextReviewedCount,
      cramCounts: nextCounts,
      lastSubject: currentReviewCard.subject,
    });
  };

  const handleRateCurrentCard = (rating: FlashcardRating) => {
    if (!reviewSession || !currentReviewCard || !reviewSession.revealed) return;
    if (reviewSession.cramMode) {
      handleCramDecision(rating === 'again' || rating === 'hard' ? 'repeat' : 'gotIt');
      return;
    }

    onReviewCard(currentReviewCard.id, rating);

    const nextRatings = {
      ...reviewSession.ratings,
      [rating]: reviewSession.ratings[rating] + 1,
    };
    const nextReviewedCount = reviewSession.reviewedCount + 1;

    // If rated "Again", re-append once to end of current queue (cap at max 2x queue size)
    let nextQueue = [...reviewSession.queueIds];
    if (rating === 'again' && nextQueue.length < 100) {
      nextQueue = [...nextQueue, currentReviewCard.id];
    }

    const nextIndex = reviewSession.currentIndex + 1;
    if (nextIndex >= nextQueue.length) {
      const durationMinutes = Math.max(
        1,
        Math.round((Date.now() - reviewSession.startedAtMs) / 60000)
      );
      setCompletedSummary({
        reviewedCount: nextReviewedCount,
        durationMinutes,
        ratings: nextRatings,
        subject: currentReviewCard.subject,
      });
      setReviewSession(null);
      return;
    }

    setReviewSession({
      ...reviewSession,
      queueIds: nextQueue,
      currentIndex: nextIndex,
      revealed: false,
      showHint: false,
      reviewedCount: nextReviewedCount,
      ratings: nextRatings,
      lastSubject: currentReviewCard.subject,
    });
  };

  // Keyboard shortcuts during SM-2 & Cram review
  useEffect(() => {
    if (!reviewSession || !currentReviewCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (!reviewSession.revealed && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setReviewSession((prev) => (prev ? { ...prev, revealed: true } : null));
      } else if (reviewSession.revealed) {
        if (reviewSession.cramMode) {
          if (e.key === '1') {
            e.preventDefault();
            handleCramDecision('repeat');
          } else if (e.key === '2' || e.key === 'Enter') {
            e.preventDefault();
            handleCramDecision('gotIt');
          }
          return;
        }
        if (e.key === '1') {
          e.preventDefault();
          handleRateCurrentCard('again');
        } else if (e.key === '2') {
          e.preventDefault();
          handleRateCurrentCard('hard');
        } else if (e.key === '3' || e.key === 'Enter') {
          e.preventDefault();
          handleRateCurrentCard('good');
        } else if (e.key === '4') {
          e.preventDefault();
          handleRateCurrentCard('easy');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const filteredLibraryCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return cards.filter((c) => {
      if (libraryDeckFilter !== 'All' && c.deckId !== libraryDeckFilter) {
        return false;
      }
      if (q) {
        return (
          c.front.toLowerCase().includes(q) ||
          c.back.toLowerCase().includes(q) ||
          c.chapter.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [cards, cardSearch, libraryDeckFilter]);

  const deckNameById = useMemo(() => {
    return new Map(decks.map((d) => [d.id, d.title]));
  }, [decks]);

  return (
    <div className="space-y-6">
      {/* Sample Decks Banner */}
      {hasSampleDecks && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-xs text-indigo-950 dark:text-indigo-200 sm:text-sm">
            <span className="font-semibold">Starter Spaced Repetition Decks loaded.</span>{' '}
            Try SM-2 ratings or clear sample decks anytime.
          </div>
          <button
            type="button"
            onClick={onClearSampleDecks}
            className="min-h-[36px] shrink-0 self-start rounded-lg border border-indigo-500/40 bg-white px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-50 dark:bg-[#141418] dark:text-indigo-200 dark:hover:bg-indigo-500/20 sm:self-auto whitespace-nowrap"
          >
            Clear Sample Decks
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400">
            <Layers className="h-3.5 w-3.5" />
            <span>SM-2 Spaced Repetition · IndexedDB Stored</span>
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Flashcards &amp; Active Recall Decks
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Review due cards with adaptive intervals, surface difficult concepts, and cross-link directly with Quiz Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!hasSampleDecks && (
            <button
              type="button"
              onClick={onLoadSampleDecks}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              <span>Load Starter Decks</span>
            </button>
          )}
          <button
            type="button"
            disabled={decks.length === 0 || !onBulkAddCards}
            onClick={() => {
              setCsvDeckId(filterDeckId !== 'All' ? filterDeckId : decks[0]?.id ?? '');
              setCsvImportOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Import CSV</span>
          </button>
          {cards.length > 0 && (
            <button
              type="button"
              onClick={() => {
                downloadFlashcardsCsv(
                  cards,
                  `studysprint-flashcards-${todayStr}.csv`
                );
                onNotify?.('success', `Exported ${cards.length} flashcards to CSV.`);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-indigo-500" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSharedModalOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Study Groups</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingDeck(null);
              setDeckModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <FolderPlus className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>New Deck</span>
          </button>
          <button
            type="button"
            disabled={decks.length === 0}
            onClick={() => {
              setEditingCard(null);
              setPresetDeckId(
                filterDeckId !== 'All' ? filterDeckId : decks[0]?.id
              );
              setCardModalOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add Card</span>
          </button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Due Today</span>
            <Flame className="h-4 w-4 text-orange-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-orange-600 dark:text-orange-400">
            {stats.dueCount}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
            {stats.newCount} never reviewed
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Decks &amp; Cards</span>
            <Layers className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-zinc-900 dark:text-zinc-50">
            {stats.totalCards}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
            Across {stats.totalDecks}{' '}
            {stats.totalDecks === 1 ? 'deck' : 'decks'}
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Mastered Cards</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {stats.masteredCount}
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-zinc-500">
            {stats.totalCards > 0
              ? `${Math.round((stats.masteredCount / stats.totalCards) * 100)}% retention`
              : '6+ day interval'}
          </p>
        </div>

        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>Difficult Cards</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p
            className={`mt-2 font-mono-tabular text-2xl font-bold ${
              stats.difficultCount > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-zinc-900 dark:text-zinc-50'
            }`}
          >
            {stats.difficultCount}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Repeated lapses or low ease
          </p>
        </div>
      </div>

      {/* Tabs */}
      {!reviewSession && (
        <div
          role="tablist"
          aria-label="Flashcard workspace tabs"
          className="inline-flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-white p-1.5 dark:border-zinc-800/90 dark:bg-[#141418]"
        >
          {(
            [
              {
                id: 'queue',
                label: `Daily Review Queue (${stats.dueCount})`,
                icon: Play,
              },
              {
                id: 'decks',
                label: `Decks & Cards (${decks.length})`,
                icon: Layers,
              },
              {
                id: 'difficult',
                label: `Difficult & Weak (${stats.difficultCount})`,
                icon: AlertTriangle,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selected
                    ? 'bg-orange-600 text-white'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* TAB 1: DAILY SM-2 REVIEW QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-6">
          {/* Active Review Runner */}
          {reviewSession && currentReviewCard && intervalPreviews && (
            <section
              aria-label="Active Flashcard Review"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-7"
            >
              {reviewSession.cramMode && (
                <div className="mb-4 flex items-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
                  <Zap className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
                  <span>
                    Practice / Cram Mode active — review all cards freely without changing your SM-2 schedule or ease intervals.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                    Card {reviewSession.currentIndex + 1} /{' '}
                    {reviewSession.queueIds.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <SubjectBadge
                    subject={currentReviewCard.subject}
                    preferences={subjectPreferences}
                    size="sm"
                  />
                  <span aria-hidden="true">·</span>
                  <span>{currentReviewCard.chapter}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onConvertCardToQuiz(currentReviewCard)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                  >
                    <Brain className="h-3.5 w-3.5" />
                    <span>Send to Quiz</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewSession(null)}
                    className="min-h-[34px] rounded-lg border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    End {reviewSession.cramMode ? 'Cram' : 'Review'}
                  </button>
                </div>
              </div>

              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      ((reviewSession.currentIndex +
                        (reviewSession.revealed ? 1 : 0)) /
                        reviewSession.queueIds.length) *
                        100
                    )}%`,
                  }}
                />
              </div>

              {/* Card Body */}
              <div className="mt-6 rounded-xl border border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-800 dark:bg-[#0E0E12]">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Prompt
                  </p>
                  {speechOk && (
                    <button
                      type="button"
                      onClick={() => toggleSpeakSide('front', currentReviewCard.front)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      {speakingSide === 'front' ? (
                        <>
                          <Square className="h-3 w-3 text-orange-500" />
                          <span>Stop</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="h-3 w-3" />
                          <span>Listen</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <h2 className="mt-2 font-display text-lg font-semibold leading-snug text-zinc-900 dark:text-zinc-50 sm:text-xl">
                  {currentReviewCard.front}
                </h2>

                {currentReviewCard.hint && !reviewSession.revealed && (
                  <div className="mt-4">
                    {reviewSession.showHint ? (
                      <p className="text-xs text-teal-700 dark:text-teal-300">
                        Hint: {currentReviewCard.hint}
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setReviewSession({ ...reviewSession, showHint: true })
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                      >
                        <HelpCircle className="h-3.5 w-3.5" />
                        <span>Show Hint</span>
                      </button>
                    )}
                  </div>
                )}

                {reviewSession.revealed && (
                  <div className="mt-6 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                        Answer
                      </p>
                      {speechOk && (
                        <button
                          type="button"
                          onClick={() => toggleSpeakSide('back', currentReviewCard.back)}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                          {speakingSide === 'back' ? (
                            <>
                              <Square className="h-3 w-3 text-orange-500" />
                              <span>Stop</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" />
                              <span>Listen</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-base leading-relaxed text-zinc-900 dark:text-zinc-100">
                      {currentReviewCard.back}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-500 font-mono-tabular">
                      <span>
                        Current interval:{' '}
                        {formatIntervalLabel(currentReviewCard.intervalDays)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Ease: {currentReviewCard.easeFactor.toFixed(2)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Lapses: {currentReviewCard.lapses}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              {!reviewSession.revealed ? (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-zinc-500">
                    Press <span className="font-mono-tabular">Space</span> or{' '}
                    <span className="font-mono-tabular">Enter</span> to reveal
                    the answer
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setReviewSession({ ...reviewSession, revealed: true })
                    }
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Show Answer</span>
                  </button>
                </div>
              ) : reviewSession.cramMode ? (
                <div className="mt-5 space-y-2.5">
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Self-check (Cram Mode — SM-2 intervals stay untouched):
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleCramDecision('repeat')}
                      className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-500/20 dark:text-amber-300"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Still Learning (1) · Repeat once</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCramDecision('gotIt')}
                      className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-300"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Got It (2)</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-5 space-y-2.5">
                  <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Rate how well you recalled this card (SM-2 schedules the next review automatically):
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {(
                      [
                        {
                          rating: 'again' as const,
                          label: 'Again (1)',
                          style:
                            'border-red-500/40 bg-red-500/10 text-red-700 hover:bg-red-500/20 dark:text-red-300',
                        },
                        {
                          rating: 'hard' as const,
                          label: 'Hard (2)',
                          style:
                            'border-amber-500/40 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300',
                        },
                        {
                          rating: 'good' as const,
                          label: 'Good (3)',
                          style:
                            'border-teal-500/40 bg-teal-500/10 text-teal-800 hover:bg-teal-500/20 dark:text-teal-300',
                        },
                        {
                          rating: 'easy' as const,
                          label: 'Easy (4)',
                          style:
                            'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.rating}
                        type="button"
                        onClick={() => handleRateCurrentCard(opt.rating)}
                        className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-colors ${opt.style}`}
                      >
                        <span className="text-xs font-semibold">
                          {opt.label}
                        </span>
                        <span className="mt-0.5 font-mono-tabular text-[11px] opacity-85">
                          {intervalPreviews[opt.rating]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Post-Review Completion Summary */}
          {!reviewSession && completedSummary && (
            <section className="ss-glow-box rounded-xl border border-emerald-500/35 bg-white p-5 dark:bg-[#141418] sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {completedSummary.cramMode
                      ? 'Cram Practice Session Complete (SM-2 Unchanged)'
                      : 'Review Queue Complete'}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-zinc-900 dark:text-zinc-50">
                    Reviewed {completedSummary.reviewedCount}{' '}
                    {completedSummary.reviewedCount === 1
                      ? 'flashcard'
                      : 'flashcards'}
                  </h2>
                  {completedSummary.cramMode && completedSummary.cramCounts ? (
                    <p className="mt-1 font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                      Got It: {completedSummary.cramCounts.gotIt} · Still Learning:{' '}
                      {completedSummary.cramCounts.repeat}
                    </p>
                  ) : (
                    <p className="mt-1 font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                      Again: {completedSummary.ratings.again} · Hard:{' '}
                      {completedSummary.ratings.hard} · Good:{' '}
                      {completedSummary.ratings.good} · Easy:{' '}
                      {completedSummary.ratings.easy}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenNewSession(
                        completedSummary.subject,
                        completedSummary.durationMinutes,
                        completedSummary.cramMode
                          ? 'Flashcard Cram Practice'
                          : 'SM-2 Flashcard Review'
                      )
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Log Review as Study Session</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompletedSummary(null)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Back to Queue</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Queue Configurator */}
          {!reviewSession && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6 lg:col-span-7">
                <div className="border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Daily Spaced Repetition Queue
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Filter due cards by subject or deck and start an active recall review session.
                  </p>
                </div>

                {cards.length === 0 ? (
                  <div className="mt-5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-[#0E0E12]">
                    <Layers className="mx-auto h-8 w-8 text-teal-500" />
                    <h3 className="mt-3 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      No flashcards saved yet
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-xs text-zinc-500 dark:text-zinc-400">
                      Create your first subject deck or load 3 starter SM-2 decks covering Mathematics, Science, and Computer Science.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={onLoadSampleDecks}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Load Starter Decks</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDeck(null);
                          setDeckModalOpen(true);
                        }}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
                      >
                        <FolderPlus className="h-3.5 w-3.5" />
                        <span>Create First Deck</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="fc-filter-subject"
                          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                        >
                          Subject Filter
                        </label>
                        <select
                          id="fc-filter-subject"
                          value={filterSubject}
                          onChange={(e) => {
                            setFilterSubject(e.target.value);
                            setFilterDeckId('All');
                          }}
                          className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="All">All Subjects</option>
                          {subjectChoices.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="fc-filter-deck"
                          className="mb-1.5 block text-xs font-semibold text-zinc-700 dark:text-zinc-300"
                        >
                          Deck Filter
                        </label>
                        <select
                          id="fc-filter-deck"
                          value={filterDeckId}
                          onChange={(e) => setFilterDeckId(e.target.value)}
                          className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                        >
                          <option value="All">All Decks</option>
                          {decks
                            .filter(
                              (d) =>
                                filterSubject === 'All' ||
                                d.subject.toLowerCase() ===
                                  filterSubject.toLowerCase()
                            )
                            .map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.title} ({d.subject})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12] sm:flex-row sm:items-center">
                      <div>
                        <p className="font-mono-tabular text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {filteredDueCards.length}{' '}
                          {filteredDueCards.length === 1 ? 'card' : 'cards'} due
                          today
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {filteredDueCards.length > 0
                            ? 'Lapsed and overdue cards are prioritized first.'
                            : 'All matching cards are caught up for today.'}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {filteredDueCards.length > 0 && (
                          <button
                            type="button"
                            onClick={() => startReviewQueue(filteredDueCards, false)}
                            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Start Due Review</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            startReviewQueue(
                              cards.filter(
                                (c) =>
                                  (filterSubject === 'All' ||
                                    c.subject.toLowerCase() ===
                                      filterSubject.toLowerCase()) &&
                                  (filterDeckId === 'All' ||
                                    c.deckId === filterDeckId)
                              ),
                              true
                            )
                          }
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                        >
                          <Zap className="h-3.5 w-3.5" />
                          <span>Cram Mode (No SM-2)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </section>

              {/* Cross-Link Card: Weak Quiz Topics */}
              <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6 lg:col-span-5">
                <div className="border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Weak Quiz Topics to Reinforce
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Convert weak Quiz Studio topics into flashcard decks or drill cards for that subject.
                  </p>
                </div>

                {weakQuizTopics.length === 0 ? (
                  <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
                    No weak quiz topics below 75% right now. You can also send individual questions from Quiz Studio into Flashcards in 1 click.
                  </div>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {weakQuizTopics.slice(0, 4).map((wt) => {
                      const subjectCards = cards.filter(
                        (c) =>
                          c.subject.toLowerCase() === wt.subject.toLowerCase()
                      );
                      return (
                        <div
                          key={`${wt.subject}-${wt.topic}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]"
                        >
                          <div className="min-w-0">
                            <SubjectBadge
                              subject={wt.subject}
                              preferences={subjectPreferences}
                              size="sm"
                            />
                            <p className="mt-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {wt.topic}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-amber-600 dark:text-amber-400">
                              Quiz accuracy: {wt.accuracyPercent}%
                            </p>
                          </div>

                          {subjectCards.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => startReviewQueue(subjectCards)}
                              className="shrink-0 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
                            >
                              Review {wt.subject}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onAddDeck({
                                  title: `${wt.subject} · ${wt.topic}`,
                                  subject: wt.subject,
                                  chapter: wt.topic,
                                  description:
                                    'Created from weak Quiz Studio topic.',
                                });
                                setActiveTab('decks');
                              }}
                              className="shrink-0 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300 whitespace-nowrap"
                            >
                              Create Deck
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DECKS & CARD LIBRARY */}
      {!reviewSession && activeTab === 'decks' && (
        <div className="space-y-6">
          {/* Decks Grid */}
          <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3.5 dark:border-zinc-800/80">
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Subject &amp; Chapter Decks
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Organize active recall decks by subject and chapter with IndexedDB persistence.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingDeck(null);
                  setDeckModalOpen(true);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>New Deck</span>
              </button>
            </div>

            {stats.deckSummaries.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
                Create a deck above or load starter decks to organize your flashcards.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {stats.deckSummaries.map((ds) => {
                  const deckCards = cards.filter(
                    (c) => c.deckId === ds.deck.id
                  );
                  const dueDeckCards = deckCards.filter((c) =>
                    isCardDue(c, todayStr)
                  );
                  const masteredPct =
                    ds.totalCards > 0
                      ? Math.round((ds.masteredCards / ds.totalCards) * 100)
                      : 0;

                  return (
                    <div
                      key={ds.deck.id}
                      className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <SubjectBadge
                            subject={ds.deck.subject}
                            preferences={subjectPreferences}
                            size="sm"
                          />
                          <div className="flex items-center gap-1">
                            {deckCards.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const slug = ds.deck.title
                                    .toLowerCase()
                                    .replace(/[^a-z0-9]+/g, '-')
                                    .replace(/^-|-$/g, '');
                                  downloadFlashcardsCsv(
                                    deckCards,
                                    `deck-${slug || 'flashcards'}.csv`
                                  );
                                  onNotify?.(
                                    'success',
                                    `Exported "${ds.deck.title}" (${deckCards.length} cards).`
                                  );
                                }}
                                aria-label={`Export ${ds.deck.title} to CSV`}
                                title="Export deck to CSV"
                                className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDeck(ds.deck);
                                setDeckModalOpen(true);
                              }}
                              aria-label={`Edit ${ds.deck.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeckToDelete(ds.deck)}
                              aria-label={`Delete ${ds.deck.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded text-zinc-500 hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <h3 className="mt-2.5 font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {ds.deck.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {ds.deck.chapter}
                        </p>
                        {ds.deck.description && (
                          <p className="mt-2 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                            {ds.deck.description}
                          </p>
                        )}
                      </div>

                      <div className="mt-4 space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                        <div className="flex items-center justify-between font-mono-tabular text-[11px] text-zinc-600 dark:text-zinc-400">
                          <span>{ds.totalCards} cards</span>
                          <span
                            className={
                              ds.dueCards > 0
                                ? 'font-semibold text-orange-600 dark:text-orange-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {ds.dueCards} due today
                          </span>
                          <span>{masteredPct}% mastered</span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={deckCards.length === 0}
                            onClick={() =>
                              startReviewQueue(
                                dueDeckCards.length > 0
                                  ? dueDeckCards
                                  : deckCards,
                                dueDeckCards.length === 0
                              )
                            }
                            className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                          >
                            <Play className="h-3 w-3" />
                            <span>
                              {dueDeckCards.length > 0
                                ? `Review (${dueDeckCards.length})`
                                : 'Practice'}
                            </span>
                          </button>
                          {deckCards.length > 0 && (
                            <button
                              type="button"
                              onClick={() => startReviewQueue(deckCards, true)}
                              title="Practice all cards in this deck without changing SM-2 dates"
                              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                            >
                              <Zap className="h-3 w-3" />
                              <span>Cram All</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCard(null);
                              setPresetDeckId(ds.deck.id);
                              setCardModalOpen(true);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Add Card</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Searchable Card Browser */}
          <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 md:flex-row md:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  placeholder="Search flashcard prompts, answers, or chapters..."
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter cards by deck"
                  value={libraryDeckFilter}
                  onChange={(e) => setLibraryDeckFilter(e.target.value)}
                  className="min-h-[40px] rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                >
                  <option value="All">All Decks ({cards.length})</option>
                  {decks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
                {filteredLibraryCards.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectionMode((prev) => {
                        if (prev) setSelectedCardIds([]);
                        return !prev;
                      });
                    }}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                      selectionMode
                        ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:text-orange-300'
                        : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300'
                    }`}
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    <span>{selectionMode ? 'Done Selecting' : 'Select Cards'}</span>
                  </button>
                )}
              </div>
            </div>

            {selectionMode && filteredLibraryCards.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-500/35 bg-orange-500/10 p-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular font-semibold text-zinc-900 dark:text-zinc-100">
                    {selectedCardIds.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedCardIds(filteredLibraryCards.map((c) => c.id))
                    }
                    className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    Select All ({filteredLibraryCards.length})
                  </button>
                  {selectedCardIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedCardIds([])}
                      className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {selectedCardIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Target deck for bulk move or duplicate"
                      value={bulkTargetDeckId}
                      onChange={(e) => setBulkTargetDeckId(e.target.value)}
                      className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    >
                      {decks.map((d) => (
                        <option key={d.id} value={d.id}>
                          To: {d.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!bulkTargetDeckId || !onBulkMoveOrDuplicateCards}
                      onClick={() => {
                        if (!bulkTargetDeckId) return;
                        onBulkMoveOrDuplicateCards?.(
                          selectedCardIds,
                          bulkTargetDeckId,
                          false
                        );
                        setSelectedCardIds([]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-500/25 disabled:opacity-50 dark:text-indigo-200 whitespace-nowrap"
                    >
                      <FolderInput className="h-3.5 w-3.5" />
                      <span>Move</span>
                    </button>
                    <button
                      type="button"
                      disabled={!bulkTargetDeckId || !onBulkMoveOrDuplicateCards}
                      onClick={() => {
                        if (!bulkTargetDeckId) return;
                        onBulkMoveOrDuplicateCards?.(
                          selectedCardIds,
                          bulkTargetDeckId,
                          true
                        );
                        setSelectedCardIds([]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/25 disabled:opacity-50 dark:text-teal-200 whitespace-nowrap"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      disabled={!onBulkDeleteCards}
                      onClick={() => {
                        onBulkDeleteCards?.(selectedCardIds);
                        setSelectedCardIds([]);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-500/25 disabled:opacity-50 dark:text-rose-300 whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {filteredLibraryCards.length === 0 ? (
              <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
                No flashcards match your search or deck filter.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {filteredLibraryCards.map((card) => {
                  const due = isCardDue(card, todayStr);
                  const mastered = isCardMastered(card);
                  const difficult = isCardDifficult(card);
                  const checked = selectedCardIds.includes(card.id);

                  return (
                    <div
                      key={card.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start ${
                        checked
                          ? 'border-orange-500/50 bg-orange-500/[0.06]'
                          : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E12]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        {selectionMode && (
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedCardIds((prev) =>
                                prev.includes(card.id)
                                  ? prev.filter((id) => id !== card.id)
                                  : [...prev, card.id]
                              )
                            }
                            aria-label={`Select card: ${card.front}`}
                            className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                              checked
                                ? 'border-orange-500 bg-orange-600 text-white'
                                : 'border-zinc-400 bg-white dark:border-zinc-600 dark:bg-zinc-900'
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5" />}
                          </button>
                        )}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-500">
                            <SubjectBadge
                              subject={card.subject}
                              preferences={subjectPreferences}
                              size="sm"
                            />
                            <span>{deckNameById.get(card.deckId) ?? card.chapter}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">
                              {due
                                ? 'Due today'
                                : `Next: ${card.nextReviewDate}`}
                            </span>
                            {mastered && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                  Mastered
                                </span>
                              </>
                            )}
                            {difficult && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-amber-600 dark:text-amber-400">
                                  Difficult
                                </span>
                              </>
                            )}
                          </div>
                          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                            {card.front}
                          </p>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400">
                            {card.back}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onConvertCardToQuiz(card)}
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                        >
                          <Brain className="h-3 w-3" />
                          <span>To Quiz</span>
                        </button>
                        {onBulkMoveOrDuplicateCards && (
                          <button
                            type="button"
                            onClick={() =>
                              onBulkMoveOrDuplicateCards([card.id], card.deckId, true)
                            }
                            aria-label="Duplicate flashcard"
                            title="Duplicate flashcard"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCard(card);
                            setCardModalOpen(true);
                          }}
                          aria-label="Edit flashcard"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCardToDelete(card)}
                          aria-label="Delete flashcard"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: DIFFICULT CARDS & RETENTION */}
      {!reviewSession && activeTab === 'difficult' && (
        <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80">
            <div>
              <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Difficult Flashcards &amp; Lapse Recovery
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Cards flagged after repeated misses or ease below 2.00. Drill them together or schedule a review block.
              </p>
            </div>
            {stats.difficultItems.length > 0 && (
              <button
                type="button"
                onClick={() => startReviewQueue(stats.difficultItems)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-500 whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Drill All Difficult ({stats.difficultItems.length})</span>
              </button>
            )}
          </div>

          {stats.difficultItems.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12]">
              No difficult cards flagged yet. Any card rated &quot;Again&quot; repeatedly appears here for targeted review.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.difficultItems.map((card) => (
                <div
                  key={card.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.06] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                      <SubjectBadge
                        subject={card.subject}
                        preferences={subjectPreferences}
                        size="sm"
                      />
                      <span>{card.chapter}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-amber-700 dark:text-amber-300">
                        Lapses: {card.lapses} · Ease: {card.easeFactor.toFixed(2)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {card.front}
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {card.back}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onConvertCardToQuiz(card)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                    >
                      <Brain className="h-3.5 w-3.5" />
                      <span>Quiz Item</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onScheduleRevisionBlock(card.subject, card.chapter)
                      }
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span>Schedule Review</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Modals & Confirm Dialogs */}
      <FlashcardDeckModal
        open={deckModalOpen}
        editingDeck={editingDeck}
        availableSubjects={subjectChoices}
        onClose={() => {
          setDeckModalOpen(false);
          setEditingDeck(null);
        }}
        onSubmit={(input) => {
          if (editingDeck) {
            onUpdateDeck(editingDeck.id, input);
          } else {
            onAddDeck(input);
          }
          setDeckModalOpen(false);
          setEditingDeck(null);
        }}
      />

      <FlashcardModal
        open={cardModalOpen}
        editingCard={editingCard}
        decks={decks}
        presetDeckId={presetDeckId}
        onClose={() => {
          setCardModalOpen(false);
          setEditingCard(null);
          setPresetDeckId(undefined);
        }}
        onSubmit={(input) => {
          if (editingCard) {
            onUpdateCard(editingCard.id, input);
          } else {
            onAddCard(input);
          }
          setCardModalOpen(false);
          setEditingCard(null);
          setPresetDeckId(undefined);
        }}
      />

      <ConfirmDialog
        open={Boolean(deckToDelete)}
        title="Delete Flashcard Deck?"
        description={
          deckToDelete
            ? `Delete "${deckToDelete.title}" and all flashcards inside it?`
            : ''
        }
        confirmLabel="Delete Deck"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (deckToDelete) {
            onDeleteDeck(deckToDelete.id);
          }
          setDeckToDelete(null);
        }}
        onCancel={() => setDeckToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(cardToDelete)}
        title="Delete Flashcard?"
        description="Remove this flashcard and its SM-2 review history?"
        confirmLabel="Delete Card"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (cardToDelete) {
            onDeleteCard(cardToDelete.id);
          }
          setCardToDelete(null);
        }}
        onCancel={() => setCardToDelete(null)}
      />

      <SharedDecksModal
        open={sharedModalOpen}
        onClose={() => setSharedModalOpen(false)}
        authUser={authUser}
        decks={decks}
        cards={cards}
        onImportSharedDeck={(record) => onImportSharedDeck?.(record)}
        onNotify={onNotify}
      />

      {csvImportOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Bulk import flashcards from CSV or TSV"
        >
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <div>
                <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                  Bulk Import Flashcards (CSV / TSV)
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Paste rows formatted as <code className="font-mono">front,back,hint</code> or upload a CSV/TSV file.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCsvImportOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Close bulk import modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs">
              <div>
                <label
                  htmlFor="csv-target-deck"
                  className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Target Deck
                </label>
                <select
                  id="csv-target-deck"
                  value={csvDeckId}
                  onChange={(e) => setCsvDeckId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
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
                  htmlFor="csv-file-upload"
                  className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Upload .csv / .tsv file (optional)
                </label>
                <input
                  id="csv-file-upload"
                  type="file"
                  accept=".csv,.tsv,.txt"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void file.text().then((txt) => setCsvRawText(txt));
                  }}
                  className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-200 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-zinc-800 hover:file:bg-zinc-300 dark:text-zinc-400 dark:file:bg-zinc-800 dark:file:text-zinc-200"
                />
              </div>

              <div>
                <label
                  htmlFor="csv-raw-textarea"
                  className="mb-1 block font-semibold text-zinc-700 dark:text-zinc-300"
                >
                  Paste Flashcards
                </label>
                <textarea
                  id="csv-raw-textarea"
                  rows={7}
                  value={csvRawText}
                  onChange={(e) => setCsvRawText(e.target.value)}
                  placeholder={`front,back,hint\nWhat is Ohm's Law?,V = I * R,Relates voltage and current\nMitosis stages?,PMAT: Prophase Metaphase Anaphase Telophase,`}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 p-3 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>

              {parsedCsvCards.length > 0 && (
                <div className="rounded-xl border border-teal-500/35 bg-teal-500/10 p-3">
                  <p className="font-mono-tabular font-semibold text-teal-800 dark:text-teal-300">
                    Ready to import {parsedCsvCards.length} flashcards
                  </p>
                  <div className="mt-1.5 space-y-1 text-[11px] text-zinc-700 dark:text-zinc-300">
                    {parsedCsvCards.slice(0, 3).map((item, idx) => (
                      <p key={idx} className="truncate">
                        {idx + 1}. {item.front} → {item.back}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCsvImportOpen(false)}
                className="rounded-lg border border-zinc-300 px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!csvDeckId || parsedCsvCards.length === 0 || !onBulkAddCards}
                onClick={() => {
                  if (!csvDeckId || parsedCsvCards.length === 0 || !onBulkAddCards) return;
                  onBulkAddCards(csvDeckId, parsedCsvCards);
                  setCsvRawText('');
                  setCsvImportOpen(false);
                }}
                className="rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
              >
                Import {parsedCsvCards.length || ''} Cards
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
