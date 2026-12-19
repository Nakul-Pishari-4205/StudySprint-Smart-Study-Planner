import React from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  Loader2,
  LogIn,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  UploadCloud,
  AlertTriangle,
  ArrowRight,
  Zap,
} from 'lucide-react';
import type { CloudSyncStatus } from '../services/cloudSync';

export interface CloudSyncCounts {
  sessions: number;
  tasks: number;
  plannerBlocks: number;
  subjects: number;
  notes: number;
  flashcards: number;
  quizQuestions: number;
}

interface CloudSyncStatusCardProps {
  variant?: 'dashboard' | 'settings';
  authUser: User | null;
  cloudSyncStatus: CloudSyncStatus;
  lastSyncedAt?: string | null;
  authBusy?: boolean;
  guestLocalCount?: number;
  isOnline?: boolean;
  counts?: CloudSyncCounts;
  onSignInGoogle?: () => void;
  onForceSyncNow?: () => void;
  onUploadGuestData?: () => void;
  onOpenSettings?: () => void;
}

function getStatusMeta(
  authUser: User | null,
  status: CloudSyncStatus,
  isOnline: boolean
): {
  label: string;
  detail: string;
  accentText: string;
  iconBg: string;
  Icon: React.ComponentType<{ className?: string }>;
  spin?: boolean;
} {
  if (!authUser) {
    return {
      label: 'Guest Mode · Local-First',
      detail:
        'Your records are stored privately in this browser. Sign in with Google to enable automatic real-time sync across devices.',
      accentText: 'text-teal-700 dark:text-teal-400',
      iconBg:
        'border-teal-500/30 bg-teal-500/10 text-teal-600 dark:text-teal-400',
      Icon: HardDrive,
    };
  }
  if (!isOnline || status === 'offline') {
    return {
      label: 'Offline · Queued Locally',
      detail:
        'Changes you make now stay safe on this device and will automatically sync with your Google account once you are back online.',
      accentText: 'text-amber-700 dark:text-amber-400',
      iconBg:
        'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400',
      Icon: CloudOff,
    };
  }
  if (status === 'syncing' || status === 'loading') {
    return {
      label: 'Syncing in Real Time…',
      detail:
        'Updating your private Google account workspace so your latest study data stays consistent on every device.',
      accentText: 'text-indigo-700 dark:text-indigo-300',
      iconBg:
        'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      Icon: RefreshCw,
      spin: true,
    };
  }
  if (status === 'error') {
    return {
      label: 'Sync Interrupted',
      detail:
        'We could not reach your Google account right now. Your edits are still on screen — click Sync Now to retry safely.',
      accentText: 'text-red-700 dark:text-red-400',
      iconBg: 'border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400',
      Icon: AlertTriangle,
    };
  }
  return {
    label: 'Connected & Synced',
    detail:
      'Changes automatically sync in real time to your private Google account whenever you are online.',
    accentText: 'text-emerald-700 dark:text-emerald-400',
    iconBg:
      'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    Icon: CheckCircle2,
  };
}

export const CloudSyncStatusCard: React.FC<CloudSyncStatusCardProps> = ({
  variant = 'dashboard',
  authUser,
  cloudSyncStatus,
  lastSyncedAt = null,
  authBusy = false,
  guestLocalCount = 0,
  isOnline = true,
  counts,
  onSignInGoogle,
  onForceSyncNow,
  onUploadGuestData,
  onOpenSettings,
}) => {
  const isSettings = variant === 'settings';
  const meta = getStatusMeta(authUser, cloudSyncStatus, isOnline);
  const StatusIcon = meta.Icon;
  const totalRecords = counts
    ? counts.sessions +
      counts.tasks +
      counts.plannerBlocks +
      counts.subjects +
      counts.notes +
      counts.flashcards +
      counts.quizQuestions
    : 0;

  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section
      aria-labelledby={`cloud-sync-status-heading-${variant}`}
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Top Row: Status Header + Actions */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-start">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${meta.iconBg}`}
          >
            <StatusIcon
              className={`h-5 w-5 ${meta.spin ? 'animate-spin' : ''}`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
              <h2
                id={`cloud-sync-status-heading-${variant}`}
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Cloud Sync Status
              </h2>
              <span className={`text-xs font-semibold ${meta.accentText}`}>
                {meta.label}
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
              {meta.detail}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
              {authUser ? (
                <>
                  <span className="inline-flex items-center gap-1">
                    <Cloud className="h-3 w-3 text-indigo-500 dark:text-indigo-400" />
                    <span>{authUser.email || 'Google Account'}</span>
                  </span>
                  {formattedLastSync && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Last synced {formattedLastSync}</span>
                    </>
                  )}
                </>
              ) : (
                <span>No account connected · Offline-ready browser storage</span>
              )}
              {counts && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {totalRecords} {totalRecords === 1 ? 'record' : 'records'} in
                    workspace
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {authUser ? (
            <>
              {guestLocalCount > 0 && onUploadGuestData && (
                <button
                  type="button"
                  onClick={onUploadGuestData}
                  disabled={
                    cloudSyncStatus === 'syncing' ||
                    cloudSyncStatus === 'loading'
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 whitespace-nowrap"
                >
                  <UploadCloud className="h-3.5 w-3.5" />
                  <span>Import {guestLocalCount} Guest</span>
                </button>
              )}
              {onForceSyncNow && (
                <button
                  type="button"
                  onClick={onForceSyncNow}
                  disabled={
                    cloudSyncStatus === 'syncing' ||
                    cloudSyncStatus === 'loading'
                  }
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      cloudSyncStatus === 'syncing' ||
                      cloudSyncStatus === 'loading'
                        ? 'animate-spin'
                        : ''
                    }`}
                  />
                  <span>
                    {cloudSyncStatus === 'syncing' ||
                    cloudSyncStatus === 'loading'
                      ? 'Syncing…'
                      : 'Sync Now'}
                  </span>
                </button>
              )}
            </>
          ) : (
            onSignInGoogle && (
              <button
                type="button"
                onClick={onSignInGoogle}
                disabled={authBusy}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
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

          {!isSettings && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700/80 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <span>Manage</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* How Real-Time Sync with Google Account Works */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Zap className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" />
            <span>Live Multi-Device Sync</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            While signed in and online, every edit syncs automatically and a
            live listener pushes updates from your other open devices into this
            screen instantly — no manual refresh required.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Smartphone className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span>Two-Way Cross-Device Access</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Sign in with the same Google account on your laptop, tablet, or
            phone. Live updates stream both ways, and Sync Now is always ready
            if you want to force a full two-way check.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 dark:border-zinc-800/80 dark:bg-[#0E0E12]">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
            <span>Private &amp; Offline-First</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Your cloud records are isolated to your verified Google account.
            Offline edits wait safely until you reconnect, and large PDF or
            image attachments always remain stored locally on this device.
          </p>
        </div>
      </div>

      {/* Detailed Record Breakdown (shown in Settings) */}
      {isSettings && counts && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-zinc-200 pt-3.5 text-xs text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
          <span className="font-medium text-zinc-800 dark:text-zinc-200">
            {authUser ? 'Synced to your Google account:' : 'Stored locally in browser:'}
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[11px]">
            <span>Sessions: {counts.sessions}</span>
            <span aria-hidden="true">·</span>
            <span>Tasks: {counts.tasks}</span>
            <span aria-hidden="true">·</span>
            <span>Planner: {counts.plannerBlocks}</span>
            <span aria-hidden="true">·</span>
            <span>Subjects: {counts.subjects}</span>
            <span aria-hidden="true">·</span>
            <span>Notes: {counts.notes}</span>
            <span aria-hidden="true">·</span>
            <span>Flashcards: {counts.flashcards}</span>
            <span aria-hidden="true">·</span>
            <span>Quizzes: {counts.quizQuestions}</span>
          </div>
        </div>
      )}
    </section>
  );
};
