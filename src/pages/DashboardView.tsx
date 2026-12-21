import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Flame,
  HelpCircle,
  Lightbulb,
  Loader2,
  LogIn,
  Plus,
  ShieldAlert,
  Target,
  Trash2,
  UploadCloud,
  UserCheck,
  UserCircle2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CloudSyncStatus } from '../services/cloudSync';
import type { LofiBeatsState } from '../hooks/useLofiBeats';
import type { LofiTrackId } from '../utils/lofiBeatsEngine';
import {
  AmbientSoundState,
  AmbientSoundType,
  AppConnectivityMode,
  DashboardWidgetPrefs,
  ExamCountdown,
  FocusTimerMode,
  FocusTimerState,
  LinkedPlannerTimerTarget,
  NavSection,
  PlannedStudyBlock,
  StreakMilestone,
  StudyMilestone,
  StudyNoteInput,
  StudySession,
  StudySessionInput,
  StudyTask,
  SubjectPreferencesMap,
} from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import {
  daysBetweenLocalDates,
  formatCurrentHeaderDate,
  formatHoursClean,
  formatMinutesAsDuration,
  formatReadableDate,
  getLocalDateString,
} from '../utils/dateUtils';
import {
  CloudSyncCounts,
  CloudSyncStatusCard,
} from '../components/CloudSyncStatusCard';
import { DailyStreakWidget } from '../components/DailyStreakWidget';
import { DashboardQuickPomodoro } from '../components/DashboardQuickPomodoro';
import { HowToUseGuide } from '../components/HowToUseGuide';
import { QuickNotesScratchpad } from '../components/QuickNotesScratchpad';
import { StatCards } from '../components/StatCards';
import { StreakCalendar30Days } from '../components/StreakCalendar30Days';
import { StudyMilestones } from '../components/StudyMilestones';
import { StudyTasksWidget } from '../components/StudyTasksWidget';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectChart } from '../components/SubjectChart';
import { TodayFocusCommandBar } from '../components/TodayFocusCommandBar';
import { TodayPlannerCard } from '../components/TodayPlannerCard';
import { WeeklyAiInsightsWidget } from '../components/WeeklyAiInsightsWidget';
import { WeeklyGoalProgressRing } from '../components/WeeklyGoalProgressRing';

interface DashboardViewProps {
  analytics: DashboardAnalytics;
  sessions: StudySession[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  availableSubjects: string[];
  subjectSessionGoals: Record<string, number>;
  focusTimer: FocusTimerState;
  ambientSound: AmbientSoundState;
  isDark: boolean;
  subjectPreferences: SubjectPreferencesMap;
  lofiBeats?: LofiBeatsState;
  onToggleLofiPlay?: () => void;
  onSelectLofiTrack?: (
    trackId: LofiTrackId,
    autoPlayIfPaused?: boolean
  ) => void;
  onNextLofiTrack?: () => void;
  onPrevLofiTrack?: () => void;
  onChangeLofiVolume?: (volume: number) => void;
  onToggleLofiMute?: () => void;
  onToggleLofiSyncWithTimer?: () => void;
  hasSampleData: boolean;
  streakPulseActive: boolean;
  goalRingPulseActive?: boolean;
  celebratedMilestone: StudyMilestone | null;
  celebratedStreakMilestone: StreakMilestone | null;
  onSelectCelebration: (milestone: StudyMilestone) => void;
  onDismissCelebration: () => void;
  onCelebrateStreakMilestone: (milestone: StreakMilestone) => void;
  onDismissStreakCelebration: () => void;
  onOpenNewSession: (presetSubject?: string) => void;
  onEditSession: (session: StudySession) => void;
  onRequestDeleteSession: (session: StudySession) => void;
  onNavigate: (section: NavSection) => void;
  onClearSampleData: () => void;
  onToggleTimerRunning: () => void;
  onSwitchTimerMode: (mode: FocusTimerMode) => void;
  onUpdateTimerDuration: (mode: FocusTimerMode, minutes: number) => void;
  onChangeTimerSubject: (subject: string) => void;
  onResetTimer: () => void;
  onToggleAutoCycleBreaks: () => void;
  onQuickLogPomodoroSession: (
    input: StudySessionInput,
    linkedBlock?: LinkedPlannerTimerTarget
  ) => void;
  onOpenZenFocus: () => void;
  onSelectAmbientSound: (sound: AmbientSoundType) => void;
  onToggleAmbientSound: () => void;
  onAddTask: (title: string, subject: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onClearCompletedTasks: () => void;
  onSaveQuickNote?: (input: StudyNoteInput) => void;
  onUpdateGoalHours: (newGoalHours: number) => void;
  onUpdateCompletionTarget: (newTargetPercent: number) => void;
  onSetSubjectSessionGoal: (subject: string, targetSessions: number) => void;
  onRemoveSubjectSessionGoal: (subject: string) => void;
  onUpdateDailyStreakGoalMinutes: (minutes: number) => void;
  onOpenNewSessionForDate: (dateStr: string) => void;
  onOpenGoalTargets: () => void;
  onTogglePlannerBlockComplete: (id: string, dateStr: string) => void;
  onAutoGeneratePlanner: () => void;
  onOpenBlockSession: (
    subject: string,
    durationMinutes: number,
    dateStr: string,
    topic?: string,
    blockId?: string
  ) => void;
  onStartBlockTimer?: (params: {
    subject: string;
    durationMinutes: number;
    blockId: string;
    dateStr: string;
    topic?: string;
  }) => void;
  quizAnalytics?: QuizAnalyticsSummary;
  dueFlashcardsCount?: number;
  notesCount?: number;
  urgentTasksCount?: number;
  preferredMode?: AppConnectivityMode;
  browserOnline?: boolean;
  onChangePreferredMode?: (mode: AppConnectivityMode) => void;
  authUser?: User | null;
  cloudSyncStatus?: CloudSyncStatus;
  lastSyncedAt?: string | null;
  authBusy?: boolean;
  guestLocalCount?: number;
  syncCounts?: CloudSyncCounts;
  onSignInGoogle?: () => void;
  onUploadGuestData?: () => void;
  onForceSyncNow?: () => void;
  onStartPriorityTimer?: (subject: string, minutes?: number) => void;
  dashboardWidgets?: DashboardWidgetPrefs;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  analytics,
  sessions,
  exams,
  tasks,
  plannerBlocks,
  availableSubjects,
  subjectSessionGoals,
  focusTimer,
  ambientSound,
  isDark,
  subjectPreferences,
  lofiBeats,
  onToggleLofiPlay,
  onSelectLofiTrack,
  onNextLofiTrack,
  onPrevLofiTrack,
  onChangeLofiVolume,
  onToggleLofiMute,
  onToggleLofiSyncWithTimer,
  hasSampleData,
  streakPulseActive,
  goalRingPulseActive = false,
  celebratedMilestone,
  celebratedStreakMilestone,
  onSelectCelebration,
  onDismissCelebration,
  onCelebrateStreakMilestone,
  onDismissStreakCelebration,
  onOpenNewSession,
  onEditSession,
  onRequestDeleteSession,
  onNavigate,
  onClearSampleData,
  onToggleTimerRunning,
  onSwitchTimerMode,
  onUpdateTimerDuration,
  onChangeTimerSubject,
  onResetTimer,
  onToggleAutoCycleBreaks,
  onQuickLogPomodoroSession,
  onOpenZenFocus,
  onSelectAmbientSound,
  onToggleAmbientSound,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onClearCompletedTasks,
  onSaveQuickNote,
  onUpdateGoalHours,
  onUpdateCompletionTarget,
  onSetSubjectSessionGoal,
  onRemoveSubjectSessionGoal,
  onUpdateDailyStreakGoalMinutes,
  onOpenNewSessionForDate,
  onOpenGoalTargets,
  onTogglePlannerBlockComplete,
  onAutoGeneratePlanner,
  onOpenBlockSession,
  onStartBlockTimer,
  quizAnalytics,
  dueFlashcardsCount = 0,
  notesCount = 0,
  urgentTasksCount = 0,
  preferredMode = 'online',
  browserOnline = true,
  onChangePreferredMode,
  authUser = null,
  cloudSyncStatus = 'guest',
  lastSyncedAt = null,
  authBusy = false,
  guestLocalCount = 0,
  syncCounts,
  onSignInGoogle,
  onUploadGuestData,
  onForceSyncNow,
  onStartPriorityTimer,
  dashboardWidgets,
}) => {
  const showQuickPomodoro = dashboardWidgets?.showQuickPomodoro !== false;
  const showTodayPlanner = dashboardWidgets?.showTodayPlanner !== false;
  const showStreakWidgets = dashboardWidgets?.showStreakWidgets !== false;
  const showUpcomingExams = dashboardWidgets?.showUpcomingExams !== false;
  const showChecklist = dashboardWidgets?.showChecklist !== false;
  const showSmartAlerts = dashboardWidgets?.showSmartAlerts !== false;
  const currentDateLabel = formatCurrentHeaderDate();
  const todayStr = getLocalDateString();
  const cappedProgress = Math.min(100, analytics.goalCompletionPercent);
  const [recentSubjectFilter, setRecentSubjectFilter] = useState<string>('ALL');

  const toggleRecentSubjectFilter = (subject: string) => {
    setRecentSubjectFilter((prev) => (prev === subject ? 'ALL' : subject));
  };

  useEffect(() => {
    if (
      recentSubjectFilter !== 'ALL' &&
      !sessions.some((s) => s.subject === recentSubjectFilter)
    ) {
      setRecentSubjectFilter('ALL');
    }
  }, [recentSubjectFilter, sessions]);

  const matchingRecentSessions =
    recentSubjectFilter === 'ALL'
      ? sessions
      : sessions.filter((s) => s.subject === recentSubjectFilter);
  const recentSessions = matchingRecentSessions.slice(0, 5);

  const upcomingExams = exams
    .filter((exam) => daysBetweenLocalDates(todayStr, exam.date) >= 0)
    .slice(0, 3);

  const topRevisionReminder = analytics.revisionReminders[0] ?? null;
  const topCoachSuggestion = analytics.coachSuggestions[0] ?? null;

  const [examsExpanded, setExamsExpanded] = useState<boolean>(() =>
    upcomingExams.some((e) => daysBetweenLocalDates(todayStr, e.date) <= 14)
  );
  const [howToUseExpanded, setHowToUseExpanded] = useState<boolean>(
    () => sessions.filter((s) => !s.isSample).length === 0
  );
  const [goalPulseActive, setGoalPulseActive] = useState(false);
  const prevWeeklyMinutesRef = useRef(analytics.totalMinutesLast7Days);

  useEffect(() => {
    if (analytics.totalMinutesLast7Days > prevWeeklyMinutesRef.current) {
      setGoalPulseActive(true);
      const timer = window.setTimeout(() => setGoalPulseActive(false), 2350);
      prevWeeklyMinutesRef.current = analytics.totalMinutesLast7Days;
      return () => window.clearTimeout(timer);
    }
    prevWeeklyMinutesRef.current = analytics.totalMinutesLast7Days;
    return undefined;
  }, [analytics.totalMinutesLast7Days]);

  const scrollToElement = (elementId: string) => {
    window.setTimeout(() => {
      document
        .getElementById(elementId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleOpenHowToUse = () => {
    setHowToUseExpanded(true);
    scrollToElement('how-to-use-studysprint');
  };

  return (
    <div className="space-y-6">
      {/* Sample Data Notice */}
      {hasSampleData && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-xs text-orange-900 dark:text-orange-200 sm:text-sm">
            <span className="font-semibold">Demonstration data active.</span>{' '}
            Sample fictional study sessions are included alongside your own
            records.
          </div>
          <button
            type="button"
            onClick={onClearSampleData}
            className="min-h-[36px] shrink-0 self-start rounded-lg border border-orange-500/40 bg-white px-3 py-1.5 text-xs font-medium text-orange-800 transition-colors hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 dark:bg-[#141418] dark:text-orange-200 dark:hover:bg-orange-500/20 sm:self-auto whitespace-nowrap"
          >
            Clear Sample Data
          </button>
        </div>
      )}

      {/* Local Guest Data Import Offer (shown when signed in with un-synced local Guest data) */}
      {authUser && guestLocalCount > 0 && onUploadGuestData && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-500/35 bg-indigo-500/10 px-4 py-3 sm:flex-row sm:items-center">
          <div className="text-xs text-indigo-950 dark:text-indigo-100 sm:text-sm">
            <span className="font-semibold">
              {guestLocalCount} local Guest {guestLocalCount === 1 ? 'record' : 'records'} found on this device.
            </span>{' '}
            Copy them into your Google account without duplicates.
          </div>
          <button
            type="button"
            onClick={onUploadGuestData}
            disabled={cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 self-start rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 sm:self-auto whitespace-nowrap"
          >
            <UploadCloud className="h-3.5 w-3.5 shrink-0" />
            <span>Add to My Account</span>
          </button>
        </div>
      )}

      {/* Welcome Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 lg:flex-row lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span>{currentDateLabel}</span>
            <span aria-hidden="true">·</span>
            {authUser ? (
              <span className="inline-flex items-center gap-1.5 text-indigo-700 dark:text-indigo-300">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-4 w-4 rounded-full object-cover"
                  />
                ) : (
                  <UserCircle2 className="h-3.5 w-3.5" />
                )}
                <span>
                  {authUser.displayName || authUser.email || 'Google Account'} ·{' '}
                  {cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
                    ? 'Syncing…'
                    : cloudSyncStatus === 'offline'
                      ? 'Offline'
                      : cloudSyncStatus === 'error'
                        ? 'Retry Pending'
                        : 'Cloud Synced'}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Guest Access · Local-First</span>
                </span>
                {onSignInGoogle && (
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    disabled={authBusy}
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 underline-offset-2 hover:underline disabled:opacity-60 dark:text-indigo-400"
                  >
                    {authBusy ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LogIn className="h-3 w-3" />
                    )}
                    <span>Sign in with Google</span>
                  </button>
                )}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <img
              src="/favicon.svg"
              alt="StudySprint logo"
              className="h-10 w-10 shrink-0 rounded-xl object-contain shadow-sm sm:h-11 sm:w-11"
            />
            <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
              {authUser?.displayName
                ? `Welcome back, ${authUser.displayName.split(' ')[0]}`
                : 'Welcome to StudySprint'}
            </h1>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Your personal study progress, flashcards, and planner at a glance.
            {urgentTasksCount > 0 && (
              <>
                {' '}
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="font-semibold text-red-600 underline-offset-2 hover:underline dark:text-red-400"
                >
                  {urgentTasksCount} task{urgentTasksCount === 1 ? '' : 's'} due soon or overdue
                </button>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {onChangePreferredMode && (
            <div
              role="group"
              aria-label="Workspace connectivity mode"
              className="inline-flex items-center rounded-lg border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-[#141418]"
            >
              <button
                type="button"
                aria-pressed={preferredMode === 'offline'}
                onClick={() => onChangePreferredMode('offline')}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  preferredMode === 'offline'
                    ? 'bg-amber-600 text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                <span>Offline</span>
              </button>
              <button
                type="button"
                aria-pressed={preferredMode === 'online'}
                onClick={() => onChangePreferredMode('online')}
                className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  preferredMode === 'online'
                    ? browserOnline
                      ? 'bg-emerald-600 text-white'
                      : 'bg-zinc-700 text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <Wifi className="h-3.5 w-3.5 shrink-0" />
                <span>{browserOnline ? 'Online' : 'Online (Waiting)'}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleOpenHowToUse}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-zinc-700/90 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>How to Use</span>
          </button>

          <button
            type="button"
            onClick={onOpenGoalTargets}
            className="min-h-[40px] rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            Weekly Goal
          </button>

          <button
            type="button"
            onClick={() => onOpenNewSession()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Log Session</span>
          </button>
        </div>
      </div>

      {/* Today's Smart Priority Launcher + Unified Quick-Capture Bar */}
      <TodayFocusCommandBar
        availableSubjects={availableSubjects}
        exams={exams}
        tasks={tasks}
        dueFlashcardsCount={dueFlashcardsCount}
        notesCount={notesCount}
        quizAnalytics={quizAnalytics}
        weakestSubject={analytics.weakestSubject}
        onStartFocusTimer={(subj, mins = 25) => {
          if (onStartPriorityTimer) {
            onStartPriorityTimer(subj, mins);
          } else {
            onChangeTimerSubject(subj);
            if (!focusTimer.isRunning) {
              onToggleTimerRunning();
            }
          }
        }}
        onAddTask={onAddTask}
        onSaveQuickNote={onSaveQuickNote}
        onQuickLogSession={(input) => onQuickLogPomodoroSession(input)}
        onNavigate={onNavigate}
      />

      {/* 4 KPI Stat Cards (3 editable targets + read-only average confidence) */}
      <StatCards
        analytics={analytics}
        availableSubjects={availableSubjects}
        subjectSessionGoals={subjectSessionGoals}
        onUpdateGoalHours={onUpdateGoalHours}
        onUpdateCompletionTarget={onUpdateCompletionTarget}
        onSetSubjectSessionGoal={onSetSubjectSessionGoal}
        onRemoveSubjectSessionGoal={onRemoveSubjectSessionGoal}
      />

      {/* Quick-Start Pomodoro Timer & Today's Study Plan side-by-side on wide viewports */}
      {(showQuickPomodoro || showTodayPlanner) && (
        <div
          className={`grid grid-cols-1 gap-6 ${
            showQuickPomodoro && showTodayPlanner ? 'xl:grid-cols-2' : ''
          }`}
        >
          {showQuickPomodoro && (
            <DashboardQuickPomodoro
              focusTimer={focusTimer}
              ambientSound={ambientSound}
              availableSubjects={availableSubjects}
              onSwitchTimerMode={onSwitchTimerMode}
              onUpdateTimerDuration={onUpdateTimerDuration}
              onChangeTimerSubject={onChangeTimerSubject}
              onToggleTimerRunning={onToggleTimerRunning}
              onResetTimer={onResetTimer}
              onToggleAutoCycleBreaks={onToggleAutoCycleBreaks}
              onSelectAmbientSound={onSelectAmbientSound}
              onToggleAmbientSound={onToggleAmbientSound}
              lofiBeats={lofiBeats}
              onToggleLofiPlay={onToggleLofiPlay}
              onSelectLofiTrack={onSelectLofiTrack}
              onNextLofiTrack={onNextLofiTrack}
              onPrevLofiTrack={onPrevLofiTrack}
              onChangeLofiVolume={onChangeLofiVolume}
              onToggleLofiMute={onToggleLofiMute}
              onToggleLofiSyncWithTimer={onToggleLofiSyncWithTimer}
              onQuickLogSession={onQuickLogPomodoroSession}
              onOpenZenFocus={onOpenZenFocus}
              onNavigate={onNavigate}
            />
          )}

          {showTodayPlanner && (
            <TodayPlannerCard
              blocks={plannerBlocks}
              subjectPreferences={subjectPreferences}
              analytics={analytics}
              exams={exams}
              focusTimer={focusTimer}
              onToggleBlockComplete={onTogglePlannerBlockComplete}
              onOpenBlockSession={onOpenBlockSession}
              onStartBlockTimer={onStartBlockTimer}
              onAutoGeneratePlan={onAutoGeneratePlanner}
              onOpenPlanner={() => onNavigate('planner')}
            />
          )}
        </div>
      )}

      {/* Daily Study Streak Tracker & 30-Day Consistency Calendar */}
      {showStreakWidgets && (
        <>
          <DailyStreakWidget
            studyStreakDays={analytics.studyStreakDays}
            longestStudyStreakDays={analytics.longestStudyStreakDays}
            activeDaysLast7Days={analytics.activeDaysLast7Days}
            studiedToday={analytics.studiedToday}
            streakPulseActive={streakPulseActive}
            streakMilestones={analytics.streakMilestones}
            celebratedStreakMilestone={celebratedStreakMilestone}
            onCelebrateStreakMilestone={onCelebrateStreakMilestone}
            onDismissStreakCelebration={onDismissStreakCelebration}
            onOpenNewSession={() => onOpenNewSession()}
          />

          <StreakCalendar30Days
            days={analytics.dailyActivityLast30Days}
            dailyStreakGoalMinutes={analytics.dailyStreakGoalMinutes}
            activeDaysLast30Days={analytics.activeDaysLast30Days}
            goalMetDaysLast30Days={analytics.goalMetDaysLast30Days}
            totalMinutesLast30Days={analytics.totalMinutesLast30Days}
            startedInLast30DaysDate={analytics.startedInLast30DaysDate}
            firstEverSessionDate={analytics.firstEverSessionDate}
            studyStreakDays={analytics.studyStreakDays}
            onUpdateDailyStreakGoalMinutes={onUpdateDailyStreakGoalMinutes}
            onOpenNewSessionForDate={onOpenNewSessionForDate}
          />
        </>
      )}

      {/* Weekly Study Progress & 7-Day Activity Calendar */}
      <section
        aria-labelledby="weekly-progress-heading"
        data-box-detail="weekly-progress"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <Target className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="weekly-progress-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Weekly Study Progress
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular">
              <Flame className="h-3.5 w-3.5 text-orange-500 dark:text-orange-400" />
              <span>
                {analytics.activeDaysLast7Days}/7 active days · Best streak:{' '}
                {analytics.longestStudyStreakDays}d
              </span>
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
          <WeeklyGoalProgressRing
            percent={analytics.goalCompletionPercent}
            totalMinutesLast7Days={analytics.totalMinutesLast7Days}
            achieved={analytics.goalCompletionTargetReached}
            size="md"
            targetPercent={analytics.weeklyGoalCompletionTarget}
            pulseActive={goalRingPulseActive || goalPulseActive}
          />
          <div className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Weekly Target
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {formatHoursClean(analytics.weeklyGoalHours)} hrs
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Completed
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-semibold text-orange-600 dark:text-orange-400">
                {formatHoursClean(analytics.totalHoursLast7Days)} hrs
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Remaining
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {formatHoursClean(analytics.remainingGoalHours)} hrs
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Completion (Target {analytics.weeklyGoalCompletionTarget}%)
              </p>
              <p className="mt-1 font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                {analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <div
            role="progressbar"
            aria-valuenow={Math.round(cappedProgress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Weekly study goal completion"
            className={`h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800/90 ${
              goalRingPulseActive || goalPulseActive ? 'ss-goal-bar-glow' : ''
            }`}
          >
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                analytics.goalCompletionTargetReached
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-indigo-500 via-teal-500 to-orange-500'
              }`}
              style={{ width: `${cappedProgress}%` }}
            />
          </div>
        </div>

        {analytics.subjectSessionGoalProgress.length > 0 && (
          <div className="mt-5 border-t border-zinc-200 pt-4 dark:border-zinc-800/80">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Subject Session Targets (Last 7 Days)
              </span>
              <button
                type="button"
                onClick={onOpenGoalTargets}
                className="text-[11px] font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Edit Targets
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {analytics.subjectSessionGoalProgress.map((item) => (
                <div
                  key={item.subject}
                  className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-[#0E0E12]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <SubjectBadge
                      subject={item.subject}
                      preferences={subjectPreferences}
                      size="sm"
                    />
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        item.achieved
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {item.completedSessions}/{item.targetSessions}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.achieved ? 'bg-emerald-500' : 'bg-teal-500'
                      }`}
                      style={{ width: `${item.progressPercent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800/80 dark:text-zinc-400">
          <span>
            Rolling 7-day target synced with your 30-day consistency calendar
            above.
          </span>
          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="inline-flex items-center gap-1 font-medium text-orange-600 hover:text-orange-500 dark:text-orange-400 dark:hover:text-orange-300"
          >
            <span>7-Day Breakdown in Analytics</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* AI Weekly Study Insights Report */}
      <WeeklyAiInsightsWidget
        analytics={analytics}
        subjectPreferences={subjectPreferences}
        isOnline={preferredMode === 'online' && browserOnline}
        onOpenNewSession={onOpenNewSession}
        onOpenSmartInsights={() => onNavigate('insights')}
      />

      {/* Study Milestone Badges (10h, 25h, 50h, 100h) */}
      <StudyMilestones
        milestones={analytics.milestones}
        totalHoursAllTime={analytics.totalHoursAllTime}
        celebratedMilestone={celebratedMilestone}
        onSelectCelebration={onSelectCelebration}
        onDismissCelebration={onDismissCelebration}
        onOpenNewSession={() => onOpenNewSession()}
      />

      {/* Chart + Weakest Subject */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SubjectChart
            data={analytics.subjectStatsLast7Days}
            subjectPreferences={subjectPreferences}
            isDark={isDark}
            title="Subject-Wise Study Time (Last 7 Days)"
            subtitle="Minutes logged per subject in the current 7-day rolling window"
            onEmptyAction={() => onOpenNewSession()}
          />
        </div>

        {/* Weakest Subject Card */}
        <div
          data-box-detail="weakest-subject"
          className="flex flex-col ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Weakest Subject
            </h3>
            <ShieldAlert className="h-4 w-4 text-red-500 dark:text-red-400" />
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Identified by lowest recorded confidence
          </p>

          {analytics.weakestSubject ? (
            <div className="mt-5 flex flex-1 flex-col justify-between">
              <div>
                <div>
                  <SubjectBadge
                    subject={analytics.weakestSubject.subject}
                    preferences={subjectPreferences}
                    size="md"
                  />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-y border-zinc-200 py-3 dark:border-zinc-800/80">
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Avg Confidence
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-red-600 dark:text-red-400">
                      {analytics.weakestSubject.averageConfidence.toFixed(1)} / 5
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Recorded Sessions
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                      {analytics.weakestSubject.sessionsCount}
                    </p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  Confidence in{' '}
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    {analytics.weakestSubject.subject}
                  </span>{' '}
                  is currently lowest among your studied subjects. Schedule a
                  focused revision session to reinforce core concepts.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onOpenNewSession(analytics.weakestSubject?.subject)
                }
                className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-orange-500/40 bg-orange-500/12 px-4 py-2 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Revise {analytics.weakestSubject.subject}</span>
              </button>
            </div>
          ) : (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
              <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
                No sessions recorded yet
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Log sessions with confidence ratings to surface subjects that
                need extra revision.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Exams Countdown */}
      {showUpcomingExams && (
        <section
          aria-labelledby="dashboard-exams-heading"
          data-box-detail="upcoming-exams"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                <h2
                  id="dashboard-exams-heading"
                  className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Upcoming Exams
                </h2>
              </div>
              <span className="font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                {upcomingExams.length === 0
                  ? 'None scheduled'
                  : `${upcomingExams.length} upcoming`}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('exam-prep')}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 dark:hover:text-orange-300 whitespace-nowrap"
              >
                <span>Exam Prep Hub</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExamsExpanded((prev) => !prev)}
                aria-expanded={examsExpanded}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <span>{examsExpanded ? 'Collapse' : 'Expand'}</span>
                {examsExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {examsExpanded && (
            <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800/80">
              {upcomingExams.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
                  <p className="text-xs font-medium text-zinc-800 dark:text-zinc-300">
                    No upcoming exams scheduled
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Add exam dates in Exam Prep Hub or Goals &amp; Timer to track days remaining.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  {upcomingExams.map((exam) => {
                    const daysLeft = daysBetweenLocalDates(todayStr, exam.date);
                    const isUrgent = daysLeft <= 3;
                    const isApproaching = daysLeft <= 7;
                    const countdownText =
                      daysLeft === 0
                        ? 'Today'
                        : daysLeft === 1
                          ? '1 day left'
                          : `${daysLeft} days left`;

                    return (
                      <div
                        key={exam.id}
                        className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 ${
                          isUrgent
                            ? 'border-red-500/40 bg-red-500/10'
                            : isApproaching
                              ? 'border-orange-500/35 bg-orange-500/10'
                              : 'border-zinc-200 bg-zinc-50 dark:border-zinc-800/80 dark:bg-[#0E0E12]'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {exam.name}
                            {exam.subject && (
                              <span className="ml-2 text-xs font-normal text-zinc-600 dark:text-zinc-400">
                                · {exam.subject}
                              </span>
                            )}
                          </p>
                          <p className="mt-0.5 font-mono-tabular text-xs text-zinc-500">
                            {formatReadableDate(exam.date)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 font-mono-tabular text-xs font-semibold ${
                            isUrgent
                              ? 'text-red-600 dark:text-red-400'
                              : isApproaching
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {countdownText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Daily Study Checklist & Quick-Notes Scratchpad */}
      <div
        className={`grid grid-cols-1 items-stretch gap-6 ${
          showChecklist ? 'lg:grid-cols-2' : ''
        }`}
      >
        {showChecklist && (
          <StudyTasksWidget
            tasks={tasks}
            availableSubjects={availableSubjects}
            subjectPreferences={subjectPreferences}
            onAddTask={onAddTask}
            onToggleTask={onToggleTask}
            onDeleteTask={onDeleteTask}
            onClearCompletedTasks={onClearCompletedTasks}
          />
        )}
        <QuickNotesScratchpad
          availableSubjects={availableSubjects}
          onSaveToNotes={onSaveQuickNote}
          onOpenNotes={() => onNavigate('notes')}
        />
      </div>

      {/* Dashboard Notification Area (Unified Study Coach & Smart Alerts) & Recent Sessions */}
      <div
        className={`grid grid-cols-1 gap-6 ${
          showSmartAlerts ? 'lg:grid-cols-2' : ''
        }`}
      >
        {/* Unified Study Coach & Smart Alerts Notification Area */}
        {showSmartAlerts && (
          <section
            aria-labelledby="dashboard-alerts-heading"
            data-box-detail="smart-alerts"
            className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                <h2
                  id="dashboard-alerts-heading"
                  className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Study Coach &amp; Smart Alerts
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 dark:hover:text-orange-300 whitespace-nowrap"
              >
                <span>All Insights</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {topRevisionReminder && (
                <div className="flex flex-col justify-between gap-3 rounded-lg border border-orange-500/35 bg-orange-500/10 p-3.5 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-2.5">
                    <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                    <div>
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Revision Priority · {topRevisionReminder.subject}
                      </p>
                      <p className="mt-0.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                        {topRevisionReminder.message}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenNewSession(topRevisionReminder.subject)}
                    className="min-h-[38px] shrink-0 self-start rounded-md border border-orange-500/40 bg-white px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-[#141418] dark:text-orange-300 dark:hover:bg-orange-500/15 sm:self-auto whitespace-nowrap"
                  >
                    Revise
                  </button>
                </div>
              )}

              {topCoachSuggestion && (
                <div className="flex items-start gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
                  <div>
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Coach Tip · {topCoachSuggestion.title}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {topCoachSuggestion.recommendation}
                    </p>
                  </div>
                </div>
              )}

              {analytics.alerts.map((alert) => {
                const isSuccess = alert.type === 'success';
                const isInactivity = alert.type === 'inactivity';
                return (
                  <div
                    key={alert.id}
                    className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-start ${
                      isSuccess
                        ? 'border-emerald-500/35 bg-emerald-500/10'
                        : isInactivity
                          ? 'border-red-500/35 bg-red-500/10'
                          : 'border-orange-500/35 bg-orange-500/10'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {isSuccess ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertCircle
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isInactivity
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-orange-600 dark:text-orange-400'
                          }`}
                        />
                      )}
                      <div>
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {alert.title}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                          {alert.message}
                        </p>
                      </div>
                    </div>

                    {alert.subject && (
                      <button
                        type="button"
                        onClick={() => onOpenNewSession(alert.subject)}
                        className="min-h-[38px] shrink-0 self-start rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 sm:self-auto whitespace-nowrap"
                      >
                        Log Now
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recent Study Activity */}
        <section
          aria-labelledby="recent-sessions-heading"
          data-box-detail="recent-sessions"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="recent-sessions-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Recent Study Sessions
              </h2>
              {recentSubjectFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setRecentSubjectFilter('ALL')}
                  aria-label={`Clear ${recentSubjectFilter} filter`}
                  className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[11px] font-medium text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-orange-400/40 dark:bg-orange-500/15 dark:text-orange-300"
                >
                  <span>
                    {recentSubjectFilter} ({matchingRecentSessions.length})
                  </span>
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sessions')}
              className="inline-flex items-center gap-1 text-xs font-medium text-orange-600 hover:text-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-400 dark:hover:text-orange-300 whitespace-nowrap"
            >
              <span>Manage History</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {recentSessions.length === 0 ? (
            <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
              {recentSubjectFilter !== 'ALL' ? (
                <>
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
                    No sessions for {recentSubjectFilter}
                  </p>
                  <button
                    type="button"
                    onClick={() => setRecentSubjectFilter('ALL')}
                    className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Show All Subjects</span>
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
                    No saved study sessions
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Your latest logged sessions will appear here.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenNewSession()}
                    className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Log First Session</span>
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="divide-y divide-zinc-200 dark:divide-zinc-800/80">
              {recentSessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <SubjectBadge
                        subject={session.subject}
                        preferences={subjectPreferences}
                        size="sm"
                        active={recentSubjectFilter === session.subject}
                        onClick={() =>
                          toggleRecentSubjectFilter(session.subject)
                        }
                        title={
                          recentSubjectFilter === session.subject
                            ? `Clear ${session.subject} filter`
                            : `Filter recent sessions by ${session.subject}`
                        }
                        ariaLabel={
                          recentSubjectFilter === session.subject
                            ? `Clear ${session.subject} filter`
                            : `Filter recent sessions by ${session.subject}`
                        }
                      />
                      {session.topic && (
                        <>
                          <span
                            className="text-zinc-400 dark:text-zinc-600"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                          <span className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                            {session.topic}
                          </span>
                        </>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-zinc-500 font-mono-tabular">
                      <span>{formatReadableDate(session.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-800 dark:text-zinc-300">
                        {formatMinutesAsDuration(session.minutes)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Confidence {session.confidence}/5</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditSession(session)}
                      aria-label={`Edit ${session.subject} session on ${session.date}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteSession(session)}
                      aria-label={`Delete ${session.subject} session on ${session.date}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-red-500/15 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Cloud Sync Status Card (positioned below core daily study actions) */}
      <CloudSyncStatusCard
        variant="dashboard"
        authUser={authUser}
        cloudSyncStatus={cloudSyncStatus}
        lastSyncedAt={lastSyncedAt}
        authBusy={authBusy}
        guestLocalCount={guestLocalCount}
        isOnline={preferredMode === 'online' && browserOnline}
        counts={syncCounts}
        onSignInGoogle={onSignInGoogle}
        onForceSyncNow={onForceSyncNow}
        onUploadGuestData={onUploadGuestData}
        onOpenSettings={() => onNavigate('settings')}
      />

      {/* Interactive How to Use StudySprint Guide */}
      <HowToUseGuide
        expanded={howToUseExpanded}
        onToggleExpanded={() => setHowToUseExpanded((prev) => !prev)}
        onNavigate={onNavigate}
        onJumpToPomodoro={() => scrollToElement('quick-start-pomodoro')}
        onJumpToScratchpad={() => scrollToElement('quick-notes-scratchpad')}
      />
    </div>
  );
};
