import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { FlashcardDeck, FlashcardItem, SharedDeckRecord } from '../types/study';

function generateShareCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'SS-';
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export async function publishSharedDeck(params: {
  ownerId: string;
  ownerName: string;
  deck: FlashcardDeck;
  cards: FlashcardItem[];
  groupName?: string;
  existingShareCode?: string;
}): Promise<string> {
  const existingClean = params.existingShareCode
    ?.trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
  const isUpdatingExisting = Boolean(existingClean && existingClean.length >= 5);
  const shareCode = isUpdatingExisting ? existingClean! : generateShareCode();

  const payload = {
    shareCode,
    ownerId: params.ownerId,
    ownerName: (params.ownerName || 'StudySprint Student').slice(0, 100),
    title: params.deck.title.slice(0, 160),
    subject: params.deck.subject.slice(0, 100),
    chapter: (params.deck.chapter || 'Shared Deck').slice(0, 160),
    ...(params.deck.description ? { description: params.deck.description.slice(0, 600) } : {}),
    ...(params.groupName?.trim() ? { groupName: params.groupName.trim().slice(0, 100) } : {}),
    cards: params.cards.slice(0, 150).map((c) => ({
      front: c.front.slice(0, 1200),
      back: c.back.slice(0, 2000),
      ...(c.hint ? { hint: c.hint.slice(0, 400) } : {}),
    })),
    ...(isUpdatingExisting ? {} : { createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'sharedDecks', shareCode), payload, {
    merge: isUpdatingExisting,
  });
  return shareCode;
}

export async function fetchSharedDeckByCode(codeRaw: string): Promise<SharedDeckRecord | null> {
  const clean = codeRaw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 5) return null;
  const snap = await getDoc(doc(db, 'sharedDecks', clean));
  if (!snap.exists()) return null;
  const d = snap.data() as Record<string, unknown>;
  const cards = Array.isArray(d.cards)
    ? d.cards
        .map((raw) => {
          const item = (raw ?? {}) as Record<string, unknown>;
          const front = typeof item.front === 'string' ? item.front : '';
          const back = typeof item.back === 'string' ? item.back : '';
          const hint = typeof item.hint === 'string' ? item.hint : undefined;
          return front && back ? { front, back, ...(hint ? { hint } : {}) } : null;
        })
        .filter((x): x is { front: string; back: string; hint?: string } => x !== null)
    : [];

  return {
    shareCode: String(d.shareCode ?? clean),
    ownerId: String(d.ownerId ?? ''),
    ownerName: String(d.ownerName ?? 'StudySprint Student'),
    title: String(d.title ?? 'Shared Deck'),
    subject: String(d.subject ?? 'General'),
    chapter: String(d.chapter ?? 'Shared'),
    description: typeof d.description === 'string' ? d.description : undefined,
    groupName: typeof d.groupName === 'string' ? d.groupName : undefined,
    cards,
  };
}

export async function listMySharedDecks(ownerId: string): Promise<SharedDeckRecord[]> {
  const q = query(collection(db, 'sharedDecks'), where('ownerId', '==', ownerId));
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    return {
      shareCode: String(d.shareCode ?? docSnap.id),
      ownerId: String(d.ownerId ?? ownerId),
      ownerName: String(d.ownerName ?? 'You'),
      title: String(d.title ?? 'Shared Deck'),
      subject: String(d.subject ?? 'General'),
      chapter: String(d.chapter ?? 'Shared'),
      description: typeof d.description === 'string' ? d.description : undefined,
      groupName: typeof d.groupName === 'string' ? d.groupName : undefined,
      cards: Array.isArray(d.cards)
        ? (d.cards as SharedDeckRecord['cards'])
        : [],
    };
  });
}

export async function deleteSharedDeck(shareCode: string): Promise<void> {
  await deleteDoc(doc(db, 'sharedDecks', shareCode));
}
