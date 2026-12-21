import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Home,
  Info,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Plus,
  RefreshCw,
  Search,
  Undo2,
  UserCircle2,
  X,
  XCircle,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutAccount } from './firebase';
import {
  type CloudDigestMap,
  type CloudSyncStatus,
  type CloudWorkspaceSnapshot,
  type SyncedCollectionName,
  buildDigestForSettings,
  countWorkspaceRecords,
  createEmptyDigestMap,
  ensureUserProfile,
  loadUserCloudWorkspace,
  mergeGuestIntoCloudSnapshot,
  saveUserSettingsToCloud,
  subscribeToUserCloudWorkspace,
  syncCollectionDiffToCloud,
} from './services/cloudSync';
import { BoxDetailModal } from './components/BoxDetailModal';
import { CommandPalette } from './components/CommandPalette';
import { ConfettiBurst } from './components/ConfettiBurst';
import { ConfirmDialog } from './components/ConfirmDialog';
import { FocusCompletionModal } from './components/FocusCompletionModal';
import { GoalTargetsModal } from './components/GoalTargetsModal';
import { MockExamModal } from './components/MockExamModal';
import { BrandLogo, Navigation } from './components/Navigation';
import { NotificationCenter } from './components/NotificationCenter';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PersistentFocusDock } from './components/PersistentFocusDock';
import { SessionFormModal } from './components/SessionFormModal';
import { StartupLoadingPage } from './components/StartupLoadingPage';
import { SubjectManagerModal } from './components/SubjectManagerModal';
import { ZenFocusModal } from './components/ZenFocusModal';
import { useAmbientSound } from './hooks/useAmbientSound';
import { useFocusTimer } from './hooks/useFocusTimer';
import { useLofiBeats } from './hooks/useLofiBeats';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useTheme } from './hooks/useTheme';
import {
  AIAssistantView,
  type AIAssistantInitialContext,
} from './pages/AIAssistantView';
import { AnalyticsView } from './pages/AnalyticsView';
import { DashboardView } from './pages/DashboardView';
import { ExamPrepView } from './pages/ExamPrepView';
import { FlashcardsView } from './pages/FlashcardsView';
import { GoalsView } from './pages/GoalsView';
import { NotesView } from './pages/NotesView';
import { OnlineResourcesView } from './pages/OnlineResourcesView';
import { PlannerView } from './pages/PlannerView';
import { ProgressHubView } from './pages/ProgressHubView';
import { QuizStudioView } from './pages/QuizStudioView';
import { SettingsView } from './pages/SettingsView';
import { SmartInsightsView } from './pages/SmartInsightsView';
import { StudySessionsView } from './pages/StudySessionsView';
import { SubjectsView } from './pages/SubjectsView';
import { TasksView } from './pages/TasksView';
import { TermsView } from './pages/TermsView';
import { PdfStudyView } from './pages/PdfStudyView';
import { exportReportCardPdf, type PdfReportCardOptions } from './utils/pdfReport';
import {
  AIChatThread,
  AcademicSubject,
  AcademicSubjectInput,
  AppConnectivityMode,
  ConfidenceLevel,
  DEFAULT_ACTIVE_SUBJECTS,
  ExamCountdown,
  FlashcardDeck,
  FlashcardDeckInput,
  FlashcardInput,
  FlashcardItem,
  FlashcardRating,
  HolidayEntry,
  LinkedPlannerTimerTarget,
  NavSection,
  PlannedStudyBlock,
  QuizAttemptRecord,
  QuizQuestion,
  QuizQuestionInput,
  SharedDeckRecord,
  StorageDiagnostics,
  StorageEngineType,
  StreakMilestone,
  StudyMilestone,
  StudyNote,
  StudyNoteInput,
  StudySession,
  StudySessionInput,
  StudySettings,
  StudyTask,
  StudyTaskInput,
  SubjectColorKey,
  SubjectIconKey,
  SubjectPomodoroPreset,
  SyllabusChapter,
  SyllabusChapterInput,
  TaskRecurrence,
  ThemeMode,
  ToastMessage,
  WeekdayNumber,
} from './types/study';
import { computeAnalytics } from './utils/analytics';
import { buildBoxDetailContent } from './utils/boxDetails';
import {
  daysBetweenLocalDates,
  getLocalDateString,
  shiftLocalDate,
} from './utils/dateUtils';
import {
  deleteChapter,
  deleteFlashcard,
  deleteFlashcardDeck,
  deleteStudyBlob,
  deleteStudyNote,
  deleteSubject,
  getStorageDiagnostics,
  initializeAndMigrateWorkspace,
  listChapters,
  listFlashcardDecks,
  listFlashcards,
  listStudyNotes,
  listSubjects,
  replaceChaptersInIdb,
  replaceFlashcardDecksInIdb,
  replaceFlashcardsInIdb,
  replaceStudyNotesInIdb,
  replaceSubjectsInIdb,
  requestPersistentStorage,
  saveChapter,
  saveChaptersBulk,
  saveCollectionToIdb,
  saveFlashcard,
  saveFlashcardDeck,
  saveFlashcardDecksBulk,
  saveFlashcardsBulk,
  saveStudyBlob,
  saveStudyNote,
  saveStudyNotesBulk,
  saveSubject,
  saveSubjectsBulk,
} from './utils/indexedDb';
import { downloadIcsFile } from './utils/icsExport';
import { computeQuizAnalytics } from './utils/quizAnalytics';
import { exportWeeklyStudyReportPdf } from './utils/reportExport';
import {
  computeSmartNotifications,
  maybeSendDailyStudyReminder,
} from './utils/reminders';
import {
  applySm2Review,
  buildSampleFlashcards,
  computeFlashcardStats,
} from './utils/spacedRepetition';
import {
  fetchPublicHolidays,
  loadCachedHolidaysFromStorage,
  loadHolidayCountryFromStorage,
  saveHolidayCountryToStorage,
} from './utils/onlineServices';
import {
  ImportedBackupResult,
  buildSampleQuizQuestions,
  buildSampleSessions,
  clearLegacyCollectionsFromStorage,
  generateId,
  loadCelebratedMilestonesFromStorage,
  loadCelebratedStreakMilestonesFromStorage,
  loadExamsFromStorage,
  loadPlannerBlocksFromStorage,
  loadQuizAttemptsFromStorage,
  loadQuizQuestionsFromStorage,
  loadSessionsFromStorage,
  loadSettingsFromStorage,
  loadTasksFromStorage,
  loadTermsAcceptedFromStorage,
  saveCelebratedMilestonesToStorage,
  saveCelebratedStreakMilestonesToStorage,
  saveExamsToStorage,
  savePlannerBlocksToStorage,
  saveQuizAttemptsToStorage,
  saveQuizQuestionsToStorage,
  saveSessionsToStorage,
  saveSettingsToStorage,
  saveTasksToStorage,
  saveTermsAcceptedToStorage,
  sortPlannerBlocks,
  sortSessionsNewestFirst,
} from './utils/storage';

import {
  FALLBACK_AI_CHATS_KEY,
  FALLBACK_CARDS_KEY,
  FALLBACK_CHAPTERS_KEY,
  FALLBACK_DECKS_KEY,
  FALLBACK_NOTES_KEY,
  FALLBACK_SUBJECTS_KEY,
  readCloudOfflineSnapshot,
  readFallbackJson,
  writeCloudOfflineSnapshot,
  writeFallbackJson,
} from './utils/workspaceCache';

export function App() {
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState<boolean>(() =>
    loadTermsAcceptedFromStorage()
  );
  const [activeSection, setActiveSection] = useState<NavSection>('ai-assistant');
  const [sessions, setSessions] = useState<StudySession[]>(() =>
    loadSessionsFromStorage()
  );
  const [settings, setSettings] = useState<StudySettings>(() =>
    loadSettingsFromStorage()
  );
  const [exams, setExams] = useState<ExamCountdown[]>(() =>
    loadExamsFromStorage()
  );
  const [tasks, setTasks] = useState<StudyTask[]>(() => loadTasksFromStorage());
  const [plannerBlocks, setPlannerBlocks] = useState<PlannedStudyBlock[]>(() =>
    loadPlannerBlocksFromStorage()
  );
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>(() =>
    loadQuizQuestionsFromStorage()
  );
  const [quizAttempts, setQuizAttempts] = useState<QuizAttemptRecord[]>(() =>
    loadQuizAttemptsFromStorage()
  );
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [subjects, setSubjects] = useState<AcademicSubject[]>([]);
  const [chapters, setChapters] = useState<SyllabusChapter[]>([]);
  const [aiChats, setAiChats] = useState<AIChatThread[]>(() =>
    readFallbackJson<AIChatThread>(FALLBACK_AI_CHATS_KEY)
  );
  const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
  const [mockExamState, setMockExamState] = useState<{
    open: boolean;
    exam?: ExamCountdown | null;
    linkedChapters?: string[];
  }>({ open: false });
  const [zenFocusOpen, setZenFocusOpen] = useState<boolean>(false);
  const [pendingNoteSelectId, setPendingNoteSelectId] = useState<string | null>(
    null
  );
  const [idbReady, setIdbReady] = useState<boolean>(false);
  const [minSplashDone, setMinSplashDone] = useState<boolean>(false);
  const [startupDone, setStartupDone] = useState<boolean>(false);
  const [splashSafetyReady, setSplashSafetyReady] = useState<boolean>(false);

  useEffect(() => {
    const splashTimer = window.setTimeout(() => setMinSplashDone(true), 950);
    const safetyTimer = window.setTimeout(() => setSplashSafetyReady(true), 2800);
    return () => {
      window.clearTimeout(splashTimer);
      window.clearTimeout(safetyTimer);
    };
  }, []);

  const handleFinishStartup = useCallback(() => {
    setStartupDone(true);
  }, []);

  const storageEngineRef = useRef<StorageEngineType>('indexeddb');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [cloudSyncStatus, setCloudSyncStatus] =
    useState<CloudSyncStatus>('guest');
  const [cloudHydrated, setCloudHydrated] = useState<boolean>(false);
  const [aiInitialContext, setAiInitialContext] =
    useState<AIAssistantInitialContext | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [guestLocalCount, setGuestLocalCount] = useState<number>(0);
  const activeCloudUidRef = useRef<string | null>(null);
  const cloudHydratedRef = useRef<boolean>(false);
  const cloudSettingsExistRef = useRef<boolean>(false);
  const cloudSettingsDigestRef = useRef<string | null>(null);
  const cloudDigestsRef = useRef<CloudDigestMap>(createEmptyDigestMap());
  const syncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef<boolean>(false);
  const isGuestLocal = useCallback(() => !activeCloudUidRef.current, []);
  const [storageDiagnostics, setStorageDiagnostics] =
    useState<StorageDiagnostics>({
      engine: 'indexeddb',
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
    });

  const isOnline = useOnlineStatus();
  const preferredMode: AppConnectivityMode = settings.preferredMode ?? 'online';
  const effectiveIsOnline = isOnline && preferredMode === 'online';
  const [holidayCountry, setHolidayCountry] = useState<string>(() =>
    loadHolidayCountryFromStorage()
  );
  const [holidays, setHolidays] = useState<HolidayEntry[]>(() => {
    const code = loadHolidayCountryFromStorage();
    return loadCachedHolidaysFromStorage(code, new Date().getFullYear());
  });
  const [holidaysLoading, setHolidaysLoading] = useState<boolean>(false);

  // Theme resolution (dark | light | system)
  const { systemPrefersDark, isDark } = useTheme(settings.theme);

  // Sync accent color & compact density attributes onto <html>
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.dataset.accent = settings.accentColor ?? 'orange';
    document.documentElement.dataset.density = settings.compactMode
      ? 'compact'
      : 'comfortable';
  }, [settings.accentColor, settings.compactMode]);

  const smoothScrollNextRef = useRef<boolean>(false);

  const scrollToTop = useCallback(() => {
    if (typeof window === 'undefined') return;
    const useSmooth = smoothScrollNextRef.current;
    smoothScrollNextRef.current = false;
    if (useSmooth) {
      window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      const mainEl = document.querySelector('main');
      if (mainEl && typeof mainEl.scrollTo === 'function') {
        mainEl.scrollTo({ top: 0, left: 0, behavior: 'smooth' });
      }
      return;
    }
    const reset = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const mainEl = document.querySelector('main');
      if (mainEl) {
        mainEl.scrollTop = 0;
      }
    };
    reset();
    window.requestAnimationFrame(reset);
    window.setTimeout(reset, 60);
  }, []);

  const handleGoHome = useCallback(() => {
    smoothScrollNextRef.current = true;
    setZenFocusOpen(false);
    setCommandPaletteOpen(false);
    if (activeSection === 'dashboard') {
      scrollToTop();
    } else {
      setActiveSection('dashboard');
    }
  }, [activeSection, scrollToTop]);

  useEffect(() => {
    scrollToTop();
  }, [activeSection, hasAcceptedTerms, scrollToTop]);

  // Shared Multi-Subject Filter Bar state synchronized across Sessions and Analytics views
  const [multiSubjectFilters, setMultiSubjectFilters] = useState<string[]>([]);

  const handleToggleMultiSubjectFilter = useCallback((subject: string) => {
    const trimmed = subject.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    setMultiSubjectFilters((prev) => {
      const exists = prev.some((item) => item.trim().toLowerCase() === lower);
      if (exists) {
        return prev.filter((item) => item.trim().toLowerCase() !== lower);
      }
      return [...prev, trimmed];
    });
  }, []);

  const handleClearMultiSubjectFilters = useCallback(() => {
    setMultiSubjectFilters([]);
  }, []);

  // Modal & Dialog State
  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [subjectManagerOpen, setSubjectManagerOpen] = useState(false);
  const [goalTargetsModalOpen, setGoalTargetsModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<StudySession | null>(
    null
  );
  const [presetDate, setPresetDate] = useState<string | undefined>(undefined);
  const [presetSubject, setPresetSubject] = useState<string | undefined>(
    undefined
  );
  const [presetMinutes, setPresetMinutes] = useState<number | undefined>(
    undefined
  );
  const [presetTopic, setPresetTopic] = useState<string | undefined>(undefined);
  const [presetConfidence, setPresetConfidence] = useState<
    ConfidenceLevel | undefined
  >(undefined);
  const [presetReflectionNote, setPresetReflectionNote] = useState<
    string | undefined
  >(undefined);
  const [pendingLinkedBlock, setPendingLinkedBlock] =
    useState<LinkedPlannerTimerTarget | null>(null);

  const [sessionToDelete, setSessionToDelete] = useState<StudySession | null>(
    null
  );
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);
  const [activeBoxDetailId, setActiveBoxDetailId] = useState<string | null>(
    null
  );

  // Toast Notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback(
    (
      type: ToastMessage['type'],
      message: string,
      undoAction?: { label?: string; onUndo: () => void }
    ) => {
      const id = generateId('toast');
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          type,
          message,
          ...(undoAction
            ? {
                undoLabel: undoAction.label || 'Undo',
                onUndo: undoAction.onUndo,
              }
            : {}),
        },
      ]);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        undoAction ? 6500 : 4000
      );
    },
    []
  );

  // Persistent Global Focus Timer & Ambient Sound Hooks
  const {
    focusTimer,
    pendingFocusLog,
    setPendingFocusLog,
    switchTimerMode: handleSwitchTimerMode,
    updateTimerDuration: handleUpdateTimerDuration,
    changeTimerSubject: handleChangeTimerSubject,
    toggleTimerRunning: handleToggleTimerRunning,
    startTimerForBlock: handleStartTimerForBlock,
    resetTimer: handleResetTimer,
    requestSaveElapsedFocus: handleRequestSaveElapsedFocus,
    toggleAutoCycleBreaks: handleToggleAutoCycleBreaks,
  } = useFocusTimer({
    onNotify: addToast,
    timerChimeEnabled: settings.timerChimeEnabled !== false,
  });

  const shortcutActionsRef = useRef({
    toggleTimer: () => {},
    toggleLofi: () => {},
    toggleZen: () => {},
    openNewSession: () => {},
  });

  // Global keyboard shortcuts: Cmd/Ctrl+K Palette, Alt+P Timer, Alt+M Beats, Alt+Z Zen, Alt+N Log Session
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'p') {
          e.preventDefault();
          shortcutActionsRef.current.toggleTimer();
        } else if (key === 'm') {
          e.preventDefault();
          shortcutActionsRef.current.toggleLofi();
        } else if (key === 'z') {
          e.preventDefault();
          shortcutActionsRef.current.toggleZen();
        } else if (key === 'n') {
          e.preventDefault();
          shortcutActionsRef.current.openNewSession();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const {
    ambientSound,
    mixerMode,
    channelVolumes,
    selectAmbientSound: handleSelectAmbientSound,
    toggleAmbientSound: handleToggleAmbientSound,
    changeAmbientVolume: handleChangeAmbientVolume,
    setChannelVolume: handleSetChannelVolume,
    applyMixPreset: handleApplyMixPreset,
  } = useAmbientSound();

  const {
    lofiBeats,
    startPlayback: handleStartLofiBeats,
    pausePlayback: handlePauseLofiBeats,
    togglePlay: handleToggleLofiBeats,
    selectTrack: handleSelectLofiTrack,
    nextTrack: handleNextLofiTrack,
    prevTrack: handlePrevLofiTrack,
    setVolume: handleChangeLofiVolume,
    toggleMute: handleToggleLofiMute,
    toggleSyncWithTimer: handleToggleLofiSyncWithTimer,
  } = useLofiBeats();

  const prevFocusTimerSyncRef = useRef({
    isRunning: focusTimer.isRunning,
    mode: focusTimer.mode,
    syncWithTimer: lofiBeats.syncWithTimer,
  });

  useEffect(() => {
    const prev = prevFocusTimerSyncRef.current;
    const isFocusActive = focusTimer.isRunning && focusTimer.mode === 'focus';
    const wasFocusActive = prev.isRunning && prev.mode === 'focus';

    if (lofiBeats.syncWithTimer) {
      if (!prev.syncWithTimer && isFocusActive) {
        void handleStartLofiBeats();
      } else if (isFocusActive && !wasFocusActive) {
        void handleStartLofiBeats();
      } else if (!isFocusActive && wasFocusActive) {
        handlePauseLofiBeats();
      }
    }

    prevFocusTimerSyncRef.current = {
      isRunning: focusTimer.isRunning,
      mode: focusTimer.mode,
      syncWithTimer: lofiBeats.syncWithTimer,
    };
  }, [
    focusTimer.isRunning,
    focusTimer.mode,
    lofiBeats.syncWithTimer,
    handleStartLofiBeats,
    handlePauseLofiBeats,
  ]);

  const refreshStorageDiagnostics = useCallback(async () => {
    const next = await getStorageDiagnostics(storageEngineRef.current);
    setStorageDiagnostics(next);
  }, []);

  const handleRequestPersistentStorage = useCallback(async () => {
    const granted = await requestPersistentStorage();
    await refreshStorageDiagnostics();
    if (granted) {
      addToast(
        'success',
        'Browser storage is now pinned so study data, decks, and PDFs resist automatic cleanup.'
      );
    } else {
      addToast(
        'info',
        'Browser declined automatic storage pinning or your device already manages storage automatically.'
      );
    }
  }, [addToast, refreshStorageDiagnostics]);

  // Hydrate workspace collections from IndexedDB & run one-time LocalStorage migration
  useEffect(() => {
    let cancelled = false;
    void initializeAndMigrateWorkspace().then(async (result) => {
      if (cancelled) return;
      storageEngineRef.current = result.engine;
      if (result.engine === 'indexeddb') {
        setSessions(result.collections.sessions);
        setExams(result.collections.exams);
        setTasks(result.collections.tasks);
        setPlannerBlocks(result.collections.plannerBlocks);
        setQuizQuestions(result.collections.quizQuestions);
        setQuizAttempts(result.collections.quizAttempts);
        const [
          decksFromIdb,
          cardsFromIdb,
          notesFromIdb,
          subjectsFromIdb,
          chaptersFromIdb,
        ] = await Promise.all([
          listFlashcardDecks(),
          listFlashcards(),
          listStudyNotes().catch(() => []),
          listSubjects().catch(() => []),
          listChapters().catch(() => []),
        ]);
        if (cancelled) return;
        setFlashcardDecks(decksFromIdb);
        setFlashcards(cardsFromIdb);
        setNotes(notesFromIdb);
        setSubjects(subjectsFromIdb);
        setChapters(chaptersFromIdb);
      } else {
        setFlashcardDecks(readFallbackJson<FlashcardDeck>(FALLBACK_DECKS_KEY));
        setFlashcards(readFallbackJson<FlashcardItem>(FALLBACK_CARDS_KEY));
        setNotes(readFallbackJson<StudyNote>(FALLBACK_NOTES_KEY));
        setSubjects(readFallbackJson<AcademicSubject>(FALLBACK_SUBJECTS_KEY));
        setChapters(readFallbackJson<SyllabusChapter>(FALLBACK_CHAPTERS_KEY));
      }
      setStorageDiagnostics(result.diagnostics);
      setIdbReady(true);

      if (result.migratedNow && result.migratedRecordsCount > 0) {
        addToast(
          'success',
          `Upgraded storage: migrated ${result.migratedRecordsCount} study ${
            result.migratedRecordsCount === 1 ? 'record' : 'records'
          } to IndexedDB.`
        );
      }
    });

    return () => {
      cancelled = true;
    };
  }, [addToast]);

  // Refresh IndexedDB storage usage diagnostics whenever Settings is opened
  useEffect(() => {
    if (idbReady && activeSection === 'settings') {
      void refreshStorageDiagnostics();
    }
  }, [idbReady, activeSection, refreshStorageDiagnostics]);

  // Read local Guest workspace snapshot from IndexedDB / LocalStorage
  const readLocalGuestSnapshot = useCallback(async (): Promise<
    Omit<CloudWorkspaceSnapshot, 'hasSettings'>
  > => {
    if (storageEngineRef.current === 'indexeddb') {
      const [
        idbResult,
        decksFromIdb,
        cardsFromIdb,
        notesFromIdb,
        subjectsFromIdb,
        chaptersFromIdb,
      ] = await Promise.all([
        initializeAndMigrateWorkspace(),
        listFlashcardDecks().catch(() => []),
        listFlashcards().catch(() => []),
        listStudyNotes().catch(() => []),
        listSubjects().catch(() => []),
        listChapters().catch(() => []),
      ]);
      return {
        settings: loadSettingsFromStorage(),
        sessions: idbResult.collections.sessions,
        exams: idbResult.collections.exams,
        tasks: idbResult.collections.tasks,
        plannerBlocks: idbResult.collections.plannerBlocks,
        quizQuestions: idbResult.collections.quizQuestions,
        quizAttempts: idbResult.collections.quizAttempts,
        flashcardDecks: decksFromIdb,
        flashcards: cardsFromIdb,
        notes: notesFromIdb,
        subjects: subjectsFromIdb,
        chapters: chaptersFromIdb,
        aiChats: readFallbackJson<AIChatThread>(FALLBACK_AI_CHATS_KEY),
      };
    }
    return {
      settings: loadSettingsFromStorage(),
      sessions: loadSessionsFromStorage(),
      exams: loadExamsFromStorage(),
      tasks: loadTasksFromStorage(),
      plannerBlocks: loadPlannerBlocksFromStorage(),
      quizQuestions: loadQuizQuestionsFromStorage(),
      quizAttempts: loadQuizAttemptsFromStorage(),
      flashcardDecks: readFallbackJson<FlashcardDeck>(FALLBACK_DECKS_KEY),
      flashcards: readFallbackJson<FlashcardItem>(FALLBACK_CARDS_KEY),
      notes: readFallbackJson<StudyNote>(FALLBACK_NOTES_KEY),
      subjects: readFallbackJson<AcademicSubject>(FALLBACK_SUBJECTS_KEY),
      chapters: readFallbackJson<SyllabusChapter>(FALLBACK_CHAPTERS_KEY),
      aiChats: readFallbackJson<AIChatThread>(FALLBACK_AI_CHATS_KEY),
    };
  }, []);

  const applyWorkspaceSnapshot = useCallback(
    (snap: Omit<CloudWorkspaceSnapshot, 'hasSettings'>) => {
      setSettings(snap.settings);
      setSessions(snap.sessions);
      setExams(snap.exams);
      setTasks(snap.tasks);
      setPlannerBlocks(snap.plannerBlocks);
      setQuizQuestions(snap.quizQuestions);
      setQuizAttempts(snap.quizAttempts);
      setFlashcardDecks(snap.flashcardDecks);
      setFlashcards(snap.flashcards);
      setNotes(snap.notes);
      setSubjects(snap.subjects);
      setChapters(snap.chapters);
      setAiChats(snap.aiChats ?? []);
    },
    []
  );

  // Latest state ref for clean diff-based cloud sync
  const latestWorkspaceRef = useRef<Omit<CloudWorkspaceSnapshot, 'hasSettings'>>({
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
  });
  useEffect(() => {
    latestWorkspaceRef.current = {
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
    };
  }, [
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
  ]);

  const flushCloudSync = useCallback(
    async (notifySuccess = false): Promise<boolean> => {
      const uid = activeCloudUidRef.current;
      if (!uid || !cloudHydratedRef.current) return false;
      if (!effectiveIsOnline) {
        setCloudSyncStatus('offline');
        return false;
      }
      if (syncInFlightRef.current) return false;
      syncInFlightRef.current = true;
      setCloudSyncStatus('syncing');
      try {
        const ws = latestWorkspaceRef.current;
        const nextSettingsDigest = buildDigestForSettings(ws.settings, uid);
        if (nextSettingsDigest !== cloudSettingsDigestRef.current) {
          cloudSettingsDigestRef.current = await saveUserSettingsToCloud(
            uid,
            ws.settings,
            cloudSettingsExistRef.current
          );
          cloudSettingsExistRef.current = true;
        }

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
          const items = ws[name] as Array<{ id: string }>;
          cloudDigestsRef.current[name] = await syncCollectionDiffToCloud(
            uid,
            name,
            items,
            cloudDigestsRef.current[name]
          );
        }
        setLastSyncedAt(new Date().toISOString());
        setCloudSyncStatus('synced');
        if (notifySuccess) {
          addToast('success', 'Your Google account data is synced.');
        }
        return true;
      } catch {
        setCloudSyncStatus('error');
        if (notifySuccess) {
          addToast(
            'error',
            'Could not sync to your Google account right now. Please try again.'
          );
        }
        return false;
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [effectiveIsOnline, addToast]
  );

  // Two-way cross-device sync: push local diffs first, then pull latest cloud snapshot
  const handleTwoWayCloudSync = useCallback(async () => {
    const uid = activeCloudUidRef.current;
    if (!uid || !cloudHydratedRef.current) return;
    if (!effectiveIsOnline) {
      setCloudSyncStatus('offline');
      addToast(
        'info',
        'Offline right now. Reconnect or switch to Online mode to sync across devices.'
      );
      return;
    }
    if (syncInFlightRef.current) return;
    const pushed = await flushCloudSync(false);
    if (!pushed) {
      addToast(
        'error',
        'Could not push your latest local changes before refreshing. Please try again.'
      );
      return;
    }
    setCloudSyncStatus('syncing');
    try {
      const { snapshot, digests, settingsDigest } =
        await loadUserCloudWorkspace(uid);
      if (activeCloudUidRef.current !== uid) return;
      cloudDigestsRef.current = digests;
      cloudSettingsExistRef.current = snapshot.hasSettings;
      cloudSettingsDigestRef.current = settingsDigest;
      if (snapshot.hasSettings) {
        applyWorkspaceSnapshot({
          settings: snapshot.settings,
          sessions: snapshot.sessions,
          exams: snapshot.exams,
          tasks: snapshot.tasks,
          plannerBlocks: snapshot.plannerBlocks,
          subjects: snapshot.subjects,
          chapters: snapshot.chapters,
          notes: snapshot.notes,
          flashcardDecks: snapshot.flashcardDecks,
          flashcards: snapshot.flashcards,
          quizQuestions: snapshot.quizQuestions,
          quizAttempts: snapshot.quizAttempts,
          aiChats: snapshot.aiChats,
        });
      }
      setLastSyncedAt(new Date().toISOString());
      setCloudSyncStatus('synced');
      addToast(
        'success',
        'Synced latest study data with your Google account.'
      );
    } catch {
      if (activeCloudUidRef.current === uid) {
        setCloudSyncStatus('error');
        addToast(
          'error',
          'Could not refresh from your Google account right now.'
        );
      }
    }
  }, [effectiveIsOnline, flushCloudSync, applyWorkspaceSnapshot, addToast]);

  // Sync Guest collections to IndexedDB (or LocalStorage fallback) ONLY when signed out
  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb('sessions', sortSessionsNewestFirst(sessions));
    } else {
      saveSessionsToStorage(sessions);
    }
  }, [idbReady, sessions, isGuestLocal]);

  useEffect(() => {
    if (!isGuestLocal()) return;
    saveSettingsToStorage(settings);
  }, [settings, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb(
        'exams',
        [...exams].sort((a, b) => a.date.localeCompare(b.date))
      );
    } else {
      saveExamsToStorage(exams);
    }
  }, [idbReady, exams, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb('tasks', tasks);
    } else {
      saveTasksToStorage(tasks);
    }
  }, [idbReady, tasks, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb('plannerBlocks', sortPlannerBlocks(plannerBlocks));
    } else {
      savePlannerBlocksToStorage(plannerBlocks);
    }
  }, [idbReady, plannerBlocks, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb('quizQuestions', quizQuestions);
    } else {
      saveQuizQuestionsToStorage(quizQuestions);
    }
  }, [idbReady, quizQuestions, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      const sorted = [...quizAttempts].sort((a, b) =>
        b.completedAt.localeCompare(a.completedAt)
      );
      void saveCollectionToIdb('quizAttempts', sorted);
    } else {
      saveQuizAttemptsToStorage(quizAttempts);
    }
  }, [idbReady, quizAttempts, isGuestLocal]);

  useEffect(() => {
    if (!idbReady || !isGuestLocal()) return;
    writeFallbackJson(FALLBACK_AI_CHATS_KEY, aiChats);
  }, [idbReady, aiChats, isGuestLocal]);

  const effectiveIsOnlineRef = useRef<boolean>(effectiveIsOnline);
  useEffect(() => {
    effectiveIsOnlineRef.current = effectiveIsOnline;
  }, [effectiveIsOnline]);

  // Listen to Google Sign-In state and hydrate per-account Firestore workspace
  const hydrateCloudForUser = useCallback(
    async (user: User) => {
      try {
        const guestSnap = await readLocalGuestSnapshot();
        const guestCount = countWorkspaceRecords(guestSnap);
        if (!effectiveIsOnlineRef.current) {
          const offlineCached = readCloudOfflineSnapshot(user.uid);
          if (offlineCached) {
            applyWorkspaceSnapshot(offlineCached);
          }
          setGuestLocalCount(guestCount);
          setCloudSyncStatus('offline');
          return;
        }
        await ensureUserProfile(user);
        const { snapshot, digests, settingsDigest } =
          await loadUserCloudWorkspace(user.uid);
        if (activeCloudUidRef.current !== user.uid) return;

        cloudDigestsRef.current = digests;
        cloudSettingsExistRef.current = snapshot.hasSettings;
        cloudSettingsDigestRef.current = settingsDigest;

        // Keep user's current theme on brand-new cloud accounts
        const nextSnapshot: Omit<CloudWorkspaceSnapshot, 'hasSettings'> =
          snapshot.hasSettings
            ? {
                settings: snapshot.settings,
                sessions: snapshot.sessions,
                exams: snapshot.exams,
                tasks: snapshot.tasks,
                plannerBlocks: snapshot.plannerBlocks,
                subjects: snapshot.subjects,
                chapters: snapshot.chapters,
                notes: snapshot.notes,
                flashcardDecks: snapshot.flashcardDecks,
                flashcards: snapshot.flashcards,
                quizQuestions: snapshot.quizQuestions,
                quizAttempts: snapshot.quizAttempts,
                aiChats: snapshot.aiChats,
              }
            : {
                ...snapshot,
                settings: {
                  ...snapshot.settings,
                  theme: guestSnap.settings.theme,
                },
              };

        applyWorkspaceSnapshot(nextSnapshot);
        writeCloudOfflineSnapshot(user.uid, nextSnapshot);
        cloudHydratedRef.current = true;
        setCloudHydrated(true);
        setLastSyncedAt(new Date().toISOString());
        setCloudSyncStatus('synced');

        // Compute how many local Guest records are not yet in this Google account
        const merged = mergeGuestIntoCloudSnapshot(snapshot, guestSnap);
        const addedCount =
          countWorkspaceRecords(merged) - countWorkspaceRecords(snapshot);
        setGuestLocalCount(guestCount > 0 && addedCount > 0 ? addedCount : 0);
      } catch {
        if (activeCloudUidRef.current === user.uid) {
          const offlineCached = readCloudOfflineSnapshot(user.uid);
          if (offlineCached) {
            applyWorkspaceSnapshot(offlineCached);
            setCloudSyncStatus('offline');
            return;
          }
          setCloudSyncStatus('error');
          addToast(
            'error',
            'Signed in, but could not load cloud data right now.'
          );
        }
      }
    },
    [readLocalGuestSnapshot, applyWorkspaceSnapshot, addToast]
  );

  useEffect(() => {
    if (!idbReady) return;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        const wasSignedIn = activeCloudUidRef.current !== null;
        activeCloudUidRef.current = null;
        cloudHydratedRef.current = false;
        setCloudHydrated(false);
        cloudSettingsExistRef.current = false;
        cloudSettingsDigestRef.current = null;
        cloudDigestsRef.current = createEmptyDigestMap();
        setAuthUser(null);
        setCloudSyncStatus('guest');
        setGuestLocalCount(0);
        setLastSyncedAt(null);
        if (wasSignedIn) {
          void readLocalGuestSnapshot().then((guestSnap) => {
            applyWorkspaceSnapshot(guestSnap);
          });
        }
        return;
      }

      // Immediately isolate local Guest writes while switching to this Google account
      activeCloudUidRef.current = user.uid;
      cloudHydratedRef.current = false;
      setCloudHydrated(false);
      setAuthUser(user);
      setCloudSyncStatus(effectiveIsOnlineRef.current ? 'loading' : 'offline');
      void hydrateCloudForUser(user);
    });
    return () => unsubscribe();
  }, [idbReady, readLocalGuestSnapshot, applyWorkspaceSnapshot, hydrateCloudForUser]);

  // If the user signed in while offline, hydrate once connectivity returns
  useEffect(() => {
    if (authUser && effectiveIsOnline && !cloudHydratedRef.current) {
      setCloudSyncStatus('loading');
      void hydrateCloudForUser(authUser);
    }
  }, [authUser, effectiveIsOnline, hydrateCloudForUser]);

  // Live real-time Firestore listener for instant multi-device updates
  useEffect(() => {
    if (!authUser || !effectiveIsOnline || !cloudHydrated) return;
    const uid = authUser.uid;
    const unsubscribeLive = subscribeToUserCloudWorkspace(uid, {
      getSettingsDigest: () => cloudSettingsDigestRef.current,
      getCollectionDigests: (name) => cloudDigestsRef.current[name],
      onRemoteSettings: (nextSettings, digest) => {
        if (activeCloudUidRef.current !== uid) return;
        cloudSettingsExistRef.current = true;
        cloudSettingsDigestRef.current = digest;
        setSettings(nextSettings);
        setLastSyncedAt(new Date().toISOString());
        setCloudSyncStatus('synced');
      },
      onRemoteCollection: (name, items, nextDigests) => {
        if (activeCloudUidRef.current !== uid) return;
        cloudDigestsRef.current[name] = nextDigests;
        switch (name) {
          case 'sessions':
            setSessions(items as StudySession[]);
            break;
          case 'exams':
            setExams(items as ExamCountdown[]);
            break;
          case 'tasks':
            setTasks(items as StudyTask[]);
            break;
          case 'plannerBlocks':
            setPlannerBlocks(items as PlannedStudyBlock[]);
            break;
          case 'subjects':
            setSubjects(items as AcademicSubject[]);
            break;
          case 'chapters':
            setChapters(items as SyllabusChapter[]);
            break;
          case 'notes':
            setNotes(items as StudyNote[]);
            break;
          case 'flashcardDecks':
            setFlashcardDecks(items as FlashcardDeck[]);
            break;
          case 'flashcards':
            setFlashcards(items as FlashcardItem[]);
            break;
          case 'quizQuestions':
            setQuizQuestions(items as QuizQuestion[]);
            break;
          case 'quizAttempts':
            setQuizAttempts(items as QuizAttemptRecord[]);
            break;
          case 'aiChats':
            setAiChats(items as AIChatThread[]);
            break;
        }
        setLastSyncedAt(new Date().toISOString());
        setCloudSyncStatus('synced');
      },
      onError: () => {
        if (activeCloudUidRef.current === uid) {
          setCloudSyncStatus('error');
        }
      },
    });
    return () => unsubscribeLive();
  }, [authUser, effectiveIsOnline, cloudHydrated]);

  // Keep per-UID local offline snapshot updated whenever signed-in user updates data
  useEffect(() => {
    const uid = activeCloudUidRef.current;
    if (!authUser || !uid || !cloudHydratedRef.current) return;
    writeCloudOfflineSnapshot(uid, {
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
    });
  }, [
    authUser,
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
  ]);

  // Debounced auto-sync to Firestore whenever signed-in user updates data
  useEffect(() => {
    if (!authUser || !cloudHydratedRef.current) return;
    if (!effectiveIsOnline) {
      setCloudSyncStatus('offline');
      return;
    }
    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      void flushCloudSync(false);
    }, 550);
    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [
    authUser,
    effectiveIsOnline,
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
    flushCloudSync,
  ]);

  const handleSignInGoogle = useCallback(async () => {
    setAuthBusy(true);
    try {
      const user = await signInWithGoogle();
      addToast(
        'success',
        `Signed in as ${user.displayName || user.email || 'Google Account'}.`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        addToast(
          'error',
          'Could not complete Google Sign-In. Please allow popups and try again.'
        );
      }
    } finally {
      setAuthBusy(false);
    }
  }, [addToast]);

  const handleSignOut = useCallback(async () => {
    setAuthBusy(true);
    try {
      if (effectiveIsOnline && cloudHydratedRef.current) {
        await flushCloudSync(false);
      }
      await signOutAccount();
      addToast(
        'info',
        'Signed out. Switched back to your local Guest workspace.'
      );
    } catch {
      addToast('error', 'Could not sign out right now.');
    } finally {
      setAuthBusy(false);
    }
  }, [effectiveIsOnline, flushCloudSync, addToast]);

  const handleUploadGuestData = useCallback(async () => {
    if (!authUser || !cloudHydratedRef.current) return;
    try {
      const guestSnap = await readLocalGuestSnapshot();
      const merged = mergeGuestIntoCloudSnapshot(
        {
          hasSettings: cloudSettingsExistRef.current,
          ...latestWorkspaceRef.current,
        },
        guestSnap
      );
      applyWorkspaceSnapshot(merged);
      latestWorkspaceRef.current = {
        settings: merged.settings,
        sessions: merged.sessions,
        exams: merged.exams,
        tasks: merged.tasks,
        plannerBlocks: merged.plannerBlocks,
        subjects: merged.subjects,
        chapters: merged.chapters,
        notes: merged.notes,
        flashcardDecks: merged.flashcardDecks,
        flashcards: merged.flashcards,
        quizQuestions: merged.quizQuestions,
        quizAttempts: merged.quizAttempts,
        aiChats: merged.aiChats,
      };
      setGuestLocalCount(0);
      await flushCloudSync(false);
      addToast(
        'success',
        'Local Guest records copied into your Google account.'
      );
    } catch {
      addToast('error', 'Could not upload local Guest records right now.');
    }
  }, [authUser, readLocalGuestSnapshot, applyWorkspaceSnapshot, flushCloudSync, addToast]);

  const syncHolidaysForCountry = useCallback(
    async (code: string, notifyUser = false) => {
      if (!code) {
        setHolidays([]);
        return;
      }
      const year = new Date().getFullYear();
      const cached = loadCachedHolidaysFromStorage(code, year);
      if (cached.length > 0) {
        setHolidays(cached);
      }
      if (!effectiveIsOnline) {
        if (notifyUser) {
          addToast(
            'info',
            preferredMode === 'offline'
              ? 'Offline Mode active — switch to Online on the Homepage to sync holidays.'
              : 'Offline — reconnect to refresh live country holidays.'
          );
        }
        return;
      }
      setHolidaysLoading(true);
      try {
        const fresh = await fetchPublicHolidays(year, code);
        setHolidays(fresh);
        if (notifyUser) {
          addToast('success', `Synced ${fresh.length} holidays for ${code}.`);
        }
      } catch {
        if (notifyUser) {
          addToast('error', 'Could not fetch holidays right now.');
        }
      } finally {
        setHolidaysLoading(false);
      }
    },
    [effectiveIsOnline, preferredMode, addToast]
  );

  useEffect(() => {
    if (holidayCountry && effectiveIsOnline) {
      void syncHolidaysForCountry(holidayCountry, false);
    }
  }, [holidayCountry, effectiveIsOnline, syncHolidaysForCountry]);

  const analytics = useMemo(
    () =>
      computeAnalytics(
        sessions,
        settings.weeklyGoalHours,
        new Date(),
        settings.weeklyGoalCompletionTarget,
        settings.subjectSessionGoals,
        settings.dailyStreakGoalMinutes,
        settings.streakFreezeDates ?? []
      ),
    [
      sessions,
      settings.weeklyGoalHours,
      settings.weeklyGoalCompletionTarget,
      settings.subjectSessionGoals,
      settings.dailyStreakGoalMinutes,
      settings.streakFreezeDates,
    ]
  );

  const quizAnalytics = useMemo(
    () => computeQuizAnalytics(quizQuestions, quizAttempts),
    [quizQuestions, quizAttempts]
  );

  const flashcardStats = useMemo(
    () => computeFlashcardStats(flashcardDecks, flashcards),
    [flashcardDecks, flashcards]
  );

  const urgentTaskCount = useMemo(() => {
    const todayStr = getLocalDateString();
    return tasks.filter((t) => {
      if (t.completed || !t.dueDate) return false;
      const diff = daysBetweenLocalDates(todayStr, t.dueDate);
      return diff <= 2;
    }).length;
  }, [tasks]);

  const smartNotifications = useMemo(
    () =>
      computeSmartNotifications({
        flashcards,
        exams,
        tasks,
        plannerBlocks,
        studyStreakDays: analytics.studyStreakDays,
        studiedToday: analytics.studiedToday,
        inactiveSubjects: analytics.subjectStatsAllTime,
      }),
    [
      flashcards,
      exams,
      tasks,
      plannerBlocks,
      analytics.studyStreakDays,
      analytics.studiedToday,
      analytics.subjectStatsAllTime,
    ]
  );

  const existingSessionTopics = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      if (s.topic.trim()) set.add(s.topic.trim());
    }
    return Array.from(set);
  }, [sessions]);

  // Study Milestone Celebration State
  const [celebratedMilestone, setCelebratedMilestone] =
    useState<StudyMilestone | null>(null);
  const celebratedHoursRef = useRef<number[] | null>(null);

  // Daily Streak Milestone Celebration + Pulsing Glow + Confetti State
  const [celebratedStreakMilestone, setCelebratedStreakMilestone] =
    useState<StreakMilestone | null>(null);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const [streakPulseActive, setStreakPulseActive] = useState(false);
  const [goalRingPulseActive, setGoalRingPulseActive] = useState(false);
  const celebratedStreakDaysRef = useRef<number[] | null>(null);
  const prevStreakDaysRef = useRef<number | null>(null);
  const prevWeeklyMinutesRef = useRef<number | null>(null);
  const streakPulseTimerRef = useRef<number | null>(null);
  const goalRingPulseTimerRef = useRef<number | null>(null);

  const triggerStreakPulse = useCallback(() => {
    setStreakPulseActive(true);
    if (streakPulseTimerRef.current !== null) {
      window.clearTimeout(streakPulseTimerRef.current);
    }
    streakPulseTimerRef.current = window.setTimeout(() => {
      setStreakPulseActive(false);
      streakPulseTimerRef.current = null;
    }, 5000);
  }, []);

  const triggerGoalRingPulse = useCallback(() => {
    setGoalRingPulseActive(true);
    if (goalRingPulseTimerRef.current !== null) {
      window.clearTimeout(goalRingPulseTimerRef.current);
    }
    goalRingPulseTimerRef.current = window.setTimeout(() => {
      setGoalRingPulseActive(false);
      goalRingPulseTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (streakPulseTimerRef.current !== null) {
        window.clearTimeout(streakPulseTimerRef.current);
      }
      if (goalRingPulseTimerRef.current !== null) {
        window.clearTimeout(goalRingPulseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!idbReady) return;
    if (prevStreakDaysRef.current === null) {
      prevStreakDaysRef.current = analytics.studyStreakDays;
      return;
    }
    if (analytics.studyStreakDays > prevStreakDaysRef.current) {
      triggerStreakPulse();
    }
    prevStreakDaysRef.current = analytics.studyStreakDays;
  }, [idbReady, analytics.studyStreakDays, triggerStreakPulse]);

  useEffect(() => {
    if (!idbReady) return;
    if (prevWeeklyMinutesRef.current === null) {
      prevWeeklyMinutesRef.current = analytics.totalMinutesLast7Days;
      return;
    }
    if (analytics.totalMinutesLast7Days > prevWeeklyMinutesRef.current) {
      triggerGoalRingPulse();
    }
    prevWeeklyMinutesRef.current = analytics.totalMinutesLast7Days;
  }, [idbReady, analytics.totalMinutesLast7Days, triggerGoalRingPulse]);

  useEffect(() => {
    if (!idbReady) return;
    const unlockedMilestones = analytics.milestones.filter((m) => m.unlocked);
    const unlockedHours = unlockedMilestones.map((m) => m.hoursRequired);

    if (celebratedHoursRef.current === null) {
      const stored = loadCelebratedMilestonesFromStorage();
      if (stored === null) {
        celebratedHoursRef.current = unlockedHours;
        saveCelebratedMilestonesToStorage(unlockedHours);
        return;
      }
      celebratedHoursRef.current = stored;
    }

    const previous = celebratedHoursRef.current;
    const newlyUnlocked = unlockedMilestones.filter(
      (m) => !previous.includes(m.hoursRequired)
    );

    // Keep celebrated list aligned with currently unlocked hours (pruning if sessions were deleted)
    const nextStored = unlockedHours;
    celebratedHoursRef.current = nextStored;
    saveCelebratedMilestonesToStorage(nextStored);

    if (newlyUnlocked.length > 0) {
      const highestNew = newlyUnlocked[newlyUnlocked.length - 1];
      setCelebratedMilestone(highestNew);
      addToast(
        'success',
        `Milestone unlocked: ${highestNew.title} (${highestNew.hoursRequired} total study hours)!`
      );
    } else if (
      celebratedMilestone &&
      !unlockedHours.includes(celebratedMilestone.hoursRequired)
    ) {
      setCelebratedMilestone(null);
    }
  }, [idbReady, analytics.milestones, addToast, celebratedMilestone]);

  useEffect(() => {
    if (!idbReady) return;
    const unlockedStreak = analytics.streakMilestones.filter((m) => m.unlocked);
    const unlockedDays = unlockedStreak.map((m) => m.daysRequired);

    if (celebratedStreakDaysRef.current === null) {
      const stored = loadCelebratedStreakMilestonesFromStorage();
      if (stored === null) {
        celebratedStreakDaysRef.current = unlockedDays;
        saveCelebratedStreakMilestonesToStorage(unlockedDays);
        return;
      }
      celebratedStreakDaysRef.current = stored;
    }

    const previous = celebratedStreakDaysRef.current;
    const newlyUnlocked = unlockedStreak.filter(
      (m) => !previous.includes(m.daysRequired)
    );

    celebratedStreakDaysRef.current = unlockedDays;
    saveCelebratedStreakMilestonesToStorage(unlockedDays);

    if (newlyUnlocked.length > 0) {
      const highestNew = newlyUnlocked[newlyUnlocked.length - 1];
      setCelebratedStreakMilestone(highestNew);
      setConfettiTrigger((prev) => prev + 1);
      triggerStreakPulse();
      addToast(
        'success',
        `Streak milestone reached: ${highestNew.title} (${highestNew.daysRequired} consecutive days)!`
      );
    } else if (
      celebratedStreakMilestone &&
      !unlockedDays.includes(celebratedStreakMilestone.daysRequired)
    ) {
      setCelebratedStreakMilestone(null);
    }
  }, [
    idbReady,
    analytics.streakMilestones,
    addToast,
    celebratedStreakMilestone,
    triggerStreakPulse,
  ]);

  const handleCelebrateStreakMilestone = (milestone: StreakMilestone) => {
    setCelebratedStreakMilestone(milestone);
    setConfettiTrigger((prev) => prev + 1);
    triggerStreakPulse();
  };

  const hasSampleData = useMemo(
    () => sessions.some((s) => s.isSample),
    [sessions]
  );

  const existingSubjects = settings.selectedSubjects;

  // Helper to ensure any newly typed/configured subject is retained in selectedSubjects
  const ensureSubjectRegistered = useCallback((subjectName: string) => {
    const trimmed = subjectName.trim();
    if (!trimmed || trimmed.toLowerCase() === 'other') return;
    setSettings((prev) => {
      const exists = prev.selectedSubjects.some(
        (s) => s.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return prev;
      return {
        ...prev,
        selectedSubjects: [...prev.selectedSubjects, trimmed],
      };
    });
  }, []);

  // Subject Manager Handlers
  const handleAddSubjects = (
    subjectsToAdd: string[],
    customStyle?: { color: SubjectColorKey; icon: SubjectIconKey }
  ) => {
    const added: string[] = [];
    setSettings((prev) => {
      const seen = new Set(prev.selectedSubjects.map((s) => s.toLowerCase()));
      const nextList = [...prev.selectedSubjects];
      const nextPrefs = { ...prev.subjectPreferences };

      for (const rawName of subjectsToAdd) {
        const trimmed = rawName.trim();
        if (!trimmed || trimmed.toLowerCase() === 'other') continue;
        const lower = trimmed.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          nextList.push(trimmed);
          added.push(trimmed);
          if (customStyle) {
            nextPrefs[trimmed] = customStyle;
          }
        }
      }

      if (added.length === 0) return prev;
      return {
        ...prev,
        selectedSubjects: nextList,
        subjectPreferences: nextPrefs,
      };
    });

    if (subjectsToAdd.length === 1) {
      addToast('success', `Added "${subjectsToAdd[0].trim()}" to your subjects.`);
    } else if (subjectsToAdd.length > 1) {
      addToast('success', `Added ${subjectsToAdd.length} subjects to your list.`);
    }
  };

  const handleRemoveSubject = (subject: string) => {
    const targetLower = subject.trim().toLowerCase();
    setSettings((prev) => ({
      ...prev,
      selectedSubjects: prev.selectedSubjects.filter(
        (s) => s.toLowerCase() !== targetLower
      ),
    }));
    addToast('info', `Removed "${subject}" from your active subjects.`);
  };

  const handleRemoveSubjects = (subjects: string[]) => {
    const removeSet = new Set(subjects.map((s) => s.trim().toLowerCase()));
    setSettings((prev) => ({
      ...prev,
      selectedSubjects: prev.selectedSubjects.filter(
        (s) => !removeSet.has(s.toLowerCase())
      ),
    }));
    addToast(
      'info',
      `Removed ${subjects.length} ${subjects.length === 1 ? 'subject' : 'subjects'}.`
    );
  };

  const handleClearAllSubjects = () => {
    setSettings((prev) => ({
      ...prev,
      selectedSubjects: [],
    }));
    addToast('info', 'Cleared all active subjects.');
  };

  const handleResetDefaultSubjects = () => {
    setSettings((prev) => ({
      ...prev,
      selectedSubjects: [...DEFAULT_ACTIVE_SUBJECTS],
    }));
    addToast('success', 'Restored default subjects.');
  };

  const handleReorderSubjects = (reorderedSubjects: string[]) => {
    setSettings((prev) => {
      const seen = new Set<string>();
      const nextList: string[] = [];
      for (const rawName of reorderedSubjects) {
        const trimmed = rawName.trim();
        if (!trimmed || trimmed.toLowerCase() === 'other') continue;
        const lower = trimmed.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          nextList.push(trimmed);
        }
      }
      return {
        ...prev,
        selectedSubjects: nextList,
      };
    });
  };

  useEffect(() => {
    if (
      !focusTimer.isRunning &&
      existingSubjects.length > 0 &&
      !existingSubjects.some(
        (s) => s.toLowerCase() === focusTimer.subject.toLowerCase()
      )
    ) {
      handleChangeTimerSubject(existingSubjects[0]);
    }
  }, [
    existingSubjects,
    focusTimer.isRunning,
    focusTimer.subject,
    handleChangeTimerSubject,
  ]);

  // Theme Handlers
  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = isDark ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme: nextTheme }));
  };

  const handleSetTheme = (theme: ThemeMode) => {
    setSettings((prev) => ({ ...prev, theme }));
  };

  const handleChangePreferredMode = (mode: AppConnectivityMode) => {
    setSettings((prev) => ({ ...prev, preferredMode: mode }));
    if (mode === 'offline') {
      addToast(
        'info',
        'Switched to Offline Mode. All study records stay saved locally.'
      );
    } else if (!isOnline) {
      addToast(
        'info',
        'Online Mode selected — live research & sync will activate once your device reconnects.'
      );
    } else {
      addToast('success', 'Online Mode active — research and sync ready.');
    }
  };

  // Session Handlers
  const handleOpenNewSession = (
    subject?: string,
    minutes?: number,
    dateStr?: string,
    topic?: string,
    linkedBlock?: LinkedPlannerTimerTarget,
    extras?: { confidence?: ConfidenceLevel; reflectionNote?: string }
  ) => {
    setEditingSession(null);
    setPresetDate(dateStr);
    setPresetSubject(subject);
    setPresetMinutes(minutes);
    setPresetTopic(topic);
    setPresetConfidence(extras?.confidence);
    setPresetReflectionNote(extras?.reflectionNote);
    setPendingLinkedBlock(linkedBlock ?? null);
    setSessionModalOpen(true);
  };

  const handleOpenEditSession = (session: StudySession) => {
    setEditingSession(session);
    setPresetDate(undefined);
    setPresetSubject(undefined);
    setPresetMinutes(undefined);
    setPresetTopic(undefined);
    setPresetConfidence(undefined);
    setPresetReflectionNote(undefined);
    setPendingLinkedBlock(null);
    setSessionModalOpen(true);
  };

  const handleAddSession = (input: StudySessionInput) => {
    const nowIso = new Date().toISOString();
    const targetBlockId = pendingLinkedBlock?.blockId;
    const targetDate = pendingLinkedBlock?.dateStr || input.date;
    const sourceRefId =
      input.sourceRefId ??
      (targetBlockId ? `${targetBlockId}::${targetDate}` : undefined);
    const linkedBlock = targetBlockId
      ? plannerBlocks.find((b) => b.id === targetBlockId)
      : undefined;
    const source =
      input.source ?? (targetBlockId ? 'planner-block' : 'manual');
    const plannedMinutes = input.plannedMinutes ?? linkedBlock?.durationMinutes;

    ensureSubjectRegistered(input.subject);

    // Duplicate-session guard for linked planner blocks
    const existingDup = sourceRefId
      ? sessions.find((s) => s.sourceRefId === sourceRefId)
      : undefined;

    if (existingDup) {
      setSessions((prev) =>
        sortSessionsNewestFirst(
          prev.map((s) =>
            s.id === existingDup.id
              ? {
                  ...s,
                  date: input.date,
                  subject: input.subject,
                  topic: input.topic,
                  minutes: input.minutes,
                  confidence: input.confidence,
                  plannedMinutes: plannedMinutes ?? s.plannedMinutes,
                  chapterId: input.chapterId ?? s.chapterId,
                  updatedAt: nowIso,
                }
              : s
          )
        )
      );
    } else {
      const newRecord: StudySession = {
        id: generateId('session'),
        date: input.date,
        subject: input.subject,
        topic: input.topic,
        minutes: input.minutes,
        confidence: input.confidence,
        source,
        ...(sourceRefId ? { sourceRefId } : {}),
        ...(plannedMinutes !== undefined ? { plannedMinutes } : {}),
        ...(input.chapterId ? { chapterId: input.chapterId } : {}),
        ...(input.loggedAtHour !== undefined
          ? { loggedAtHour: input.loggedAtHour }
          : { loggedAtHour: new Date().getHours() }),
        ...(input.distractions?.length
          ? { distractions: input.distractions }
          : {}),
        ...(input.reflectionNote?.trim()
          ? { reflectionNote: input.reflectionNote.trim() }
          : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        isSample: false,
      };
      setSessions((prev) => sortSessionsNewestFirst([newRecord, ...prev]));
    }

    let autoCompletedBlock = false;
    if (pendingLinkedBlock) {
      setPlannerBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== pendingLinkedBlock.blockId) return b;
          if (b.completedDates.includes(targetDate)) return b;
          return {
            ...b,
            completedDates: [...b.completedDates, targetDate],
          };
        })
      );
      autoCompletedBlock = true;
    }

    setSessionModalOpen(false);
    setPresetDate(undefined);
    setPresetSubject(undefined);
    setPresetMinutes(undefined);
    setPresetTopic(undefined);
    setPresetConfidence(undefined);
    setPresetReflectionNote(undefined);
    setPendingLinkedBlock(null);
    addToast(
      existingDup ? 'info' : 'success',
      existingDup
        ? `Updated existing ${input.subject} block session (${input.minutes} min) — duplicate prevented.`
        : autoCompletedBlock
          ? `Saved ${input.subject} session (${input.minutes} min) and marked planned block complete.`
          : `Saved ${input.subject} session (${input.minutes} min).`
    );
  };

  const handleSaveSessionFromModal = (input: StudySessionInput) => {
    if (editingSession) {
      const nowIso = new Date().toISOString();
      ensureSubjectRegistered(input.subject);
      setSessions((prev) =>
        sortSessionsNewestFirst(
          prev.map((s) =>
            s.id === editingSession.id
              ? {
                  ...s,
                  date: input.date,
                  subject: input.subject,
                  topic: input.topic,
                  minutes: input.minutes,
                  confidence: input.confidence,
                  ...(input.loggedAtHour !== undefined
                    ? { loggedAtHour: input.loggedAtHour }
                    : {}),
                  distractions: input.distractions,
                  reflectionNote: input.reflectionNote,
                  updatedAt: nowIso,
                }
              : s
          )
        )
      );
      setSessionModalOpen(false);
      setEditingSession(null);
      addToast('success', `Updated ${input.subject} session.`);
    } else {
      handleAddSession(input);
    }
  };

  const handleConfirmDeleteSession = () => {
    if (!sessionToDelete) return;
    const target = sessionToDelete;
    setSessions((prev) => prev.filter((s) => s.id !== target.id));
    if (editingSession?.id === target.id) {
      setEditingSession(null);
      setSessionModalOpen(false);
    }
    setSessionToDelete(null);
    addToast('info', `Deleted ${target.subject} session.`, {
      label: 'Undo',
      onUndo: () => {
        setSessions((prev) =>
          prev.some((s) => s.id === target.id)
            ? prev
            : sortSessionsNewestFirst([target, ...prev])
        );
      },
    });
  };

  const handleConfirmClearAll = () => {
    setSessions([]);
    clearLegacyCollectionsFromStorage();
    if (isGuestLocal() && storageEngineRef.current === 'indexeddb') {
      void saveCollectionToIdb('sessions', []);
    }
    setEditingSession(null);
    setSessionToDelete(null);
    setSessionModalOpen(false);
    setClearAllConfirmOpen(false);
    addToast('info', 'All study records have been cleared.');
  };

  const handleUpdateGoal = (newGoalHours: number) => {
    setSettings((prev) => ({ ...prev, weeklyGoalHours: newGoalHours }));
    addToast('success', `Weekly goal updated to ${newGoalHours} hours.`);
  };

  const handleUpdateCompletionTarget = (newTargetPercent: number) => {
    setSettings((prev) => ({
      ...prev,
      weeklyGoalCompletionTarget: newTargetPercent,
    }));
    addToast(
      'success',
      `Weekly goal completion target updated to ${newTargetPercent}%.`
    );
  };

  const handleUpdateDailyStreakGoalMinutes = (minutes: number) => {
    setSettings((prev) => ({
      ...prev,
      dailyStreakGoalMinutes: minutes,
    }));
    addToast('success', `Daily consistency goal set to ${minutes} minutes.`);
  };

  const handleSetSubjectSessionGoal = (
    subject: string,
    targetSessions: number
  ) => {
    const cleanSubj = subject.trim();
    if (!cleanSubj) return;
    setSettings((prev) => {
      const nextGoals = { ...prev.subjectSessionGoals };
      // Replace any case-variant key cleanly
      for (const key of Object.keys(nextGoals)) {
        if (key.toLowerCase() === cleanSubj.toLowerCase() && key !== cleanSubj) {
          delete nextGoals[key];
        }
      }
      nextGoals[cleanSubj] = targetSessions;
      return {
        ...prev,
        subjectSessionGoals: nextGoals,
      };
    });
    addToast(
      'success',
      `Set ${cleanSubj} weekly target to ${targetSessions} ${
        targetSessions === 1 ? 'session' : 'sessions'
      }.`
    );
  };

  const handleRemoveSubjectSessionGoal = (subject: string) => {
    const targetLower = subject.trim().toLowerCase();
    setSettings((prev) => {
      const nextGoals = { ...prev.subjectSessionGoals };
      for (const key of Object.keys(nextGoals)) {
        if (key.toLowerCase() === targetLower) {
          delete nextGoals[key];
        }
      }
      return {
        ...prev,
        subjectSessionGoals: nextGoals,
      };
    });
    addToast('info', `Removed session goal for ${subject}.`);
  };

  const handleUpdateSubjectPreference = (
    subject: string,
    color: SubjectColorKey,
    icon: SubjectIconKey
  ) => {
    ensureSubjectRegistered(subject);
    setSettings((prev) => ({
      ...prev,
      subjectPreferences: {
        ...prev.subjectPreferences,
        [subject]: { color, icon },
      },
    }));
  };

  const handleResetSubjectPreferences = () => {
    setSettings((prev) => ({
      ...prev,
      subjectPreferences: {},
    }));
    addToast('info', 'Subject badge colors and icons reset to defaults.');
  };

  const handleLoadSampleData = () => {
    const samples = buildSampleSessions();
    setSessions((prev) => {
      const existingIds = new Set(prev.map((s) => s.id));
      const newSamples = samples.filter((s) => !existingIds.has(s.id));
      if (newSamples.length === 0) {
        return prev;
      }
      return sortSessionsNewestFirst([...prev, ...newSamples]);
    });
    addToast('success', 'Sample study sessions loaded.');
  };

  const handleClearSampleData = () => {
    setSessions((prev) => prev.filter((s) => !s.isSample));
    addToast('info', 'Sample study sessions removed.');
  };

  const handleImportBackup = (
    result: ImportedBackupResult,
    mode: 'replace' | 'merge'
  ) => {
    let nextDecks = flashcardDecks;
    let nextCards = flashcards;
    let nextNotes = notes;
    let nextSubjects = subjects;
    let nextChapters = chapters;

    if (mode === 'replace') {
      setSessions(sortSessionsNewestFirst(result.sessions));
      setExams(result.exams ?? []);
      setTasks(result.tasks ?? []);
      setPlannerBlocks(sortPlannerBlocks(result.plannerBlocks ?? []));
      setQuizQuestions(result.quizQuestions ?? []);
      setQuizAttempts(result.quizAttempts ?? []);
      if (result.settings) {
        setSettings((prev) => ({
          ...prev,
          ...result.settings,
          subjectPreferences:
            result.settings?.subjectPreferences ?? prev.subjectPreferences,
        }));
      }
      if (result.holidayCountry) {
        setHolidayCountry(result.holidayCountry);
        saveHolidayCountryToStorage(result.holidayCountry);
      }
      nextDecks = result.flashcardDecks ?? [];
      nextCards = result.flashcards ?? [];
      nextNotes = result.notes ?? [];
      nextSubjects = result.subjects ?? [];
      nextChapters = result.chapters ?? [];
      setFlashcardDecks(nextDecks);
      setFlashcards(nextCards);
      setNotes(nextNotes);
      setSubjects(nextSubjects);
      setChapters(nextChapters);
      setAiChats(result.aiChats ?? []);

      addToast(
        'success',
        `Restored backup with ${result.sessions.length} ${
          result.sessions.length === 1 ? 'session' : 'sessions'
        }.`
      );
    } else {
      setSessions((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const existingRefs = new Set(
          prev
            .map((s) => s.sourceRefId)
            .filter((r): r is string => Boolean(r))
        );
        const additions = result.sessions.filter(
          (item) =>
            !existingIds.has(item.id) &&
            !(item.sourceRefId && existingRefs.has(item.sourceRefId))
        );
        return sortSessionsNewestFirst([...prev, ...additions]);
      });
      if (result.exams && result.exams.length > 0) {
        setExams((prev) => {
          const existingIds = new Set(prev.map((e) => e.id));
          const examAdds = result.exams!.filter((e) => !existingIds.has(e.id));
          return [...prev, ...examAdds].sort((a, b) =>
            a.date.localeCompare(b.date)
          );
        });
      }
      if (result.tasks && result.tasks.length > 0) {
        setTasks((prev) => {
          const existingIds = new Set(prev.map((t) => t.id));
          const taskAdds = result.tasks!.filter((t) => !existingIds.has(t.id));
          return [...prev, ...taskAdds];
        });
      }
      if (result.plannerBlocks && result.plannerBlocks.length > 0) {
        setPlannerBlocks((prev) => {
          const existingIds = new Set(prev.map((b) => b.id));
          const blockAdds = result.plannerBlocks!.filter(
            (b) => !existingIds.has(b.id)
          );
          return sortPlannerBlocks([...prev, ...blockAdds]);
        });
      }
      if (result.quizQuestions && result.quizQuestions.length > 0) {
        setQuizQuestions((prev) => {
          const existingIds = new Set(prev.map((q) => q.id));
          const qAdds = result.quizQuestions!.filter(
            (q) => !existingIds.has(q.id)
          );
          return [...prev, ...qAdds];
        });
      }
      if (result.quizAttempts && result.quizAttempts.length > 0) {
        setQuizAttempts((prev) => {
          const existingIds = new Set(prev.map((a) => a.id));
          const aAdds = result.quizAttempts!.filter(
            (a) => !existingIds.has(a.id)
          );
          return [...prev, ...aAdds].sort((a, b) =>
            b.completedAt.localeCompare(a.completedAt)
          );
        });
      }
      if (result.settings?.selectedSubjects?.length) {
        setSettings((prev) => {
          const seen = new Set(prev.selectedSubjects.map((s) => s.toLowerCase()));
          const mergedSubs = [...prev.selectedSubjects];
          for (const sub of result.settings!.selectedSubjects ?? []) {
            if (!seen.has(sub.toLowerCase())) {
              seen.add(sub.toLowerCase());
              mergedSubs.push(sub);
            }
          }
          return {
            ...prev,
            selectedSubjects: mergedSubs,
            subjectPreferences: {
              ...(result.settings?.subjectPreferences ?? {}),
              ...prev.subjectPreferences,
            },
          };
        });
      }

      if (result.flashcardDecks?.length) {
        const seen = new Set(flashcardDecks.map((d) => d.id));
        const additions = result.flashcardDecks.filter((d) => !seen.has(d.id));
        nextDecks = [...additions, ...flashcardDecks];
        setFlashcardDecks(nextDecks);
      }
      if (result.flashcards?.length) {
        const seen = new Set(flashcards.map((c) => c.id));
        const additions = result.flashcards.filter((c) => !seen.has(c.id));
        nextCards = [...additions, ...flashcards];
        setFlashcards(nextCards);
      }
      if (result.notes?.length) {
        const seen = new Set(notes.map((n) => n.id));
        const additions = result.notes.filter((n) => !seen.has(n.id));
        nextNotes = [...additions, ...notes];
        setNotes(nextNotes);
      }
      if (result.subjects?.length) {
        const seenIds = new Set(subjects.map((s) => s.id));
        const seenNames = new Set(subjects.map((s) => s.name.trim().toLowerCase()));
        const additions = result.subjects.filter(
          (s) => !seenIds.has(s.id) && !seenNames.has(s.name.trim().toLowerCase())
        );
        nextSubjects = [...subjects, ...additions].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
        setSubjects(nextSubjects);
      }
      if (result.chapters?.length) {
        const seen = new Set(chapters.map((c) => c.id));
        const additions = result.chapters.filter((c) => !seen.has(c.id));
        nextChapters = [...chapters, ...additions];
        setChapters(nextChapters);
      }
      if (result.aiChats?.length) {
        setAiChats((prev) => {
          const seen = new Set(prev.map((t) => t.id));
          const additions = result.aiChats!.filter((t) => !seen.has(t.id));
          return [...additions, ...prev];
        });
      }

      addToast(
        'success',
        `Merged backup cleanly (duplicate IDs skipped).`
      );
    }

    if (!isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      if (mode === 'replace') {
        void Promise.all([
          replaceFlashcardDecksInIdb(nextDecks),
          replaceFlashcardsInIdb(nextCards),
          replaceStudyNotesInIdb(nextNotes),
          replaceSubjectsInIdb(nextSubjects),
          replaceChaptersInIdb(nextChapters),
        ]).then(() => refreshStorageDiagnostics());
      } else {
        void Promise.all([
          result.flashcardDecks?.length
            ? saveFlashcardDecksBulk(nextDecks)
            : Promise.resolve(),
          result.flashcards?.length
            ? saveFlashcardsBulk(nextCards)
            : Promise.resolve(),
          result.notes?.length ? saveStudyNotesBulk(nextNotes) : Promise.resolve(),
          result.subjects?.length
            ? saveSubjectsBulk(nextSubjects)
            : Promise.resolve(),
          result.chapters?.length
            ? saveChaptersBulk(nextChapters)
            : Promise.resolve(),
        ]).then(() => refreshStorageDiagnostics());
      }
    } else {
      writeFallbackJson(FALLBACK_DECKS_KEY, nextDecks);
      writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
      writeFallbackJson(FALLBACK_NOTES_KEY, nextNotes);
      writeFallbackJson(FALLBACK_SUBJECTS_KEY, nextSubjects);
      writeFallbackJson(FALLBACK_CHAPTERS_KEY, nextChapters);
    }
  };



  // Study Checklist & Upgraded Academic Task Handlers
  const getNextDueDate = (
    baseDate: string | undefined,
    recurrence: TaskRecurrence
  ): string => {
    const start = baseDate || getLocalDateString();
    if (recurrence === 'daily') return shiftLocalDate(start, 1);
    if (recurrence === 'weekly') return shiftLocalDate(start, 7);
    if (recurrence === 'monthly') return shiftLocalDate(start, 30);
    return start;
  };

  const handleAddTask = (title: string, subject: string) => {
    const newTask: StudyTask = {
      id: generateId('task'),
      title,
      subject,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    setTasks((prev) => [newTask, ...prev]);
    addToast('success', 'Study task added to checklist.');
  };

  const handleCreateFullTask = (input: StudyTaskInput) => {
    if (input.subject.trim()) ensureSubjectRegistered(input.subject);
    const nowIso = new Date().toISOString();
    const newTask: StudyTask = {
      id: generateId('task'),
      title: input.title.trim(),
      subject: input.subject.trim(),
      completed: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      category: input.category,
      priority: input.priority,
      dueDate: input.dueDate,
      recurrence: input.recurrence,
      chapterId: input.chapterId,
      examId: input.examId,
      notes: input.notes,
      substeps: input.substeps,
    };
    setTasks((prev) => [newTask, ...prev]);
    addToast('success', `Added "${newTask.title}".`);
  };

  const handleUpdateFullTask = (id: string, input: StudyTaskInput) => {
    if (input.subject.trim()) ensureSubjectRegistered(input.subject);
    const nowIso = new Date().toISOString();
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              title: input.title.trim(),
              subject: input.subject.trim(),
              category: input.category,
              priority: input.priority,
              dueDate: input.dueDate,
              recurrence: input.recurrence,
              chapterId: input.chapterId,
              examId: input.examId,
              notes: input.notes,
              substeps: input.substeps ?? t.substeps,
              updatedAt: nowIso,
            }
          : t
      )
    );
    addToast('success', 'Task updated.');
  };

  const handleToggleTask = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const becomingComplete = target ? !target.completed : false;
    setTasks((prev) => {
      const updated = prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              updatedAt: new Date().toISOString(),
            }
          : t
      );
      if (
        becomingComplete &&
        target &&
        target.recurrence &&
        target.recurrence !== 'none'
      ) {
        const nextDue = getNextDueDate(target.dueDate, target.recurrence);
        const nowIso = new Date().toISOString();
        const nextTask: StudyTask = {
          ...target,
          id: generateId('task'),
          completed: false,
          dueDate: nextDue,
          createdAt: nowIso,
          updatedAt: nowIso,
          substeps: target.substeps?.map((st) => ({ ...st, completed: false })),
        };
        return [nextTask, ...updated];
      }
      return updated;
    });
    if (
      becomingComplete &&
      target &&
      target.recurrence &&
      target.recurrence !== 'none'
    ) {
      addToast(
        'info',
        `Scheduled next ${target.recurrence} occurrence of "${target.title}".`
      );
    }
  };

  const handleToggleTaskSubstep = (taskId: string, substepId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              substeps: (t.substeps ?? []).map((st) =>
                st.id === substepId ? { ...st, completed: !st.completed } : st
              ),
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const handleAddTaskSubstep = (taskId: string, title: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              substeps: [
                ...(t.substeps ?? []),
                { id: generateId('step'), title, completed: false },
              ],
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const handleDeleteTaskSubstep = (taskId: string, substepId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              substeps: (t.substeps ?? []).filter((st) => st.id !== substepId),
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const handleDeleteTask = (id: string) => {
    const deleted = tasks.find((t) => t.id === id);
    setTasks((prev) => prev.filter((t) => t.id !== id));
    if (deleted) {
      addToast('info', `Deleted task "${deleted.title}".`, {
        label: 'Undo',
        onUndo: () => {
          setTasks((prev) =>
            prev.some((t) => t.id === deleted.id) ? prev : [deleted, ...prev]
          );
        },
      });
    }
  };

  const handleClearCompletedTasks = () => {
    setTasks((prev) => prev.filter((t) => !t.completed));
    addToast('info', 'Completed checklist tasks cleared.');
  };

  const handleAddExam = (name: string, date: string, subject: string) => {
    const newExam: ExamCountdown = {
      id: generateId('exam'),
      name,
      date,
      subject,
      createdAt: new Date().toISOString(),
    };
    setExams((prev) =>
      [...prev, newExam].sort((a, b) => a.date.localeCompare(b.date))
    );
    addToast('success', `Added exam countdown for ${name}.`);
  };

  const handleUpdateExam = (
    id: string,
    name: string,
    date: string,
    subject: string
  ) => {
    setExams((prev) =>
      prev
        .map((e) => (e.id === id ? { ...e, name, date, subject } : e))
        .sort((a, b) => a.date.localeCompare(b.date))
    );
    addToast('success', `Updated exam countdown for ${name}.`);
  };

  const handleDeleteExam = (id: string) => {
    const deleted = exams.find((e) => e.id === id);
    setExams((prev) => prev.filter((e) => e.id !== id));
    if (deleted) {
      addToast('info', `Removed exam countdown "${deleted.name}".`, {
        label: 'Undo',
        onUndo: () => {
          setExams((prev) =>
            prev.some((e) => e.id === deleted.id)
              ? prev
              : [...prev, deleted].sort((a, b) => a.date.localeCompare(b.date))
          );
        },
      });
    } else {
      addToast('info', 'Exam countdown removed.');
    }
  };

  // Weekly Study Planner Handlers
  const handleAddPlannerBlock = (
    block: Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>
  ) => {
    const cleanSubj = block.subject.trim();
    if (cleanSubj) {
      ensureSubjectRegistered(cleanSubj);
    }
    const newBlock: PlannedStudyBlock = {
      id: generateId('plan'),
      dayOfWeek: block.dayOfWeek,
      startTime: block.startTime,
      durationMinutes: block.durationMinutes,
      subject: cleanSubj,
      topic: block.topic.trim(),
      completedDates: [],
      ...(block.priority ? { priority: block.priority } : {}),
      ...(block.blockType ? { blockType: block.blockType } : {}),
      createdAt: new Date().toISOString(),
    };
    setPlannerBlocks((prev) => sortPlannerBlocks([...prev, newBlock]));
    addToast('success', `Scheduled ${cleanSubj} (${block.durationMinutes}m).`);
  };

  const handleAddMultiplePlannerBlocks = (
    blocksToAdd: Array<Omit<PlannedStudyBlock, 'id' | 'completedDates' | 'createdAt'>>
  ) => {
    if (blocksToAdd.length === 0) return;
    const nowIso = new Date().toISOString();
    const created: PlannedStudyBlock[] = blocksToAdd.map((b, idx) => {
      const cleanSubj = b.subject.trim() || 'General Study';
      if (b.blockType !== 'break') ensureSubjectRegistered(cleanSubj);
      return {
        id: `${generateId('plan')}-${idx}`,
        dayOfWeek: b.dayOfWeek,
        startTime: b.startTime,
        durationMinutes: b.durationMinutes,
        subject: cleanSubj,
        topic: b.topic.trim(),
        completedDates: [],
        ...(b.priority ? { priority: b.priority } : {}),
        ...(b.blockType ? { blockType: b.blockType } : {}),
        createdAt: nowIso,
      };
    });
    setPlannerBlocks((prev) => sortPlannerBlocks([...prev, ...created]));
    addToast(
      'success',
      `Added ${created.length} study ${created.length === 1 ? 'block' : 'blocks'} to your planner.`
    );
  };

  const handleRescheduleMissedPlannerBlocks = () => {
    const todayDow = new Date().getDay() as WeekdayNumber;
    const tomorrowDow = ((todayDow + 1) % 7) as WeekdayNumber;
    const todayStr = getLocalDateString();
    const currentMonOffset = (todayDow + 6) % 7;

    let movedCount = 0;
    const updated = plannerBlocks.map((b) => {
      if (b.blockType === 'break') return b;
      const blockOffset = (b.dayOfWeek + 6) % 7;
      if (blockOffset >= currentMonOffset) return b;
      const dateStr = shiftLocalDate(todayStr, blockOffset - currentMonOffset);
      if (b.completedDates.includes(dateStr)) return b;
      movedCount += 1;
      return {
        ...b,
        dayOfWeek: tomorrowDow,
      };
    });

    if (movedCount === 0) {
      addToast('info', 'No missed study blocks found earlier this week.');
      return;
    }
    setPlannerBlocks(sortPlannerBlocks(updated));
    addToast(
      'success',
      `Moved ${movedCount} missed ${movedCount === 1 ? 'block' : 'blocks'} to tomorrow.`
    );
  };

  const handleUpdatePlannerBlock = (
    id: string,
    updates: Partial<
      Pick<
        PlannedStudyBlock,
        | 'dayOfWeek'
        | 'startTime'
        | 'durationMinutes'
        | 'subject'
        | 'topic'
        | 'priority'
        | 'blockType'
      >
    >
  ) => {
    if (updates.subject?.trim() && updates.blockType !== 'break') {
      ensureSubjectRegistered(updates.subject.trim());
    }
    setPlannerBlocks((prev) =>
      sortPlannerBlocks(
        prev.map((b) =>
          b.id === id
            ? {
                ...b,
                ...updates,
                subject: updates.subject ? updates.subject.trim() : b.subject,
                topic:
                  updates.topic !== undefined ? updates.topic.trim() : b.topic,
              }
            : b
        )
      )
    );
    addToast('success', 'Updated study block.');
  };

  const handleDeletePlannerBlock = (id: string) => {
    const deleted = plannerBlocks.find((b) => b.id === id);
    setPlannerBlocks((prev) => prev.filter((b) => b.id !== id));
    if (deleted) {
      addToast('info', `Removed ${deleted.subject} block.`, {
        label: 'Undo',
        onUndo: () => {
          setPlannerBlocks((prev) =>
            prev.some((b) => b.id === deleted.id)
              ? prev
              : sortPlannerBlocks([...prev, deleted])
          );
        },
      });
    } else {
      addToast('info', 'Removed study block from timetable.');
    }
  };

  const handleTogglePlannerBlockComplete = (id: string, dateStr: string) => {
    setPlannerBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        const exists = b.completedDates.includes(dateStr);
        return {
          ...b,
          completedDates: exists
            ? b.completedDates.filter((d) => d !== dateStr)
            : [...b.completedDates, dateStr],
        };
      })
    );
  };

  const handleAutoGeneratePlanner = () => {
    const prioritySubjects: string[] = [];
    const addPriority = (name?: string) => {
      const clean = name?.trim();
      if (
        clean &&
        !prioritySubjects.some((s) => s.toLowerCase() === clean.toLowerCase())
      ) {
        prioritySubjects.push(clean);
      }
    };

    for (const exam of exams) {
      if (exam.subject) addPriority(exam.subject);
    }
    if (analytics.weakestSubject) {
      addPriority(analytics.weakestSubject.subject);
    }
    const inactiveSubjects = analytics.subjectStatsAllTime
      .filter((st) => st.daysSinceLastStudied >= 3)
      .sort((a, b) => b.daysSinceLastStudied - a.daysSinceLastStudied);
    for (const inactive of inactiveSubjects) {
      addPriority(inactive.subject);
    }
    for (const subj of existingSubjects) {
      addPriority(subj);
    }
    if (prioritySubjects.length === 0) {
      addPriority('Mathematics');
      addPriority('Science');
    }

    const weekDaysMonToSun: WeekdayNumber[] = [1, 2, 3, 4, 5, 6, 0];
    const openDays = weekDaysMonToSun.filter(
      (dow) => plannerBlocks.filter((b) => b.dayOfWeek === dow).length < 2
    );

    if (openDays.length === 0) {
      addToast(
        'info',
        'Your weekly timetable already has multiple study blocks every day.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const additions: PlannedStudyBlock[] = [];
    const slotTimes = ['17:00', '19:00', '10:00'];

    openDays.forEach((dow, idx) => {
      const existingForDay = plannerBlocks.filter((b) => b.dayOfWeek === dow);
      const chosenSubject = prioritySubjects[idx % prioritySubjects.length];
      const usedTimes = new Set(existingForDay.map((b) => b.startTime));
      const startTime =
        slotTimes.find((t) => !usedTimes.has(t)) ??
        (dow === 0 || dow === 6 ? '10:30' : '18:00');
      const isPriority =
        analytics.weakestSubject?.subject === chosenSubject ||
        exams.some((e) => e.subject === chosenSubject);

      additions.push({
        id: generateId('plan'),
        dayOfWeek: dow,
        startTime,
        durationMinutes: isPriority ? 60 : 45,
        subject: chosenSubject,
        topic: isPriority ? 'Focused revision & practice' : 'Core review block',
        completedDates: [],
        createdAt: nowIso,
      });
    });

    setPlannerBlocks((prev) => sortPlannerBlocks([...prev, ...additions]));
    addToast(
      'success',
      `Added ${additions.length} smart study ${
        additions.length === 1 ? 'block' : 'blocks'
      } across your week.`
    );
  };

  // Quiz Studio & Active Recall Handlers
  const handleAddQuizQuestion = (input: QuizQuestionInput) => {
    ensureSubjectRegistered(input.subject);
    const newQ: QuizQuestion = {
      id: generateId('quizq'),
      subject: input.subject.trim(),
      topic: input.topic.trim() || 'General Concepts',
      format: input.format,
      prompt: input.prompt.trim(),
      options: input.options,
      correctOptionIndex: input.correctOptionIndex,
      expectedAnswer: input.expectedAnswer.trim(),
      explanation: input.explanation?.trim(),
      difficulty: input.difficulty,
      attemptsCount: 0,
      correctCount: 0,
      createdAt: new Date().toISOString(),
    };
    setQuizQuestions((prev) => [newQ, ...prev]);
    addToast('success', `Added ${input.subject} practice question.`);
  };

  const handleSaveGeneratedQuizQuestions = (inputs: QuizQuestionInput[]) => {
    if (inputs.length === 0) return;
    const nowIso = new Date().toISOString();
    const created: QuizQuestion[] = inputs.map((input, idx) => {
      ensureSubjectRegistered(input.subject);
      return {
        id: `${generateId('quizq')}-${idx}`,
        subject: input.subject.trim(),
        topic: input.topic.trim() || 'General Concepts',
        format: input.format,
        prompt: input.prompt.trim(),
        options: input.options,
        correctOptionIndex: input.correctOptionIndex,
        expectedAnswer: input.expectedAnswer.trim(),
        explanation: input.explanation?.trim(),
        difficulty: input.difficulty,
        attemptsCount: 0,
        correctCount: 0,
        createdAt: nowIso,
      };
    });
    setQuizQuestions((prev) => [...created, ...prev]);
    addToast(
      'success',
      `Saved ${created.length} AI question${created.length === 1 ? '' : 's'} to Quiz Studio.`
    );
  };

  const handleSaveGeneratedFlashcards = async (params: {
    deckId?: string;
    newDeckTitle?: string;
    subject: string;
    chapter: string;
    cards: Array<Omit<FlashcardInput, 'deckId'>>;
  }) => {
    if (params.cards.length === 0) return;
    let deckId = params.deckId;
    if (!deckId) {
      const createdDeck = handleAddFlashcardDeck({
        title: params.newDeckTitle?.trim() || `${params.subject} AI Deck`,
        subject: params.subject,
        chapter: params.chapter || 'General',
        description: 'Created with StudySprint AI Study Assistant.',
      });
      deckId = createdDeck.id;
    }
    const nowIso = new Date().toISOString();
    const todayStr = getLocalDateString();
    const createdCards: FlashcardItem[] = params.cards.map((card, idx) => ({
      id: `${generateId('card')}-${idx}`,
      deckId: deckId!,
      subject: card.subject.trim() || params.subject,
      chapter: card.chapter.trim() || params.chapter || 'General',
      front: card.front.trim(),
      back: card.back.trim(),
      hint: card.hint?.trim() || undefined,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: todayStr,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
    const nextCards = [...createdCards, ...flashcards];
    setFlashcards(nextCards);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        await Promise.all(createdCards.map((c) => saveFlashcard(c)));
        await refreshStorageDiagnostics();
      } else {
        writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
      }
    }
    addToast(
      'success',
      `Added ${createdCards.length} AI flashcard${createdCards.length === 1 ? '' : 's'} to your SM-2 queue.`
    );
  };

  const handleUpdateQuizQuestion = (id: string, input: QuizQuestionInput) => {
    ensureSubjectRegistered(input.subject);
    setQuizQuestions((prev) =>
      prev.map((q) =>
        q.id === id
          ? {
              ...q,
              subject: input.subject.trim(),
              topic: input.topic.trim() || 'General Concepts',
              format: input.format,
              prompt: input.prompt.trim(),
              options: input.options,
              correctOptionIndex: input.correctOptionIndex,
              expectedAnswer: input.expectedAnswer.trim(),
              explanation: input.explanation?.trim(),
              difficulty: input.difficulty,
            }
          : q
      )
    );
    addToast('success', 'Practice question updated.');
  };

  const handleDeleteQuizQuestion = (id: string) => {
    setQuizQuestions((prev) => prev.filter((q) => q.id !== id));
    addToast('info', 'Removed question from Quiz Studio bank.');
  };

  const handleCompleteQuizAttempt = (attempt: QuizAttemptRecord) => {
    const resultById = new Map(
      attempt.questionResults.map((r) => [r.questionId, r])
    );
    const nowIso = attempt.completedAt;

    setQuizQuestions((prev) =>
      prev.map((q) => {
        const res = resultById.get(q.id);
        if (!res) return q;
        return {
          ...q,
          attemptsCount: q.attemptsCount + 1,
          correctCount: q.correctCount + (res.isCorrect ? 1 : 0),
          lastResult: res.isCorrect ? 'correct' : 'incorrect',
          lastAttemptedAt: nowIso,
        };
      })
    );

    setQuizAttempts((prev) => [attempt, ...prev]);

    // Auto-log completed quiz practice into Study Sessions (with sourceRefId dedupe + Undo)
    let quizSubject =
      attempt.subjectFilter && attempt.subjectFilter !== 'ALL'
        ? attempt.subjectFilter
        : '';
    if (!quizSubject && attempt.questionResults.length > 0) {
      const counts: Record<string, number> = {};
      for (const r of attempt.questionResults) {
        if (r.subject) {
          counts[r.subject] = (counts[r.subject] || 0) + 1;
        }
      }
      const ranked = Object.entries(counts).sort((a, b) => b[1] - a[1]);
      if (ranked[0]) quizSubject = ranked[0][0];
    }
    if (!quizSubject) {
      quizSubject = existingSubjects[0] || 'General';
    }
    ensureSubjectRegistered(quizSubject);

    const quizMinutes = Math.max(
      attempt.totalQuestions >= 3 ? 2 : 1,
      Math.round((attempt.durationSeconds || 60) / 60)
    );
    const quizSourceRef = `quiz::${attempt.id}`;
    const quizSessionId = generateId('session');
    const quizConfidence: ConfidenceLevel =
      attempt.accuracyPercent >= 85
        ? 5
        : attempt.accuracyPercent >= 65
          ? 4
          : attempt.accuracyPercent >= 45
            ? 3
            : 2;

    setSessions((prev) => {
      if (prev.some((s) => s.sourceRefId === quizSourceRef)) return prev;
      const autoSession: StudySession = {
        id: quizSessionId,
        date: getLocalDateString(),
        subject: quizSubject,
        topic: `Quiz Practice (${attempt.correctCount}/${attempt.totalQuestions} · ${attempt.accuracyPercent}%)`,
        minutes: quizMinutes,
        confidence: quizConfidence,
        source: 'quiz',
        sourceRefId: quizSourceRef,
        loggedAtHour: new Date().getHours(),
        ...(attempt.weakTopics.length > 0
          ? {
              reflectionNote: `Weak topics flagged: ${attempt.weakTopics
                .slice(0, 3)
                .join(', ')}`,
            }
          : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        isSample: false,
      };
      return sortSessionsNewestFirst([autoSession, ...prev]);
    });

    addToast(
      attempt.accuracyPercent >= 75 ? 'success' : 'info',
      `Quiz complete: ${attempt.correctCount}/${attempt.totalQuestions} (${attempt.accuracyPercent}%) · Logged ${quizMinutes}m ${quizSubject}.${
        attempt.weakTopics.length > 0
          ? ` ${attempt.weakTopics.length} weak ${
              attempt.weakTopics.length === 1 ? 'topic' : 'topics'
            } flagged.`
          : ''
      }`,
      {
        label: 'Undo Log',
        onUndo: () => {
          setSessions((prev) => prev.filter((s) => s.id !== quizSessionId));
        },
      }
    );
  };

  const handleDeleteQuizAttempt = (id: string) => {
    setQuizAttempts((prev) => prev.filter((a) => a.id !== id));
    addToast('info', 'Removed quiz attempt from history.');
  };

  const handleLoadSampleQuizQuestions = () => {
    const samples = buildSampleQuizQuestions();
    setQuizQuestions((prev) => {
      const existingIds = new Set(prev.map((q) => q.id));
      const newSamples = samples.filter((s) => !existingIds.has(s.id));
      return newSamples.length > 0 ? [...prev, ...newSamples] : prev;
    });
    addToast('success', 'Loaded 12 starter practice questions.');
  };

  const handleClearSampleQuizQuestions = () => {
    setQuizQuestions((prev) => prev.filter((q) => !q.isSample));
    addToast('info', 'Starter sample questions removed.');
  };

  // Spaced Repetition Flashcards Handlers & Cross-Links
  const persistDecks = (nextDecks: FlashcardDeck[], changed?: FlashcardDeck) => {
    if (!isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      if (changed) {
        void saveFlashcardDeck(changed).then(() => refreshStorageDiagnostics());
      } else {
        void saveFlashcardDecksBulk(nextDecks).then(() =>
          refreshStorageDiagnostics()
        );
      }
    } else {
      writeFallbackJson(FALLBACK_DECKS_KEY, nextDecks);
    }
  };

  const persistCards = (nextCards: FlashcardItem[], changed?: FlashcardItem) => {
    if (!isGuestLocal()) return;
    if (storageEngineRef.current === 'indexeddb') {
      if (changed) {
        void saveFlashcard(changed).then(() => refreshStorageDiagnostics());
      } else {
        void saveFlashcardsBulk(nextCards).then(() =>
          refreshStorageDiagnostics()
        );
      }
    } else {
      writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
    }
  };

  const handleAddFlashcardDeck = (input: FlashcardDeckInput): FlashcardDeck => {
    ensureSubjectRegistered(input.subject);
    const nowIso = new Date().toISOString();
    const deck: FlashcardDeck = {
      id: generateId('deck'),
      title: input.title.trim(),
      subject: input.subject.trim(),
      chapter: input.chapter.trim() || 'Core Concepts',
      description: input.description?.trim() || undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = [deck, ...flashcardDecks];
    setFlashcardDecks(next);
    persistDecks(next, deck);
    addToast('success', `Created deck "${deck.title}".`);
    return deck;
  };

  const handleUpdateFlashcardDeck = (id: string, input: FlashcardDeckInput) => {
    ensureSubjectRegistered(input.subject);
    const nowIso = new Date().toISOString();
    let updatedDeck: FlashcardDeck | undefined;
    const next = flashcardDecks.map((d) => {
      if (d.id !== id) return d;
      updatedDeck = {
        ...d,
        title: input.title.trim(),
        subject: input.subject.trim(),
        chapter: input.chapter.trim() || 'Core Concepts',
        description: input.description?.trim() || undefined,
        updatedAt: nowIso,
      };
      return updatedDeck;
    });
    setFlashcardDecks(next);
    if (updatedDeck) {
      persistDecks(next, updatedDeck);
    }
    addToast('success', 'Flashcard deck updated.');
  };

  const handleDeleteFlashcardDeck = (id: string) => {
    const nextDecks = flashcardDecks.filter((d) => d.id !== id);
    const nextCards = flashcards.filter((c) => c.deckId !== id);
    setFlashcardDecks(nextDecks);
    setFlashcards(nextCards);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void deleteFlashcardDeck(id).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_DECKS_KEY, nextDecks);
        writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
      }
    }
    addToast('info', 'Deleted flashcard deck and its cards.');
  };

  const handleAddFlashcard = (input: FlashcardInput) => {
    const deck = flashcardDecks.find((d) => d.id === input.deckId);
    const subject = deck?.subject ?? input.subject;
    const chapter = deck?.chapter ?? input.chapter;
    ensureSubjectRegistered(subject);
    const nowIso = new Date().toISOString();
    const card: FlashcardItem = {
      id: generateId('card'),
      deckId: input.deckId,
      subject,
      chapter,
      front: input.front.trim(),
      back: input.back.trim(),
      hint: input.hint?.trim() || undefined,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: getLocalDateString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = [card, ...flashcards];
    setFlashcards(next);
    persistCards(next, card);
    addToast('success', `Added flashcard to ${deck?.title ?? subject}.`);
  };

  const handleUpdateFlashcard = (id: string, input: FlashcardInput) => {
    const deck = flashcardDecks.find((d) => d.id === input.deckId);
    const subject = deck?.subject ?? input.subject;
    const chapter = deck?.chapter ?? input.chapter;
    ensureSubjectRegistered(subject);
    const nowIso = new Date().toISOString();
    let updatedCard: FlashcardItem | undefined;
    const next = flashcards.map((c) => {
      if (c.id !== id) return c;
      updatedCard = {
        ...c,
        deckId: input.deckId,
        subject,
        chapter,
        front: input.front.trim(),
        back: input.back.trim(),
        hint: input.hint?.trim() || undefined,
        updatedAt: nowIso,
      };
      return updatedCard;
    });
    setFlashcards(next);
    if (updatedCard) {
      persistCards(next, updatedCard);
    }
    addToast('success', 'Flashcard updated.');
  };

  const handleDeleteFlashcard = (id: string) => {
    const next = flashcards.filter((c) => c.id !== id);
    setFlashcards(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void deleteFlashcard(id).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_CARDS_KEY, next);
      }
    }
    addToast('info', 'Flashcard removed.');
  };

  const handleBulkAddFlashcards = (
    deckId: string,
    items: Array<{ front: string; back: string; hint?: string }>
  ) => {
    const deck = flashcardDecks.find((d) => d.id === deckId);
    if (!deck || items.length === 0) return;
    ensureSubjectRegistered(deck.subject);
    const nowIso = new Date().toISOString();
    const todayStr = getLocalDateString();
    const created: FlashcardItem[] = items.map((item, idx) => ({
      id: `${generateId('card')}-${idx}`,
      deckId: deck.id,
      subject: deck.subject,
      chapter: deck.chapter,
      front: item.front.trim(),
      back: item.back.trim(),
      hint: item.hint?.trim() || undefined,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: todayStr,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
    const next = [...created, ...flashcards];
    setFlashcards(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveFlashcardsBulk(created).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_CARDS_KEY, next);
      }
    }
    addToast(
      'success',
      `Imported ${created.length} ${created.length === 1 ? 'flashcard' : 'flashcards'} into "${deck.title}".`
    );
  };

  const handleBulkDeleteFlashcards = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const next = flashcards.filter((c) => !idSet.has(c.id));
    setFlashcards(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void Promise.all(ids.map((id) => deleteFlashcard(id))).then(() =>
          refreshStorageDiagnostics()
        );
      } else {
        writeFallbackJson(FALLBACK_CARDS_KEY, next);
      }
    }
    addToast('info', `Deleted ${ids.length} flashcards.`);
  };

  const handleBulkMoveOrDuplicateFlashcards = (
    ids: string[],
    targetDeckId: string,
    duplicate = false
  ) => {
    if (ids.length === 0) return;
    const targetDeck = flashcardDecks.find((d) => d.id === targetDeckId);
    if (!targetDeck) return;
    ensureSubjectRegistered(targetDeck.subject);
    const nowIso = new Date().toISOString();
    const idSet = new Set(ids);

    if (duplicate) {
      const clones: FlashcardItem[] = flashcards
        .filter((c) => idSet.has(c.id))
        .map((c, idx) => ({
          ...c,
          id: `${generateId('card')}-dup-${idx}`,
          deckId: targetDeck.id,
          subject: targetDeck.subject,
          chapter: targetDeck.chapter,
          createdAt: nowIso,
          updatedAt: nowIso,
        }));
      if (clones.length === 0) return;
      const next = [...clones, ...flashcards];
      setFlashcards(next);
      if (isGuestLocal()) {
        if (storageEngineRef.current === 'indexeddb') {
          void saveFlashcardsBulk(clones).then(() => refreshStorageDiagnostics());
        } else {
          writeFallbackJson(FALLBACK_CARDS_KEY, next);
        }
      }
      addToast(
        'success',
        `Duplicated ${clones.length} ${clones.length === 1 ? 'card' : 'cards'} to "${targetDeck.title}".`
      );
      return;
    }

    const updatedCards: FlashcardItem[] = [];
    const next = flashcards.map((c) => {
      if (!idSet.has(c.id)) return c;
      const moved: FlashcardItem = {
        ...c,
        deckId: targetDeck.id,
        subject: targetDeck.subject,
        chapter: targetDeck.chapter,
        updatedAt: nowIso,
      };
      updatedCards.push(moved);
      return moved;
    });
    setFlashcards(next);
    if (updatedCards.length > 0 && isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveFlashcardsBulk(updatedCards).then(() =>
          refreshStorageDiagnostics()
        );
      } else {
        writeFallbackJson(FALLBACK_CARDS_KEY, next);
      }
    }
    addToast(
      'success',
      `Moved ${updatedCards.length} ${updatedCards.length === 1 ? 'card' : 'cards'} to "${targetDeck.title}".`
    );
  };

  const flashcardSprintRef = useRef<{
    count: number;
    startedAtMs: number;
    subjects: Record<string, number>;
    ratingScores: number[];
    idleTimer: number | null;
  }>({
    count: 0,
    startedAtMs: 0,
    subjects: {},
    ratingScores: [],
    idleTimer: null,
  });

  const flushFlashcardSprintRef = useRef<() => void>(() => {});
  flushFlashcardSprintRef.current = () => {
    const sprint = flashcardSprintRef.current;
    if (sprint.idleTimer !== null) {
      window.clearTimeout(sprint.idleTimer);
      sprint.idleTimer = null;
    }
    if (sprint.count < 3) {
      sprint.count = 0;
      sprint.startedAtMs = 0;
      sprint.subjects = {};
      sprint.ratingScores = [];
      return;
    }
    const totalCards = sprint.count;
    const elapsedMin = Math.max(
      2,
      Math.round((Date.now() - sprint.startedAtMs) / 60000)
    );
    const rankedSubjects = Object.entries(sprint.subjects).sort(
      (a, b) => b[1] - a[1]
    );
    const primarySubject =
      rankedSubjects[0]?.[0] || existingSubjects[0] || 'General';
    const avgScore =
      sprint.ratingScores.reduce((acc, v) => acc + v, 0) /
      Math.max(1, sprint.ratingScores.length);
    const confidence: ConfidenceLevel =
      avgScore >= 3.5 ? 5 : avgScore >= 2.8 ? 4 : avgScore >= 2.0 ? 3 : 2;
    const sourceRefId = `sm2::${sprint.startedAtMs}`;
    const sprintSessionId = generateId('session');
    const nowIso = new Date().toISOString();

    sprint.count = 0;
    sprint.startedAtMs = 0;
    sprint.subjects = {};
    sprint.ratingScores = [];

    ensureSubjectRegistered(primarySubject);
    setSessions((prev) => {
      if (prev.some((s) => s.sourceRefId === sourceRefId)) return prev;
      const autoSession: StudySession = {
        id: sprintSessionId,
        date: getLocalDateString(),
        subject: primarySubject,
        topic: `SM-2 Flashcard Sprint (${totalCards} cards)`,
        minutes: elapsedMin,
        confidence,
        source: 'sm2',
        sourceRefId,
        loggedAtHour: new Date().getHours(),
        createdAt: nowIso,
        updatedAt: nowIso,
        isSample: false,
      };
      return sortSessionsNewestFirst([autoSession, ...prev]);
    });

    addToast(
      'success',
      `Auto-logged ${elapsedMin}m ${primarySubject} SM-2 review (${totalCards} cards).`,
      {
        label: 'Undo Log',
        onUndo: () => {
          setSessions((prev) => prev.filter((s) => s.id !== sprintSessionId));
        },
      }
    );
  };

  useEffect(() => {
    if (activeSection !== 'flashcards') {
      flushFlashcardSprintRef.current();
    }
  }, [activeSection]);

  useEffect(() => {
    return () => {
      flushFlashcardSprintRef.current();
    };
  }, []);

  const handleReviewFlashcard = (cardId: string, rating: FlashcardRating) => {
    let updatedCard: FlashcardItem | undefined;
    const next = flashcards.map((c) => {
      if (c.id !== cardId) return c;
      updatedCard = applySm2Review(c, rating);
      return updatedCard;
    });
    setFlashcards(next);
    if (updatedCard) {
      persistCards(next, updatedCard);
      const sprint = flashcardSprintRef.current;
      if (sprint.count === 0) {
        sprint.startedAtMs = Date.now();
      }
      sprint.count += 1;
      const subj = updatedCard.subject || 'General';
      sprint.subjects[subj] = (sprint.subjects[subj] || 0) + 1;
      const score =
        rating === 'easy' ? 4 : rating === 'good' ? 3 : rating === 'hard' ? 2 : 1;
      sprint.ratingScores.push(score);
      if (sprint.idleTimer !== null) {
        window.clearTimeout(sprint.idleTimer);
      }
      sprint.idleTimer = window.setTimeout(() => {
        flushFlashcardSprintRef.current();
      }, 4500);
    }
  };

  const handleLoadSampleFlashcards = () => {
    const { decks: sampleDecks, cards: sampleCards } = buildSampleFlashcards();
    const seenDeckIds = new Set(flashcardDecks.map((d) => d.id));
    const newDecks = sampleDecks.filter((d) => !seenDeckIds.has(d.id));
    const seenCardIds = new Set(flashcards.map((c) => c.id));
    const newCards = sampleCards.filter((c) => !seenCardIds.has(c.id));

    const nextDecks = [...flashcardDecks, ...newDecks];
    const nextCards = [...flashcards, ...newCards];
    setFlashcardDecks(nextDecks);
    setFlashcards(nextCards);

    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void Promise.all([
          saveFlashcardDecksBulk(newDecks),
          saveFlashcardsBulk(newCards),
        ]).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_DECKS_KEY, nextDecks);
        writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
      }
    }
    addToast('success', 'Loaded 3 starter flashcard decks.');
  };

  const handleClearSampleFlashcards = () => {
    const sampleDeckIds = new Set(
      flashcardDecks.filter((d) => d.isSample).map((d) => d.id)
    );
    const nextDecks = flashcardDecks.filter((d) => !d.isSample);
    const nextCards = flashcards.filter(
      (c) => !c.isSample && !sampleDeckIds.has(c.deckId)
    );
    setFlashcardDecks(nextDecks);
    setFlashcards(nextCards);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void Promise.all([
          ...Array.from(sampleDeckIds).map((id) => deleteFlashcardDeck(id)),
          ...flashcards
            .filter((c) => c.isSample && !sampleDeckIds.has(c.deckId))
            .map((c) => deleteFlashcard(c.id)),
        ]).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_DECKS_KEY, nextDecks);
        writeFallbackJson(FALLBACK_CARDS_KEY, nextCards);
      }
    }
    addToast('info', 'Sample flashcard decks removed.');
  };

  const handleConvertCardToQuiz = (card: FlashcardItem) => {
    const exists = quizQuestions.some(
      (q) =>
        q.prompt.trim().toLowerCase() === card.front.trim().toLowerCase() &&
        q.subject.toLowerCase() === card.subject.toLowerCase()
    );
    if (exists) {
      addToast('info', 'A matching question already exists in Quiz Studio.');
      return;
    }
    handleAddQuizQuestion({
      subject: card.subject,
      topic: card.chapter || 'Flashcard Recall',
      format: 'recall',
      prompt: card.front,
      expectedAnswer: card.back,
      explanation: card.hint,
      difficulty: card.lapses > 0 ? 'hard' : 'medium',
    });
  };

  const handleConvertQuestionToFlashcard = (question: QuizQuestion) => {
    const dup = flashcards.some(
      (c) =>
        c.front.trim().toLowerCase() === question.prompt.trim().toLowerCase() &&
        c.subject.toLowerCase() === question.subject.toLowerCase()
    );
    if (dup) {
      addToast('info', 'This question is already saved as a flashcard.');
      return;
    }
    let targetDeck = flashcardDecks.find(
      (d) => d.subject.toLowerCase() === question.subject.toLowerCase()
    );
    if (!targetDeck) {
      targetDeck = handleAddFlashcardDeck({
        title: `${question.subject} · ${question.topic}`,
        subject: question.subject,
        chapter: question.topic || 'Quiz Review',
        description: 'Auto-created from Quiz Studio.',
      });
    }
    const nowIso = new Date().toISOString();
    const newCard: FlashcardItem = {
      id: generateId('card'),
      deckId: targetDeck.id,
      subject: question.subject,
      chapter: question.topic || targetDeck.chapter,
      front: question.prompt,
      back: question.expectedAnswer,
      hint: question.explanation,
      easeFactor: 2.5,
      intervalDays: 0,
      repetitions: 0,
      lapses: 0,
      nextReviewDate: getLocalDateString(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextCards = [newCard, ...flashcards];
    setFlashcards(nextCards);
    persistCards(nextCards, newCard);
    addToast(
      'success',
      `Saved to "${targetDeck.title}" flashcards due today.`
    );
  };

  const handleConvertMissedQuestionsToFlashcards = (questionIds: string[]) => {
    const idSet = new Set(questionIds);
    const matchingQuestions = quizQuestions.filter((q) => idSet.has(q.id));
    if (matchingQuestions.length === 0) {
      addToast('info', 'No missed questions found in Question Bank to convert.');
      return;
    }

    const existingPromptSet = new Set(
      flashcards.map(
        (c) => `${c.subject.toLowerCase()}::${c.front.trim().toLowerCase()}`
      )
    );
    const workingDecks = [...flashcardDecks];
    const createdDecks: FlashcardDeck[] = [];
    const createdCards: FlashcardItem[] = [];
    const nowIso = new Date().toISOString();
    const todayDate = getLocalDateString();

    for (const q of matchingQuestions) {
      const key = `${q.subject.toLowerCase()}::${q.prompt.trim().toLowerCase()}`;
      if (existingPromptSet.has(key)) continue;
      existingPromptSet.add(key);

      let deck = workingDecks.find(
        (d) => d.subject.toLowerCase() === q.subject.toLowerCase()
      );
      if (!deck) {
        ensureSubjectRegistered(q.subject);
        deck = {
          id: generateId('deck'),
          title: `${q.subject} · Quiz Mistakes`,
          subject: q.subject,
          chapter: q.topic || 'Quiz Review',
          description: 'Auto-created from Quiz Studio mistakes.',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        workingDecks.unshift(deck);
        createdDecks.push(deck);
      }

      createdCards.push({
        id: `${generateId('card')}-${createdCards.length}`,
        deckId: deck.id,
        subject: q.subject,
        chapter: q.topic || deck.chapter,
        front: q.prompt,
        back: q.expectedAnswer,
        hint: q.explanation,
        easeFactor: 2.5,
        intervalDays: 0,
        repetitions: 0,
        lapses: 0,
        nextReviewDate: todayDate,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    if (createdCards.length === 0) {
      addToast('info', 'All missed questions from this quiz are already in Flashcards.');
      return;
    }

    if (createdDecks.length > 0) {
      setFlashcardDecks(workingDecks);
      if (isGuestLocal()) {
        if (storageEngineRef.current === 'indexeddb') {
          void saveFlashcardDecksBulk(createdDecks);
        } else {
          writeFallbackJson(FALLBACK_DECKS_KEY, workingDecks);
        }
      }
    }

    const nextCards = [...createdCards, ...flashcards];
    setFlashcards(nextCards);
    persistCards(nextCards);
    addToast(
      'success',
      `Saved ${createdCards.length} missed ${
        createdCards.length === 1 ? 'question' : 'questions'
      } to Flashcards due today.`
    );
  };

  // Academic Subjects & Syllabus Chapter Handlers
  const handleAddAcademicSubject = (
    input: AcademicSubjectInput
  ): AcademicSubject => {
    ensureSubjectRegistered(input.name);
    const nowIso = new Date().toISOString();
    const subject: AcademicSubject = {
      id: generateId('subj'),
      name: input.name.trim(),
      category: input.category,
      description: input.description,
      branches: input.branches,
      targetGrade: input.targetGrade,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = [...subjects, subject].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    setSubjects(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveSubject(subject).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_SUBJECTS_KEY, next);
      }
    }
    addToast('success', `Added subject "${subject.name}".`);
    return subject;
  };

  const handleUpdateAcademicSubject = (
    id: string,
    input: AcademicSubjectInput
  ) => {
    ensureSubjectRegistered(input.name);
    const nowIso = new Date().toISOString();
    let updated: AcademicSubject | undefined;
    const next = subjects
      .map((s) => {
        if (s.id !== id) return s;
        updated = {
          ...s,
          name: input.name.trim(),
          category: input.category,
          description: input.description,
          branches: input.branches,
          targetGrade: input.targetGrade,
          updatedAt: nowIso,
        };
        return updated;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    setSubjects(next);
    if (updated) {
      if (isGuestLocal()) {
        if (storageEngineRef.current === 'indexeddb') {
          void saveSubject(updated).then(() => refreshStorageDiagnostics());
        } else {
          writeFallbackJson(FALLBACK_SUBJECTS_KEY, next);
        }
      }
      // Keep chapter subjectName in sync if renamed
      const updatedName = updated.name;
      const renamedChapters = chapters.filter(
        (c) => c.subjectId === id && c.subjectName !== updatedName
      );
      if (renamedChapters.length > 0) {
        const syncedChapters = chapters.map((c) =>
          c.subjectId === id ? { ...c, subjectName: updatedName } : c
        );
        setChapters(syncedChapters);
        if (isGuestLocal()) {
          if (storageEngineRef.current === 'indexeddb') {
            void saveChaptersBulk(
              syncedChapters.filter((c) => c.subjectId === id)
            );
          } else {
            writeFallbackJson(FALLBACK_CHAPTERS_KEY, syncedChapters);
          }
        }
      }
    }
    addToast('success', 'Subject updated.');
  };

  const handleDeleteAcademicSubject = (id: string) => {
    const nextSubjects = subjects.filter((s) => s.id !== id);
    const nextChapters = chapters.filter((c) => c.subjectId !== id);
    setSubjects(nextSubjects);
    setChapters(nextChapters);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void deleteSubject(id).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_SUBJECTS_KEY, nextSubjects);
        writeFallbackJson(FALLBACK_CHAPTERS_KEY, nextChapters);
      }
    }
    addToast('info', 'Removed subject and its chapters.');
  };

  const handleAddChapter = (input: SyllabusChapterInput) => {
    const nowIso = new Date().toISOString();
    const orderIndex = chapters.filter(
      (c) => c.subjectId === input.subjectId
    ).length;
    const chapter: SyllabusChapter = {
      id: generateId('chap'),
      subjectId: input.subjectId,
      subjectName: input.subjectName,
      branch: input.branch,
      title: input.title,
      orderIndex,
      status: input.status,
      difficulty: input.difficulty,
      confidence: input.confidence,
      important: input.important,
      notesSummary: input.notesSummary,
      topics: input.topics,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const next = [...chapters, chapter];
    setChapters(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveChapter(chapter).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_CHAPTERS_KEY, next);
      }
    }
    addToast('success', `Added chapter "${chapter.title}".`);
  };

  const handleUpdateChapter = (
    id: string,
    updates: Partial<SyllabusChapter>
  ) => {
    const nowIso = new Date().toISOString();
    let updated: SyllabusChapter | undefined;
    const next = chapters.map((c) => {
      if (c.id !== id) return c;
      updated = { ...c, ...updates, updatedAt: nowIso };
      return updated;
    });
    setChapters(next);
    if (updated && isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveChapter(updated);
      } else {
        writeFallbackJson(FALLBACK_CHAPTERS_KEY, next);
      }
    }
  };

  const handleDeleteChapter = (id: string) => {
    const next = chapters.filter((c) => c.id !== id);
    setChapters(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void deleteChapter(id).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_CHAPTERS_KEY, next);
      }
    }
    addToast('info', 'Chapter removed.');
  };

  const handleSyncFromActiveSubjects = () => {
    const nowIso = new Date().toISOString();
    const existingNames = new Set(
      subjects.map((s) => s.name.trim().toLowerCase())
    );
    const additions: AcademicSubject[] = [];
    for (const raw of existingSubjects) {
      const name = raw.trim();
      if (!name || existingNames.has(name.toLowerCase())) continue;
      existingNames.add(name.toLowerCase());
      const isScience = name.toLowerCase() === 'science';
      const isLang = ['english', 'hindi', 'telugu', 'sanskrit'].includes(
        name.toLowerCase()
      );
      additions.push({
        id: generateId('subj'),
        name,
        category: isLang ? 'Language' : 'Core',
        branches: isScience ? ['Physics', 'Chemistry', 'Biology'] : [],
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    if (additions.length === 0) return;
    const next = [...subjects, ...additions].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    setSubjects(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveSubjectsBulk(additions).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_SUBJECTS_KEY, next);
      }
    }
    addToast('success', `Imported ${additions.length} active subjects.`);
  };

  const handleLoadStarterBranches = () => {
    const nowIso = new Date().toISOString();
    let nextSubjects = [...subjects];
    const addedSubjects: AcademicSubject[] = [];
    const ensureSubj = (
      name: string,
      category: AcademicSubject['category'],
      branches: string[],
      description: string
    ): AcademicSubject => {
      const existing = nextSubjects.find(
        (s) => s.name.toLowerCase() === name.toLowerCase()
      );
      if (existing) return existing;
      const created: AcademicSubject = {
        id: generateId('subj'),
        name,
        category,
        branches,
        description,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      nextSubjects.push(created);
      addedSubjects.push(created);
      return created;
    };

    const science = ensureSubj(
      'Science',
      'Core',
      ['Physics', 'Chemistry', 'Biology'],
      'Combined science syllabus organized by branch.'
    );
    const math = ensureSubj(
      'Mathematics',
      'Core',
      ['Algebra', 'Geometry', 'Trigonometry'],
      'Problem solving, theorems, and practice sets.'
    );

    const existingChapterKeys = new Set(
      chapters.map((c) => `${c.subjectId}::${c.title.toLowerCase()}`)
    );
    const addedChapters: SyllabusChapter[] = [];
    const starterDefs: Array<{
      subj: AcademicSubject;
      branch: string;
      title: string;
      topics: string[];
    }> = [
      {
        subj: science,
        branch: 'Physics',
        title: 'Light — Reflection & Refraction',
        topics: ['Mirror formula', 'Snell’s law', 'Lens power & ray diagrams'],
      },
      {
        subj: science,
        branch: 'Chemistry',
        title: 'Chemical Reactions & Equilibrium',
        topics: ['Balancing equations', 'Le Chatelier principle', 'Catalysts'],
      },
      {
        subj: science,
        branch: 'Biology',
        title: 'Life Processes',
        topics: ['Photosynthesis', 'Human respiration', 'Transport systems'],
      },
      {
        subj: math,
        branch: 'Algebra',
        title: 'Quadratic Equations',
        topics: ['Factorization', 'Discriminant nature of roots', 'Word problems'],
      },
      {
        subj: math,
        branch: 'Trigonometry',
        title: 'Trigonometric Identities',
        topics: ['Standard angles table', 'Pythagorean identities', 'Proofs'],
      },
    ];

    starterDefs.forEach((def, idx) => {
      const key = `${def.subj.id}::${def.title.toLowerCase()}`;
      if (existingChapterKeys.has(key)) return;
      addedChapters.push({
        id: generateId('chap'),
        subjectId: def.subj.id,
        subjectName: def.subj.name,
        branch: def.branch,
        title: def.title,
        orderIndex: idx,
        status: 'not-started',
        difficulty: 3,
        confidence: 3,
        important: idx < 2,
        topics: def.topics.map((t) => ({
          id: generateId('topic'),
          title: t,
          completed: false,
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    });

    if (addedSubjects.length === 0 && addedChapters.length === 0) {
      addToast('info', 'Starter syllabus chapters are already loaded.');
      return;
    }

    nextSubjects.sort((a, b) => a.name.localeCompare(b.name));
    const nextChapters = [...chapters, ...addedChapters];
    setSubjects(nextSubjects);
    setChapters(nextChapters);

    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void Promise.all([
          saveSubjectsBulk(addedSubjects),
          saveChaptersBulk(addedChapters),
        ]).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_SUBJECTS_KEY, nextSubjects);
        writeFallbackJson(FALLBACK_CHAPTERS_KEY, nextChapters);
      }
    }
    addToast('success', 'Loaded starter syllabus with branch hierarchy.');
  };

  // Notes & PDF/Image Attachment Handlers
  const handleCreateNote = (input: StudyNoteInput): StudyNote => {
    ensureSubjectRegistered(input.subject);
    const nowIso = new Date().toISOString();
    const note: StudyNote = {
      id: generateId('note'),
      title: input.title,
      subject: input.subject,
      chapter: input.chapter,
      folder: input.folder,
      content: input.content,
      important: input.important,
      attachmentIds: [],
      chapterId: input.chapterId,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastAccessedAt: nowIso,
    };
    const next = [note, ...notes];
    setNotes(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveStudyNote(note).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_NOTES_KEY, next);
      }
    }
    return note;
  };

  const handleUpdateNote = (id: string, updates: Partial<StudyNote>) => {
    const nowIso = new Date().toISOString();
    let updatedNote: StudyNote | undefined;
    const next = notes.map((n) => {
      if (n.id !== id) return n;
      updatedNote = {
        ...n,
        ...updates,
        updatedAt:
          updates.lastAccessedAt && Object.keys(updates).length === 1
            ? n.updatedAt
            : nowIso,
      };
      return updatedNote;
    });
    setNotes(next);
    if (updatedNote && isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void saveStudyNote(updatedNote);
      } else {
        writeFallbackJson(FALLBACK_NOTES_KEY, next);
      }
    }
  };

  const handleDeleteNote = (id: string) => {
    const deleted = notes.find((n) => n.id === id);
    const next = notes.filter((n) => n.id !== id);
    setNotes(next);
    if (isGuestLocal()) {
      if (storageEngineRef.current === 'indexeddb') {
        void deleteStudyNote(id).then(() => refreshStorageDiagnostics());
      } else {
        writeFallbackJson(FALLBACK_NOTES_KEY, next);
      }
    }
    if (deleted) {
      addToast('info', `Deleted note "${deleted.title}".`, {
        label: 'Undo',
        onUndo: () => {
          setNotes((prev) => {
            if (prev.some((n) => n.id === deleted.id)) return prev;
            const restored = [deleted, ...prev];
            if (isGuestLocal()) {
              if (storageEngineRef.current === 'indexeddb') {
                void saveStudyNote(deleted).then(() => refreshStorageDiagnostics());
              } else {
                writeFallbackJson(FALLBACK_NOTES_KEY, restored);
              }
            }
            return restored;
          });
        },
      });
    } else {
      addToast('info', 'Note and attached files deleted.');
    }
  };

  const handleUploadAttachment = async (
    noteId: string,
    subject: string,
    file: File
  ) => {
    const meta = await saveStudyBlob({ noteId, subject, file });
    const targetNote = notes.find((n) => n.id === noteId);
    if (targetNote) {
      handleUpdateNote(noteId, {
        attachmentIds: [...targetNote.attachmentIds, meta.id],
      });
    }
    await refreshStorageDiagnostics();
    addToast('success', `Attached "${file.name}" locally.`);
  };

  const handleDeleteAttachment = async (noteId: string, blobId: string) => {
    await deleteStudyBlob(blobId);
    const targetNote = notes.find((n) => n.id === noteId);
    if (targetNote) {
      handleUpdateNote(noteId, {
        attachmentIds: targetNote.attachmentIds.filter((id) => id !== blobId),
      });
    }
    await refreshStorageDiagnostics();
    addToast('info', 'Attachment removed.');
  };

  const handleConvertNoteToFlashcard = (note: StudyNote) => {
    const cleanBody = note.content.replace(/[#>*`]/g, '').trim();
    const back = cleanBody || 'Review note details for full explanation.';
    let targetDeck = flashcardDecks.find(
      (d) => d.subject.toLowerCase() === note.subject.toLowerCase()
    );
    if (!targetDeck) {
      targetDeck = handleAddFlashcardDeck({
        title: `${note.subject} · Notes`,
        subject: note.subject,
        chapter: note.chapter || 'Notes Review',
        description: 'Created from Notes & PDFs library.',
      });
    }
    handleAddFlashcard({
      deckId: targetDeck.id,
      subject: note.subject,
      chapter: note.chapter || targetDeck.chapter,
      front: note.title || 'Key takeaway from note',
      back: back.slice(0, 600),
    });
  };

  const handleConvertNoteToQuiz = (note: StudyNote) => {
    const cleanBody = note.content.replace(/[#>*`]/g, '').trim();
    handleAddQuizQuestion({
      subject: note.subject,
      topic: note.chapter || 'Notes Review',
      format: 'recall',
      prompt: `Summarize the key concepts of: ${note.title}`,
      expectedAnswer:
        cleanBody.slice(0, 500) || 'Refer to your study note for full details.',
      difficulty: 'medium',
    });
  };

  const handleSaveChatThread = (thread: AIChatThread) => {
    setAiChats((prev) => {
      const idx = prev.findIndex((t) => t.id === thread.id);
      const next =
        idx >= 0
          ? prev.map((t) => (t.id === thread.id ? thread : t))
          : [thread, ...prev];
      return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    });
  };

  const handleDeleteChatThread = (id: string) => {
    setAiChats((prev) => prev.filter((t) => t.id !== id));
    addToast('info', 'Deleted AI chat thread.');
  };

  const handleSaveSummaryToNote = (params: {
    noteId?: string;
    title: string;
    subject: string;
    chapter: string;
    summaryMarkdown: string;
  }) => {
    const existing = params.noteId
      ? notes.find((n) => n.id === params.noteId)
      : undefined;
    if (existing) {
      const appended = `${existing.content.trim()}\n\n---\n\n### AI Summary\n\n${params.summaryMarkdown.trim()}`;
      handleUpdateNote(existing.id, { content: appended });
      addToast('success', `Appended AI summary to "${existing.title}".`);
      setPendingNoteSelectId(existing.id);
    } else {
      const created = handleCreateNote({
        title: params.title.trim() || 'AI Document Summary',
        subject: params.subject.trim() || 'General',
        chapter: params.chapter.trim() || 'AI Summary',
        folder: 'AI Summaries',
        content: params.summaryMarkdown.trim(),
        important: false,
      });
      addToast('success', `Saved AI summary as note "${created.title}".`);
      setPendingNoteSelectId(created.id);
    }
  };

  const handleExportWeeklyReportCardPdf = (options?: PdfReportCardOptions) => {
    try {
      const filename = exportReportCardPdf(analytics, sessions, {
        studentName: authUser?.displayName || authUser?.email || undefined,
        ...options,
      });
      addToast('success', `Exported full PDF report card (${filename}).`);
    } catch {
      addToast('error', 'Could not generate PDF report card right now.');
    }
  };

  const handleUpdateSettingsPartial = (partial: Partial<StudySettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleSaveSubjectPomodoroPreset = (
    subjectName: string,
    preset: SubjectPomodoroPreset
  ) => {
    setSettings((prev) => ({
      ...prev,
      subjectPomodoroPresets: {
        ...(prev.subjectPomodoroPresets ?? {}),
        [subjectName]: preset,
      },
    }));
    addToast(
      'success',
      `Saved ${preset.focusMinutes}/${preset.shortBreakMinutes}/${preset.longBreakMinutes}m Pomodoro preset for ${subjectName}.`
    );
  };

  const handleApplySubjectPomodoroPreset = (subjectName: string) => {
    const preset = settings.subjectPomodoroPresets?.[subjectName];
    if (!preset) return;
    handleUpdateTimerDuration('focus', preset.focusMinutes);
    handleUpdateTimerDuration('shortBreak', preset.shortBreakMinutes);
    handleUpdateTimerDuration('longBreak', preset.longBreakMinutes);
  };

  const handleChangeTimerSubjectWithPreset = (subjectName: string) => {
    handleChangeTimerSubject(subjectName);
    handleApplySubjectPomodoroPreset(subjectName);
  };

  const handleImportSharedDeck = async (record: SharedDeckRecord) => {
    const createdDeck = handleAddFlashcardDeck({
      title: `${record.title} (Shared)`,
      subject: record.subject,
      chapter: record.chapter || 'Shared Deck',
      description: record.description || `Shared by ${record.ownerName}`,
    });
    await handleSaveGeneratedFlashcards({
      deckId: createdDeck.id,
      subject: record.subject,
      chapter: record.chapter || 'Shared Deck',
      cards: record.cards.map((c) => ({
        subject: record.subject,
        chapter: record.chapter || 'Shared Deck',
        front: c.front,
        back: c.back,
        hint: c.hint,
      })),
    });
  };

  const handleQuickLogPomodoroSession = (
    input: StudySessionInput,
    linkedBlock?: LinkedPlannerTimerTarget
  ) => {
    const targetBlock = linkedBlock
      ? plannerBlocks.find((b) => b.id === linkedBlock.blockId)
      : undefined;
    handleAddSession({
      ...input,
      ...(targetBlock
        ? { plannedMinutes: targetBlock.durationMinutes }
        : {}),
    });
    if (linkedBlock) {
      setPlannerBlocks((prev) =>
        prev.map((b) => {
          if (b.id !== linkedBlock.blockId) return b;
          if (b.completedDates.includes(linkedBlock.dateStr)) return b;
          return {
            ...b,
            completedDates: [...b.completedDates, linkedBlock.dateStr],
          };
        })
      );
    }
  };

  const handleToggleReminders = (enabled: boolean) => {
    setSettings((prev) => ({ ...prev, remindersEnabled: enabled }));
    addToast(
      enabled ? 'success' : 'info',
      enabled
        ? 'Daily browser reminders enabled.'
        : 'Daily browser reminders disabled.'
    );
  };

  useEffect(() => {
    if (!idbReady || !settings.remindersEnabled) return;
    maybeSendDailyStudyReminder({
      enabled: true,
      flashcards,
      exams,
    });
  }, [idbReady, settings.remindersEnabled, flashcards, exams]);

  const handleExportCalendarIcs = () => {
    const count = downloadIcsFile({
      blocks: plannerBlocks,
      exams,
      calendarName: 'StudySprint Schedule & Exams',
    });
    if (count > 0) {
      addToast(
        'success',
        `Exported ${count} calendar event${count === 1 ? '' : 's'} (.ics) for Google, Apple & Outlook.`
      );
    } else {
      addToast(
        'info',
        'Schedule at least one planner block or exam before exporting .ics.'
      );
    }
  };

  shortcutActionsRef.current = {
    toggleTimer: handleToggleTimerRunning,
    toggleLofi: () => void handleToggleLofiBeats(),
    toggleZen: () => setZenFocusOpen((prev) => !prev),
    openNewSession: () => handleOpenNewSession(),
  };

  const alertCount = analytics.alerts.filter(
    (a) => a.type === 'inactivity' || a.type === 'goal'
  ).length;

  const activeBoxDetail = useMemo(() => {
    if (!activeBoxDetailId) return null;
    return buildBoxDetailContent(
      activeBoxDetailId,
      analytics,
      sessions,
      exams,
      focusTimer,
      ambientSound,
      tasks,
      plannerBlocks
    );
  }, [
    activeBoxDetailId,
    analytics,
    sessions,
    exams,
    focusTimer,
    ambientSound,
    tasks,
    plannerBlocks,
  ]);

  const handleMainBoxClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    if (
      target.closest(
        'button, a, input, select, textarea, label, form, [role="button"]'
      )
    ) {
      return;
    }
    const card = target.closest<HTMLElement>('[data-box-detail]');
    if (!card) return;
    const boxId = card.dataset.boxDetail;
    if (boxId) {
      setActiveBoxDetailId(boxId);
    }
  };

  if (!startupDone) {
    return (
      <StartupLoadingPage
        isReady={(idbReady && minSplashDone) || splashSafetyReady}
        onFinish={handleFinishStartup}
      />
    );
  }

  if (!hasAcceptedTerms) {
    return (
      <div className="flex min-h-screen flex-col overflow-x-clip bg-zinc-100 text-zinc-900 dark:bg-[#0B0B0E] dark:text-zinc-100">
        <header className="border-b border-zinc-200 bg-white/95 px-4 py-3.5 backdrop-blur-sm dark:border-zinc-800/90 dark:bg-[#101014]/95 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
            <BrandLogo />
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Plan Smarter. Study Better. Achieve More.
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-3.5 py-5 sm:px-6 lg:px-8 lg:py-8">
          <TermsView
            theme={settings.theme}
            systemPrefersDark={systemPrefersDark}
            isInitialGate
            onSetTheme={handleSetTheme}
            onBackToDashboard={() => {
              saveTermsAcceptedToStorage(true);
              setHasAcceptedTerms(true);
              setActiveSection('dashboard');
              scrollToTop();
            }}
          />
        </main>

        <footer className="border-t border-zinc-200 px-4 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800/80 sm:px-6 lg:px-8">
          © 2026 StudySprint. All rights reserved. · Developed by Pishari Nakul
        </footer>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-zinc-100 text-zinc-900 dark:bg-[#0B0B0E] dark:text-zinc-100 lg:flex-row">
      <Navigation
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onOpenNewSession={() => handleOpenNewSession()}
        onOpenSubjectManager={() => setSubjectManagerOpen(true)}
        activeSubjectCount={existingSubjects.length}
        alertCount={alertCount}
        notificationItems={smartNotifications}
        weakTopicCount={quizAnalytics.weakTopics.length}
        dueFlashcardsCount={flashcardStats.dueCount}
        urgentTaskCount={urgentTaskCount}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        focusTimer={focusTimer}
        authUser={authUser}
        cloudSyncStatus={cloudSyncStatus}
        authBusy={authBusy}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSignOut={() => void handleSignOut()}
        onForceSyncNow={() => void handleTwoWayCloudSync()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Top Header Bar with Google Auth & Cross-Device Sync */}
        <header className="sticky top-0 z-20 hidden h-14 items-center justify-between gap-4 border-b border-zinc-200 bg-white/90 px-6 backdrop-blur-sm dark:border-zinc-800/80 dark:bg-[#0E0E12]/90 lg:flex">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <Cloud
              className={`h-3.5 w-3.5 ${
                authUser
                  ? cloudSyncStatus === 'error'
                    ? 'text-red-500 dark:text-red-400'
                    : cloudSyncStatus === 'offline'
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-indigo-600 dark:text-indigo-400'
                  : 'text-zinc-400 dark:text-zinc-500'
              }`}
            />
            <span>
              {authUser
                ? cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
                  ? 'Syncing with Google account…'
                  : cloudSyncStatus === 'offline'
                    ? 'Offline · Changes will sync when back online'
                    : cloudSyncStatus === 'error'
                      ? 'Sync interrupted · Click Sync Now to retry'
                      : lastSyncedAt
                        ? `Backed up · ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                        : 'Google account connected'
                : 'Guest Mode · Stored locally on this device'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleGoHome}
              title="Go to Home page"
              aria-label="Go to Home page"
              className={`group inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap ${
                activeSection === 'dashboard'
                  ? 'border-zinc-300 bg-zinc-100 text-zinc-700 hover:bg-zinc-200/80 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-orange-700 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-200 dark:hover:border-orange-500/40 dark:hover:bg-orange-500/10 dark:hover:text-orange-300'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
              <Home className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
            </button>
            <button
              type="button"
              onClick={() => setZenFocusOpen(true)}
              aria-label="Open Zen Focus Mode"
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-orange-500/35 bg-orange-500/10 px-2.5 py-1 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Zen Focus</span>
            </button>
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Open quick search and commands"
              className="inline-flex min-h-[34px] items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search…</span>
              <kbd className="rounded border border-zinc-300 bg-white px-1 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
                ⌘K
              </kbd>
            </button>
            <NotificationCenter
              items={smartNotifications}
              onNavigate={setActiveSection}
            />
            {authUser ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleTwoWayCloudSync()}
                  disabled={
                    cloudSyncStatus === 'syncing' ||
                    cloudSyncStatus === 'loading'
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      cloudSyncStatus === 'syncing' ||
                      cloudSyncStatus === 'loading'
                        ? 'animate-spin'
                        : ''
                    }`}
                  />
                  <span>Sync Now</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSection('settings')}
                  title={authUser.email || 'Account settings'}
                  className="inline-flex min-h-[34px] max-w-[210px] items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-100 dark:hover:bg-zinc-800"
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <UserCircle2 className="h-4 w-4 shrink-0 text-indigo-500 dark:text-indigo-400" />
                  )}
                  <span className="truncate">
                    {authUser.displayName || authUser.email || 'Account'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={authBusy}
                  title="Sign out"
                  aria-label="Sign out of Google account"
                  className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-600 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-700 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-400 dark:hover:text-red-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignInGoogle()}
                disabled={authBusy}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
              >
                {authBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </header>

        <main
          onClick={handleMainBoxClick}
          className="mx-auto w-full max-w-6xl flex-1 px-3.5 pt-5 pb-20 sm:px-6 lg:px-8 lg:py-8"
        >
          <div key={activeSection} className="ss-view-enter">
          {activeSection === 'dashboard' && (
            <DashboardView
              analytics={analytics}
              sessions={sessions}
              exams={exams}
              tasks={tasks}
              plannerBlocks={plannerBlocks}
              availableSubjects={existingSubjects}
              subjectSessionGoals={settings.subjectSessionGoals}
              focusTimer={focusTimer}
              ambientSound={ambientSound}
              isDark={isDark}
              subjectPreferences={settings.subjectPreferences}
              hasSampleData={hasSampleData}
              streakPulseActive={streakPulseActive}
              goalRingPulseActive={goalRingPulseActive}
              celebratedMilestone={celebratedMilestone}
              celebratedStreakMilestone={celebratedStreakMilestone}
              onSelectCelebration={(milestone) =>
                setCelebratedMilestone((prev) =>
                  prev?.hoursRequired === milestone.hoursRequired
                    ? null
                    : milestone
                )
              }
              onDismissCelebration={() => setCelebratedMilestone(null)}
              onCelebrateStreakMilestone={handleCelebrateStreakMilestone}
              onDismissStreakCelebration={() =>
                setCelebratedStreakMilestone(null)
              }
              onOpenNewSession={(subj) => handleOpenNewSession(subj)}
              onEditSession={handleOpenEditSession}
              onRequestDeleteSession={setSessionToDelete}
              onNavigate={setActiveSection}
              onClearSampleData={handleClearSampleData}
              onToggleTimerRunning={handleToggleTimerRunning}
              onSwitchTimerMode={handleSwitchTimerMode}
              onUpdateTimerDuration={handleUpdateTimerDuration}
              onChangeTimerSubject={handleChangeTimerSubjectWithPreset}
              onResetTimer={handleResetTimer}
              onToggleAutoCycleBreaks={handleToggleAutoCycleBreaks}
              onQuickLogPomodoroSession={handleQuickLogPomodoroSession}
              onOpenZenFocus={() => setZenFocusOpen(true)}
              onSelectAmbientSound={handleSelectAmbientSound}
              onToggleAmbientSound={handleToggleAmbientSound}
              lofiBeats={lofiBeats}
              onToggleLofiPlay={() => void handleToggleLofiBeats()}
              onSelectLofiTrack={(id, autoPlay) =>
                void handleSelectLofiTrack(id, autoPlay)
              }
              onNextLofiTrack={handleNextLofiTrack}
              onPrevLofiTrack={handlePrevLofiTrack}
              onChangeLofiVolume={handleChangeLofiVolume}
              onToggleLofiMute={handleToggleLofiMute}
              onToggleLofiSyncWithTimer={handleToggleLofiSyncWithTimer}
              onAddTask={handleAddTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onClearCompletedTasks={handleClearCompletedTasks}
              onSaveQuickNote={(input) => {
                handleCreateNote(input);
                addToast('success', `Saved "${input.title}" to Notes.`);
              }}
              onUpdateGoalHours={handleUpdateGoal}
              onUpdateCompletionTarget={handleUpdateCompletionTarget}
              onSetSubjectSessionGoal={handleSetSubjectSessionGoal}
              onRemoveSubjectSessionGoal={handleRemoveSubjectSessionGoal}
              onUpdateDailyStreakGoalMinutes={handleUpdateDailyStreakGoalMinutes}
              onOpenNewSessionForDate={(dateStr) =>
                handleOpenNewSession(undefined, undefined, dateStr)
              }
              onOpenGoalTargets={() => setGoalTargetsModalOpen(true)}
              onTogglePlannerBlockComplete={handleTogglePlannerBlockComplete}
              onAutoGeneratePlanner={handleAutoGeneratePlanner}
              onOpenBlockSession={(subj, mins, dateStr, topicText, blockId) =>
                handleOpenNewSession(
                  subj,
                  mins,
                  dateStr,
                  topicText,
                  blockId
                    ? { blockId, dateStr, topic: topicText }
                    : undefined
                )
              }
              onStartBlockTimer={handleStartTimerForBlock}
              quizAnalytics={quizAnalytics}
              dueFlashcardsCount={flashcardStats.dueCount}
              notesCount={notes.length}
              urgentTasksCount={urgentTaskCount}
              preferredMode={preferredMode}
              browserOnline={isOnline}
              onChangePreferredMode={handleChangePreferredMode}
              authUser={authUser}
              cloudSyncStatus={cloudSyncStatus}
              lastSyncedAt={lastSyncedAt}
              authBusy={authBusy}
              guestLocalCount={guestLocalCount}
              syncCounts={{
                sessions: sessions.length,
                tasks: tasks.length,
                plannerBlocks: plannerBlocks.length,
                subjects: subjects.length,
                notes: notes.length,
                flashcards: flashcards.length,
                quizQuestions: quizQuestions.length,
              }}
              onSignInGoogle={() => void handleSignInGoogle()}
              onUploadGuestData={() => void handleUploadGuestData()}
              onForceSyncNow={() => void handleTwoWayCloudSync()}
              onStartPriorityTimer={(subj, mins = 25) => {
                handleStartTimerForBlock({
                  subject: subj,
                  durationMinutes: mins,
                  blockId: `priority-${Date.now()}`,
                  dateStr: getLocalDateString(),
                  topic: 'Daily Priority Focus',
                });
              }}
              dashboardWidgets={settings.dashboardWidgets}
            />
          )}

          {activeSection === 'exam-prep' && (
            <ExamPrepView
              exams={exams}
              chapters={chapters}
              tasks={tasks}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              quizAnalytics={quizAnalytics}
              isOnline={effectiveIsOnline}
              onAddExam={handleAddExam}
              onDeleteExam={handleDeleteExam}
              onUpdateChapterStatus={(chapterId, status) =>
                handleUpdateChapter(chapterId, { status })
              }
              onToggleChapterImportant={(chapterId) => {
                const target = chapters.find((c) => c.id === chapterId);
                if (target) {
                  handleUpdateChapter(chapterId, {
                    important: !target.important,
                  });
                }
              }}
              onLaunchAI={(ctx) => {
                setAiInitialContext(ctx);
                setActiveSection('ai-assistant');
              }}
              onStartMockExam={(exam, linkedChapterTitles) =>
                setMockExamState({
                  open: true,
                  exam,
                  linkedChapters: linkedChapterTitles,
                })
              }
              onAddMultiplePlannerBlocks={handleAddMultiplePlannerBlocks}
              onNotify={addToast}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'planner' && (
            <PlannerView
              blocks={plannerBlocks}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              analytics={analytics}
              exams={exams}
              onAddBlock={handleAddPlannerBlock}
              onUpdateBlock={handleUpdatePlannerBlock}
              onDeleteBlock={handleDeletePlannerBlock}
              onToggleBlockComplete={handleTogglePlannerBlockComplete}
              onAutoGeneratePlan={handleAutoGeneratePlanner}
              onAddMultipleBlocks={handleAddMultiplePlannerBlocks}
              onRescheduleMissed={handleRescheduleMissedPlannerBlocks}
              chapters={chapters}
              quizAnalytics={quizAnalytics}
              onNotify={addToast}
              onStartFocusOrLog={(subj, mins, dateStr, topicText, blockId) =>
                handleOpenNewSession(
                  subj,
                  mins,
                  dateStr,
                  topicText,
                  blockId
                    ? { blockId, dateStr, topic: topicText }
                    : undefined
                )
              }
              focusTimer={focusTimer}
              onStartBlockTimer={handleStartTimerForBlock}
              isOnline={effectiveIsOnline}
              holidayCountry={holidayCountry}
              holidays={holidays}
              holidaysLoading={holidaysLoading}
              onChangeHolidayCountry={(code) => {
                setHolidayCountry(code);
                saveHolidayCountryToStorage(code);
                void syncHolidaysForCountry(code, Boolean(code));
              }}
              onRefreshHolidays={() =>
                void syncHolidaysForCountry(holidayCountry, true)
              }
            />
          )}

          {activeSection === 'tasks' && (
            <TasksView
              tasks={tasks}
              chapters={chapters}
              exams={exams}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              onCreateTask={handleCreateFullTask}
              onUpdateTask={handleUpdateFullTask}
              onToggleTask={handleToggleTask}
              onToggleSubstep={handleToggleTaskSubstep}
              onAddSubstep={handleAddTaskSubstep}
              onDeleteSubstep={handleDeleteTaskSubstep}
              onDeleteTask={handleDeleteTask}
              onClearCompletedTasks={handleClearCompletedTasks}
            />
          )}

          {activeSection === 'subjects' && (
            <SubjectsView
              subjects={subjects}
              chapters={chapters}
              notes={notes}
              flashcardDecks={flashcardDecks}
              tasks={tasks}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              onAddSubject={handleAddAcademicSubject}
              onUpdateSubject={handleUpdateAcademicSubject}
              onDeleteSubject={handleDeleteAcademicSubject}
              onAddChapter={handleAddChapter}
              onUpdateChapter={handleUpdateChapter}
              onDeleteChapter={handleDeleteChapter}
              onSyncFromActiveSubjects={handleSyncFromActiveSubjects}
              onLoadStarterBranches={handleLoadStarterBranches}
              onQuickCreateNote={(subjName, chapTitle, chapId) => {
                const created = handleCreateNote({
                  title: chapTitle,
                  subject: subjName,
                  chapter: chapTitle,
                  folder: 'Syllabus Notes',
                  content: `## ${chapTitle}\n\n- Key definitions\n- Formulas\n`,
                  important: false,
                  chapterId: chapId,
                });
                setPendingNoteSelectId(created.id);
                setActiveSection('notes');
              }}
              onQuickCreateDeck={(subjName, chapTitle) => {
                handleAddFlashcardDeck({
                  title: `${subjName} · ${chapTitle}`,
                  subject: subjName,
                  chapter: chapTitle,
                });
                setActiveSection('flashcards');
              }}
              onQuickScheduleBlock={(subjName, chapTitle) => {
                const dow = new Date().getDay() as WeekdayNumber;
                handleAddPlannerBlock({
                  dayOfWeek: dow,
                  startTime: '18:00',
                  durationMinutes: 45,
                  subject: subjName,
                  topic: chapTitle,
                });
                setActiveSection('planner');
              }}
            />
          )}

          {activeSection === 'notes' && (
            <NotesView
              notes={notes}
              chapters={chapters}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              storageEngine={storageEngineRef.current}
              initialSelectedNoteId={pendingNoteSelectId}
              onClearInitialSelectedNote={() => setPendingNoteSelectId(null)}
              onCreateNote={handleCreateNote}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onUploadAttachment={handleUploadAttachment}
              onDeleteAttachment={handleDeleteAttachment}
              onConvertNoteToFlashcard={handleConvertNoteToFlashcard}
              onConvertNoteToQuiz={handleConvertNoteToQuiz}
              onAnalyzeAttachment={(params) => {
                setAiInitialContext({
                  tab: 'doc-analyzer',
                  noteId: params.noteId,
                  blobId: params.blobId,
                  subject: params.subject,
                  chapter: params.chapter,
                });
                setActiveSection('ai-assistant');
              }}
              onOpenNoteStudyKit={(note) => {
                setAiInitialContext({
                  tab: 'quiz',
                  noteId: note.id,
                  subject: note.subject,
                  chapter: note.chapter || note.title,
                });
                setActiveSection('ai-assistant');
              }}
              onScheduleNoteReview={(note) => {
                const dow = new Date().getDay() as WeekdayNumber;
                handleAddPlannerBlock({
                  dayOfWeek: dow,
                  startTime: '18:00',
                  durationMinutes: 35,
                  subject: note.subject,
                  topic: `Note Review: ${note.title || note.chapter || 'Key Takeaways'}`,
                  priority: note.important ? 'high' : 'medium',
                });
              }}
              onNavigate={setActiveSection}
              onNotify={addToast}
            />
          )}

          {activeSection === 'flashcards' && (
            <FlashcardsView
              decks={flashcardDecks}
              cards={flashcards}
              stats={flashcardStats}
              weakQuizTopics={quizAnalytics.weakTopics}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              onAddDeck={handleAddFlashcardDeck}
              onUpdateDeck={handleUpdateFlashcardDeck}
              onDeleteDeck={handleDeleteFlashcardDeck}
              onAddCard={handleAddFlashcard}
              onUpdateCard={handleUpdateFlashcard}
              onDeleteCard={handleDeleteFlashcard}
              onBulkAddCards={handleBulkAddFlashcards}
              onBulkDeleteCards={handleBulkDeleteFlashcards}
              onBulkMoveOrDuplicateCards={handleBulkMoveOrDuplicateFlashcards}
              onReviewCard={handleReviewFlashcard}
              onLoadSampleDecks={handleLoadSampleFlashcards}
              onClearSampleDecks={handleClearSampleFlashcards}
              onConvertCardToQuiz={handleConvertCardToQuiz}
              onOpenNewSession={(subj, mins, topicText) =>
                handleOpenNewSession(subj, mins, undefined, topicText)
              }
              onScheduleRevisionBlock={(subj, chapterText) => {
                const dow = new Date().getDay() as WeekdayNumber;
                handleAddPlannerBlock({
                  dayOfWeek: dow,
                  startTime: '18:00',
                  durationMinutes: 35,
                  subject: subj,
                  topic: `Flashcard Review: ${chapterText}`,
                });
              }}
              authUser={authUser}
              onImportSharedDeck={handleImportSharedDeck}
              onNotify={addToast}
            />
          )}

          {activeSection === 'quiz' && (
            <QuizStudioView
              questions={quizQuestions}
              attempts={quizAttempts}
              quizAnalytics={quizAnalytics}
              availableSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              existingTopics={existingSessionTopics}
              onAddQuestion={handleAddQuizQuestion}
              onUpdateQuestion={handleUpdateQuizQuestion}
              onDeleteQuestion={handleDeleteQuizQuestion}
              onCompleteQuizAttempt={handleCompleteQuizAttempt}
              onDeleteAttempt={handleDeleteQuizAttempt}
              onLoadSampleQuestions={handleLoadSampleQuizQuestions}
              onClearSampleQuestions={handleClearSampleQuizQuestions}
              onOpenNewSession={(subj, mins) => handleOpenNewSession(subj, mins)}
              onScheduleRevisionBlock={(subj, topicText) => {
                const dow = new Date().getDay() as WeekdayNumber;
                handleAddPlannerBlock({
                  dayOfWeek: dow,
                  startTime: '18:00',
                  durationMinutes: 45,
                  subject: subj,
                  topic: `Weak Topic Drill: ${topicText}`,
                });
              }}
              onScheduleAllWeakTopics={(items) => {
                const startDow = new Date().getDay();
                const slots = ['17:30', '18:30', '19:30'];
                items.forEach((entry, idx) => {
                  handleAddPlannerBlock({
                    dayOfWeek: ((startDow + idx) % 7) as WeekdayNumber,
                    startTime: slots[idx % slots.length],
                    durationMinutes: 45,
                    subject: entry.subject,
                    topic: `Weak Topic Drill: ${entry.topic}`,
                    priority: 'high',
                  });
                });
                addToast(
                  'success',
                  `Scheduled ${items.length} weak-topic review ${items.length === 1 ? 'block' : 'blocks'} in your Study Planner.`
                );
              }}
              onConvertQuestionToFlashcard={handleConvertQuestionToFlashcard}
              onConvertMissedQuestionsToFlashcards={
                handleConvertMissedQuestionsToFlashcards
              }
              isOnline={effectiveIsOnline}
              onStartMockExam={(subject) => {
                const matchedExam = subject
                  ? exams.find(
                      (e) =>
                        e.subject.toLowerCase() === subject.toLowerCase()
                    ) ?? null
                  : null;
                setMockExamState({ open: true, exam: matchedExam });
              }}
            />
          )}

          {activeSection === 'ai-assistant' && (
            <AIAssistantView
              availableSubjects={existingSubjects}
              notes={notes}
              flashcardDecks={flashcardDecks}
              exams={exams}
              aiChats={aiChats}
              quizAnalytics={quizAnalytics}
              dueFlashcardsCount={flashcardStats.dueCount}
              hoursThisWeek={analytics.totalHoursLast7Days}
              weeklyGoalHours={settings.weeklyGoalHours}
              isOnline={effectiveIsOnline}
              initialContext={aiInitialContext}
              onClearInitialContext={() => setAiInitialContext(null)}
              onSaveChatThread={handleSaveChatThread}
              onDeleteChatThread={handleDeleteChatThread}
              onSaveSummaryToNote={handleSaveSummaryToNote}
              onSaveGeneratedQuizQuestions={handleSaveGeneratedQuizQuestions}
              onSaveGeneratedFlashcards={handleSaveGeneratedFlashcards}
              onNavigate={setActiveSection}
              onSwitchOnlineMode={() => handleChangePreferredMode('online')}
            />
          )}

          {activeSection === 'sessions' && (
            <StudySessionsView
              sessions={sessions}
              selectedSubjects={existingSubjects}
              subjectPreferences={settings.subjectPreferences}
              selectedSubjectFilters={multiSubjectFilters}
              onToggleSubjectFilter={handleToggleMultiSubjectFilter}
              onClearSubjectFilters={handleClearMultiSubjectFilters}
              onAddSession={handleAddSession}
              onEditSession={handleOpenEditSession}
              onRequestDeleteSession={setSessionToDelete}
              onRequestClearAll={() => setClearAllConfirmOpen(true)}
              onOpenSubjectManager={() => setSubjectManagerOpen(true)}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              analytics={analytics}
              sessions={sessions}
              plannerBlocks={plannerBlocks}
              flashcards={flashcards}
              quizAttempts={quizAttempts}
              exams={exams}
              chapters={chapters}
              availableSubjects={existingSubjects}
              selectedSubjectFilters={multiSubjectFilters}
              onToggleSubjectFilter={handleToggleMultiSubjectFilter}
              onClearSubjectFilters={handleClearMultiSubjectFilters}
              weeklyGoalHours={settings.weeklyGoalHours}
              weeklyGoalCompletionTarget={settings.weeklyGoalCompletionTarget}
              subjectSessionGoals={settings.subjectSessionGoals}
              isDark={isDark}
              subjectPreferences={settings.subjectPreferences}
              dailyStreakGoalMinutes={settings.dailyStreakGoalMinutes}
              streakFreezeDates={settings.streakFreezeDates ?? []}
              onOpenNewSession={() => handleOpenNewSession()}
              onOpenNewSessionForDate={(dateStr) =>
                handleOpenNewSession(undefined, undefined, dateStr)
              }
              onExportPdf={(filename) =>
                addToast('success', `Exported weekly PDF report (${filename}).`)
              }
              onExportReportCardPdf={handleExportWeeklyReportCardPdf}
            />
          )}

          {activeSection === 'pdf-study' && (
            <PdfStudyView
              onNavigate={setActiveSection}
              onCreateNote={handleCreateNote}
              onNotify={addToast}
              onSaveGeneratedFlashcards={handleSaveGeneratedFlashcards}
              onSaveGeneratedQuizQuestions={handleSaveGeneratedQuizQuestions}
              onOpenInAiAssistant={(params) => {
                setAiInitialContext({
                  tab: 'doc-analyzer',
                  blobId: params.blobId,
                  subject: params.subject,
                  chapter: params.chapter,
                });
                setActiveSection('ai-assistant');
              }}
              subjects={existingSubjects}
              flashcardDecks={flashcardDecks}
              isOnline={effectiveIsOnline}
            />
          )}

          {activeSection === 'readiness' && (
            <ProgressHubView
              studentName={authUser?.displayName || 'StudySprint Scholar'}
              exams={exams}
              chapters={chapters}
              sessions={sessions}
              quizAttempts={quizAttempts}
              flashcards={flashcards}
              settings={settings}
              studyStreakDays={analytics.studyStreakDays}
              hoursThisWeek={analytics.totalHoursLast7Days}
              onUpdateSettings={handleUpdateSettingsPartial}
              onNavigateToExamPrep={() => setActiveSection('exam-prep')}
              onNotify={addToast}
            />
          )}

          {activeSection === 'goals' && (
            <GoalsView
              analytics={analytics}
              weeklyGoalHours={settings.weeklyGoalHours}
              weeklyGoalCompletionTarget={settings.weeklyGoalCompletionTarget}
              subjectSessionGoals={settings.subjectSessionGoals}
              subjectPreferences={settings.subjectPreferences}
              goalRingPulseActive={goalRingPulseActive}
              onUpdateGoal={handleUpdateGoal}
              onUpdateCompletionTarget={handleUpdateCompletionTarget}
              onSetSubjectSessionGoal={handleSetSubjectSessionGoal}
              onRemoveSubjectSessionGoal={handleRemoveSubjectSessionGoal}
              exams={exams}
              onAddExam={handleAddExam}
              onUpdateExam={handleUpdateExam}
              onDeleteExam={handleDeleteExam}
              focusTimer={focusTimer}
              ambientSound={ambientSound}
              availableSubjects={existingSubjects}
              onSwitchTimerMode={handleSwitchTimerMode}
              onUpdateTimerDuration={handleUpdateTimerDuration}
              onChangeTimerSubject={handleChangeTimerSubjectWithPreset}
              onToggleTimerRunning={handleToggleTimerRunning}
              onResetTimer={handleResetTimer}
              onRequestSaveElapsedFocus={handleRequestSaveElapsedFocus}
              onToggleAutoCycleBreaks={handleToggleAutoCycleBreaks}
              onSelectAmbientSound={handleSelectAmbientSound}
              onToggleAmbientSound={handleToggleAmbientSound}
              onChangeAmbientVolume={handleChangeAmbientVolume}
              subjectPomodoroPresets={settings.subjectPomodoroPresets}
              onSaveSubjectPomodoroPreset={handleSaveSubjectPomodoroPreset}
              onOpenZenFocus={() => setZenFocusOpen(true)}
              lofiBeats={lofiBeats}
              onToggleLofiPlay={() => void handleToggleLofiBeats()}
              onSelectLofiTrack={(id, autoPlay) =>
                void handleSelectLofiTrack(id, autoPlay)
              }
              onNextLofiTrack={handleNextLofiTrack}
              onPrevLofiTrack={handlePrevLofiTrack}
              onChangeLofiVolume={handleChangeLofiVolume}
              onToggleLofiMute={handleToggleLofiMute}
              onToggleLofiSyncWithTimer={handleToggleLofiSyncWithTimer}
            />
          )}

          {activeSection === 'insights' && (
            <SmartInsightsView
              analytics={analytics}
              totalSessionsCount={sessions.length}
              subjectPreferences={settings.subjectPreferences}
              isOnline={effectiveIsOnline}
              onOpenNewSession={(subj) => handleOpenNewSession(subj)}
            />
          )}

          {activeSection === 'resources' && (
            <OnlineResourcesView
              isOnline={effectiveIsOnline}
              availableSubjects={existingSubjects}
              analytics={analytics}
              onAddChecklistTask={handleAddTask}
              onScheduleQuickBlock={(subj, topicText) => {
                const dow = new Date().getDay() as WeekdayNumber;
                handleAddPlannerBlock({
                  dayOfWeek: dow,
                  startTime: '18:00',
                  durationMinutes: 45,
                  subject: subj,
                  topic: topicText,
                });
              }}
              onOpenNewSession={(subj) => handleOpenNewSession(subj)}
              onNotify={addToast}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              sessions={sessions}
              settings={settings}
              exams={exams}
              tasks={tasks}
              plannerBlocks={plannerBlocks}
              quizQuestions={quizQuestions}
              quizAttempts={quizAttempts}
              flashcardDecks={flashcardDecks}
              flashcards={flashcards}
              notes={notes}
              subjects={subjects}
              chapters={chapters}
              aiChats={aiChats}
              holidayCountry={holidayCountry}
              storageDiagnostics={storageDiagnostics}
              onToggleReminders={handleToggleReminders}
              hasSampleData={hasSampleData}
              onSetTheme={handleSetTheme}
              onUpdateSubjectPreference={handleUpdateSubjectPreference}
              onResetSubjectPreferences={handleResetSubjectPreferences}
              onImportBackup={handleImportBackup}
              onLoadSampleData={handleLoadSampleData}
              onClearSampleData={handleClearSampleData}
              onRequestClearAll={() => setClearAllConfirmOpen(true)}
              onRequestPersistentStorage={() =>
                void handleRequestPersistentStorage()
              }
              onOpenTerms={() => setActiveSection('terms')}
              authUser={authUser}
              cloudSyncStatus={cloudSyncStatus}
              lastSyncedAt={lastSyncedAt}
              authBusy={authBusy}
              guestLocalCount={guestLocalCount}
              onSignInGoogle={() => void handleSignInGoogle()}
              onSignOut={() => void handleSignOut()}
              onUploadGuestData={() => void handleUploadGuestData()}
              onForceSyncNow={() => void handleTwoWayCloudSync()}
              isOnline={effectiveIsOnline}
              onUpdateSettings={handleUpdateSettingsPartial}
            />
          )}

          {activeSection === 'terms' && (
            <TermsView
              theme={settings.theme}
              systemPrefersDark={systemPrefersDark}
              onSetTheme={handleSetTheme}
              onBackToDashboard={() => {
                setActiveSection('dashboard');
                scrollToTop();
              }}
            />
          )}
          </div>
        </main>

        <footer className="border-t border-zinc-200 px-4 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800/80 sm:px-6 lg:px-8">
          <span>© 2026 StudySprint. All rights reserved.</span>
          <span aria-hidden="true" className="mx-2 text-zinc-400 dark:text-zinc-600">
            ·
          </span>
          <button
            type="button"
            onClick={() => setActiveSection('terms')}
            className="font-medium text-indigo-600 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400"
          >
            Terms &amp; Conditions
          </button>
        </footer>
      </div>

      {/* Streak Milestone Confetti Celebration */}
      <ConfettiBurst triggerKey={confettiTrigger} />

      {/* Clicked Box Detail Inspector Modal */}
      <BoxDetailModal
        detail={activeBoxDetail}
        onClose={() => setActiveBoxDetailId(null)}
        onNavigate={setActiveSection}
      />

      {/* Add / Edit Session Modal */}
      <SessionFormModal
        open={sessionModalOpen}
        editingSession={editingSession}
        presetDate={presetDate}
        presetSubject={presetSubject}
        presetMinutes={presetMinutes}
        presetTopic={presetTopic}
        presetConfidence={presetConfidence}
        presetReflectionNote={presetReflectionNote}
        existingSubjects={existingSubjects}
        onClose={() => {
          setSessionModalOpen(false);
          setEditingSession(null);
          setPresetDate(undefined);
          setPresetSubject(undefined);
          setPresetMinutes(undefined);
          setPresetTopic(undefined);
          setPresetConfidence(undefined);
          setPresetReflectionNote(undefined);
          setPendingLinkedBlock(null);
        }}
        onSubmit={handleSaveSessionFromModal}
        onOpenSubjectManager={() => {
          setSessionModalOpen(false);
          setSubjectManagerOpen(true);
        }}
      />

      {/* Add & Manage Subjects Modal */}
      <SubjectManagerModal
        open={subjectManagerOpen}
        selectedSubjects={existingSubjects}
        subjectPreferences={settings.subjectPreferences}
        subjectSessionGoals={settings.subjectSessionGoals}
        sessions={sessions}
        onClose={() => setSubjectManagerOpen(false)}
        onAddSubjects={handleAddSubjects}
        onRemoveSubject={handleRemoveSubject}
        onRemoveSubjects={handleRemoveSubjects}
        onReorderSubjects={handleReorderSubjects}
        onClearAllSubjects={handleClearAllSubjects}
        onResetDefaultSubjects={handleResetDefaultSubjects}
        onSetSubjectSessionGoal={handleSetSubjectSessionGoal}
        onRemoveSubjectSessionGoal={handleRemoveSubjectSessionGoal}
        onOpenLogSession={() => handleOpenNewSession()}
      />

      {/* Edit Study Goal Targets Modal */}
      <GoalTargetsModal
        open={goalTargetsModalOpen}
        analytics={analytics}
        availableSubjects={existingSubjects}
        subjectSessionGoals={settings.subjectSessionGoals}
        subjectPreferences={settings.subjectPreferences}
        onClose={() => setGoalTargetsModalOpen(false)}
        onUpdateGoalHours={handleUpdateGoal}
        onUpdateCompletionTarget={handleUpdateCompletionTarget}
        onSetSubjectSessionGoal={handleSetSubjectSessionGoal}
        onRemoveSubjectSessionGoal={handleRemoveSubjectSessionGoal}
      />

      {/* Post-Pomodoro Session Completion Dialog with Quick-Reflection Note */}
      <FocusCompletionModal
        pendingFocusLog={pendingFocusLog}
        onSaveDirect={({ confidence, reflectionNote }) => {
          if (pendingFocusLog) {
            const targetDate = pendingFocusLog.dateStr || getLocalDateString();
            const linked = pendingFocusLog.blockId
              ? {
                  blockId: pendingFocusLog.blockId,
                  dateStr: targetDate,
                  topic: pendingFocusLog.topic,
                }
              : undefined;
            handleQuickLogPomodoroSession(
              {
                date: targetDate,
                subject: pendingFocusLog.subject,
                topic: pendingFocusLog.topic || 'Pomodoro focus session',
                minutes: pendingFocusLog.minutes,
                confidence,
                reflectionNote: reflectionNote || undefined,
                source: 'timer',
                ...(linked
                  ? { sourceRefId: `${linked.blockId}::${linked.dateStr}` }
                  : {}),
                loggedAtHour: new Date().getHours(),
              },
              linked
            );
          }
          setPendingFocusLog(null);
          if (!focusTimer.isRunning) {
            handleResetTimer();
          }
        }}
        onOpenFullForm={({ confidence, reflectionNote }) => {
          if (pendingFocusLog) {
            const targetDate = pendingFocusLog.dateStr || getLocalDateString();
            handleOpenNewSession(
              pendingFocusLog.subject,
              pendingFocusLog.minutes,
              targetDate,
              pendingFocusLog.topic,
              pendingFocusLog.blockId
                ? {
                    blockId: pendingFocusLog.blockId,
                    dateStr: targetDate,
                    topic: pendingFocusLog.topic,
                  }
                : undefined,
              {
                confidence,
                reflectionNote: reflectionNote || undefined,
              }
            );
          }
          setPendingFocusLog(null);
          if (!focusTimer.isRunning) {
            handleResetTimer();
          }
        }}
        onDismiss={() => {
          setPendingFocusLog(null);
          if (!focusTimer.isRunning && focusTimer.secondsLeft === 0) {
            handleResetTimer();
          }
        }}
      />

      {/* Global Cmd+K Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        onNavigate={setActiveSection}
        onOpenNewSession={() => handleOpenNewSession()}
        onToggleTimerRunning={handleToggleTimerRunning}
        onToggleLofiPlay={() => void handleToggleLofiBeats()}
        onOpenZenFocus={() => setZenFocusOpen((prev) => !prev)}
        onStartMockExam={() => setMockExamState({ open: true })}
        onExportWeeklyPdf={handleExportWeeklyReportCardPdf}
        onExportCalendarIcs={handleExportCalendarIcs}
        onToggleTheme={handleToggleTheme}
        onSelectNote={(noteId) => {
          setPendingNoteSelectId(noteId);
          setActiveSection('notes');
        }}
        subjects={subjects}
        chapters={chapters}
        notes={notes}
        decks={flashcardDecks}
        tasks={tasks}
        exams={exams}
        quizQuestions={quizQuestions}
      />

      {/* Timed Mock Exam Modal */}
      <MockExamModal
        open={mockExamState.open}
        onClose={() => setMockExamState({ open: false })}
        exam={mockExamState.exam}
        linkedChapters={mockExamState.linkedChapters}
        availableSubjects={existingSubjects}
        quizBank={quizQuestions}
        subjectPreferences={settings.subjectPreferences}
        isOnline={effectiveIsOnline}
        onCompleteAttempt={handleCompleteQuizAttempt}
        onSaveGeneratedQuestions={handleSaveGeneratedQuizQuestions}
      />

      {/* Delete Single Session Confirmation */}
      <ConfirmDialog
        open={Boolean(sessionToDelete)}
        title="Delete Study Session?"
        description={
          sessionToDelete
            ? `Are you sure you want to delete your ${sessionToDelete.subject} session (${sessionToDelete.minutes} min on ${sessionToDelete.date})? All dashboard totals, charts, and alerts will recalculate immediately.`
            : ''
        }
        confirmLabel="Delete Session"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={handleConfirmDeleteSession}
        onCancel={() => setSessionToDelete(null)}
      />

      {/* Clear All Records Confirmation */}
      <ConfirmDialog
        open={clearAllConfirmOpen}
        title="Clear All Study Records?"
        description="This will permanently remove all saved study sessions from your browser storage. Consider exporting a JSON or CSV backup in Settings first."
        confirmLabel="Clear All Records"
        cancelLabel="Keep Records"
        variant="danger"
        onConfirm={handleConfirmClearAll}
        onCancel={() => setClearAllConfirmOpen(false)}
      />

      {/* Zen Focus Fullscreen Mode */}
      <ZenFocusModal
        open={zenFocusOpen}
        focusTimer={focusTimer}
        activeSubjects={existingSubjects}
        subjectPomodoroPresets={settings.subjectPomodoroPresets ?? {}}
        ambientSound={ambientSound}
        mixerMode={mixerMode}
        channelVolumes={channelVolumes}
        onClose={() => setZenFocusOpen(false)}
        onSwitchMode={handleSwitchTimerMode}
        onToggleRunning={handleToggleTimerRunning}
        onReset={handleResetTimer}
        onChangeSubject={handleChangeTimerSubjectWithPreset}
        onUpdateDuration={handleUpdateTimerDuration}
        onToggleAutoCycle={handleToggleAutoCycleBreaks}
        onSaveSubjectPreset={handleSaveSubjectPomodoroPreset}
        onApplySubjectPreset={handleApplySubjectPomodoroPreset}
        onToggleAmbient={handleToggleAmbientSound}
        onChangeAmbientVolume={handleChangeAmbientVolume}
        onSetChannelVolume={handleSetChannelVolume}
        onApplyMixPreset={handleApplyMixPreset}
        lofiBeats={lofiBeats}
        onToggleLofiPlay={() => void handleToggleLofiBeats()}
        onSelectLofiTrack={(id, autoPlay) =>
          void handleSelectLofiTrack(id, autoPlay)
        }
        onNextLofiTrack={handleNextLofiTrack}
        onPrevLofiTrack={handlePrevLofiTrack}
        onChangeLofiVolume={handleChangeLofiVolume}
        onToggleLofiMute={handleToggleLofiMute}
        onToggleLofiSyncWithTimer={handleToggleLofiSyncWithTimer}
        onLogFocusSession={(input) => {
          handleAddSession(input);
          setZenFocusOpen(false);
        }}
      />

      {/* Persistent Mini Focus Timer & Lo-Fi Beats Dock across study tabs */}
      <PersistentFocusDock
        visible={
          hasAcceptedTerms &&
          startupDone &&
          !zenFocusOpen &&
          activeSection !== 'dashboard' &&
          activeSection !== 'goals' &&
          activeSection !== 'terms'
        }
        focusTimer={focusTimer}
        lofiBeats={lofiBeats}
        ambientSound={ambientSound}
        onToggleTimerRunning={handleToggleTimerRunning}
        onResetTimer={handleResetTimer}
        onToggleLofiPlay={() => void handleToggleLofiBeats()}
        onNextLofiTrack={handleNextLofiTrack}
        onToggleAmbientSound={() => handleToggleAmbientSound()}
        onOpenZenFocus={() => setZenFocusOpen(true)}
        onOpenTimerPage={() => setActiveSection('goals')}
      />

      {/* Mobile Floating Quick Actions (Home Arrow + Zen Focus + Log Session) */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 lg:hidden">
        <button
          type="button"
          onClick={handleGoHome}
          title="Go to Home page"
          aria-label="Go to Home page"
          className="group inline-flex h-11 items-center gap-1 rounded-full border border-zinc-700/80 bg-[#141418] px-3 text-xs font-semibold text-zinc-200 shadow-lg transition-all duration-200 hover:border-orange-500/45 hover:text-orange-300"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
          <Home className="h-3.5 w-3.5 shrink-0 text-orange-400" />
        </button>
        <button
          type="button"
          onClick={() => setZenFocusOpen(true)}
          aria-label="Open Zen Focus Mode"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-indigo-500/40 bg-[#141418] px-3.5 text-xs font-semibold text-indigo-300 shadow-lg"
        >
          <Maximize2 className="h-4 w-4" />
          <span>Zen</span>
        </button>
        <button
          type="button"
          onClick={() => handleOpenNewSession()}
          aria-label="Quick log study session"
          className="inline-flex h-12 items-center gap-1.5 rounded-full bg-orange-600 px-4 text-xs font-semibold text-white shadow-xl hover:bg-orange-500"
        >
          <Plus className="h-4 w-4" />
          <span>Log Session</span>
        </button>
      </div>

      {/* Offline Mode Indicator Banner */}
      <OfflineIndicator
        isOnline={isOnline}
        manualOffline={preferredMode === 'offline'}
      />

      {/* Toast Notifications with Undo Support */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-3 bottom-16 z-50 flex flex-col gap-2 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:max-w-sm lg:bottom-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-xs font-medium text-zinc-900 shadow-xl dark:border-zinc-700 dark:bg-[#18181d] dark:text-zinc-100"
          >
            <div className="flex items-center gap-2.5">
              {toast.type === 'success' && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              )}
              {toast.type === 'error' && (
                <XCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
              )}
              {toast.type === 'info' && (
                <Info className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
              )}
              <span>{toast.message}</span>
            </div>
            <div className="flex items-center gap-1">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onUndo?.();
                    setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-1 text-[11px] font-semibold text-orange-700 hover:bg-orange-500/25 dark:text-orange-300"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>{toast.undoLabel || 'Undo'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                }
                aria-label="Dismiss notification"
                className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
