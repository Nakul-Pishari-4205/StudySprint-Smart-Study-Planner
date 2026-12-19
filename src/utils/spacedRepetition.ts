import {
  FlashcardDeck,
  FlashcardItem,
  FlashcardRating,
} from '../types/study';
import { getLocalDateString, shiftLocalDate } from './dateUtils';

export interface Sm2ReviewOutcome {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewDate: string;
}

const RATING_QUALITY: Record<FlashcardRating, number> = {
  again: 1,
  hard: 3,
  good: 4,
  easy: 5,
};

/**
 * Pure SM-2 spaced repetition interval scheduler.
 * - Again (q=1): resets repetitions to 0, logs a lapse, schedules same-day re-drill (0 days).
 * - Hard (q=3): short growth (1d -> 3d -> round(interval * 1.2)).
 * - Good (q=4): classic SM-2 progression (1d -> 6d -> round(interval * easeFactor)).
 * - Easy (q=5): accelerated mastery bonus (4d -> 8d -> round(interval * easeFactor * 1.3)).
 */
export function computeSm2Schedule(
  card: Pick<
    FlashcardItem,
    'easeFactor' | 'intervalDays' | 'repetitions' | 'lapses'
  >,
  rating: FlashcardRating,
  todayStr: string = getLocalDateString()
): Sm2ReviewOutcome {
  const q = RATING_QUALITY[rating];
  const prevEf = Math.max(1.3, card.easeFactor || 2.5);
  const prevReps = Math.max(0, card.repetitions || 0);
  const prevInterval = Math.max(0, card.intervalDays || 0);
  const prevLapses = Math.max(0, card.lapses || 0);

  // Classic SM-2 ease factor update
  const efDelta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
  const nextEf = Math.round(Math.max(1.3, prevEf + efDelta) * 100) / 100;

  if (rating === 'again') {
    return {
      easeFactor: nextEf,
      intervalDays: 0,
      repetitions: 0,
      lapses: prevLapses + 1,
      nextReviewDate: todayStr,
    };
  }

  let nextInterval: number;
  const nextReps = prevReps + 1;

  if (rating === 'hard') {
    if (prevReps === 0) {
      nextInterval = 1;
    } else if (prevReps === 1) {
      nextInterval = 3;
    } else {
      nextInterval = Math.max(prevInterval + 1, Math.round(prevInterval * 1.2));
    }
  } else if (rating === 'good') {
    if (prevReps === 0) {
      nextInterval = 1;
    } else if (prevReps === 1) {
      nextInterval = 6;
    } else {
      nextInterval = Math.max(
        prevInterval + 1,
        Math.round(prevInterval * nextEf)
      );
    }
  } else {
    // Easy
    if (prevReps === 0) {
      nextInterval = 4;
    } else if (prevReps === 1) {
      nextInterval = 8;
    } else {
      nextInterval = Math.max(
        prevInterval + 2,
        Math.round(prevInterval * nextEf * 1.3)
      );
    }
  }

  nextInterval = Math.min(365, nextInterval);

  return {
    easeFactor: nextEf,
    intervalDays: nextInterval,
    repetitions: nextReps,
    lapses: prevLapses,
    nextReviewDate: shiftLocalDate(todayStr, nextInterval),
  };
}

export function applySm2Review(
  card: FlashcardItem,
  rating: FlashcardRating,
  todayStr: string = getLocalDateString()
): FlashcardItem {
  const outcome = computeSm2Schedule(card, rating, todayStr);
  const nowIso = new Date().toISOString();
  return {
    ...card,
    ...outcome,
    lastReviewedAt: nowIso,
    updatedAt: nowIso,
  };
}

export function formatIntervalLabel(days: number): string {
  if (days <= 0) return 'Again today';
  if (days === 1) return '1 day';
  if (days < 30) return `${days} days`;
  const months = Math.round(days / 30);
  return months === 1 ? '1 month' : `${months} months`;
}

export function previewSm2Intervals(
  card: FlashcardItem,
  todayStr: string = getLocalDateString()
): Record<FlashcardRating, string> {
  const ratings: FlashcardRating[] = ['again', 'hard', 'good', 'easy'];
  const result = {} as Record<FlashcardRating, string>;
  for (const r of ratings) {
    const out = computeSm2Schedule(card, r, todayStr);
    result[r] = formatIntervalLabel(out.intervalDays);
  }
  return result;
}

export function isCardDue(
  card: FlashcardItem,
  todayStr: string = getLocalDateString()
): boolean {
  return card.nextReviewDate <= todayStr;
}

export function isCardMastered(card: FlashcardItem): boolean {
  return card.repetitions >= 3 && card.intervalDays >= 6 && card.easeFactor >= 2.2;
}

export function isCardDifficult(card: FlashcardItem): boolean {
  return card.lapses >= 2 || (card.repetitions === 0 && card.lapses >= 1) || card.easeFactor < 2.0;
}

export interface DeckProgressSummary {
  deck: FlashcardDeck;
  totalCards: number;
  dueCards: number;
  newCards: number;
  masteredCards: number;
  difficultCards: number;
}

export interface FlashcardStatsSummary {
  totalDecks: number;
  totalCards: number;
  dueCount: number;
  newCount: number;
  masteredCount: number;
  difficultCount: number;
  deckSummaries: DeckProgressSummary[];
  difficultItems: FlashcardItem[];
  dueCards: FlashcardItem[];
}

export function computeFlashcardStats(
  decks: FlashcardDeck[],
  cards: FlashcardItem[],
  todayStr: string = getLocalDateString()
): FlashcardStatsSummary {
  const cardsByDeck = new Map<string, FlashcardItem[]>();
  for (const card of cards) {
    const list = cardsByDeck.get(card.deckId) ?? [];
    list.push(card);
    cardsByDeck.set(card.deckId, list);
  }

  let dueCount = 0;
  let newCount = 0;
  let masteredCount = 0;
  let difficultCount = 0;
  const difficultItems: FlashcardItem[] = [];
  const dueCards: FlashcardItem[] = [];

  for (const card of cards) {
    if (isCardDue(card, todayStr)) {
      dueCount += 1;
      dueCards.push(card);
    }
    if (card.repetitions === 0 && !card.lastReviewedAt) {
      newCount += 1;
    }
    if (isCardMastered(card)) {
      masteredCount += 1;
    }
    if (isCardDifficult(card)) {
      difficultCount += 1;
      difficultItems.push(card);
    }
  }

  dueCards.sort((a, b) => {
    // Difficult/lapsed due cards first, then oldest due date
    if (a.lapses !== b.lapses) return b.lapses - a.lapses;
    return a.nextReviewDate.localeCompare(b.nextReviewDate);
  });

  difficultItems.sort((a, b) => {
    if (a.lapses !== b.lapses) return b.lapses - a.lapses;
    return a.easeFactor - b.easeFactor;
  });

  const deckSummaries: DeckProgressSummary[] = decks.map((deck) => {
    const list = cardsByDeck.get(deck.id) ?? [];
    return {
      deck,
      totalCards: list.length,
      dueCards: list.filter((c) => isCardDue(c, todayStr)).length,
      newCards: list.filter((c) => c.repetitions === 0 && !c.lastReviewedAt)
        .length,
      masteredCards: list.filter(isCardMastered).length,
      difficultCards: list.filter(isCardDifficult).length,
    };
  });

  return {
    totalDecks: decks.length,
    totalCards: cards.length,
    dueCount,
    newCount,
    masteredCount,
    difficultCount,
    deckSummaries,
    difficultItems,
    dueCards,
  };
}

export function buildSampleFlashcards(
  todayStr: string = getLocalDateString()
): { decks: FlashcardDeck[]; cards: FlashcardItem[] } {
  const nowIso = new Date().toISOString();

  const decks: FlashcardDeck[] = [
    {
      id: 'sample-deck-math',
      title: 'Trigonometry & Quadratics Core',
      subject: 'Mathematics',
      chapter: 'Identities & Roots',
      description:
        'Essential trigonometric identities, standard angles, and discriminant rules.',
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: true,
    },
    {
      id: 'sample-deck-science',
      title: 'Equilibrium & Optics Laws',
      subject: 'Science',
      chapter: 'Chemical Equilibrium & Refraction',
      description:
        'Le Chatelier shifts, Snell’s law, and refractive index concepts.',
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: true,
    },
    {
      id: 'sample-deck-cs',
      title: 'Trees, Recursion & Complexity',
      subject: 'Computer Science',
      chapter: 'Recursion & Binary Trees',
      description:
        'Big-O bounds, BST traversal orderings, and base case invariants.',
      createdAt: nowIso,
      updatedAt: nowIso,
      isSample: true,
    },
  ];

  const rawCards: Array<
    Omit<
      FlashcardItem,
      | 'easeFactor'
      | 'intervalDays'
      | 'repetitions'
      | 'lapses'
      | 'nextReviewDate'
      | 'createdAt'
      | 'updatedAt'
      | 'isSample'
    > & { lapses?: number; easeFactor?: number }
  > = [
    {
      id: 'sample-card-1',
      deckId: 'sample-deck-math',
      subject: 'Mathematics',
      chapter: 'Identities & Roots',
      front: 'What are the three Pythagorean trigonometric identities?',
      back: 'sin²θ + cos²θ = 1, 1 + tan²θ = sec²θ, and 1 + cot²θ = csc²θ.',
      hint: 'Divide the first identity by cos²θ and sin²θ.',
    },
    {
      id: 'sample-card-2',
      deckId: 'sample-deck-math',
      subject: 'Mathematics',
      chapter: 'Identities & Roots',
      front:
        'How does the quadratic discriminant Δ = b² − 4ac classify roots?',
      back: 'Δ > 0 gives 2 distinct real roots; Δ = 0 gives 1 repeated real root; Δ < 0 gives 2 complex conjugate roots.',
      hint: 'Check the sign inside √(b² − 4ac).',
    },
    {
      id: 'sample-card-3',
      deckId: 'sample-deck-math',
      subject: 'Mathematics',
      chapter: 'Identities & Roots',
      front: 'Exact values of sin 30°, cos 45°, and tan 60°?',
      back: 'sin 30° = 1/2, cos 45° = √2 / 2, and tan 60° = √3.',
    },
    {
      id: 'sample-card-4',
      deckId: 'sample-deck-science',
      subject: 'Science',
      chapter: 'Chemical Equilibrium & Refraction',
      front:
        'In a gaseous equilibrium, how does increasing pressure shift the reaction?',
      back: 'It shifts toward the side with fewer total moles of gas to relieve the added pressure (Le Chatelier’s Principle).',
      lapses: 2,
      easeFactor: 1.9,
    },
    {
      id: 'sample-card-5',
      deckId: 'sample-deck-science',
      subject: 'Science',
      chapter: 'Chemical Equilibrium & Refraction',
      front: 'State Snell’s Law of Refraction and define refractive index n.',
      back: 'n₁ sin θ₁ = n₂ sin θ₂, where n = c / v (speed of light in vacuum divided by speed in medium).',
    },
    {
      id: 'sample-card-6',
      deckId: 'sample-deck-science',
      subject: 'Science',
      chapter: 'Chemical Equilibrium & Refraction',
      front: 'Does adding a catalyst change the equilibrium constant Kc?',
      back: 'No. A catalyst lowers activation energy equally for forward and reverse reactions, reaching equilibrium faster without shifting Kc.',
    },
    {
      id: 'sample-card-7',
      deckId: 'sample-deck-cs',
      subject: 'Computer Science',
      chapter: 'Recursion & Binary Trees',
      front:
        'Which traversal visits a Binary Search Tree in sorted ascending order?',
      back: 'In-order traversal (Left → Root → Right).',
    },
    {
      id: 'sample-card-8',
      deckId: 'sample-deck-cs',
      subject: 'Computer Science',
      chapter: 'Recursion & Binary Trees',
      front:
        'What is the time complexity of searching a balanced vs. skewed BST?',
      back: 'Balanced BST: O(log N). Skewed (degenerate) BST: O(N).',
    },
  ];

  const cards: FlashcardItem[] = rawCards.map((c) => ({
    ...c,
    easeFactor: c.easeFactor ?? 2.5,
    intervalDays: 0,
    repetitions: 0,
    lapses: c.lapses ?? 0,
    nextReviewDate: todayStr,
    createdAt: nowIso,
    updatedAt: nowIso,
    isSample: true,
  }));

  return { decks, cards };
}
