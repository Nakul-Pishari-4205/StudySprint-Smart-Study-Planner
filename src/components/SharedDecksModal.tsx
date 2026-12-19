import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { FlashcardDeck, FlashcardItem, SharedDeckRecord } from '../types/study';
import {
  deleteSharedDeck,
  fetchSharedDeckByCode,
  listMySharedDecks,
  publishSharedDeck,
} from '../services/sharedDecks';

interface SharedDecksModalProps {
  open: boolean;
  onClose: () => void;
  authUser: User | null;
  decks: FlashcardDeck[];
  cards: FlashcardItem[];
  onImportSharedDeck: (record: SharedDeckRecord) => Promise<void> | void;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const SharedDecksModal: React.FC<SharedDecksModalProps> = ({
  open,
  onClose,
  authUser,
  decks,
  cards,
  onImportSharedDeck,
  onNotify,
}) => {
  const [selectedDeckId, setSelectedDeckId] = useState(decks[0]?.id ?? '');
  const [groupName, setGroupName] = useState('');
  const [publishBusy, setPublishBusy] = useState(false);
  const [updatingCode, setUpdatingCode] = useState<string | null>(null);
  const [lastCode, setLastCode] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const [importCode, setImportCode] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [previewDeck, setPreviewDeck] = useState<SharedDeckRecord | null>(null);
  const [showPreviewCards, setShowPreviewCards] = useState(true);

  const [myShared, setMyShared] = useState<SharedDeckRecord[]>([]);
  const [mySearch, setMySearch] = useState('');
  const [loadingMy, setLoadingMy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open || !authUser) return;
    setSelectedDeckId((prev) => prev || decks[0]?.id || '');
    setLoadingMy(true);
    setErrorMsg('');
    void listMySharedDecks(authUser.uid)
      .then((list) => setMyShared(list))
      .catch(() => setErrorMsg('Could not load your shared decks. Check your connection.'))
      .finally(() => setLoadingMy(false));
  }, [open, authUser, decks]);

  const filteredMyShared = useMemo(() => {
    const q = mySearch.trim().toLowerCase();
    if (!q) return myShared;
    return myShared.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.subject.toLowerCase().includes(q) ||
        d.shareCode.toLowerCase().includes(q) ||
        (d.groupName ?? '').toLowerCase().includes(q)
    );
  }, [myShared, mySearch]);

  if (!open) return null;

  const handlePublish = async () => {
    if (!authUser) {
      setErrorMsg('Please sign in with Google in Settings or the header to share decks.');
      return;
    }
    const deck = decks.find((d) => d.id === selectedDeckId);
    if (!deck) return;
    const deckCards = cards.filter((c) => c.deckId === deck.id);
    if (deckCards.length === 0) {
      setErrorMsg('Add at least one flashcard to this deck before sharing.');
      return;
    }
    setPublishBusy(true);
    setErrorMsg('');
    try {
      const code = await publishSharedDeck({
        ownerId: authUser.uid,
        ownerName: authUser.displayName || 'StudySprint Student',
        deck,
        cards: deckCards,
        groupName,
      });
      setLastCode(code);
      setGroupName('');
      onNotify?.('success', `Deck shared! Share code: ${code}`);
      const list = await listMySharedDecks(authUser.uid);
      setMyShared(list);
    } catch {
      setErrorMsg('Could not publish deck. Please verify your network connection.');
    } finally {
      setPublishBusy(false);
    }
  };

  const handleUpdateSharedDeck = async (shared: SharedDeckRecord) => {
    if (!authUser) return;
    const matchedDeck =
      decks.find(
        (d) =>
          d.title.trim().toLowerCase() === shared.title.trim().toLowerCase() &&
          d.subject.trim().toLowerCase() === shared.subject.trim().toLowerCase()
      ) ?? decks.find((d) => d.id === selectedDeckId);
    if (!matchedDeck) {
      setErrorMsg('No matching local deck selected to push updates.');
      return;
    }
    const deckCards = cards.filter((c) => c.deckId === matchedDeck.id);
    if (deckCards.length === 0) {
      setErrorMsg(`"${matchedDeck.title}" has no cards to push.`);
      return;
    }
    setUpdatingCode(shared.shareCode);
    setErrorMsg('');
    try {
      await publishSharedDeck({
        ownerId: authUser.uid,
        ownerName: authUser.displayName || 'StudySprint Student',
        deck: matchedDeck,
        cards: deckCards,
        groupName: shared.groupName,
        existingShareCode: shared.shareCode,
      });
      const list = await listMySharedDecks(authUser.uid);
      setMyShared(list);
      onNotify?.(
        'success',
        `Updated ${shared.shareCode} with ${deckCards.length} cards from "${matchedDeck.title}".`
      );
    } catch {
      setErrorMsg('Could not update shared deck right now.');
    } finally {
      setUpdatingCode(null);
    }
  };

  const handleLookup = async () => {
    if (!authUser) {
      setErrorMsg('Sign in with Google to import shared decks by code.');
      return;
    }
    if (!importCode.trim()) return;
    setImportBusy(true);
    setErrorMsg('');
    setPreviewDeck(null);
    try {
      const found = await fetchSharedDeckByCode(importCode);
      if (!found) {
        setErrorMsg('No shared deck found with that code.');
      } else {
        setPreviewDeck(found);
        setShowPreviewCards(true);
      }
    } catch {
      setErrorMsg('Could not fetch deck. Check the code and your connection.');
    } finally {
      setImportBusy(false);
    }
  };

  const handleImportConfirm = async () => {
    if (!previewDeck) return;
    await onImportSharedDeck(previewDeck);
    onNotify?.('success', `Imported "${previewDeck.title}" (${previewDeck.cards.length} cards).`);
    setPreviewDeck(null);
    setImportCode('');
  };

  const handleDeleteShared = async (shareCode: string) => {
    try {
      await deleteSharedDeck(shareCode);
      setMyShared((prev) => prev.filter((d) => d.shareCode !== shareCode));
      onNotify?.('info', `Removed shared deck ${shareCode}.`);
    } catch {
      setErrorMsg('Could not delete shared deck.');
    }
  };

  const handleCopy = (code: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => {
        setCopiedCode((cur) => (cur === code ? null : cur));
      }, 1800);
      onNotify?.('success', `Copied code ${code}.`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Study Groups and Shared Decks"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
        <div className="mb-4 flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-indigo-500" />
            <div>
              <h2 className="font-display text-base font-bold text-zinc-900 dark:text-white">
                Study Groups & Shared Decks
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Share flashcard decks with classmates using a private share code.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close shared decks modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!authUser && (
          <div className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
            Sign in with your Google account to publish or import collaborative flashcard decks.
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Publish */}
          <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
              <Share2 className="h-3.5 w-3.5 text-orange-500" />
              Share a Deck
            </h3>
            <select
              value={selectedDeckId}
              onChange={(e) => setSelectedDeckId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title} ({cards.filter((c) => c.deckId === d.id).length} cards)
                </option>
              ))}
            </select>
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="Study group label (optional)"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="button"
              disabled={!authUser || publishBusy || decks.length === 0}
              onClick={() => void handlePublish()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50 whitespace-nowrap"
            >
              {publishBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
              <span>Generate Share Code</span>
            </button>
            {lastCode && (
              <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
                <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300">
                  {lastCode}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(lastCode)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  {copiedCode === lastCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedCode === lastCode ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}
          </div>

          {/* Import */}
          <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
              <Download className="h-3.5 w-3.5 text-teal-500" />
              Import by Code
            </h3>
            <input
              type="text"
              value={importCode}
              onChange={(e) => setImportCode(e.target.value.toUpperCase())}
              placeholder="e.g. SS-7K2M9Q"
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2 font-mono-tabular text-xs uppercase dark:border-zinc-700 dark:bg-zinc-900"
            />
            <button
              type="button"
              disabled={!authUser || importBusy || !importCode.trim()}
              onClick={() => void handleLookup()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
            >
              {importBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              <span>Find Shared Deck</span>
            </button>
            {previewDeck && (
              <div className="space-y-2.5 rounded-lg border border-teal-500/40 bg-teal-500/10 p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-zinc-900 dark:text-white">{previewDeck.title}</p>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                      By {previewDeck.ownerName} · {previewDeck.subject} · {previewDeck.cards.length} cards
                      {previewDeck.groupName ? ` · Group: ${previewDeck.groupName}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPreviewCards((v) => !v)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-500/40 bg-white/80 px-2 py-1 text-[11px] font-medium text-teal-800 hover:bg-white dark:bg-zinc-900 dark:text-teal-300"
                  >
                    <Eye className="h-3 w-3" />
                    <span>{showPreviewCards ? 'Hide' : 'Preview'}</span>
                  </button>
                </div>

                {showPreviewCards && previewDeck.cards.length > 0 && (
                  <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-md border border-teal-500/25 bg-white/90 p-2 dark:bg-[#0E0E12]">
                    {previewDeck.cards.slice(0, 8).map((c, idx) => (
                      <div
                        key={idx}
                        className="border-b border-zinc-200 pb-1 last:border-0 last:pb-0 dark:border-zinc-800"
                      >
                        <p className="font-medium text-zinc-900 dark:text-zinc-100">
                          {idx + 1}. {c.front}
                        </p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                          {c.back}
                        </p>
                      </div>
                    ))}
                    {previewDeck.cards.length > 8 && (
                      <p className="pt-0.5 font-mono-tabular text-[10px] text-zinc-500">
                        + {previewDeck.cards.length - 8} more cards will be imported
                      </p>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleImportConfirm()}
                  className="w-full rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  Import {previewDeck.cards.length} Cards to Library
                </button>
              </div>
            )}
          </div>
        </div>

        {/* My Shared Decks */}
        {authUser && (
          <div className="mt-5">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                My Shared Decks ({myShared.length})
              </h3>
              {myShared.length > 0 && (
                <div className="relative w-full sm:w-56">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={mySearch}
                    onChange={(e) => setMySearch(e.target.value)}
                    placeholder="Filter shared decks..."
                    className="w-full rounded-lg border border-zinc-300 bg-zinc-50 py-1.5 pl-8 pr-2.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                  />
                </div>
              )}
            </div>
            {loadingMy ? (
              <p className="text-xs text-zinc-500">Loading shared decks…</p>
            ) : myShared.length === 0 ? (
              <p className="text-xs text-zinc-500">You haven’t shared any decks yet.</p>
            ) : filteredMyShared.length === 0 ? (
              <p className="text-xs text-zinc-500">No shared decks match your filter.</p>
            ) : (
              <div className="space-y-2">
                {filteredMyShared.map((d) => (
                  <div
                    key={d.shareCode}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-[#0E0E12]"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">{d.title}</span>
                      <span className="ml-2 font-mono-tabular text-[11px] text-indigo-600 dark:text-indigo-400">
                        {d.shareCode}
                      </span>
                      <span className="ml-2 text-[11px] text-zinc-500">
                        {d.cards.length} cards · {d.subject}
                        {d.groupName ? ` · ${d.groupName}` : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={updatingCode === d.shareCode || decks.length === 0}
                        onClick={() => void handleUpdateSharedDeck(d)}
                        title="Sync latest local deck cards to this share code"
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/10 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-50 dark:text-indigo-300 whitespace-nowrap"
                      >
                        {updatingCode === d.shareCode ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3 w-3" />
                        )}
                        <span>Update Cards</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(d.shareCode)}
                        className="inline-flex items-center gap-1 rounded-md p-1 text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-800"
                        aria-label={`Copy ${d.shareCode}`}
                      >
                        {copiedCode === d.shareCode ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteShared(d.shareCode)}
                        className="rounded p-1 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-500"
                        aria-label={`Delete ${d.shareCode}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
