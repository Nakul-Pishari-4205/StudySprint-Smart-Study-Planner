import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  Cloud,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  HardDrive,
  LayoutGrid,
  Loader2,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  UserCircle2,
  Volume2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CloudSyncStatus } from '../services/cloudSync';
import {
  AIChatThread,
  AcademicSubject,
  AccentColorKey,
  DashboardWidgetPrefs,
  ExamCountdown,
  FlashcardDeck,
  FlashcardItem,
  PlannedStudyBlock,
  QuizAttemptRecord,
  QuizQuestion,
  StorageDiagnostics,
  StudyNote,
  StudySession,
  StudySettings,
  StudyTask,
  SubjectColorKey,
  SubjectIconKey,
  SyllabusChapter,
  ThemeMode,
} from '../types/study';
import { getLocalDateString } from '../utils/dateUtils';
import {
  formatStorageBytes,
  listChapters,
  listFlashcardDecks,
  listFlashcards,
  listStudyNotes,
  listSubjects,
} from '../utils/indexedDb';
import {
  ImportedBackupResult,
  computeBackupDuplicateStats,
  exportAllDataToJson,
  exportSessionsToCsv,
  parseImportedBackupJson,
} from '../utils/storage';
import {
  SUBJECT_COLORS,
  SUBJECT_ICONS,
  resolveSubjectPreference,
} from '../utils/subjectStyles';
import { CloudSyncStatusCard } from '../components/CloudSyncStatusCard';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SubjectBadge } from '../components/SubjectBadge';
import {
  isNotificationsSupported,
  requestReminderPermission,
} from '../utils/reminders';

interface SettingsViewProps {
  sessions: StudySession[];
  settings: StudySettings;
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  quizQuestions?: QuizQuestion[];
  quizAttempts?: QuizAttemptRecord[];
  flashcardDecks?: FlashcardDeck[];
  flashcards?: FlashcardItem[];
  notes?: StudyNote[];
  subjects?: AcademicSubject[];
  chapters?: SyllabusChapter[];
  aiChats?: AIChatThread[];
  holidayCountry?: string;
  storageDiagnostics?: StorageDiagnostics;
  onToggleReminders?: (enabled: boolean) => void;
  hasSampleData: boolean;
  onSetTheme: (theme: ThemeMode) => void;
  onUpdateSubjectPreference: (
    subject: string,
    color: SubjectColorKey,
    icon: SubjectIconKey
  ) => void;
  onResetSubjectPreferences: () => void;
  onImportBackup: (
    result: ImportedBackupResult,
    mode: 'replace' | 'merge'
  ) => void;
  onLoadSampleData: () => void;
  onClearSampleData: () => void;
  onRequestClearAll: () => void;
  onRequestPersistentStorage?: () => void;
  onOpenTerms: () => void;
  authUser?: User | null;
  cloudSyncStatus?: CloudSyncStatus;
  lastSyncedAt?: string | null;
  authBusy?: boolean;
  guestLocalCount?: number;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  onUploadGuestData?: () => void;
  onForceSyncNow?: () => void;
  isOnline?: boolean;
  onUpdateSettings?: (partial: Partial<StudySettings>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  sessions,
  settings,
  exams,
  tasks,
  plannerBlocks,
  quizQuestions = [],
  quizAttempts = [],
  flashcardDecks = [],
  flashcards = [],
  notes = [],
  subjects = [],
  chapters = [],
  aiChats = [],
  holidayCountry,
  storageDiagnostics,
  onToggleReminders,
  hasSampleData,
  onSetTheme,
  onUpdateSettings,
  onUpdateSubjectPreference,
  onResetSubjectPreferences,
  onImportBackup,
  onLoadSampleData,
  onClearSampleData,
  onRequestClearAll,
  onRequestPersistentStorage,
  onOpenTerms,
  authUser = null,
  cloudSyncStatus = 'guest',
  lastSyncedAt = null,
  authBusy = false,
  guestLocalCount = 0,
  onSignInGoogle,
  onSignOut,
  onUploadGuestData,
  onForceSyncNow,
  isOnline = true,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importError, setImportError] = useState<string>('');
  const [importSuccess, setImportSuccess] = useState<string>('');
  const [pendingImport, setPendingImport] =
    useState<ImportedBackupResult | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('Mathematics');
  const [customSubjectInput, setCustomSubjectInput] = useState<string>('');
  const [customSubjectError, setCustomSubjectError] = useState<string>('');

  const { selectedSubjects, subjectPreferences, theme } = settings;

  const availableSubjects = useMemo(() => {
    const set = new Set<string>(selectedSubjects);
    for (const s of sessions) {
      if (s.subject.trim()) set.add(s.subject.trim());
    }
    for (const key of Object.keys(subjectPreferences)) {
      if (key.trim()) set.add(key.trim());
    }
    return Array.from(set);
  }, [selectedSubjects, sessions, subjectPreferences]);

  const activeSubject = availableSubjects.includes(selectedSubject)
    ? selectedSubject
    : availableSubjects[0] ?? 'Mathematics';

  const activePref = resolveSubjectPreference(
    activeSubject,
    subjectPreferences
  );

  const handleAddCustomSubjectStyle = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customSubjectInput.trim();
    if (!trimmed) {
      setCustomSubjectError('Please enter a subject name.');
      return;
    }
    setCustomSubjectError('');
    const current = resolveSubjectPreference(trimmed, subjectPreferences);
    onUpdateSubjectPreference(trimmed, current.color, current.icon);
    setSelectedSubject(trimmed);
    setCustomSubjectInput('');
  };

  const triggerDownload = (
    content: string,
    filename: string,
    mimeType: string
  ) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportFullJson = async () => {
    const today = getLocalDateString();
    const isIdb = storageDiagnostics?.engine === 'indexeddb';
    const [
      idbDecks,
      idbCards,
      idbNotes,
      idbSubjects,
      idbChapters,
    ] = isIdb
      ? await Promise.all([
          listFlashcardDecks().catch(() => flashcardDecks),
          listFlashcards().catch(() => flashcards),
          listStudyNotes().catch(() => notes),
          listSubjects().catch(() => subjects),
          listChapters().catch(() => chapters),
        ])
      : [flashcardDecks, flashcards, notes, subjects, chapters];
    triggerDownload(
      exportAllDataToJson(
        sessions,
        settings,
        exams,
        tasks,
        plannerBlocks,
        quizQuestions,
        quizAttempts,
        idbDecks,
        idbCards,
        idbNotes,
        idbSubjects,
        idbChapters,
        aiChats,
        holidayCountry
      ),
      `studysprint-backup-${today}.json`,
      'application/json;charset=utf-8'
    );
  };

  const handleExportCsv = () => {
    const today = getLocalDateString();
    triggerDownload(
      exportSessionsToCsv(sessions),
      `studysprint-sessions-${today}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setImportError('');
    setImportSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseImportedBackupJson(text);
      const hasAnyExistingData =
        sessions.length > 0 ||
        exams.length > 0 ||
        tasks.length > 0 ||
        plannerBlocks.length > 0 ||
        quizQuestions.length > 0 ||
        quizAttempts.length > 0 ||
        flashcardDecks.length > 0 ||
        flashcards.length > 0 ||
        notes.length > 0 ||
        subjects.length > 0 ||
        chapters.length > 0 ||
        aiChats.length > 0;
      if (result.error) {
        setImportError(result.error);
      } else if (!hasAnyExistingData) {
        onImportBackup(result, 'replace');
        setImportSuccess(
          `Restored ${result.sessions.length} ${
            result.sessions.length === 1 ? 'session' : 'sessions'
          }${result.exams ? ` and ${result.exams.length} exams` : ''}${
            result.skippedSessions > 0
              ? ` (${result.skippedSessions} invalid entries skipped)`
              : ''
          }.`
        );
      } else {
        setPendingImport(result);
      }
    } catch {
      setImportError('Failed to read the selected file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const pendingDupStats = useMemo(() => {
    if (!pendingImport) return null;
    return computeBackupDuplicateStats(pendingImport, {
      sessions,
      exams,
      tasks,
      plannerBlocks,
      quizQuestions,
      flashcardDecks,
      flashcards,
      notes,
      subjects,
      chapters,
    });
  }, [
    pendingImport,
    sessions,
    exams,
    tasks,
    plannerBlocks,
    quizQuestions,
    flashcardDecks,
    flashcards,
    notes,
    subjects,
    chapters,
  ]);

  const confirmPendingImport = (mode: 'replace' | 'merge') => {
    if (!pendingImport) return;
    onImportBackup(pendingImport, mode);
    const parts: string[] = [
      `${pendingImport.sessions.length} sessions`,
    ];
    if (pendingImport.subjects?.length) {
      parts.push(`${pendingImport.subjects.length} subjects`);
    }
    if (pendingImport.chapters?.length) {
      parts.push(`${pendingImport.chapters.length} chapters`);
    }
    if (pendingImport.notes?.length) {
      parts.push(`${pendingImport.notes.length} notes`);
    }
    if (pendingImport.flashcardDecks?.length) {
      parts.push(`${pendingImport.flashcardDecks.length} decks`);
    }
    if (pendingImport.exams?.length) {
      parts.push(`${pendingImport.exams.length} exams`);
    }
    const skipped = pendingImport.skippedSessions;
    setImportSuccess(
      `${mode === 'replace' ? 'Replaced data with' : 'Merged'} ${parts.join(', ')}${
        skipped > 0 ? ` (${skipped} invalid entries skipped)` : ''
      }.`
    );
    setPendingImport(null);
  };

  const sampleCount = sessions.filter((s) => s.isSample).length;
  const userCount = sessions.length - sampleCount;

  const THEME_OPTIONS: Array<{
    id: ThemeMode;
    label: string;
    description: string;
    Icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'dark',
      label: 'Dark Mode',
      description: 'Low-glare charcoal surface (default)',
      Icon: Moon,
    },
    {
      id: 'light',
      label: 'Light Mode',
      description: 'Crisp high-contrast daylight palette',
      Icon: Sun,
    },
    {
      id: 'system',
      label: 'System Default',
      description: 'Matches your device appearance setting',
      Icon: Monitor,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800/80">
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Settings & Data Management
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Switch between Light, Dark, or System themes, customize subject
          badges, and export or restore full browser backups.
        </p>
      </div>

      {/* Google Account & Cloud Sync */}
      <section
        aria-labelledby="google-account-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            {authUser?.photoURL ? (
              <img
                src={authUser.photoURL}
                alt=""
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                {authUser ? (
                  <UserCircle2 className="h-5 w-5" />
                ) : (
                  <Cloud className="h-5 w-5" />
                )}
              </div>
            )}
            <div>
              <h2
                id="google-account-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                {authUser ? authUser.displayName || 'Google Account' : 'Google Account & Cloud Sync'}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {authUser ? (
                  <>
                    {authUser.email} ·{' '}
                    <span className="font-medium text-indigo-600 dark:text-indigo-400">
                      {cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
                        ? 'Syncing…'
                        : cloudSyncStatus === 'offline'
                          ? 'Offline (will sync when online)'
                          : cloudSyncStatus === 'error'
                            ? 'Sync error — retry available'
                            : lastSyncedAt
                              ? `Synced ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                              : 'Connected'}
                    </span>
                  </>
                ) : (
                  'Sign in with Google to save and sync your own sessions, planner blocks, tasks, syllabus, flashcards, quizzes, and notes across devices. Guest Mode remains available offline.'
                )}
              </p>
              {authUser && (
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Manage your signed-in Google account below or switch back to offline Guest Mode anytime.
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authUser ? (
              <>
                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    disabled={authBusy}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/20 disabled:opacity-60 dark:text-red-300 whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                )}
              </>
            ) : (
              onSignInGoogle && (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  disabled={authBusy}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
                >
                  {authBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LogIn className="h-3.5 w-3.5" />
                  )}
                  <span>{authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Dedicated Cloud Sync Status Card */}
      <CloudSyncStatusCard
        variant="settings"
        authUser={authUser}
        cloudSyncStatus={cloudSyncStatus}
        lastSyncedAt={lastSyncedAt}
        authBusy={authBusy}
        guestLocalCount={guestLocalCount}
        isOnline={isOnline}
        counts={{
          sessions: sessions.length,
          tasks: tasks.length,
          plannerBlocks: plannerBlocks.length,
          subjects: subjects.length,
          notes: notes.length,
          flashcards: flashcards.length,
          quizQuestions: quizQuestions.length,
        }}
        onSignInGoogle={onSignInGoogle}
        onForceSyncNow={onForceSyncNow}
        onUploadGuestData={onUploadGuestData}
      />

      {/* Appearance & Theme Selector */}
      <section
        aria-labelledby="theme-settings-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Sun className="h-4 w-4 text-orange-500 dark:text-orange-400" />
          <h2
            id="theme-settings-heading"
            className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
          >
            Appearance & Theme
          </h2>
        </div>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Your theme preference is saved automatically in browser LocalStorage
          and applied across every page, chart, and dialog.
        </p>

        <div
          role="radiogroup"
          aria-label="Application theme mode"
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
        >
          {THEME_OPTIONS.map(({ id, label, description, Icon }) => {
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSetTheme(id)}
                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                  active
                    ? 'border-orange-500 bg-orange-500/10'
                    : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12] dark:hover:border-zinc-700'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                    active
                      ? 'border-orange-500/40 bg-orange-500/15 text-orange-600 dark:text-orange-400'
                      : 'border-zinc-200 bg-white text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {label}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                    {description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Accent Theme, Density, Timer Chime & Dashboard Widgets */}
        {onUpdateSettings && (
          <div className="mt-6 space-y-5 border-t border-zinc-200 pt-5 dark:border-zinc-800/80">
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              {/* Accent Theme Swatches */}
              <div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Accent Highlight
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Adjusts card ambient glow across the workspace.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'orange', label: 'Orange', dot: 'bg-orange-500' },
                      { id: 'indigo', label: 'Indigo', dot: 'bg-indigo-500' },
                      { id: 'teal', label: 'Teal', dot: 'bg-teal-500' },
                      { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-500' },
                      { id: 'rose', label: 'Rose', dot: 'bg-rose-500' },
                    ] as Array<{ id: AccentColorKey; label: string; dot: string }>
                  ).map((acc) => {
                    const active = (settings.accentColor ?? 'orange') === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => onUpdateSettings({ accentColor: acc.id })}
                        aria-pressed={active}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-zinc-900 bg-zinc-100 text-zinc-900 dark:border-white dark:bg-zinc-800 dark:text-white'
                            : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300'
                        }`}
                      >
                        <span className={`h-3 w-3 rounded-full ${acc.dot}`} />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Interface Density */}
              <div>
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Interface Density
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Tighter card padding to see more at once.
                </p>
                <div className="mt-2.5 inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <button
                    type="button"
                    aria-pressed={!settings.compactMode}
                    onClick={() => onUpdateSettings({ compactMode: false })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      !settings.compactMode
                        ? 'bg-orange-600 text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Comfortable
                  </button>
                  <button
                    type="button"
                    aria-pressed={Boolean(settings.compactMode)}
                    onClick={() => onUpdateSettings({ compactMode: true })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      settings.compactMode
                        ? 'bg-orange-600 text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Compact
                  </button>
                </div>
              </div>

              {/* Focus Timer Completion Chime */}
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  <Volume2 className="h-3.5 w-3.5 text-teal-500" />
                  Focus Timer Completion Chime
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Play a soft chime when focus or break ends.
                </p>
                <div className="mt-2.5 inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <button
                    type="button"
                    aria-pressed={settings.timerChimeEnabled !== false}
                    onClick={() => onUpdateSettings({ timerChimeEnabled: true })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      settings.timerChimeEnabled !== false
                        ? 'bg-teal-600 text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Sound On
                  </button>
                  <button
                    type="button"
                    aria-pressed={settings.timerChimeEnabled === false}
                    onClick={() => onUpdateSettings({ timerChimeEnabled: false })}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      settings.timerChimeEnabled === false
                        ? 'bg-zinc-700 text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                    }`}
                  >
                    Muted
                  </button>
                </div>
              </div>
            </div>

            {/* Dashboard Widget Visibility */}
            <div>
              <div className="flex items-center gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5 text-indigo-500" />
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Dashboard Widget Visibility
                </p>
              </div>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Choose which widgets appear on your Home Dashboard.
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    { key: 'showQuickPomodoro', label: 'Quick-Start Pomodoro' },
                    { key: 'showTodayPlanner', label: "Today's Study Plan" },
                    { key: 'showStreakWidgets', label: 'Streak & 30-Day Calendar' },
                    { key: 'showUpcomingExams', label: 'Upcoming Exams' },
                    { key: 'showChecklist', label: 'Daily Study Checklist' },
                    { key: 'showSmartAlerts', label: 'Smart Study Alerts' },
                  ] as Array<{ key: keyof DashboardWidgetPrefs; label: string }>
                ).map((item) => {
                  const widgets = settings.dashboardWidgets ?? {};
                  const visible = widgets[item.key] !== false;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      role="switch"
                      aria-checked={visible}
                      onClick={() =>
                        onUpdateSettings({
                          dashboardWidgets: {
                            ...widgets,
                            [item.key]: !visible,
                          },
                        })
                      }
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                        visible
                          ? 'border-indigo-500/40 bg-indigo-500/10 text-zinc-900 dark:text-zinc-100'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-500 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`font-mono-tabular text-[11px] font-semibold ${
                          visible
                            ? 'text-indigo-600 dark:text-indigo-400'
                            : 'text-zinc-400'
                        }`}
                      >
                        {visible ? 'Shown' : 'Hidden'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Subject Badge Color & Icon Customization */}
      <section
        aria-labelledby="subject-appearance-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Palette className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <h2
                id="subject-appearance-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Subject Badge Colors & Icons
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Personalize badge colors and icons for better visual organization
              across your dashboard, history, and charts.
            </p>
          </div>

          {Object.keys(subjectPreferences).length > 0 && (
            <button
              type="button"
              onClick={onResetSubjectPreferences}
              className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:self-auto whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Subject List Selector */}
          <div className="space-y-3 lg:col-span-5">
            <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
              1. Select a subject to customize
            </p>
            <div className="flex flex-wrap gap-2">
              {availableSubjects.map((subj) => {
                const isSelected = subj === activeSubject;
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSelectedSubject(subj)}
                    aria-pressed={isSelected}
                    className={`rounded-lg border p-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10 dark:bg-zinc-800/80'
                        : 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#0E0E12] dark:hover:border-zinc-700'
                    }`}
                  >
                    <SubjectBadge
                      subject={subj}
                      preferences={subjectPreferences}
                      size="sm"
                    />
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={handleAddCustomSubjectStyle}
              noValidate
              className="pt-2"
            >
              <label
                htmlFor="custom-subject-style-input"
                className="mb-1.5 block text-xs text-zinc-600 dark:text-zinc-400"
              >
                Or customize a custom subject name
              </label>
              <div className="flex gap-2">
                <input
                  id="custom-subject-style-input"
                  type="text"
                  maxLength={50}
                  placeholder="e.g. Physics, Economics"
                  value={customSubjectInput}
                  onChange={(e) => {
                    setCustomSubjectInput(e.target.value);
                    if (customSubjectError) setCustomSubjectError('');
                  }}
                  className="min-h-[40px] w-full min-w-0 flex-1 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
                />
                <button
                  type="submit"
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
              {customSubjectError && (
                <p
                  className="mt-1 text-xs text-red-600 dark:text-red-400"
                  role="alert"
                >
                  {customSubjectError}
                </p>
              )}
            </form>
          </div>

          {/* Color & Icon Picker */}
          <div className="space-y-5 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13] sm:p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Preview for{' '}
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {activeSubject}
                </span>
              </span>
              <SubjectBadge
                subject={activeSubject}
                preferences={subjectPreferences}
                size="md"
              />
            </div>

            {/* Color Swatches */}
            <div>
              <p className="mb-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                2. Choose Badge & Chart Color
              </p>
              <div
                role="radiogroup"
                aria-label={`Badge color for ${activeSubject}`}
                className="flex flex-wrap gap-2.5"
              >
                {SUBJECT_COLORS.map((colorOpt) => {
                  const selected = activePref.color === colorOpt.key;
                  return (
                    <button
                      key={colorOpt.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={colorOpt.label}
                      title={colorOpt.label}
                      onClick={() =>
                        onUpdateSubjectPreference(
                          activeSubject,
                          colorOpt.key,
                          activePref.icon
                        )
                      }
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                        selected
                          ? 'scale-105 border-zinc-900 bg-zinc-200 dark:border-white dark:bg-zinc-800'
                          : 'border-zinc-300 bg-white hover:border-zinc-400 dark:border-zinc-700/80 dark:bg-zinc-900 dark:hover:border-zinc-500'
                      }`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full ${colorOpt.swatchClass}`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Icon Selector */}
            <div>
              <p className="mb-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                3. Choose Subject Icon
              </p>
              <div
                role="radiogroup"
                aria-label={`Icon for ${activeSubject}`}
                className="grid grid-cols-3 gap-2 min-[400px]:grid-cols-4 sm:grid-cols-6"
              >
                {SUBJECT_ICONS.map((iconOpt) => {
                  const IconComponent = iconOpt.Icon;
                  const selected = activePref.icon === iconOpt.key;
                  return (
                    <button
                      key={iconOpt.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={iconOpt.label}
                      title={iconOpt.label}
                      onClick={() =>
                        onUpdateSubjectPreference(
                          activeSubject,
                          activePref.color,
                          iconOpt.key
                        )
                      }
                      className={`flex min-h-[42px] flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                        selected
                          ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/15 dark:text-orange-300'
                          : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900/80 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-200'
                      }`}
                    >
                      <IconComponent className="h-4 w-4" />
                      <span className="max-w-full truncate text-[10px]">
                        {iconOpt.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Export & Import */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="export-data-heading"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="export-data-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Export Backup & Study Records
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Export all application data (study sessions, planner blocks, tasks,
            syllabus, flashcards, quizzes, notes, goals, theme, and exams) as JSON,
            or export study records as CSV. Binary file attachments (PDFs/images) stay
            in browser IndexedDB.
          </p>

          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportFullJson}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              <FileJson className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <span>Export Full Backup (JSON)</span>
            </button>

            <button
              type="button"
              disabled={sessions.length === 0}
              onClick={handleExportCsv}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <span>Export Records (CSV)</span>
            </button>
          </div>
        </section>

        <section
          aria-labelledby="import-data-heading"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="import-data-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Import Data (JSON)
            </h2>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Restore a previously exported StudySprint JSON backup. Every
            record is validated and you will be asked to confirm before
            replacing existing data.
          </p>

          <div className="mt-5">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="sr-only"
              id="import-json-input"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-zinc-300 bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <Upload className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <span>Choose JSON Backup</span>
            </button>

            {importError && (
              <p
                className="mt-3 text-xs text-red-600 dark:text-red-400"
                role="alert"
              >
                {importError}
              </p>
            )}
            {importSuccess && (
              <p
                className="mt-3 text-xs text-emerald-600 dark:text-emerald-400"
                role="status"
              >
                {importSuccess}
              </p>
            )}
          </div>
        </section>
      </div>

      {/* Sample Data & Storage Management */}
      <section
        aria-labelledby="sample-data-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <h2
                id="sample-data-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Demonstration Data & Browser Storage
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Load fictional sample study sessions to explore charts, weekly
              goals, and inactivity alerts without overwriting your own records.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400 font-mono-tabular">
              <span>Your records: {userCount}</span>
              <span aria-hidden="true">·</span>
              <span>Sample records: {sampleCount}</span>
              <span aria-hidden="true">·</span>
              <span>Planned blocks: {plannerBlocks.length}</span>
              <span aria-hidden="true">·</span>
              <span>Quiz items: {quizQuestions.length}</span>
              <span aria-hidden="true">·</span>
              <span>Exams: {exams.length}</span>
            </div>

            <div className="mt-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  <HardDrive className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                  <span>
                    Engine:{' '}
                    {storageDiagnostics?.engine === 'indexeddb'
                      ? 'IndexedDB (High Capacity)'
                      : 'Browser LocalStorage (Fallback)'}
                  </span>
                </div>
                {storageDiagnostics?.migratedFromLocalStorage && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    <span>
                      Auto-migrated{' '}
                      {storageDiagnostics.migratedRecordsCount > 0
                        ? `(${storageDiagnostics.migratedRecordsCount} records)`
                        : 'ready'}
                    </span>
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-600 dark:text-zinc-400 font-mono-tabular">
                <span>
                  Used: {formatStorageBytes(storageDiagnostics?.usageBytes)}
                  {storageDiagnostics?.quotaBytes
                    ? ` / ${formatStorageBytes(storageDiagnostics.quotaBytes)}`
                    : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Subjects: {storageDiagnostics?.counts.subjects ?? subjects.length} (
                  {storageDiagnostics?.counts.chapters ?? chapters.length} chapters)
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Flashcard decks: {storageDiagnostics?.counts.flashcardDecks ?? flashcardDecks.length} (
                  {storageDiagnostics?.counts.flashcards ?? flashcards.length} cards)
                </span>
                <span aria-hidden="true">·</span>
                <span>Notes: {storageDiagnostics?.counts.notes ?? notes.length}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Attachments: {storageDiagnostics?.counts.attachments ?? 0} (
                  {formatStorageBytes(storageDiagnostics?.counts.attachmentBytes ?? 0)})
                </span>
              </div>

              {storageDiagnostics?.engine === 'indexeddb' &&
                onRequestPersistentStorage && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200/80 pt-2 dark:border-zinc-800/80">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {storageDiagnostics.persisted
                        ? 'Storage is pinned against automatic browser cache eviction.'
                        : 'Pin storage so large decks, PDFs, and notes stay safe during disk cleanup.'}
                    </span>
                    {!storageDiagnostics.persisted && (
                      <button
                        type="button"
                        onClick={onRequestPersistentStorage}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300"
                      >
                        <ShieldCheck className="h-3 w-3" />
                        <span>Pin Browser Storage</span>
                      </button>
                    )}
                  </div>
                )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onLoadSampleData}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/12 px-3.5 py-2 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Load Sample Data</span>
            </button>

            {hasSampleData && (
              <button
                type="button"
                onClick={onClearSampleData}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span>Clear Sample Data</span>
              </button>
            )}

            {sessions.length > 0 && (
              <button
                type="button"
                onClick={onRequestClearAll}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 whitespace-nowrap dark:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear All Data</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Daily Browser Reminders */}
      {onToggleReminders && (
        <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Daily Browser Reminders
                </h2>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  Get one gentle alert per day when flashcards are due or an exam is within 3 days.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!isNotificationsSupported()}
              onClick={() => {
                const next = !settings.remindersEnabled;
                if (next) {
                  void requestReminderPermission().then((perm) => {
                    if (perm === 'granted') {
                      onToggleReminders(true);
                    } else {
                      onToggleReminders(false);
                    }
                  });
                } else {
                  onToggleReminders(false);
                }
              }}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                settings.remindersEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'border border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              {!isNotificationsSupported()
                ? 'Not Supported'
                : settings.remindersEnabled
                  ? 'Enabled'
                  : 'Enable Reminders'}
            </button>
          </div>
        </section>
      )}

      {/* About Section */}
      <section
        aria-labelledby="about-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 via-teal-500 to-orange-500 text-white">
            <BookOpen className="h-4 w-4" />
          </div>
          <div>
            <h2
              id="about-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              About StudySprint
            </h2>
            <p className="mt-1 text-sm text-zinc-800 dark:text-zinc-300">
              StudySprint — Smart Study Planner
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Plan Smarter. Study Better. Achieve More.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Built for the IAIB 2026 Screening Project (BUILD – Education).
              StudySprint works both online and offline using high-capacity
              browser IndexedDB and LocalStorage, with optional Google Sign-In
              to securely back up and sync your study data across devices.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-xs font-medium text-zinc-800 dark:text-zinc-300">
                Developed by Pishari Nakul
              </p>
              <span aria-hidden="true" className="text-zinc-400 dark:text-zinc-600">
                ·
              </span>
              <button
                type="button"
                onClick={onOpenTerms}
                className="text-xs font-semibold text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400"
              >
                Read Terms &amp; Conditions
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Import Preview Modal with Duplicate Detection & Merge vs Replace */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="backup-preview-title"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#141418]">
            <h3
              id="backup-preview-title"
              className="font-display text-base font-bold text-zinc-900 dark:text-zinc-50"
            >
              Restore StudySprint Backup
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              Preview validated records before importing. Choose{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                Merge
              </span>{' '}
              to keep existing records and skip duplicates, or{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                Replace
              </span>{' '}
              to overwrite.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3 font-mono-tabular text-xs text-zinc-700 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300">
              <span>Sessions: {pendingImport.sessions.length}</span>
              <span>Tasks: {pendingImport.tasks?.length ?? 0}</span>
              <span>Subjects: {pendingImport.subjects?.length ?? 0}</span>
              <span>Chapters: {pendingImport.chapters?.length ?? 0}</span>
              <span>Notes: {pendingImport.notes?.length ?? 0}</span>
              <span>Decks: {pendingImport.flashcardDecks?.length ?? 0}</span>
              <span>Flashcards: {pendingImport.flashcards?.length ?? 0}</span>
              <span>Quiz Qs: {pendingImport.quizQuestions?.length ?? 0}</span>
            </div>

            {pendingDupStats && pendingDupStats.totalDuplicates > 0 && (
              <p className="mt-2.5 text-xs font-medium text-amber-700 dark:text-amber-400">
                Duplicate check: {pendingDupStats.totalDuplicates} matching{' '}
                {pendingDupStats.totalDuplicates === 1 ? 'record' : 'records'}{' '}
                already exist and will be skipped during Merge.
              </p>
            )}

            {pendingImport.skippedSessions > 0 && (
              <p className="mt-1 text-xs text-zinc-500">
                {pendingImport.skippedSessions} invalid session entries were ignored.
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="min-h-[38px] rounded-lg border border-zinc-300 px-3.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmPendingImport('merge')}
                className="min-h-[38px] rounded-lg border border-teal-500/40 bg-teal-500/15 px-3.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/25 dark:text-teal-300"
              >
                Merge (Skip Dupes)
              </button>
              <button
                type="button"
                onClick={() => confirmPendingImport('replace')}
                className="min-h-[38px] rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
              >
                Replace Existing
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
