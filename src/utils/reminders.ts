import type {
  ExamCountdown,
  FlashcardItem,
  NavSection,
  PlannedStudyBlock,
  StudyTask,
} from '../types/study';
import { daysBetweenLocalDates, getLocalDateString } from './dateUtils';

const REMINDER_SENT_KEY = 'studysprint_last_reminder_date_v1';
const NOTIFICATION_STATE_KEY = 'studysprint_notification_state_v1';

export type SmartNotificationCategory =
  | 'exam'
  | 'flashcards'
  | 'task'
  | 'planner'
  | 'streak'
  | 'inactivity';

export type SmartNotificationPriority = 'critical' | 'warning' | 'info';

export interface SmartNotificationItem {
  id: string;
  category: SmartNotificationCategory;
  priority: SmartNotificationPriority;
  title: string;
  message: string;
  actionLabel: string;
  targetSection: NavSection;
}

export interface NotificationCenterState {
  readIds: string[];
  dismissedByDate: Record<string, string>;
  snoozedDate: string | null;
}

export function loadNotificationCenterState(): NotificationCenterState {
  const today = getLocalDateString();
  try {
    const raw = window.localStorage.getItem(NOTIFICATION_STATE_KEY);
    if (!raw) return { readIds: [], dismissedByDate: {}, snoozedDate: null };
    const parsed = JSON.parse(raw) as Partial<NotificationCenterState>;
    const cleanedDismissed: Record<string, string> = {};
    if (parsed.dismissedByDate && typeof parsed.dismissedByDate === 'object') {
      for (const [id, date] of Object.entries(parsed.dismissedByDate)) {
        if (date === today) cleanedDismissed[id] = date;
      }
    }
    return {
      readIds: Array.isArray(parsed.readIds)
        ? parsed.readIds.filter((x): x is string => typeof x === 'string')
        : [],
      dismissedByDate: cleanedDismissed,
      snoozedDate: parsed.snoozedDate === today ? today : null,
    };
  } catch {
    return { readIds: [], dismissedByDate: {}, snoozedDate: null };
  }
}

export function saveNotificationCenterState(state: NotificationCenterState): void {
  try {
    window.localStorage.setItem(NOTIFICATION_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function computeSmartNotifications(params: {
  flashcards: FlashcardItem[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  studyStreakDays: number;
  studiedToday: boolean;
  inactiveSubjects: Array<{ subject: string; daysSinceLastStudied: number }>;
  referenceDate?: Date;
}): SmartNotificationItem[] {
  const refDate = params.referenceDate ?? new Date();
  const today = getLocalDateString(refDate);
  const dow = refDate.getDay();
  const items: SmartNotificationItem[] = [];

  // 1. Streak at risk (active streak > 0 and no session logged today)
  if (params.studyStreakDays > 0 && !params.studiedToday) {
    items.push({
      id: `streak-risk-${today}`,
      category: 'streak',
      priority: 'warning',
      title: `Protect your ${params.studyStreakDays}-day streak`,
      message: 'Log at least one focused sprint today to keep your unbroken streak alive.',
      actionLabel: 'Start Focus',
      targetSection: 'dashboard',
    });
  }

  // 2. Urgent exams (<= 7 days)
  const upcomingExams = params.exams
    .map((e) => ({ exam: e, days: daysBetweenLocalDates(today, e.date) }))
    .filter(({ days }) => days >= 0 && days <= 7)
    .sort((a, b) => a.days - b.days);

  for (const { exam, days } of upcomingExams.slice(0, 3)) {
    items.push({
      id: `exam-${exam.id}`,
      category: 'exam',
      priority: days <= 3 ? 'critical' : 'warning',
      title:
        days === 0
          ? `Exam Today: ${exam.name}`
          : days === 1
            ? `Exam Tomorrow: ${exam.name}`
            : `${exam.name} in ${days} days`,
      message: `${exam.subject} — open Exam Prep Hub to review syllabus checklist or take a timed mock.`,
      actionLabel: 'Exam Prep',
      targetSection: 'exam-prep',
    });
  }

  // 3. Overdue / Due-Soon Tasks
  const overdueTasks = params.tasks.filter(
    (t) => !t.completed && t.dueDate && daysBetweenLocalDates(today, t.dueDate) < 0
  );
  const dueSoonTasks = params.tasks.filter((t) => {
    if (t.completed || !t.dueDate) return false;
    const diff = daysBetweenLocalDates(today, t.dueDate);
    return diff >= 0 && diff <= 2;
  });

  if (overdueTasks.length > 0) {
    items.push({
      id: `tasks-overdue-${overdueTasks.length}`,
      category: 'task',
      priority: 'critical',
      title: `${overdueTasks.length} overdue ${overdueTasks.length === 1 ? 'task' : 'tasks'}`,
      message: `Top item: "${overdueTasks[0].title}". Update or complete overdue checklist tasks.`,
      actionLabel: 'View Tasks',
      targetSection: 'tasks',
    });
  } else if (dueSoonTasks.length > 0) {
    items.push({
      id: `tasks-soon-${dueSoonTasks.length}`,
      category: 'task',
      priority: 'warning',
      title: `${dueSoonTasks.length} ${dueSoonTasks.length === 1 ? 'task' : 'tasks'} due within 48h`,
      message: `Next deadline: "${dueSoonTasks[0].title}" (${dueSoonTasks[0].dueDate}).`,
      actionLabel: 'Open Tasks',
      targetSection: 'tasks',
    });
  }

  // 4. SM-2 Flashcards due today
  const dueCount = params.flashcards.filter((c) => c.nextReviewDate <= today).length;
  if (dueCount > 0) {
    items.push({
      id: `flashcards-due-${today}-${dueCount >= 10 ? 'high' : 'normal'}`,
      category: 'flashcards',
      priority: dueCount >= 10 ? 'warning' : 'info',
      title: `${dueCount} flashcard${dueCount === 1 ? '' : 's'} ready for review`,
      message: 'Active spaced repetition today keeps your SM-2 retention curve steady.',
      actionLabel: 'Review Cards',
      targetSection: 'flashcards',
    });
  }

  // 5. Today's planned study blocks not yet checked off
  const todayPendingBlocks = params.plannerBlocks.filter(
    (b) =>
      b.dayOfWeek === dow &&
      b.blockType !== 'break' &&
      !b.completedDates.includes(today)
  );
  if (todayPendingBlocks.length > 0) {
    items.push({
      id: `planner-today-${today}-${todayPendingBlocks.length}`,
      category: 'planner',
      priority: 'info',
      title: `${todayPendingBlocks.length} study ${todayPendingBlocks.length === 1 ? 'block' : 'blocks'} scheduled today`,
      message: `Next block: ${todayPendingBlocks[0].subject} at ${todayPendingBlocks[0].startTime} (${todayPendingBlocks[0].durationMinutes}m).`,
      actionLabel: 'Open Planner',
      targetSection: 'planner',
    });
  }

  // 6. Inactive subject nudge (>= 4 days)
  const topInactive = params.inactiveSubjects.find((s) => s.daysSinceLastStudied >= 4);
  if (topInactive) {
    items.push({
      id: `inactive-${topInactive.subject}-${today}`,
      category: 'inactivity',
      priority: 'info',
      title: `${topInactive.subject} hasn't been studied in ${topInactive.daysSinceLastStudied}d`,
      message: 'A short 20-minute refresher prevents forgetting.',
      actionLabel: 'Log Session',
      targetSection: 'sessions',
    });
  }

  const rank: Record<SmartNotificationPriority, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  return items.sort((a, b) => rank[a.priority] - rank[b.priority]);
}

export function isNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export async function requestReminderPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationsSupported()) return 'unsupported';
  if (window.Notification.permission === 'granted') return 'granted';
  try {
    return await window.Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function maybeSendDailyStudyReminder(params: {
  enabled: boolean;
  flashcards: FlashcardItem[];
  exams: ExamCountdown[];
}): boolean {
  if (!params.enabled || !isNotificationsSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;

  const today = getLocalDateString();
  try {
    if (window.localStorage.getItem(REMINDER_SENT_KEY) === today) return false;
  } catch {
    // Continue even if localStorage fails
  }

  const dueCount = params.flashcards.filter((c) => c.nextReviewDate <= today).length;
  const urgentExams = params.exams.filter((e) => {
    const diff = daysBetweenLocalDates(today, e.date);
    return diff >= 0 && diff <= 3;
  });

  if (dueCount === 0 && urgentExams.length === 0) return false;

  const parts: string[] = [];
  if (dueCount > 0) parts.push(`${dueCount} flashcard${dueCount === 1 ? '' : 's'} due for review`);
  if (urgentExams.length > 0) {
    parts.push(`${urgentExams[0].name} is coming up soon`);
  }

  try {
    new window.Notification('StudySprint Daily Reminder', {
      body: parts.join(' · ') + '.',
    });
    window.localStorage.setItem(REMINDER_SENT_KEY, today);
    return true;
  } catch {
    return false;
  }
}

