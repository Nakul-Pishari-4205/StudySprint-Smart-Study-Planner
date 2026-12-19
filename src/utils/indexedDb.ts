import {
  AcademicSubject,
  ExamCountdown,
  FlashcardDeck,
  FlashcardItem,
  PlannedStudyBlock,
  QuizAttemptRecord,
  QuizQuestion,
  StorageDiagnostics,
  StorageEngineType,
  StoredStudyBlob,
  StoredStudyBlobMeta,
  StudyNote,
  StudySession,
  StudyTask,
  SyllabusChapter,
  WorkspaceCollectionKey,
} from '../types/study';
import {
  clearLegacyCollectionsFromStorage,
  generateId,
  readLegacyCollectionsFromStorage,
  sanitizeExamRecord,
  sanitizePlannerBlock,
  sanitizeQuizAttempt,
  sanitizeQuizQuestion,
  sanitizeSessionRecord,
  sanitizeTaskRecord,
  sortPlannerBlocks,
  sortSessionsNewestFirst,
} from './storage';

const DB_NAME = 'studysprint_db';
const DB_VERSION = 2;

const STORE_COLLECTIONS = 'workspace_collections';
const STORE_FLASHCARD_DECKS = 'flashcard_decks';
const STORE_FLASHCARDS = 'flashcards';
const STORE_NOTES = 'notes';
const STORE_BLOBS = 'study_blobs';
const STORE_SUBJECTS = 'subjects';
const STORE_CHAPTERS = 'chapters';
const STORE_METADATA = 'metadata';

const MIGRATION_META_KEY = 'migration_v1';

interface CollectionEnvelope<T = unknown> {
  key: WorkspaceCollectionKey;
  items: T[];
  updatedAt: string;
}

interface MigrationMetadataRecord {
  key: string;
  migratedAt: string;
  migratedRecordsCount: number;
  counts: Record<WorkspaceCollectionKey, number>;
}

export interface WorkspaceCollectionsData {
  sessions: StudySession[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttemptRecord[];
}

export interface WorkspaceInitResult {
  engine: StorageEngineType;
  migratedNow: boolean;
  migratedRecordsCount: number;
  collections: WorkspaceCollectionsData;
  diagnostics: StorageDiagnostics;
}

let dbOpenPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function idbRequestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function txDonePromise(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () =>
      reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () =>
      reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export async function openStudySprintDb(): Promise<IDBDatabase> {
  if (!isIndexedDbSupported()) {
    throw new Error('IndexedDB is not supported in this browser environment.');
  }

  if (dbOpenPromise) {
    try {
      const existing = await dbOpenPromise;
      return existing;
    } catch {
      dbOpenPromise = null;
    }
  }

  dbOpenPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORE_COLLECTIONS)) {
          db.createObjectStore(STORE_COLLECTIONS, { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains(STORE_FLASHCARD_DECKS)) {
          const deckStore = db.createObjectStore(STORE_FLASHCARD_DECKS, {
            keyPath: 'id',
          });
          deckStore.createIndex('by_subject', 'subject', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_FLASHCARDS)) {
          const cardStore = db.createObjectStore(STORE_FLASHCARDS, {
            keyPath: 'id',
          });
          cardStore.createIndex('by_deckId', 'deckId', { unique: false });
          cardStore.createIndex('by_subject', 'subject', { unique: false });
          cardStore.createIndex('by_nextReviewDate', 'nextReviewDate', {
            unique: false,
          });
        }

        if (!db.objectStoreNames.contains(STORE_NOTES)) {
          const noteStore = db.createObjectStore(STORE_NOTES, {
            keyPath: 'id',
          });
          noteStore.createIndex('by_subject', 'subject', { unique: false });
          noteStore.createIndex('by_updatedAt', 'updatedAt', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_BLOBS)) {
          const blobStore = db.createObjectStore(STORE_BLOBS, {
            keyPath: 'id',
          });
          blobStore.createIndex('by_noteId', 'noteId', { unique: false });
          blobStore.createIndex('by_subject', 'subject', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_SUBJECTS)) {
          const subjectStore = db.createObjectStore(STORE_SUBJECTS, {
            keyPath: 'id',
          });
          subjectStore.createIndex('by_name', 'name', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_CHAPTERS)) {
          const chapterStore = db.createObjectStore(STORE_CHAPTERS, {
            keyPath: 'id',
          });
          chapterStore.createIndex('by_subjectId', 'subjectId', {
            unique: false,
          });
          chapterStore.createIndex('by_status', 'status', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORE_METADATA)) {
          db.createObjectStore(STORE_METADATA, { keyPath: 'key' });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbOpenPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbOpenPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB database.'));
      };

      request.onblocked = () => {
        dbOpenPromise = null;
        reject(new Error('IndexedDB open request was blocked.'));
      };
    } catch (err) {
      dbOpenPromise = null;
      reject(err);
    }
  });

  return dbOpenPromise;
}

function sanitizeCollectionEnvelope(
  envelopes: CollectionEnvelope[]
): WorkspaceCollectionsData {
  const byKey = new Map<WorkspaceCollectionKey, unknown[]>();
  for (const env of envelopes) {
    if (env && env.key && Array.isArray(env.items)) {
      byKey.set(env.key, env.items);
    }
  }

  const sessions = sortSessionsNewestFirst(
    (byKey.get('sessions') ?? [])
      .map(sanitizeSessionRecord)
      .filter((x): x is StudySession => x !== null)
  );

  const exams = (byKey.get('exams') ?? [])
    .map(sanitizeExamRecord)
    .filter((x): x is ExamCountdown => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date));

  const tasks = (byKey.get('tasks') ?? [])
    .map(sanitizeTaskRecord)
    .filter((x): x is StudyTask => x !== null);

  const plannerBlocks = sortPlannerBlocks(
    (byKey.get('plannerBlocks') ?? [])
      .map(sanitizePlannerBlock)
      .filter((x): x is PlannedStudyBlock => x !== null)
  );

  const quizQuestions = (byKey.get('quizQuestions') ?? [])
    .map(sanitizeQuizQuestion)
    .filter((x): x is QuizQuestion => x !== null);

  const quizAttempts = (byKey.get('quizAttempts') ?? [])
    .map(sanitizeQuizAttempt)
    .filter((x): x is QuizAttemptRecord => x !== null)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  return {
    sessions,
    exams,
    tasks,
    plannerBlocks,
    quizQuestions,
    quizAttempts,
  };
}

export async function initializeAndMigrateWorkspace(): Promise<WorkspaceInitResult> {
  const legacy = readLegacyCollectionsFromStorage();
  const legacyCollections: WorkspaceCollectionsData = {
    sessions: legacy.sessions,
    exams: legacy.exams,
    tasks: legacy.tasks,
    plannerBlocks: legacy.plannerBlocks,
    quizQuestions: legacy.quizQuestions,
    quizAttempts: legacy.quizAttempts,
  };

  if (!isIndexedDbSupported()) {
    return {
      engine: 'localstorage',
      migratedNow: false,
      migratedRecordsCount: 0,
      collections: legacyCollections,
      diagnostics: {
        engine: 'localstorage',
        migratedFromLocalStorage: false,
        migratedRecordsCount: 0,
        counts: {
          flashcardDecks: 0,
          flashcards: 0,
          notes: 0,
          attachments: 0,
          attachmentBytes: 0,
          subjects: 0,
          chapters: 0,
        },
      },
    };
  }

  try {
    const db = await openStudySprintDb();

    // Read current IndexedDB state & migration record
    const readTx = db.transaction(
      [STORE_COLLECTIONS, STORE_METADATA],
      'readonly'
    );
    const [existingEnvelopes, migrationMeta] = await Promise.all([
      idbRequestToPromise(
        readTx.objectStore(STORE_COLLECTIONS).getAll()
      ) as Promise<CollectionEnvelope[]>,
      idbRequestToPromise(
        readTx.objectStore(STORE_METADATA).get(MIGRATION_META_KEY)
      ) as Promise<MigrationMetadataRecord | undefined>,
    ]);
    await txDonePromise(readTx);

    const idbByKey = new Map<WorkspaceCollectionKey, CollectionEnvelope>();
    for (const env of existingEnvelopes) {
      if (env?.key && Array.isArray(env.items)) {
        idbByKey.set(env.key, env);
      }
    }

    const legacyTotalRecords =
      legacyCollections.sessions.length +
      legacyCollections.exams.length +
      legacyCollections.tasks.length +
      legacyCollections.plannerBlocks.length +
      legacyCollections.quizQuestions.length +
      legacyCollections.quizAttempts.length;

    const keys: WorkspaceCollectionKey[] = [
      'sessions',
      'exams',
      'tasks',
      'plannerBlocks',
      'quizQuestions',
      'quizAttempts',
    ];

    const needsMigration =
      !migrationMeta ||
      (legacy.presentKeys.length > 0 && legacyTotalRecords > 0);

    let migratedNow = false;
    let migratedRecordsCount = migrationMeta?.migratedRecordsCount ?? 0;

    if (needsMigration) {
      const merged: WorkspaceCollectionsData = {
        sessions:
          (idbByKey.get('sessions')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).sessions
            : legacyCollections.sessions,
        exams:
          (idbByKey.get('exams')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).exams
            : legacyCollections.exams,
        tasks:
          (idbByKey.get('tasks')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).tasks
            : legacyCollections.tasks,
        plannerBlocks:
          (idbByKey.get('plannerBlocks')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).plannerBlocks
            : legacyCollections.plannerBlocks,
        quizQuestions:
          (idbByKey.get('quizQuestions')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).quizQuestions
            : legacyCollections.quizQuestions,
        quizAttempts:
          (idbByKey.get('quizAttempts')?.items.length ?? 0) > 0
            ? sanitizeCollectionEnvelope(existingEnvelopes).quizAttempts
            : legacyCollections.quizAttempts,
      };

      const nowIso = new Date().toISOString();
      const counts: Record<WorkspaceCollectionKey, number> = {
        sessions: merged.sessions.length,
        exams: merged.exams.length,
        tasks: merged.tasks.length,
        plannerBlocks: merged.plannerBlocks.length,
        quizQuestions: merged.quizQuestions.length,
        quizAttempts: merged.quizAttempts.length,
      };

      const migratedCountThisRun = !migrationMeta
        ? legacyTotalRecords
        : keys.reduce((acc, k) => {
            const hadInIdb = (idbByKey.get(k)?.items.length ?? 0) > 0;
            return acc + (!hadInIdb ? legacyCollections[k].length : 0);
          }, 0);

      const writeTx = db.transaction(
        [STORE_COLLECTIONS, STORE_METADATA],
        'readwrite'
      );
      const colStore = writeTx.objectStore(STORE_COLLECTIONS);
      for (const key of keys) {
        colStore.put({
          key,
          items: merged[key],
          updatedAt: nowIso,
        } satisfies CollectionEnvelope);
      }

      const nextMeta: MigrationMetadataRecord = {
        key: MIGRATION_META_KEY,
        migratedAt: migrationMeta?.migratedAt ?? nowIso,
        migratedRecordsCount: Math.max(
          migratedRecordsCount,
          migratedCountThisRun
        ),
        counts,
      };
      writeTx.objectStore(STORE_METADATA).put(nextMeta);
      await txDonePromise(writeTx);

      // Verify readback before removing bulky legacy LocalStorage arrays
      const verifyTx = db.transaction([STORE_COLLECTIONS], 'readonly');
      const verifiedEnvelopes = (await idbRequestToPromise(
        verifyTx.objectStore(STORE_COLLECTIONS).getAll()
      )) as CollectionEnvelope[];
      await txDonePromise(verifyTx);

      const verifiedMap = new Map(
        verifiedEnvelopes.map((e) => [e.key, e.items.length])
      );
      const allVerified = keys.every(
        (k) => verifiedMap.get(k) === merged[k].length
      );

      if (allVerified && legacy.presentKeys.length > 0) {
        clearLegacyCollectionsFromStorage();
      }

      migratedNow = legacyTotalRecords > 0 && migratedCountThisRun > 0;
      migratedRecordsCount = nextMeta.migratedRecordsCount;

      const diagnostics = await getStorageDiagnostics('indexeddb');
      return {
        engine: 'indexeddb',
        migratedNow,
        migratedRecordsCount,
        collections: merged,
        diagnostics,
      };
    }

    const collections = sanitizeCollectionEnvelope(existingEnvelopes);
    const diagnostics = await getStorageDiagnostics('indexeddb');
    return {
      engine: 'indexeddb',
      migratedNow: false,
      migratedRecordsCount,
      collections,
      diagnostics,
    };
  } catch {
    // Graceful fallback if browser blocks IndexedDB (e.g., strict private iframe)
    return {
      engine: 'localstorage',
      migratedNow: false,
      migratedRecordsCount: 0,
      collections: legacyCollections,
      diagnostics: {
        engine: 'localstorage',
        migratedFromLocalStorage: false,
        migratedRecordsCount: 0,
        counts: {
          flashcardDecks: 0,
          flashcards: 0,
          notes: 0,
          attachments: 0,
          attachmentBytes: 0,
          subjects: 0,
          chapters: 0,
        },
      },
    };
  }
}

export async function saveCollectionToIdb<T>(
  key: WorkspaceCollectionKey,
  items: T[]
): Promise<boolean> {
  if (!isIndexedDbSupported()) return false;
  try {
    const db = await openStudySprintDb();
    const tx = db.transaction([STORE_COLLECTIONS], 'readwrite');
    tx.objectStore(STORE_COLLECTIONS).put({
      key,
      items,
      updatedAt: new Date().toISOString(),
    } satisfies CollectionEnvelope<T>);
    await txDonePromise(tx);
    return true;
  } catch {
    return false;
  }
}

export async function clearWorkspaceCollectionsInIdb(): Promise<void> {
  if (!isIndexedDbSupported()) return;
  try {
    const db = await openStudySprintDb();
    const tx = db.transaction([STORE_COLLECTIONS], 'readwrite');
    const store = tx.objectStore(STORE_COLLECTIONS);
    const nowIso = new Date().toISOString();
    const keys: WorkspaceCollectionKey[] = [
      'sessions',
      'exams',
      'tasks',
      'plannerBlocks',
      'quizQuestions',
      'quizAttempts',
    ];
    for (const key of keys) {
      store.put({
        key,
        items: [],
        updatedAt: nowIso,
      } satisfies CollectionEnvelope);
    }
    await txDonePromise(tx);
  } catch {
    // Ignore errors gracefully
  }
}

// ============================================================================
// Scalable Stores API: Flashcard Decks, Flashcards, Study Notes & Binary Blobs
// ============================================================================

export async function listFlashcardDecks(): Promise<FlashcardDeck[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARD_DECKS], 'readonly');
  const decks = (await idbRequestToPromise(
    tx.objectStore(STORE_FLASHCARD_DECKS).getAll()
  )) as FlashcardDeck[];
  await txDonePromise(tx);
  return decks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveFlashcardDeck(deck: FlashcardDeck): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARD_DECKS], 'readwrite');
  tx.objectStore(STORE_FLASHCARD_DECKS).put(deck);
  await txDonePromise(tx);
}

export async function saveFlashcardDecksBulk(
  decks: FlashcardDeck[]
): Promise<void> {
  if (decks.length === 0) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARD_DECKS], 'readwrite');
  const store = tx.objectStore(STORE_FLASHCARD_DECKS);
  for (const deck of decks) {
    store.put(deck);
  }
  await txDonePromise(tx);
}

export async function replaceFlashcardDecksInIdb(
  decks: FlashcardDeck[]
): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARD_DECKS], 'readwrite');
  const store = tx.objectStore(STORE_FLASHCARD_DECKS);
  store.clear();
  for (const deck of decks) {
    store.put(deck);
  }
  await txDonePromise(tx);
}

export async function deleteFlashcardDeck(deckId: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction(
    [STORE_FLASHCARD_DECKS, STORE_FLASHCARDS],
    'readwrite'
  );
  tx.objectStore(STORE_FLASHCARD_DECKS).delete(deckId);
  const cardIndex = tx.objectStore(STORE_FLASHCARDS).index('by_deckId');
  const cardKeys = (await idbRequestToPromise(
    cardIndex.getAllKeys(deckId)
  )) as IDBValidKey[];
  const cardStore = tx.objectStore(STORE_FLASHCARDS);
  for (const key of cardKeys) {
    cardStore.delete(key);
  }
  await txDonePromise(tx);
}

export async function listFlashcards(deckId?: string): Promise<FlashcardItem[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARDS], 'readonly');
  const store = tx.objectStore(STORE_FLASHCARDS);
  const cards = (await idbRequestToPromise(
    deckId ? store.index('by_deckId').getAll(deckId) : store.getAll()
  )) as FlashcardItem[];
  await txDonePromise(tx);
  return cards.sort((a, b) =>
    a.nextReviewDate.localeCompare(b.nextReviewDate)
  );
}

export async function saveFlashcard(card: FlashcardItem): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARDS], 'readwrite');
  tx.objectStore(STORE_FLASHCARDS).put(card);
  await txDonePromise(tx);
}

export async function saveFlashcardsBulk(cards: FlashcardItem[]): Promise<void> {
  if (cards.length === 0) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARDS], 'readwrite');
  const store = tx.objectStore(STORE_FLASHCARDS);
  for (const card of cards) {
    store.put(card);
  }
  await txDonePromise(tx);
}

export async function replaceFlashcardsInIdb(
  cards: FlashcardItem[]
): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARDS], 'readwrite');
  const store = tx.objectStore(STORE_FLASHCARDS);
  store.clear();
  for (const card of cards) {
    store.put(card);
  }
  await txDonePromise(tx);
}

export async function deleteFlashcard(cardId: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_FLASHCARDS], 'readwrite');
  tx.objectStore(STORE_FLASHCARDS).delete(cardId);
  await txDonePromise(tx);
}

export async function listStudyNotes(subject?: string): Promise<StudyNote[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_NOTES], 'readonly');
  const store = tx.objectStore(STORE_NOTES);
  const notes = (await idbRequestToPromise(
    subject ? store.index('by_subject').getAll(subject) : store.getAll()
  )) as StudyNote[];
  await txDonePromise(tx);
  return notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveStudyNote(note: StudyNote): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  tx.objectStore(STORE_NOTES).put(note);
  await txDonePromise(tx);
}

export async function saveStudyNotesBulk(notes: StudyNote[]): Promise<void> {
  if (notes.length === 0) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  const store = tx.objectStore(STORE_NOTES);
  for (const note of notes) {
    store.put(note);
  }
  await txDonePromise(tx);
}

export async function replaceStudyNotesInIdb(notes: StudyNote[]): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_NOTES], 'readwrite');
  const store = tx.objectStore(STORE_NOTES);
  store.clear();
  for (const note of notes) {
    store.put(note);
  }
  await txDonePromise(tx);
}

export async function deleteStudyNote(noteId: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_NOTES, STORE_BLOBS], 'readwrite');
  tx.objectStore(STORE_NOTES).delete(noteId);
  const blobIndex = tx.objectStore(STORE_BLOBS).index('by_noteId');
  const blobKeys = (await idbRequestToPromise(
    blobIndex.getAllKeys(noteId)
  )) as IDBValidKey[];
  const blobStore = tx.objectStore(STORE_BLOBS);
  for (const key of blobKeys) {
    blobStore.delete(key);
  }
  await txDonePromise(tx);
}

export async function saveStudyBlob(params: {
  id?: string;
  noteId?: string;
  subject: string;
  file: Blob;
  fileName?: string;
}): Promise<StoredStudyBlobMeta> {
  const db = await openStudySprintDb();
  const nowIso = new Date().toISOString();
  const fileName =
    params.fileName ||
    (params.file instanceof File && params.file.name
      ? params.file.name
      : 'study-attachment');
  const record: StoredStudyBlob = {
    id: params.id ?? generateId('blob'),
    noteId: params.noteId,
    subject: params.subject,
    fileName,
    mimeType: params.file.type || 'application/octet-stream',
    sizeBytes: params.file.size,
    blob: params.file,
    createdAt: nowIso,
  };

  const tx = db.transaction([STORE_BLOBS], 'readwrite');
  tx.objectStore(STORE_BLOBS).put(record);
  await txDonePromise(tx);

  return {
    id: record.id,
    noteId: record.noteId,
    subject: record.subject,
    fileName: record.fileName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    createdAt: record.createdAt,
  };
}

export async function getStudyBlob(
  id: string
): Promise<StoredStudyBlob | null> {
  if (!isIndexedDbSupported()) return null;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_BLOBS], 'readonly');
  const res = (await idbRequestToPromise(
    tx.objectStore(STORE_BLOBS).get(id)
  )) as StoredStudyBlob | undefined;
  await txDonePromise(tx);
  return res ?? null;
}

export async function listStudyBlobMetas(
  noteId?: string
): Promise<StoredStudyBlobMeta[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_BLOBS], 'readonly');
  const store = tx.objectStore(STORE_BLOBS);
  const all = (await idbRequestToPromise(
    noteId ? store.index('by_noteId').getAll(noteId) : store.getAll()
  )) as StoredStudyBlob[];
  await txDonePromise(tx);
  return all.map(({ blob: _blob, ...meta }) => meta);
}

export async function deleteStudyBlob(id: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_BLOBS], 'readwrite');
  tx.objectStore(STORE_BLOBS).delete(id);
  await txDonePromise(tx);
}

// ============================================================================
// Academic Subjects & Syllabus Chapters (IndexedDB v2)
// ============================================================================

export async function listSubjects(): Promise<AcademicSubject[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_SUBJECTS], 'readonly');
  const items = (await idbRequestToPromise(
    tx.objectStore(STORE_SUBJECTS).getAll()
  )) as AcademicSubject[];
  await txDonePromise(tx);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveSubject(subject: AcademicSubject): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_SUBJECTS], 'readwrite');
  tx.objectStore(STORE_SUBJECTS).put(subject);
  await txDonePromise(tx);
}

export async function saveSubjectsBulk(
  subjects: AcademicSubject[]
): Promise<void> {
  if (subjects.length === 0) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_SUBJECTS], 'readwrite');
  const store = tx.objectStore(STORE_SUBJECTS);
  for (const subj of subjects) {
    store.put(subj);
  }
  await txDonePromise(tx);
}

export async function replaceSubjectsInIdb(
  subjects: AcademicSubject[]
): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_SUBJECTS], 'readwrite');
  const store = tx.objectStore(STORE_SUBJECTS);
  store.clear();
  for (const subj of subjects) {
    store.put(subj);
  }
  await txDonePromise(tx);
}

export async function deleteSubject(subjectId: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_SUBJECTS, STORE_CHAPTERS], 'readwrite');
  tx.objectStore(STORE_SUBJECTS).delete(subjectId);
  const chapterIndex = tx.objectStore(STORE_CHAPTERS).index('by_subjectId');
  const chapterKeys = (await idbRequestToPromise(
    chapterIndex.getAllKeys(subjectId)
  )) as IDBValidKey[];
  const chapterStore = tx.objectStore(STORE_CHAPTERS);
  for (const key of chapterKeys) {
    chapterStore.delete(key);
  }
  await txDonePromise(tx);
}

export async function listChapters(
  subjectId?: string
): Promise<SyllabusChapter[]> {
  if (!isIndexedDbSupported()) return [];
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_CHAPTERS], 'readonly');
  const store = tx.objectStore(STORE_CHAPTERS);
  const items = (await idbRequestToPromise(
    subjectId ? store.index('by_subjectId').getAll(subjectId) : store.getAll()
  )) as SyllabusChapter[];
  await txDonePromise(tx);
  return items.sort((a, b) => {
    if (a.subjectName !== b.subjectName) {
      return a.subjectName.localeCompare(b.subjectName);
    }
    if (a.orderIndex !== b.orderIndex) {
      return a.orderIndex - b.orderIndex;
    }
    return a.title.localeCompare(b.title);
  });
}

export async function saveChapter(chapter: SyllabusChapter): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
  tx.objectStore(STORE_CHAPTERS).put(chapter);
  await txDonePromise(tx);
}

export async function saveChaptersBulk(
  chapters: SyllabusChapter[]
): Promise<void> {
  if (chapters.length === 0) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
  const store = tx.objectStore(STORE_CHAPTERS);
  for (const ch of chapters) {
    store.put(ch);
  }
  await txDonePromise(tx);
}

export async function replaceChaptersInIdb(
  chapters: SyllabusChapter[]
): Promise<void> {
  if (!isIndexedDbSupported()) return;
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
  const store = tx.objectStore(STORE_CHAPTERS);
  store.clear();
  for (const ch of chapters) {
    store.put(ch);
  }
  await txDonePromise(tx);
}

export async function deleteChapter(chapterId: string): Promise<void> {
  const db = await openStudySprintDb();
  const tx = db.transaction([STORE_CHAPTERS], 'readwrite');
  tx.objectStore(STORE_CHAPTERS).delete(chapterId);
  await txDonePromise(tx);
}

// ============================================================================
// Storage Diagnostics & Persistent Storage Opt-In
// ============================================================================

export async function getStorageDiagnostics(
  engineOverride?: StorageEngineType
): Promise<StorageDiagnostics> {
  const engine: StorageEngineType =
    engineOverride ?? (isIndexedDbSupported() ? 'indexeddb' : 'localstorage');

  let usageBytes: number | undefined;
  let quotaBytes: number | undefined;
  let persisted: boolean | undefined;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (typeof navigator.storage.estimate === 'function') {
        const estimate = await navigator.storage.estimate();
        usageBytes =
          typeof estimate.usage === 'number' ? estimate.usage : undefined;
        quotaBytes =
          typeof estimate.quota === 'number' ? estimate.quota : undefined;
      }
      if (typeof navigator.storage.persisted === 'function') {
        persisted = await navigator.storage.persisted();
      }
    } catch {
      // StorageManager API unavailable in restricted contexts
    }
  }

  if (engine !== 'indexeddb') {
    return {
      engine,
      migratedFromLocalStorage: false,
      migratedRecordsCount: 0,
      usageBytes,
      quotaBytes,
      persisted,
      counts: {
        flashcardDecks: 0,
        flashcards: 0,
        notes: 0,
        attachments: 0,
        attachmentBytes: 0,
        subjects: 0,
        chapters: 0,
      },
    };
  }

  try {
    const db = await openStudySprintDb();
    const tx = db.transaction(
      [
        STORE_METADATA,
        STORE_FLASHCARD_DECKS,
        STORE_FLASHCARDS,
        STORE_NOTES,
        STORE_BLOBS,
        STORE_SUBJECTS,
        STORE_CHAPTERS,
      ],
      'readonly'
    );

    const [
      migrationMeta,
      flashcardDecksCount,
      flashcardsCount,
      notesCount,
      blobs,
      subjectsCount,
      chaptersCount,
    ] = await Promise.all([
      idbRequestToPromise(
        tx.objectStore(STORE_METADATA).get(MIGRATION_META_KEY)
      ) as Promise<MigrationMetadataRecord | undefined>,
      idbRequestToPromise(tx.objectStore(STORE_FLASHCARD_DECKS).count()),
      idbRequestToPromise(tx.objectStore(STORE_FLASHCARDS).count()),
      idbRequestToPromise(tx.objectStore(STORE_NOTES).count()),
      idbRequestToPromise(tx.objectStore(STORE_BLOBS).getAll()) as Promise<
        StoredStudyBlob[]
      >,
      idbRequestToPromise(tx.objectStore(STORE_SUBJECTS).count()),
      idbRequestToPromise(tx.objectStore(STORE_CHAPTERS).count()),
    ]);
    await txDonePromise(tx);

    const attachmentBytes = blobs.reduce(
      (sum, item) => sum + (item.sizeBytes || item.blob?.size || 0),
      0
    );

    return {
      engine: 'indexeddb',
      migratedFromLocalStorage: Boolean(migrationMeta),
      migratedAt: migrationMeta?.migratedAt,
      migratedRecordsCount: migrationMeta?.migratedRecordsCount ?? 0,
      usageBytes,
      quotaBytes,
      persisted,
      counts: {
        flashcardDecks: flashcardDecksCount,
        flashcards: flashcardsCount,
        notes: notesCount,
        attachments: blobs.length,
        attachmentBytes,
        subjects: subjectsCount,
        chapters: chaptersCount,
      },
    };
  } catch {
    return {
      engine: 'localstorage',
      migratedFromLocalStorage: false,
      migratedRecordsCount: 0,
      usageBytes,
      quotaBytes,
      persisted,
      counts: {
        flashcardDecks: 0,
        flashcards: 0,
        notes: 0,
        attachments: 0,
        attachmentBytes: 0,
        subjects: 0,
        chapters: 0,
      },
    };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.persist !== 'function'
  ) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export function formatStorageBytes(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) {
    return '—';
  }
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}
