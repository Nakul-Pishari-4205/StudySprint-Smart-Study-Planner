import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AcademicSubject,
  AccentColorKey,
  AIChatThread,
  ConfidenceLevel,
  DashboardWidgetPrefs,
  ExamCountdown,
  FlashcardDeck,
  FlashcardItem,
  PlannedStudyBlock,
  QuizAttemptRecord,
  QuizQuestion,
  StudyNote,
  StudySession,
  StudySettings,
  StudyTask,
  SyllabusChapter,
  WeekdayNumber,
} from '../types/study';
import { DEFAULT_SETTINGS, sortPlannerBlocks, sortSessionsNewestFirst } from '../utils/storage';

export type CloudSyncStatus =
  | 'guest'
  | 'loading'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'error';

export interface CloudWorkspaceSnapshot {
  hasSettings: boolean;
  settings: StudySettings;
  sessions: StudySession[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  subjects: AcademicSubject[];
  chapters: SyllabusChapter[];
  notes: StudyNote[];
  flashcardDecks: FlashcardDeck[];
  flashcards: FlashcardItem[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttemptRecord[];
  aiChats?: AIChatThread[];
}

export type SyncedCollectionName =
  | 'sessions'
  | 'exams'
  | 'tasks'
  | 'plannerBlocks'
  | 'subjects'
  | 'chapters'
  | 'notes'
  | 'flashcardDecks'
  | 'flashcards'
  | 'quizQuestions'
  | 'quizAttempts'
  | 'aiChats';

export type CloudDigestMap = Record<SyncedCollectionName, Map<string, string>>;

export function createEmptyDigestMap(): CloudDigestMap {
  return {
    sessions: new Map(),
    exams: new Map(),
    tasks: new Map(),
    plannerBlocks: new Map(),
    subjects: new Map(),
    chapters: new Map(),
    notes: new Map(),
    flashcardDecks: new Map(),
    flashcards: new Map(),
    quizQuestions: new Map(),
    quizAttempts: new Map(),
    aiChats: new Map(),
  };
}

export function toSafeDocId(rawId: string): string {
  const cleaned = rawId.trim().replace(/[^a-zA-Z0-9_\-]/g, '-');
  const trimmed = cleaned.slice(0, 120).replace(/-+$/g, '');
  return trimmed.length > 0 ? trimmed : `id-${Date.now()}`;
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').slice(0, maxLen);
}

function optionalStr(val: string | undefined, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function clampInt(val: number, min: number, max: number): number {
  const n = Math.round(Number.isFinite(val) ? val : min);
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: number, min: number, max: number): number {
  const n = Number.isFinite(val) ? val : min;
  return Math.max(min, Math.min(max, n));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) clean[k] = v;
  }
  return clean;
}

// Keep map sizes strictly within firestore.rules limits (<= 100 entries)
function capRecordEntries<T>(record: Record<string, T>, max = 100): Record<string, T> {
  const entries = Object.entries(record).slice(0, max);
  const out: Record<string, T> = {};
  for (const [k, v] of entries) {
    if (k.trim()) out[k] = v;
  }
  return out;
}

// Stable payload builders (strictly aligned with firestore.rules allowlists)
function buildSessionPayload(item: StudySession, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    date: clampStr(item.date, 16),
    subject: clampStr(item.subject.trim() || 'General', 100),
    topic: clampStr(item.topic, 240),
    minutes: clampNum(item.minutes, 0.1, 1440),
    confidence: clampInt(item.confidence, 1, 5),
    tag: optionalStr(item.tag, 40),
    tags:
      Array.isArray(item.tags) && item.tags.length > 0
        ? item.tags.slice(0, 10).map((t) => clampStr(t, 40))
        : undefined,
    source: optionalStr(item.source, 32),
    sourceRefId: optionalStr(item.sourceRefId, 200),
    plannedMinutes:
      item.plannedMinutes !== undefined
        ? clampNum(item.plannedMinutes, 0.1, 1440)
        : undefined,
    chapterId: optionalStr(item.chapterId, 128),
    isSample: item.isSample !== undefined ? Boolean(item.isSample) : undefined,
    loggedAtHour:
      item.loggedAtHour !== undefined
        ? clampInt(item.loggedAtHour, 0, 23)
        : undefined,
    distractions:
      Array.isArray(item.distractions) && item.distractions.length > 0
        ? item.distractions.slice(0, 20).map((d) => clampStr(d, 60))
        : undefined,
    reflectionNote: optionalStr(item.reflectionNote, 1000),
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildExamPayload(item: ExamCountdown, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    name: clampStr(item.name.trim() || 'Exam', 160),
    date: clampStr(item.date, 16),
    subject: clampStr(item.subject, 100),
    clientCreatedAt: optionalStr(item.createdAt, 64),
  });
}

function buildTaskPayload(item: StudyTask, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const substeps = item.substeps
    ? item.substeps.slice(0, 100).map((s) => ({
        id: clampStr(s.id, 128),
        title: clampStr(s.title, 240),
        completed: Boolean(s.completed),
      }))
    : undefined;
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    title: clampStr(item.title.trim() || 'Task', 240),
    subject: clampStr(item.subject, 100),
    completed: Boolean(item.completed),
    category: optionalStr(item.category, 40),
    priority: optionalStr(item.priority, 20),
    dueDate: optionalStr(item.dueDate, 16),
    recurrence: optionalStr(item.recurrence, 20),
    chapterId: optionalStr(item.chapterId, 128),
    examId: optionalStr(item.examId, 128),
    notes: optionalStr(item.notes, 2000),
    substeps,
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildPlannerBlockPayload(
  item: PlannedStudyBlock,
  uid: string
): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    dayOfWeek: clampInt(item.dayOfWeek, 0, 6),
    startTime: clampStr(item.startTime || '18:00', 16),
    durationMinutes: clampNum(item.durationMinutes, 5, 720),
    subject: clampStr(item.subject.trim() || 'General', 100),
    topic: clampStr(item.topic, 240),
    priority: optionalStr(item.priority, 20),
    blockType: optionalStr(item.blockType, 20),
    completedDates: (item.completedDates || []).slice(0, 400).map((d) => clampStr(d, 16)),
    clientCreatedAt: optionalStr(item.createdAt, 64),
  });
}

function buildSubjectPayload(item: AcademicSubject, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    name: clampStr(item.name.trim() || 'Subject', 100),
    category: clampStr(item.category, 40),
    description: optionalStr(item.description, 1000),
    branches: (item.branches || []).slice(0, 50).map((b) => clampStr(b, 100)),
    targetGrade: optionalStr(item.targetGrade, 40),
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildChapterPayload(item: SyllabusChapter, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const topics = (item.topics || []).slice(0, 200).map((t) => ({
    id: clampStr(t.id, 128),
    title: clampStr(t.title, 200),
    completed: Boolean(t.completed),
  }));
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    subjectId: clampStr(item.subjectId || 'unknown', 128),
    subjectName: clampStr(item.subjectName.trim() || 'Subject', 100),
    branch: optionalStr(item.branch, 100),
    title: clampStr(item.title.trim() || 'Chapter', 200),
    orderIndex: clampInt(item.orderIndex, 0, 5000),
    status: clampStr(item.status, 32),
    difficulty: clampInt(item.difficulty, 1, 5),
    confidence: clampInt(item.confidence, 1, 5),
    important: Boolean(item.important),
    notesSummary: optionalStr(item.notesSummary, 2000),
    topics,
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildNotePayload(item: StudyNote, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    title: clampStr(item.title, 240),
    subject: clampStr(item.subject, 100),
    chapter: clampStr(item.chapter, 160),
    folder: clampStr(item.folder, 120),
    content: clampStr(item.content, 100000),
    important: Boolean(item.important),
    attachmentIds: (item.attachmentIds || []).slice(0, 100).map((id) => clampStr(id, 128)),
    chapterId: optionalStr(item.chapterId, 128),
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
    lastAccessedAt: optionalStr(item.lastAccessedAt, 64),
  });
}

function buildFlashcardDeckPayload(
  item: FlashcardDeck,
  uid: string
): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    title: clampStr(item.title.trim() || 'Deck', 200),
    subject: clampStr(item.subject, 100),
    chapter: clampStr(item.chapter, 160),
    description: optionalStr(item.description, 1000),
    isSample: item.isSample !== undefined ? Boolean(item.isSample) : undefined,
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildFlashcardPayload(item: FlashcardItem, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    deckId: clampStr(item.deckId || 'default', 128),
    subject: clampStr(item.subject, 100),
    chapter: clampStr(item.chapter, 160),
    front: clampStr(item.front.trim() || 'Front', 4000),
    back: clampStr(item.back.trim() || 'Back', 8000),
    hint: optionalStr(item.hint, 1000),
    easeFactor: clampNum(item.easeFactor, 1.0, 10.0),
    intervalDays: clampNum(item.intervalDays, 0, 36500),
    repetitions: clampInt(item.repetitions, 0, 10000),
    lapses: clampInt(item.lapses, 0, 10000),
    nextReviewDate: clampStr(item.nextReviewDate, 16),
    lastReviewedAt: optionalStr(item.lastReviewedAt, 64),
    isSample: item.isSample !== undefined ? Boolean(item.isSample) : undefined,
    clientCreatedAt: optionalStr(item.createdAt, 64),
    clientUpdatedAt: optionalStr(item.updatedAt, 64),
  });
}

function buildQuizQuestionPayload(item: QuizQuestion, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const options = item.options
    ? item.options.slice(0, 10).map((o) => clampStr(o, 1000))
    : undefined;
  const correctOptionIndices = item.correctOptionIndices
    ? item.correctOptionIndices.slice(0, 10).map((n) => clampInt(n, 0, 10))
    : undefined;
  const acceptedAnswers = item.acceptedAnswers
    ? item.acceptedAnswers.slice(0, 20).map((a) => clampStr(a, 500))
    : undefined;
  const matchingPairs = item.matchingPairs
    ? item.matchingPairs.slice(0, 12).map((p) => ({
        left: clampStr(p.left, 500),
        right: clampStr(p.right, 500),
      }))
    : undefined;
  const orderingItems = item.orderingItems
    ? item.orderingItems.slice(0, 12).map((o) => clampStr(o, 500))
    : undefined;

  return stripUndefined({
    id: safeId,
    ownerId: uid,
    subject: clampStr(item.subject, 100),
    topic: clampStr(item.topic, 160),
    format: clampStr(item.format, 32),
    prompt: clampStr(item.prompt.trim() || 'Question', 4000),
    options,
    correctOptionIndex:
      item.correctOptionIndex !== undefined
        ? clampInt(item.correctOptionIndex, 0, 10)
        : undefined,
    correctOptionIndices,
    acceptedAnswers,
    numericAnswer:
      typeof item.numericAnswer === 'number' && Number.isFinite(item.numericAnswer)
        ? clampNum(item.numericAnswer, -1000000000, 1000000000)
        : undefined,
    numericTolerance:
      typeof item.numericTolerance === 'number' && Number.isFinite(item.numericTolerance)
        ? clampNum(item.numericTolerance, 0, 1000000)
        : undefined,
    matchingPairs,
    orderingItems,
    assertionText: optionalStr(item.assertionText, 2000),
    reasonText: optionalStr(item.reasonText, 2000),
    expectedAnswer: clampStr(item.expectedAnswer, 4000),
    explanation: optionalStr(item.explanation, 2000),
    difficulty: clampStr(item.difficulty, 20),
    attemptsCount: clampInt(item.attemptsCount ?? 0, 0, 100000),
    correctCount: clampInt(item.correctCount ?? 0, 0, 100000),
    lastResult: optionalStr(item.lastResult, 20),
    lastAttemptedAt: optionalStr(item.lastAttemptedAt, 64),
    isSample: item.isSample !== undefined ? Boolean(item.isSample) : undefined,
    clientCreatedAt: optionalStr(item.createdAt, 64),
  });
}

function buildQuizAttemptPayload(
  item: QuizAttemptRecord,
  uid: string
): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const questionResults = (item.questionResults || []).slice(0, 200).map((r) =>
    stripUndefined({
      questionId: clampStr(r.questionId, 128),
      subject: clampStr(r.subject, 100),
      topic: clampStr(r.topic, 160),
      format: clampStr(r.format, 32),
      isCorrect: Boolean(r.isCorrect),
      selectedOptionIndex:
        r.selectedOptionIndex !== undefined
          ? clampInt(r.selectedOptionIndex, 0, 10)
          : undefined,
      selectedOptionIndices: Array.isArray(r.selectedOptionIndices)
        ? r.selectedOptionIndices.slice(0, 10).map((n) => clampInt(n, 0, 10))
        : undefined,
      recalledText: optionalStr(r.recalledText, 1000),
      numericInput:
        typeof r.numericInput === 'number' && Number.isFinite(r.numericInput)
          ? clampNum(r.numericInput, -1000000000, 1000000000)
          : undefined,
      matchingAnswer: Array.isArray(r.matchingAnswer)
        ? r.matchingAnswer.slice(0, 12).map((s) => clampStr(s, 500))
        : undefined,
      orderingAnswer: Array.isArray(r.orderingAnswer)
        ? r.orderingAnswer.slice(0, 12).map((s) => clampStr(s, 500))
        : undefined,
    })
  );
  const weakTopics = (item.weakTopics || []).slice(0, 100).map((t) => ({
    subject: clampStr(t.subject, 100),
    topic: clampStr(t.topic, 160),
    attemptsCount: clampInt(t.attemptsCount ?? 0, 0, 100000),
    correctCount: clampInt(t.correctCount ?? 0, 0, 100000),
    missedCount: clampInt(t.missedCount ?? 0, 0, 100000),
    accuracyPercent: clampNum(t.accuracyPercent ?? 0, 0, 100),
    questionCount: clampInt(t.questionCount ?? 0, 0, 100000),
    status: clampStr(t.status, 20),
  }));
  return stripUndefined({
    id: safeId,
    ownerId: uid,
    date: clampStr(item.date || item.completedAt.slice(0, 10), 16),
    completedAt: clampStr(item.completedAt, 64),
    mode: clampStr(item.mode, 32),
    subjectFilter: clampStr(item.subjectFilter || 'all', 100),
    topicFilter: optionalStr(item.topicFilter, 160),
    examId: optionalStr(item.examId, 128),
    examName: optionalStr(item.examName, 160),
    timeLimitMinutes:
      item.timeLimitMinutes !== undefined
        ? clampInt(item.timeLimitMinutes, 1, 600)
        : undefined,
    flaggedCount:
      item.flaggedCount !== undefined ? clampInt(item.flaggedCount, 0, 500) : undefined,
    totalQuestions: clampInt(item.totalQuestions, 0, 500),
    correctCount: clampInt(item.correctCount, 0, 500),
    accuracyPercent: clampNum(item.accuracyPercent, 0, 100),
    durationSeconds: clampNum(item.durationSeconds, 0, 86400),
    weakTopics,
    questionResults,
  });
}

function buildAIChatPayload(item: AIChatThread, uid: string): Record<string, unknown> {
  const safeId = toSafeDocId(item.id);
  const messages = (item.messages || []).slice(-60).map((m) =>
    stripUndefined({
      id: clampStr(m.id, 128),
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: clampStr(m.content, 8000),
      usedNote: m.usedNote !== undefined ? Boolean(m.usedNote) : undefined,
      timestamp: clampStr(m.timestamp, 64),
    })
  );
  return {
    id: safeId,
    ownerId: uid,
    subject: clampStr(item.subject.trim() || 'General', 100),
    title: clampStr(item.title, 200),
    messages,
    clientUpdatedAt: clampStr(item.updatedAt || new Date().toISOString(), 64),
  };
}

function buildSettingsPayload(
  settings: StudySettings,
  uid: string
): Record<string, unknown> {
  return stripUndefined({
    ownerId: uid,
    weeklyGoalHours: clampNum(settings.weeklyGoalHours, 0.5, 168),
    weeklyGoalCompletionTarget: clampNum(settings.weeklyGoalCompletionTarget, 1, 200),
    dailyStreakGoalMinutes: clampNum(settings.dailyStreakGoalMinutes, 1, 1440),
    selectedSubjects: (settings.selectedSubjects || [])
      .slice(0, 100)
      .map((s) => clampStr(s, 100)),
    subjectSessionGoals: capRecordEntries(settings.subjectSessionGoals || {}, 100),
    subjectPreferences: capRecordEntries(settings.subjectPreferences || {}, 100),
    theme:
      settings.theme === 'light' || settings.theme === 'system'
        ? settings.theme
        : 'dark',
    preferredMode: settings.preferredMode === 'offline' ? 'offline' : 'online',
    streakFreezes:
      settings.streakFreezes !== undefined
        ? clampInt(settings.streakFreezes, 0, 50)
        : undefined,
    streakFreezeDates: Array.isArray(settings.streakFreezeDates)
      ? settings.streakFreezeDates.slice(0, 120).map((d) => clampStr(d, 16))
      : undefined,
    subjectGradeTargets: Array.isArray(settings.subjectGradeTargets)
      ? settings.subjectGradeTargets.slice(0, 60)
      : undefined,
    customChallenges: Array.isArray(settings.customChallenges)
      ? settings.customChallenges.slice(0, 40)
      : undefined,
    subjectPomodoroPresets: settings.subjectPomodoroPresets
      ? capRecordEntries(settings.subjectPomodoroPresets, 60)
      : undefined,
    remindersEnabled:
      settings.remindersEnabled !== undefined
        ? Boolean(settings.remindersEnabled)
        : undefined,
    accentColor: settings.accentColor,
    compactMode:
      settings.compactMode !== undefined ? Boolean(settings.compactMode) : undefined,
    timerChimeEnabled:
      settings.timerChimeEnabled !== undefined
        ? Boolean(settings.timerChimeEnabled)
        : undefined,
    dashboardWidgets: settings.dashboardWidgets,
  });
}

export function buildDigestForSettings(settings: StudySettings, uid: string): string {
  return JSON.stringify(buildSettingsPayload(settings, uid));
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const profileData = stripUndefined({
    ownerId: user.uid,
    displayName: clampStr(user.displayName || user.email?.split('@')[0] || 'Student', 120),
    email: clampStr(user.email || '', 180),
    photoURL: optionalStr(user.photoURL ?? undefined, 600),
    schemaVersion: 1,
  });

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...profileData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...profileData,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function fetchUserSubcollection(
  uid: string,
  name: SyncedCollectionName
): Promise<Array<DocumentData>> {
  const path = `users/${uid}/${name}`;
  try {
    const q = query(
      collection(db, 'users', uid, name),
      where('ownerId', '==', uid),
      limit(500)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function hydrateSettingsFromDoc(raw: DocumentData | undefined): StudySettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  return {
    weeklyGoalHours:
      typeof raw.weeklyGoalHours === 'number'
        ? raw.weeklyGoalHours
        : DEFAULT_SETTINGS.weeklyGoalHours,
    weeklyGoalCompletionTarget:
      typeof raw.weeklyGoalCompletionTarget === 'number'
        ? raw.weeklyGoalCompletionTarget
        : DEFAULT_SETTINGS.weeklyGoalCompletionTarget,
    dailyStreakGoalMinutes:
      typeof raw.dailyStreakGoalMinutes === 'number'
        ? raw.dailyStreakGoalMinutes
        : DEFAULT_SETTINGS.dailyStreakGoalMinutes,
    selectedSubjects: Array.isArray(raw.selectedSubjects)
      ? (raw.selectedSubjects as string[])
      : [...DEFAULT_SETTINGS.selectedSubjects],
    subjectSessionGoals:
      raw.subjectSessionGoals && typeof raw.subjectSessionGoals === 'object'
        ? (raw.subjectSessionGoals as Record<string, number>)
        : {},
    subjectPreferences:
      raw.subjectPreferences && typeof raw.subjectPreferences === 'object'
        ? (raw.subjectPreferences as StudySettings['subjectPreferences'])
        : {},
    theme:
      raw.theme === 'light' || raw.theme === 'system' || raw.theme === 'dark'
        ? raw.theme
        : DEFAULT_SETTINGS.theme,
    preferredMode:
      raw.preferredMode === 'offline' || raw.preferredMode === 'online'
        ? raw.preferredMode
        : DEFAULT_SETTINGS.preferredMode,
    ...(typeof raw.streakFreezes === 'number'
      ? { streakFreezes: raw.streakFreezes }
      : {}),
    ...(Array.isArray(raw.streakFreezeDates)
      ? { streakFreezeDates: raw.streakFreezeDates as string[] }
      : {}),
    ...(Array.isArray(raw.subjectGradeTargets)
      ? {
          subjectGradeTargets:
            raw.subjectGradeTargets as StudySettings['subjectGradeTargets'],
        }
      : {}),
    ...(Array.isArray(raw.customChallenges)
      ? {
          customChallenges:
            raw.customChallenges as StudySettings['customChallenges'],
        }
      : {}),
    ...(raw.subjectPomodoroPresets &&
    typeof raw.subjectPomodoroPresets === 'object'
      ? {
          subjectPomodoroPresets:
            raw.subjectPomodoroPresets as StudySettings['subjectPomodoroPresets'],
        }
      : {}),
    ...(typeof raw.remindersEnabled === 'boolean'
      ? { remindersEnabled: raw.remindersEnabled }
      : {}),
    ...(raw.accentColor === 'orange' ||
    raw.accentColor === 'indigo' ||
    raw.accentColor === 'teal' ||
    raw.accentColor === 'emerald' ||
    raw.accentColor === 'rose'
      ? { accentColor: raw.accentColor as AccentColorKey }
      : {}),
    ...(typeof raw.compactMode === 'boolean'
      ? { compactMode: raw.compactMode }
      : {}),
    ...(typeof raw.timerChimeEnabled === 'boolean'
      ? { timerChimeEnabled: raw.timerChimeEnabled }
      : {}),
    ...(raw.dashboardWidgets && typeof raw.dashboardWidgets === 'object'
      ? { dashboardWidgets: raw.dashboardWidgets as DashboardWidgetPrefs }
      : {}),
  };
}

export async function loadUserCloudWorkspace(uid: string): Promise<{
  snapshot: CloudWorkspaceSnapshot;
  digests: CloudDigestMap;
  settingsDigest: string | null;
}> {
  const settingsPath = `users/${uid}/settings/main`;
  let settingsDocData: DocumentData | undefined;
  try {
    const settingsSnap = await getDoc(doc(db, 'users', uid, 'settings', 'main'));
    if (settingsSnap.exists()) {
      settingsDocData = settingsSnap.data();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, settingsPath);
  }

  const [
    rawSessions,
    rawExams,
    rawTasks,
    rawBlocks,
    rawSubjects,
    rawChapters,
    rawNotes,
    rawDecks,
    rawCards,
    rawQuestions,
    rawAttempts,
    rawAIChats,
  ] = await Promise.all([
    fetchUserSubcollection(uid, 'sessions'),
    fetchUserSubcollection(uid, 'exams'),
    fetchUserSubcollection(uid, 'tasks'),
    fetchUserSubcollection(uid, 'plannerBlocks'),
    fetchUserSubcollection(uid, 'subjects'),
    fetchUserSubcollection(uid, 'chapters'),
    fetchUserSubcollection(uid, 'notes'),
    fetchUserSubcollection(uid, 'flashcardDecks'),
    fetchUserSubcollection(uid, 'flashcards'),
    fetchUserSubcollection(uid, 'quizQuestions'),
    fetchUserSubcollection(uid, 'quizAttempts'),
    fetchUserSubcollection(uid, 'aiChats'),
  ]);

  const nowIso = new Date().toISOString();

  const sessions: StudySession[] = sortSessionsNewestFirst(
    rawSessions.map((r) => ({
      id: String(r.id),
      date: String(r.date),
      subject: String(r.subject),
      topic: String(r.topic ?? ''),
      minutes: Number(r.minutes),
      confidence: clampInt(Number(r.confidence), 1, 5) as ConfidenceLevel,
      ...(r.source ? { source: r.source as StudySession['source'] } : {}),
      ...(r.sourceRefId ? { sourceRefId: String(r.sourceRefId) } : {}),
      ...(typeof r.plannedMinutes === 'number'
        ? { plannedMinutes: r.plannedMinutes }
        : {}),
      ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
      ...(typeof r.loggedAtHour === 'number'
        ? { loggedAtHour: r.loggedAtHour }
        : {}),
      ...(Array.isArray(r.distractions)
        ? { distractions: r.distractions as string[] }
        : {}),
      ...(typeof r.reflectionNote === 'string'
        ? { reflectionNote: r.reflectionNote }
        : {}),
      ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
      createdAt: String(r.clientCreatedAt || nowIso),
      updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
    }))
  );

  const exams: ExamCountdown[] = rawExams
    .map((r) => ({
      id: String(r.id),
      name: String(r.name),
      date: String(r.date),
      subject: String(r.subject ?? ''),
      createdAt: String(r.clientCreatedAt || nowIso),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const tasks: StudyTask[] = rawTasks.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    subject: String(r.subject ?? ''),
    completed: Boolean(r.completed),
    createdAt: String(r.clientCreatedAt || nowIso),
    ...(r.clientUpdatedAt ? { updatedAt: String(r.clientUpdatedAt) } : {}),
    ...(r.category ? { category: r.category as StudyTask['category'] } : {}),
    ...(r.priority ? { priority: r.priority as StudyTask['priority'] } : {}),
    ...(r.dueDate ? { dueDate: String(r.dueDate) } : {}),
    ...(r.recurrence ? { recurrence: r.recurrence as StudyTask['recurrence'] } : {}),
    ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
    ...(r.examId ? { examId: String(r.examId) } : {}),
    ...(r.notes ? { notes: String(r.notes) } : {}),
    ...(Array.isArray(r.substeps)
      ? { substeps: r.substeps as StudyTask['substeps'] }
      : {}),
  }));

  const plannerBlocks: PlannedStudyBlock[] = sortPlannerBlocks(
    rawBlocks.map((r) => ({
      id: String(r.id),
      dayOfWeek: clampInt(Number(r.dayOfWeek), 0, 6) as WeekdayNumber,
      startTime: String(r.startTime ?? '18:00'),
      durationMinutes: Number(r.durationMinutes ?? 45),
      subject: String(r.subject ?? ''),
      topic: String(r.topic ?? ''),
      ...(r.priority === 'high' || r.priority === 'medium' || r.priority === 'low'
        ? { priority: r.priority }
        : {}),
      ...(r.blockType === 'study' || r.blockType === 'break'
        ? { blockType: r.blockType }
        : {}),
      completedDates: Array.isArray(r.completedDates)
        ? (r.completedDates as string[])
        : [],
      createdAt: String(r.clientCreatedAt || nowIso),
    }))
  );

  const subjects: AcademicSubject[] = rawSubjects
    .map((r) => ({
      id: String(r.id),
      name: String(r.name),
      category: String(r.category ?? 'Core') as AcademicSubject['category'],
      ...(r.description ? { description: String(r.description) } : {}),
      branches: Array.isArray(r.branches) ? (r.branches as string[]) : [],
      ...(r.targetGrade ? { targetGrade: String(r.targetGrade) } : {}),
      createdAt: String(r.clientCreatedAt || nowIso),
      updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const chapters: SyllabusChapter[] = rawChapters.map((r) => ({
    id: String(r.id),
    subjectId: String(r.subjectId),
    subjectName: String(r.subjectName),
    ...(r.branch ? { branch: String(r.branch) } : {}),
    title: String(r.title),
    orderIndex: clampInt(Number(r.orderIndex ?? 0), 0, 5000),
    status: String(r.status ?? 'not-started') as SyllabusChapter['status'],
    difficulty: clampInt(Number(r.difficulty ?? 3), 1, 5) as ConfidenceLevel,
    confidence: clampInt(Number(r.confidence ?? 3), 1, 5) as ConfidenceLevel,
    important: Boolean(r.important),
    ...(r.notesSummary ? { notesSummary: String(r.notesSummary) } : {}),
    topics: Array.isArray(r.topics) ? (r.topics as SyllabusChapter['topics']) : [],
    createdAt: String(r.clientCreatedAt || nowIso),
    updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
  }));

  const notes: StudyNote[] = rawNotes.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? ''),
    subject: String(r.subject ?? ''),
    chapter: String(r.chapter ?? ''),
    folder: String(r.folder ?? 'General'),
    content: String(r.content ?? ''),
    important: Boolean(r.important),
    attachmentIds: Array.isArray(r.attachmentIds)
      ? (r.attachmentIds as string[])
      : [],
    ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
    createdAt: String(r.clientCreatedAt || nowIso),
    updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
    ...(r.lastAccessedAt ? { lastAccessedAt: String(r.lastAccessedAt) } : {}),
  }));

  const flashcardDecks: FlashcardDeck[] = rawDecks.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? ''),
    subject: String(r.subject ?? ''),
    chapter: String(r.chapter ?? ''),
    ...(r.description ? { description: String(r.description) } : {}),
    ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
    createdAt: String(r.clientCreatedAt || nowIso),
    updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
  }));

  const flashcards: FlashcardItem[] = rawCards.map((r) => ({
    id: String(r.id),
    deckId: String(r.deckId),
    subject: String(r.subject ?? ''),
    chapter: String(r.chapter ?? ''),
    front: String(r.front ?? ''),
    back: String(r.back ?? ''),
    ...(r.hint ? { hint: String(r.hint) } : {}),
    easeFactor: Number(r.easeFactor ?? 2.5),
    intervalDays: Number(r.intervalDays ?? 0),
    repetitions: clampInt(Number(r.repetitions ?? 0), 0, 10000),
    lapses: clampInt(Number(r.lapses ?? 0), 0, 10000),
    nextReviewDate: String(r.nextReviewDate ?? ''),
    ...(r.lastReviewedAt ? { lastReviewedAt: String(r.lastReviewedAt) } : {}),
    ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
    createdAt: String(r.clientCreatedAt || nowIso),
    updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
  }));

  const quizQuestions: QuizQuestion[] = rawQuestions.map((r) => ({
    id: String(r.id),
    subject: String(r.subject ?? ''),
    topic: String(r.topic ?? ''),
    format: String(r.format ?? 'mcq') as QuizQuestion['format'],
    prompt: String(r.prompt ?? ''),
    ...(Array.isArray(r.options) ? { options: r.options as string[] } : {}),
    ...(typeof r.correctOptionIndex === 'number'
      ? { correctOptionIndex: r.correctOptionIndex }
      : {}),
    ...(Array.isArray(r.correctOptionIndices)
      ? { correctOptionIndices: r.correctOptionIndices as number[] }
      : {}),
    ...(Array.isArray(r.acceptedAnswers)
      ? { acceptedAnswers: r.acceptedAnswers as string[] }
      : {}),
    ...(typeof r.numericAnswer === 'number'
      ? { numericAnswer: r.numericAnswer }
      : {}),
    ...(typeof r.numericTolerance === 'number'
      ? { numericTolerance: r.numericTolerance }
      : {}),
    ...(Array.isArray(r.matchingPairs)
      ? { matchingPairs: r.matchingPairs as QuizQuestion['matchingPairs'] }
      : {}),
    ...(Array.isArray(r.orderingItems)
      ? { orderingItems: r.orderingItems as string[] }
      : {}),
    ...(r.assertionText ? { assertionText: String(r.assertionText) } : {}),
    ...(r.reasonText ? { reasonText: String(r.reasonText) } : {}),
    expectedAnswer: String(r.expectedAnswer ?? ''),
    ...(r.explanation ? { explanation: String(r.explanation) } : {}),
    difficulty: String(r.difficulty ?? 'medium') as QuizQuestion['difficulty'],
    attemptsCount: clampInt(Number(r.attemptsCount ?? 0), 0, 100000),
    correctCount: clampInt(Number(r.correctCount ?? 0), 0, 100000),
    ...(r.lastResult === 'correct' || r.lastResult === 'incorrect'
      ? { lastResult: r.lastResult }
      : {}),
    ...(r.lastAttemptedAt ? { lastAttemptedAt: String(r.lastAttemptedAt) } : {}),
    ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
    createdAt: String(r.clientCreatedAt || nowIso),
  }));

  const quizAttempts: QuizAttemptRecord[] = rawAttempts
    .map((r) => ({
      id: String(r.id),
      date: String(r.date || String(r.completedAt ?? nowIso).slice(0, 10)),
      completedAt: String(r.completedAt ?? nowIso),
      mode: String(r.mode ?? 'mixed') as QuizAttemptRecord['mode'],
      subjectFilter: String(r.subjectFilter ?? 'all'),
      ...(r.topicFilter ? { topicFilter: String(r.topicFilter) } : {}),
      ...(r.examId ? { examId: String(r.examId) } : {}),
      ...(r.examName ? { examName: String(r.examName) } : {}),
      ...(typeof r.timeLimitMinutes === 'number'
        ? { timeLimitMinutes: r.timeLimitMinutes }
        : {}),
      ...(typeof r.flaggedCount === 'number'
        ? { flaggedCount: r.flaggedCount }
        : {}),
      totalQuestions: clampInt(Number(r.totalQuestions ?? 0), 0, 500),
      correctCount: clampInt(Number(r.correctCount ?? 0), 0, 500),
      accuracyPercent: Number(r.accuracyPercent ?? 0),
      durationSeconds: Number(r.durationSeconds ?? 0),
      weakTopics: Array.isArray(r.weakTopics)
        ? (r.weakTopics as QuizAttemptRecord['weakTopics'])
        : [],
      questionResults: Array.isArray(r.questionResults)
        ? (r.questionResults as QuizAttemptRecord['questionResults'])
        : [],
    }))
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const aiChats: AIChatThread[] = rawAIChats
    .map((r) => ({
      id: String(r.id),
      subject: String(r.subject ?? 'General'),
      title: String(r.title ?? ''),
      messages: Array.isArray(r.messages)
        ? (r.messages as AIChatThread['messages'])
        : [],
      updatedAt: String(r.clientUpdatedAt || nowIso),
    }))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const settings = hydrateSettingsFromDoc(settingsDocData);
  const digests = buildAllDigestsFromSnapshot(
    uid,
    {
      hasSettings: Boolean(settingsDocData),
      settings,
      sessions,
      exams,
      tasks,
      plannerBlocks,
      subjects,
      chapters,
      notes,
      flashcardDecks,
      flashcards,
      quizQuestions,
      quizAttempts,
      aiChats,
    }
  );

  return {
    snapshot: {
      hasSettings: Boolean(settingsDocData),
      settings,
      sessions,
      exams,
      tasks,
      plannerBlocks,
      subjects,
      chapters,
      notes,
      flashcardDecks,
      flashcards,
      quizQuestions,
      quizAttempts,
      aiChats,
    },
    digests,
    settingsDigest: settingsDocData ? buildDigestForSettings(settings, uid) : null,
  };
}

function getPayloadBuilder(
  name: SyncedCollectionName
): (item: never, uid: string) => Record<string, unknown> {
  switch (name) {
    case 'sessions':
      return buildSessionPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'exams':
      return buildExamPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'tasks':
      return buildTaskPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'plannerBlocks':
      return buildPlannerBlockPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'subjects':
      return buildSubjectPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'chapters':
      return buildChapterPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'notes':
      return buildNotePayload as (item: never, uid: string) => Record<string, unknown>;
    case 'flashcardDecks':
      return buildFlashcardDeckPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'flashcards':
      return buildFlashcardPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'quizQuestions':
      return buildQuizQuestionPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'quizAttempts':
      return buildQuizAttemptPayload as (item: never, uid: string) => Record<string, unknown>;
    case 'aiChats':
      return buildAIChatPayload as (item: never, uid: string) => Record<string, unknown>;
  }
}

function buildAllDigestsFromSnapshot(
  uid: string,
  snapshot: CloudWorkspaceSnapshot
): CloudDigestMap {
  const digests = createEmptyDigestMap();
  const names: SyncedCollectionName[] = [
    'sessions',
    'exams',
    'tasks',
    'plannerBlocks',
    'subjects',
    'chapters',
    'notes',
    'flashcardDecks',
    'flashcards',
    'quizQuestions',
    'quizAttempts',
    'aiChats',
  ];
  for (const name of names) {
    const builder = getPayloadBuilder(name);
    for (const item of ((snapshot[name] ?? []) as Array<{ id: string }>)) {
      const payload = builder(item as never, uid);
      digests[name].set(String(payload.id), JSON.stringify(payload));
    }
  }
  return digests;
}

export async function saveUserSettingsToCloud(
  uid: string,
  settings: StudySettings,
  alreadyExists: boolean
): Promise<string> {
  const path = `users/${uid}/settings/main`;
  const payload = buildSettingsPayload(settings, uid);
  const digest = JSON.stringify(payload);
  try {
    const ref = doc(db, 'users', uid, 'settings', 'main');
    if (alreadyExists) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return digest;
  } catch (error) {
    handleFirestoreError(
      error,
      alreadyExists ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function syncCollectionDiffToCloud<T extends { id: string }>(
  uid: string,
  name: SyncedCollectionName,
  items: T[],
  prevDigests: Map<string, string>
): Promise<Map<string, string>> {
  const builder = getPayloadBuilder(name);
  const nextDigests = new Map<string, string>();
  const creates: Array<{ id: string; payload: Record<string, unknown> }> = [];
  const updates: Array<{ id: string; payload: Record<string, unknown> }> = [];

  for (const item of items) {
    const payload = builder(item as never, uid);
    const id = String(payload.id);
    const digest = JSON.stringify(payload);
    nextDigests.set(id, digest);

    const prevDigest = prevDigests.get(id);
    if (prevDigest === undefined) {
      creates.push({ id, payload });
    } else if (prevDigest !== digest) {
      updates.push({ id, payload });
    }
  }

  const deletes: string[] = [];
  for (const oldId of prevDigests.keys()) {
    if (!nextDigests.has(oldId)) {
      deletes.push(oldId);
    }
  }

  const totalOps = creates.length + updates.length + deletes.length;
  if (totalOps === 0) return nextDigests;

  // Chunk writes cleanly under Firestore's 500-op batch cap
  type PendingOp =
    | { kind: 'create'; id: string; payload: Record<string, unknown> }
    | { kind: 'update'; id: string; payload: Record<string, unknown> }
    | { kind: 'delete'; id: string };

  const ops: PendingOp[] = [
    ...creates.map((c) => ({ kind: 'create' as const, id: c.id, payload: c.payload })),
    ...updates.map((u) => ({ kind: 'update' as const, id: u.id, payload: u.payload })),
    ...deletes.map((id) => ({ kind: 'delete' as const, id })),
  ];

  const CHUNK_SIZE = 350;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const slice = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of slice) {
      const ref = doc(db, 'users', uid, name, op.id);
      if (op.kind === 'create') {
        batch.set(ref, {
          ...op.payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else if (op.kind === 'update') {
        // Keep createdAt intact; remove optional fields omitted by client on update
        batch.update(ref, {
          ...op.payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.delete(ref);
      }
    }
    try {
      await batch.commit();
    } catch (error) {
      // Fallback for single-item delete/create diagnostics
      if (ops.length === 1 && ops[0].kind === 'delete') {
        await deleteDoc(doc(db, 'users', uid, name, ops[0].id)).catch(() => {});
      }
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}/${name}`);
    }
  }

  return nextDigests;
}

export function countWorkspaceRecords(
  data: Partial<Omit<CloudWorkspaceSnapshot, 'settings' | 'hasSettings'>>
): number {
  return (
    (data.sessions?.length ?? 0) +
    (data.exams?.length ?? 0) +
    (data.tasks?.length ?? 0) +
    (data.plannerBlocks?.length ?? 0) +
    (data.subjects?.length ?? 0) +
    (data.chapters?.length ?? 0) +
    (data.notes?.length ?? 0) +
    (data.flashcardDecks?.length ?? 0) +
    (data.flashcards?.length ?? 0) +
    (data.quizQuestions?.length ?? 0) +
    (data.quizAttempts?.length ?? 0) +
    (data.aiChats?.length ?? 0)
  );
}

function mergeById<T extends { id: string }>(primary: T[], incoming: T[]): T[] {
  const seen = new Set(primary.map((item) => toSafeDocId(item.id)));
  const additions = incoming.filter((item) => !seen.has(toSafeDocId(item.id)));
  return [...primary, ...additions];
}

export function mergeGuestIntoCloudSnapshot(
  cloud: CloudWorkspaceSnapshot,
  guest: Omit<CloudWorkspaceSnapshot, 'hasSettings'>
): CloudWorkspaceSnapshot {
  return {
    hasSettings: cloud.hasSettings,
    settings: cloud.hasSettings ? cloud.settings : guest.settings,
    sessions: sortSessionsNewestFirst(mergeById(cloud.sessions, guest.sessions)),
    exams: mergeById(cloud.exams, guest.exams).sort((a, b) =>
      a.date.localeCompare(b.date)
    ),
    tasks: mergeById(cloud.tasks, guest.tasks),
    plannerBlocks: sortPlannerBlocks(
      mergeById(cloud.plannerBlocks, guest.plannerBlocks)
    ),
    subjects: mergeById(cloud.subjects, guest.subjects).sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
    chapters: mergeById(cloud.chapters, guest.chapters),
    notes: mergeById(cloud.notes, guest.notes),
    flashcardDecks: mergeById(cloud.flashcardDecks, guest.flashcardDecks),
    flashcards: mergeById(cloud.flashcards, guest.flashcards),
    quizQuestions: mergeById(cloud.quizQuestions, guest.quizQuestions),
    quizAttempts: mergeById(cloud.quizAttempts, guest.quizAttempts).sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt)
    ),
    aiChats: mergeById(cloud.aiChats ?? [], guest.aiChats ?? []).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    ),
  };
}

export const SYNCED_COLLECTION_NAMES: SyncedCollectionName[] = [
  'sessions',
  'exams',
  'tasks',
  'plannerBlocks',
  'subjects',
  'chapters',
  'notes',
  'flashcardDecks',
  'flashcards',
  'quizQuestions',
  'quizAttempts',
  'aiChats',
];

function hydrateCollectionFromDocs(
  name: SyncedCollectionName,
  rawDocs: Array<DocumentData>,
  nowIso: string
): Array<{ id: string }> {
  switch (name) {
    case 'sessions':
      return sortSessionsNewestFirst(
        rawDocs.map((r) => ({
          id: String(r.id),
          date: String(r.date),
          subject: String(r.subject),
          topic: String(r.topic ?? ''),
          minutes: Number(r.minutes),
          confidence: clampInt(Number(r.confidence), 1, 5) as ConfidenceLevel,
          ...(typeof r.tag === 'string' && r.tag ? { tag: String(r.tag) } : {}),
          ...(Array.isArray(r.tags) ? { tags: r.tags as string[] } : {}),
          ...(r.source ? { source: r.source as StudySession['source'] } : {}),
          ...(r.sourceRefId ? { sourceRefId: String(r.sourceRefId) } : {}),
          ...(typeof r.plannedMinutes === 'number'
            ? { plannedMinutes: r.plannedMinutes }
            : {}),
          ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
          ...(typeof r.loggedAtHour === 'number'
            ? { loggedAtHour: r.loggedAtHour }
            : {}),
          ...(Array.isArray(r.distractions)
            ? { distractions: r.distractions as string[] }
            : {}),
          ...(typeof r.reflectionNote === 'string'
            ? { reflectionNote: r.reflectionNote }
            : {}),
          ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
          createdAt: String(r.clientCreatedAt || nowIso),
          updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
        }))
      );
    case 'exams':
      return rawDocs
        .map((r) => ({
          id: String(r.id),
          name: String(r.name),
          date: String(r.date),
          subject: String(r.subject ?? ''),
          createdAt: String(r.clientCreatedAt || nowIso),
        }))
        .sort((a, b) => a.date.localeCompare(b.date));
    case 'tasks':
      return rawDocs.map((r) => ({
        id: String(r.id),
        title: String(r.title),
        subject: String(r.subject ?? ''),
        completed: Boolean(r.completed),
        createdAt: String(r.clientCreatedAt || nowIso),
        ...(r.clientUpdatedAt ? { updatedAt: String(r.clientUpdatedAt) } : {}),
        ...(r.category ? { category: r.category as StudyTask['category'] } : {}),
        ...(r.priority ? { priority: r.priority as StudyTask['priority'] } : {}),
        ...(r.dueDate ? { dueDate: String(r.dueDate) } : {}),
        ...(r.recurrence ? { recurrence: r.recurrence as StudyTask['recurrence'] } : {}),
        ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
        ...(r.examId ? { examId: String(r.examId) } : {}),
        ...(r.notes ? { notes: String(r.notes) } : {}),
        ...(Array.isArray(r.substeps)
          ? { substeps: r.substeps as StudyTask['substeps'] }
          : {}),
      }));
    case 'plannerBlocks':
      return sortPlannerBlocks(
        rawDocs.map((r) => ({
          id: String(r.id),
          dayOfWeek: clampInt(Number(r.dayOfWeek), 0, 6) as WeekdayNumber,
          startTime: String(r.startTime ?? '18:00'),
          durationMinutes: Number(r.durationMinutes ?? 45),
          subject: String(r.subject ?? ''),
          topic: String(r.topic ?? ''),
          ...(r.priority === 'high' || r.priority === 'medium' || r.priority === 'low'
            ? { priority: r.priority }
            : {}),
          ...(r.blockType === 'study' || r.blockType === 'break'
            ? { blockType: r.blockType }
            : {}),
          completedDates: Array.isArray(r.completedDates)
            ? (r.completedDates as string[])
            : [],
          createdAt: String(r.clientCreatedAt || nowIso),
        }))
      );
    case 'subjects':
      return rawDocs
        .map((r) => ({
          id: String(r.id),
          name: String(r.name),
          category: String(r.category ?? 'Core') as AcademicSubject['category'],
          ...(r.description ? { description: String(r.description) } : {}),
          branches: Array.isArray(r.branches) ? (r.branches as string[]) : [],
          ...(r.targetGrade ? { targetGrade: String(r.targetGrade) } : {}),
          createdAt: String(r.clientCreatedAt || nowIso),
          updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    case 'chapters':
      return rawDocs.map((r) => ({
        id: String(r.id),
        subjectId: String(r.subjectId),
        subjectName: String(r.subjectName),
        ...(r.branch ? { branch: String(r.branch) } : {}),
        title: String(r.title),
        orderIndex: clampInt(Number(r.orderIndex ?? 0), 0, 5000),
        status: String(r.status ?? 'not-started') as SyllabusChapter['status'],
        difficulty: clampInt(Number(r.difficulty ?? 3), 1, 5) as ConfidenceLevel,
        confidence: clampInt(Number(r.confidence ?? 3), 1, 5) as ConfidenceLevel,
        important: Boolean(r.important),
        ...(r.notesSummary ? { notesSummary: String(r.notesSummary) } : {}),
        topics: Array.isArray(r.topics) ? (r.topics as SyllabusChapter['topics']) : [],
        createdAt: String(r.clientCreatedAt || nowIso),
        updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
      }));
    case 'notes':
      return rawDocs.map((r) => ({
        id: String(r.id),
        title: String(r.title ?? ''),
        subject: String(r.subject ?? ''),
        chapter: String(r.chapter ?? ''),
        folder: String(r.folder ?? 'General'),
        content: String(r.content ?? ''),
        important: Boolean(r.important),
        attachmentIds: Array.isArray(r.attachmentIds)
          ? (r.attachmentIds as string[])
          : [],
        ...(r.chapterId ? { chapterId: String(r.chapterId) } : {}),
        createdAt: String(r.clientCreatedAt || nowIso),
        updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
        ...(r.lastAccessedAt ? { lastAccessedAt: String(r.lastAccessedAt) } : {}),
      }));
    case 'flashcardDecks':
      return rawDocs.map((r) => ({
        id: String(r.id),
        title: String(r.title ?? ''),
        subject: String(r.subject ?? ''),
        chapter: String(r.chapter ?? ''),
        ...(r.description ? { description: String(r.description) } : {}),
        ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
        createdAt: String(r.clientCreatedAt || nowIso),
        updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
      }));
    case 'flashcards':
      return rawDocs.map((r) => ({
        id: String(r.id),
        deckId: String(r.deckId),
        subject: String(r.subject ?? ''),
        chapter: String(r.chapter ?? ''),
        front: String(r.front ?? ''),
        back: String(r.back ?? ''),
        ...(r.hint ? { hint: String(r.hint) } : {}),
        easeFactor: Number(r.easeFactor ?? 2.5),
        intervalDays: Number(r.intervalDays ?? 0),
        repetitions: clampInt(Number(r.repetitions ?? 0), 0, 10000),
        lapses: clampInt(Number(r.lapses ?? 0), 0, 10000),
        nextReviewDate: String(r.nextReviewDate ?? ''),
        ...(r.lastReviewedAt ? { lastReviewedAt: String(r.lastReviewedAt) } : {}),
        ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
        createdAt: String(r.clientCreatedAt || nowIso),
        updatedAt: String(r.clientUpdatedAt || r.clientCreatedAt || nowIso),
      }));
    case 'quizQuestions':
      return rawDocs.map((r) => ({
        id: String(r.id),
        subject: String(r.subject ?? ''),
        topic: String(r.topic ?? ''),
        format: String(r.format ?? 'mcq') as QuizQuestion['format'],
        prompt: String(r.prompt ?? ''),
        ...(Array.isArray(r.options) ? { options: r.options as string[] } : {}),
        ...(typeof r.correctOptionIndex === 'number'
          ? { correctOptionIndex: r.correctOptionIndex }
          : {}),
        ...(Array.isArray(r.correctOptionIndices)
          ? { correctOptionIndices: r.correctOptionIndices as number[] }
          : {}),
        ...(Array.isArray(r.acceptedAnswers)
          ? { acceptedAnswers: r.acceptedAnswers as string[] }
          : {}),
        ...(typeof r.numericAnswer === 'number'
          ? { numericAnswer: r.numericAnswer }
          : {}),
        ...(typeof r.numericTolerance === 'number'
          ? { numericTolerance: r.numericTolerance }
          : {}),
        ...(Array.isArray(r.matchingPairs)
          ? { matchingPairs: r.matchingPairs as QuizQuestion['matchingPairs'] }
          : {}),
        ...(Array.isArray(r.orderingItems)
          ? { orderingItems: r.orderingItems as string[] }
          : {}),
        ...(r.assertionText ? { assertionText: String(r.assertionText) } : {}),
        ...(r.reasonText ? { reasonText: String(r.reasonText) } : {}),
        expectedAnswer: String(r.expectedAnswer ?? ''),
        ...(r.explanation ? { explanation: String(r.explanation) } : {}),
        difficulty: String(r.difficulty ?? 'medium') as QuizQuestion['difficulty'],
        attemptsCount: clampInt(Number(r.attemptsCount ?? 0), 0, 100000),
        correctCount: clampInt(Number(r.correctCount ?? 0), 0, 100000),
        ...(r.lastResult === 'correct' || r.lastResult === 'incorrect'
          ? { lastResult: r.lastResult }
          : {}),
        ...(r.lastAttemptedAt ? { lastAttemptedAt: String(r.lastAttemptedAt) } : {}),
        ...(r.isSample !== undefined ? { isSample: Boolean(r.isSample) } : {}),
        createdAt: String(r.clientCreatedAt || nowIso),
      }));
    case 'quizAttempts':
      return rawDocs
        .map((r) => ({
          id: String(r.id),
          date: String(r.date || String(r.completedAt ?? nowIso).slice(0, 10)),
          completedAt: String(r.completedAt ?? nowIso),
          mode: String(r.mode ?? 'mixed') as QuizAttemptRecord['mode'],
          subjectFilter: String(r.subjectFilter ?? 'all'),
          ...(r.topicFilter ? { topicFilter: String(r.topicFilter) } : {}),
          ...(r.examId ? { examId: String(r.examId) } : {}),
          ...(r.examName ? { examName: String(r.examName) } : {}),
          ...(typeof r.timeLimitMinutes === 'number'
            ? { timeLimitMinutes: r.timeLimitMinutes }
            : {}),
          ...(typeof r.flaggedCount === 'number'
            ? { flaggedCount: r.flaggedCount }
            : {}),
          totalQuestions: clampInt(Number(r.totalQuestions ?? 0), 0, 500),
          correctCount: clampInt(Number(r.correctCount ?? 0), 0, 500),
          accuracyPercent: Number(r.accuracyPercent ?? 0),
          durationSeconds: Number(r.durationSeconds ?? 0),
          weakTopics: Array.isArray(r.weakTopics)
            ? (r.weakTopics as QuizAttemptRecord['weakTopics'])
            : [],
          questionResults: Array.isArray(r.questionResults)
            ? (r.questionResults as QuizAttemptRecord['questionResults'])
            : [],
        }))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
    case 'aiChats':
      return rawDocs
        .map((r) => ({
          id: String(r.id),
          subject: String(r.subject ?? 'General'),
          title: String(r.title ?? ''),
          messages: Array.isArray(r.messages)
            ? (r.messages as AIChatThread['messages'])
            : [],
          updatedAt: String(r.clientUpdatedAt || nowIso),
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }
}

function digestMapsEqual(a: Map<string, string>, b: Map<string, string>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a.entries()) {
    if (b.get(k) !== v) return false;
  }
  return true;
}

export interface LiveCloudSubscriptionCallbacks {
  getSettingsDigest: () => string | null;
  getCollectionDigests: (name: SyncedCollectionName) => Map<string, string>;
  onRemoteSettings: (settings: StudySettings, digest: string) => void;
  onRemoteCollection: (
    name: SyncedCollectionName,
    items: Array<{ id: string }>,
    digests: Map<string, string>
  ) => void;
  onError?: (error: unknown) => void;
}

export function subscribeToUserCloudWorkspace(
  uid: string,
  callbacks: LiveCloudSubscriptionCallbacks
): () => void {
  const unsubscribers: Array<() => void> = [];

  const settingsRef = doc(db, 'users', uid, 'settings', 'main');
  unsubscribers.push(
    onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.metadata.hasPendingWrites || !snap.exists()) return;
        const hydrated = hydrateSettingsFromDoc(snap.data());
        const nextDigest = buildDigestForSettings(hydrated, uid);
        if (nextDigest === callbacks.getSettingsDigest()) return;
        callbacks.onRemoteSettings(hydrated, nextDigest);
      },
      (error) => {
        callbacks.onError?.(error);
      }
    )
  );

  for (const name of SYNCED_COLLECTION_NAMES) {
    const q = query(
      collection(db, 'users', uid, name),
      where('ownerId', '==', uid),
      limit(500)
    );
    const builder = getPayloadBuilder(name);
    unsubscribers.push(
      onSnapshot(
        q,
        (snap) => {
          if (snap.metadata.hasPendingWrites) return;
          const nowIso = new Date().toISOString();
          const rawDocs = snap.docs.map((d) => d.data());
          const items = hydrateCollectionFromDocs(name, rawDocs, nowIso);
          const nextDigests = new Map<string, string>();
          for (const item of items) {
            const payload = builder(item as never, uid);
            nextDigests.set(String(payload.id), JSON.stringify(payload));
          }
          if (digestMapsEqual(nextDigests, callbacks.getCollectionDigests(name))) {
            return;
          }
          callbacks.onRemoteCollection(name, items, nextDigests);
        },
        (error) => {
          callbacks.onError?.(error);
        }
      )
    );
  }

  return () => {
    for (const unsub of unsubscribers) {
      unsub();
    }
  };
}

