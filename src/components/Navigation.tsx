import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  BookOpen,
  BookPlus,
  Brain,
  CalendarRange,
  CheckSquare,
  FileText,
  Globe,
  GraduationCap,
  History,
  Layers,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Plus,
  Settings,
  Sparkles,
  Sun,
  Target,
  Timer,
  UserCircle2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { FocusTimerState, NavSection } from '../types/study';
import type { CloudSyncStatus } from '../services/cloudSync';
import type { SmartNotificationItem } from '../utils/reminders';
import { NotificationCenter } from './NotificationCenter';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenNewSession: () => void;
  onOpenSubjectManager: () => void;
  activeSubjectCount: number;
  alertCount: number;
  notificationItems?: SmartNotificationItem[];
  weakTopicCount?: number;
  dueFlashcardsCount?: number;
  urgentTaskCount?: number;
  isDark: boolean;
  onToggleTheme: () => void;
  focusTimer: FocusTimerState;
  authUser?: User | null;
  cloudSyncStatus?: CloudSyncStatus;
  authBusy?: boolean;
  onSignInGoogle?: () => void;
  onSignOut?: () => void;
  onForceSyncNow?: () => void;
}

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    title: 'Plan & Track',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'planner', label: 'Study Planner', icon: CalendarRange },
      { id: 'exam-prep', label: 'Exam Prep Hub', icon: GraduationCap },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'sessions', label: 'Study Sessions', icon: History },
      { id: 'goals', label: 'Goals & Timer', icon: Target },
    ],
  },
  {
    title: 'Learn & Practice',
    items: [
      { id: 'subjects', label: 'My Subjects', icon: BookMarked },
      { id: 'notes', label: 'Notes Library', icon: FileText },
      { id: 'pdf-study', label: 'PDF Study Hub', icon: FileText },
      { id: 'flashcards', label: 'Flashcards', icon: Layers },
      { id: 'quiz', label: 'Quiz Studio', icon: Brain },
      { id: 'ai-assistant', label: 'AI Assistant', icon: Sparkles },
    ],
  },
  {
    title: 'Insights & Tools',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'readiness', label: 'Readiness & XP', icon: Award },
      { id: 'insights', label: 'Smart Insights', icon: Lightbulb },
      { id: 'resources', label: 'Online Resources', icon: Globe },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export const BrandLogo: React.FC = () => (
  <div className="flex items-center gap-2.5">
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 via-teal-500 to-orange-500 text-white shadow-sm">
      <BookOpen className="h-4 w-4 stroke-[2.25]" />
    </div>
    <span className="font-display text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap">
      StudySprint
    </span>
  </div>
);

export const Navigation: React.FC<NavigationProps> = ({
  activeSection,
  onNavigate,
  onOpenNewSession,
  onOpenSubjectManager,
  activeSubjectCount,
  alertCount,
  notificationItems = [],
  weakTopicCount = 0,
  dueFlashcardsCount = 0,
  urgentTaskCount = 0,
  isDark,
  onToggleTheme,
  focusTimer,
  authUser = null,
  cloudSyncStatus = 'guest',
  authBusy = false,
  onSignInGoogle,
  onSignOut,
  onForceSyncNow,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (section: NavSection) => {
    onNavigate(section);
    setMobileMenuOpen(false);
  };

  const formattedClock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
    2,
    '0'
  )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;
  const showTimerStatus =
    focusTimer.isRunning || focusTimer.secondsLeft < focusTimer.totalSeconds;

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className="hidden lg:flex lg:w-[276px] lg:shrink-0 lg:flex-col lg:border-r lg:border-zinc-200 lg:bg-white dark:lg:border-zinc-800/90 dark:lg:bg-[#101014]"
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-5 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <BrandLogo />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-orange-400" />
            ) : (
              <Moon className="h-4 w-4 text-zinc-700" />
            )}
          </button>
        </div>

        <div className="p-3.5 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenNewSession}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-2.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#101014] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Log Session</span>
            </button>

            <button
              type="button"
              onClick={onOpenSubjectManager}
              title={`Manage your ${activeSubjectCount} active subjects`}
              className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-500/35 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25 whitespace-nowrap"
            >
              <BookPlus className="h-3.5 w-3.5 shrink-0" />
              <span>Add Subject</span>
            </button>
          </div>

          {showTimerStatus && (
            <button
              type="button"
              onClick={() => handleSelect('goals')}
              className="flex w-full items-center justify-between rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-700 transition-colors hover:bg-orange-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-orange-300"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Timer className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {focusTimer.mode === 'focus'
                    ? focusTimer.subject || 'Focus'
                    : focusTimer.mode === 'shortBreak'
                      ? 'Short Break'
                      : 'Long Break'}
                </span>
              </span>
              <span className="font-mono-tabular font-semibold shrink-0 ml-2">
                {formattedClock}
              </span>
            </button>
          )}
        </div>

        <nav
          className="flex-1 space-y-4 overflow-y-auto px-3 py-2"
          aria-label="Sections"
        >
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-0.5 text-[11px] font-semibold tracking-wide text-zinc-500 dark:text-zinc-500">
                {group.title}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex min-h-[40px] w-full items-center justify-between rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap ${
                      isActive
                        ? 'bg-orange-50 text-orange-700 dark:bg-zinc-800/90 dark:text-zinc-50'
                        : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-zinc-500'
                        }`}
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'tasks' && urgentTaskCount > 0 && (
                      <span className="font-mono-tabular text-xs font-medium text-red-600 dark:text-red-400">
                        {urgentTaskCount}
                      </span>
                    )}
                    {item.id === 'flashcards' && dueFlashcardsCount > 0 && (
                      <span className="font-mono-tabular text-xs font-medium text-orange-600 dark:text-orange-400">
                        {dueFlashcardsCount}
                      </span>
                    )}
                    {item.id === 'quiz' && weakTopicCount > 0 && (
                      <span className="font-mono-tabular text-xs font-medium text-amber-600 dark:text-amber-400">
                        {weakTopicCount}
                      </span>
                    )}
                    {item.id === 'insights' && alertCount > 0 && (
                      <span className="font-mono-tabular text-xs font-medium text-orange-600 dark:text-orange-400">
                        {alertCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="space-y-2.5 border-t border-zinc-200 px-4 py-3.5 dark:border-zinc-800/80">
          {authUser ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 dark:border-zinc-800 dark:bg-[#141418]">
              <button
                type="button"
                onClick={() => handleSelect('settings')}
                className="flex min-w-0 flex-1 items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
              >
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-7 w-7 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <UserCircle2 className="h-7 w-7 shrink-0 text-indigo-500 dark:text-indigo-400" />
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {authUser.displayName || 'Google Account'}
                  </p>
                  <p className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                    {cloudSyncStatus === 'syncing' || cloudSyncStatus === 'loading'
                      ? 'Syncing account…'
                      : cloudSyncStatus === 'offline'
                        ? 'Offline · Will sync'
                        : cloudSyncStatus === 'error'
                          ? 'Sync retry pending'
                          : 'Synced to Google'}
                  </p>
                </div>
              </button>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={authBusy}
                  title="Sign out"
                  aria-label="Sign out of Google account"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            onSignInGoogle && (
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authBusy}
                className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
              >
                {authBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <LogIn className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
              </button>
            )
          )}
          <PWAInstallButton />
          <p className="text-xs leading-relaxed text-zinc-500">
            Plan Smarter. Study Better. Achieve More.
          </p>
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
            <span>Created by Pishari Nakul</span>
            <button
              type="button"
              onClick={() => handleSelect('terms')}
              className={`font-medium underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded ${
                activeSection === 'terms'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              Terms
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-1.5 border-b border-zinc-200 bg-white/95 px-2.5 backdrop-blur-sm dark:border-zinc-800/90 dark:bg-[#101014]/95 sm:gap-2 sm:px-4 lg:hidden">
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={mobileMenuOpen}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 sm:h-10 sm:w-10"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => handleSelect('dashboard')}
            className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
          >
            <BrandLogo />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {authUser ? (
            <button
              type="button"
              onClick={() =>
                onForceSyncNow ? onForceSyncNow() : handleSelect('settings')
              }
              title={`${authUser.displayName || authUser.email || 'Google Account'} — Tap to sync`}
              aria-label="Sync Google account"
              className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 transition-colors hover:bg-indigo-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300 sm:h-10 sm:w-10"
            >
              {authUser.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-4 w-4" />
              )}
              {(cloudSyncStatus === 'syncing' ||
                cloudSyncStatus === 'loading') && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </span>
              )}
            </button>
          ) : (
            onSignInGoogle && (
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authBusy}
                title="Sign in with Google"
                aria-label="Sign in with Google"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-500/35 bg-indigo-500/10 text-indigo-700 transition-colors hover:bg-indigo-500/20 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-500/40 dark:bg-indigo-500/15 dark:text-indigo-300 sm:h-10 sm:w-10"
              >
                {authBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogIn className="h-4 w-4" />
                )}
              </button>
            )
          )}

          <NotificationCenter
            items={notificationItems}
            onNavigate={handleSelect}
            compact
          />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 sm:h-10 sm:w-10"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-orange-400" />
            ) : (
              <Moon className="h-4 w-4 text-zinc-700" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSubjectManager}
            aria-label="Add or manage subjects"
            title={`Add or manage subjects (${activeSubjectCount})`}
            className="flex min-h-[36px] items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:border-teal-500/35 dark:bg-teal-500/15 dark:text-teal-300 dark:hover:bg-teal-500/25 whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-1.5 sm:px-3"
          >
            <BookPlus className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden min-[440px]:inline">Add Subject</span>
            <span className="min-[440px]:hidden">Subject</span>
          </button>

          <button
            type="button"
            onClick={onOpenNewSession}
            className="flex min-h-[36px] items-center gap-1 rounded-lg bg-orange-600 px-2 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400 whitespace-nowrap shrink-0 sm:min-h-[40px] sm:gap-1.5 sm:px-3.5"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden min-[400px]:inline">Log Session</span>
            <span className="min-[400px]:hidden">Log</span>
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-black/50 dark:bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[82vw] flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#101014]">
            <div className="flex h-14 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800/80">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {showTimerStatus && (
              <div className="px-3 pt-3">
                <button
                  type="button"
                  onClick={() => handleSelect('goals')}
                  className="flex w-full items-center justify-between rounded-lg border border-orange-500/30 bg-orange-500/10 px-3 py-2 text-xs font-medium text-orange-700 dark:text-orange-300"
                >
                  <span className="flex items-center gap-1.5">
                    <Timer className="h-3.5 w-3.5" />
                    <span>
                      {focusTimer.mode === 'focus'
                        ? focusTimer.subject || 'Focus'
                        : 'Break'}
                    </span>
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formattedClock}
                  </span>
                </button>
              </div>
            )}

            <nav className="flex-1 space-y-4 overflow-y-auto p-3">
              {NAV_GROUPS.map((group) => (
                <div key={group.title} className="space-y-1">
                  <p className="px-3.5 pb-0.5 text-[11px] font-semibold tracking-wide text-zinc-500 dark:text-zinc-500">
                    {group.title}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex min-h-[42px] w-full items-center justify-between rounded-lg px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap ${
                          isActive
                            ? 'bg-orange-50 text-orange-700 dark:bg-zinc-800 dark:text-zinc-50'
                            : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive
                                ? 'text-orange-600 dark:text-orange-400'
                                : 'text-zinc-500'
                            }`}
                          />
                          <span>{item.label}</span>
                        </span>
                        {item.id === 'tasks' && urgentTaskCount > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-red-600 dark:text-red-400">
                            {urgentTaskCount}
                          </span>
                        )}
                        {item.id === 'flashcards' && dueFlashcardsCount > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-orange-600 dark:text-orange-400">
                            {dueFlashcardsCount}
                          </span>
                        )}
                        {item.id === 'quiz' && weakTopicCount > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-amber-600 dark:text-amber-400">
                            {weakTopicCount}
                          </span>
                        )}
                        {item.id === 'insights' && alertCount > 0 && (
                          <span className="font-mono-tabular text-xs font-medium text-orange-600 dark:text-orange-400">
                            {alertCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>

            <div className="space-y-2 border-t border-zinc-200 px-4 py-4 dark:border-zinc-800/80">
              {authUser ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 dark:border-zinc-800 dark:bg-[#141418]">
                  <button
                    type="button"
                    onClick={() => handleSelect('settings')}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {authUser.photoURL ? (
                      <img
                        src={authUser.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-7 w-7 shrink-0 rounded-full object-cover"
                      />
                    ) : (
                      <UserCircle2 className="h-7 w-7 shrink-0 text-indigo-500 dark:text-indigo-400" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {authUser.displayName || 'Google Account'}
                      </p>
                      <p className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                        {authUser.email || 'Cloud sync enabled'}
                      </p>
                    </div>
                  </button>
                  {onSignOut && (
                    <button
                      type="button"
                      onClick={onSignOut}
                      disabled={authBusy}
                      aria-label="Sign out of Google account"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ) : (
                onSignInGoogle && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignInGoogle();
                    }}
                    disabled={authBusy}
                    className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-lg border border-indigo-500/35 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 disabled:opacity-60 dark:text-indigo-300"
                  >
                    {authBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                    ) : (
                      <LogIn className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{authBusy ? 'Signing in…' : 'Sign in with Google'}</span>
                  </button>
                )
              )}
              <PWAInstallButton />
              <p className="text-xs text-zinc-500">
                Plan Smarter. Study Better. Achieve More.
              </p>
              <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                <span>Created by Pishari Nakul</span>
                <button
                  type="button"
                  onClick={() => handleSelect('terms')}
                  className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Terms &amp; Conditions
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
