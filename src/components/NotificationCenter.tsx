import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  CalendarRange,
  CheckCheck,
  CheckSquare,
  Flame,
  GraduationCap,
  Layers,
  X,
} from 'lucide-react';
import type { NavSection } from '../types/study';
import { getLocalDateString } from '../utils/dateUtils';
import {
  loadNotificationCenterState,
  saveNotificationCenterState,
  type NotificationCenterState,
  type SmartNotificationItem,
} from '../utils/reminders';

interface NotificationCenterProps {
  items: SmartNotificationItem[];
  onNavigate: (section: NavSection) => void;
  compact?: boolean;
}

function getCategoryIcon(category: SmartNotificationItem['category']) {
  switch (category) {
    case 'exam':
      return GraduationCap;
    case 'flashcards':
      return Layers;
    case 'task':
      return CheckSquare;
    case 'planner':
      return CalendarRange;
    case 'streak':
      return Flame;
    default:
      return AlertTriangle;
  }
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  items,
  onNavigate,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<NotificationCenterState>(() =>
    loadNotificationCenterState()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  const today = getLocalDateString();
  const isSnoozedToday = prefs.snoozedDate === today;

  const visibleItems = isSnoozedToday
    ? []
    : items.filter((item) => prefs.dismissedByDate[item.id] !== today);

  const readSet = new Set(prefs.readIds);
  const unreadCount = visibleItems.filter((item) => !readSet.has(item.id)).length;

  const updatePrefs = (updater: (prev: NotificationCenterState) => NotificationCenterState) => {
    setPrefs((prev) => {
      const next = updater(prev);
      saveNotificationCenterState(next);
      return next;
    });
  };

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleMarkAllRead = () => {
    updatePrefs((prev) => ({
      ...prev,
      readIds: Array.from(new Set([...prev.readIds, ...visibleItems.map((i) => i.id)])),
    }));
  };

  const handleDismissItem = (id: string) => {
    updatePrefs((prev) => ({
      ...prev,
      dismissedByDate: { ...prev.dismissedByDate, [id]: today },
    }));
  };

  const handleToggleSnooze = () => {
    updatePrefs((prev) => ({
      ...prev,
      snoozedDate: prev.snoozedDate === today ? null : today,
    }));
  };

  const handleNavigateAction = (item: SmartNotificationItem) => {
    updatePrefs((prev) => ({
      ...prev,
      readIds: prev.readIds.includes(item.id)
        ? prev.readIds
        : [...prev.readIds, item.id],
    }));
    setOpen(false);
    onNavigate(item.targetSection);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Smart notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className={`relative inline-flex items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700/80 dark:bg-[#141418] dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${
          compact ? 'h-9 w-9 sm:h-10 sm:w-10' : 'h-[34px] w-[34px]'
        }`}
      >
        {isSnoozedToday ? (
          <BellOff className="h-4 w-4 text-zinc-400" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        {unreadCount > 0 && (
          <span className="font-mono-tabular absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-orange-600 px-1 text-[10px] font-bold text-white shadow-xs">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Smart Alerts and Reminders"
          className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-[#141418] sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div>
              <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Smart Alerts
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {isSnoozedToday
                  ? 'Alerts snoozed for today'
                  : visibleItems.length === 0
                    ? 'You are all caught up'
                    : `${unreadCount} unread · ${visibleItems.length} active`}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {visibleItems.length > 0 && unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  title="Mark all as read"
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <CheckCheck className="h-3 w-3" />
                  <span>Read all</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleSnooze}
                className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                {isSnoozedToday ? 'Resume' : 'Snooze today'}
              </button>
            </div>
          </div>

          <div className="max-h-96 divide-y divide-zinc-200 overflow-y-auto dark:divide-zinc-800/80">
            {visibleItems.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
                {isSnoozedToday
                  ? 'Smart notifications are paused until tomorrow. Click Resume to view alerts now.'
                  : 'No urgent deadlines, due cards, or streak alerts right now.'}
              </div>
            ) : (
              visibleItems.map((item) => {
                const Icon = getCategoryIcon(item.category);
                const isRead = readSet.has(item.id);
                const iconTone =
                  item.priority === 'critical'
                    ? 'border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-400'
                    : item.priority === 'warning'
                      ? 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                      : 'border-indigo-500/35 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400';

                return (
                  <div
                    key={item.id}
                    className={`flex items-start gap-3 p-3.5 transition-colors ${
                      isRead
                        ? 'bg-transparent opacity-80'
                        : 'bg-orange-500/[0.03] dark:bg-orange-500/[0.04]'
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${iconTone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {!isRead && (
                            <span
                              className="mr-1.5 inline-block h-1.5 w-1.5 rounded-sm bg-orange-500 align-middle"
                              aria-label="Unread"
                            />
                          )}
                          {item.title}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleDismissItem(item.id)}
                          aria-label={`Dismiss ${item.title}`}
                          className="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {item.message}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleNavigateAction(item)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-500 dark:text-orange-400"
                      >
                        <span>{item.actionLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
