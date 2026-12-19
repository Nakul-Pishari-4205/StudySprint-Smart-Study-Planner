import {
  AcademicSubject,
  AcademicTaskCategory,
  AccentColorKey,
  AIChatMessage,
  AIChatThread,
  AppConnectivityMode,
  ChapterStatus,
  ConfidenceLevel,
  DashboardWidgetPrefs,
  DEFAULT_ACTIVE_SUBJECTS,
  ExamCountdown,
  FlashcardDeck,
  FlashcardItem,
  PlannedStudyBlock,
  QuizAttemptRecord,
  QuizDifficulty,
  QuizPracticeMode,
  QuizQuestion,
  QuizQuestionFormat,
  QuizQuestionResult,
  QuizTopicBreakdown,
  SessionSource,
  StudyNote,
  StudySession,
  StudySettings,
  StudyTask,
  SubjectCategory,
  SubjectPreferencesMap,
  SyllabusChapter,
  SyllabusTopic,
  TaskPriority,
  TaskRecurrence,
  TaskSubstep,
  ThemeMode,
  WeekdayNumber,
} from '../types/study';
import {
  getLocalDateString,
  isFutureLocalDate,
  isValidCalendarDate,
  shiftLocalDate,
} from './dateUtils';
import {
  isValidSubjectColor,
  isValidSubjectIcon,
} from './subjectStyles';

const SESSIONS_KEY = 'studysprint_sessions_v1';
const SETTINGS_KEY = 'studysprint_settings_v1';
const EXAMS_KEY = 'studysprint_exams_v1';
const TASKS_KEY = 'studysprint_tasks_v1';
const PLANNER_BLOCKS_KEY = 'studysprint_planner_v1';
const QUIZ_QUESTIONS_KEY = 'studysprint_quiz_questions_v1';
const QUIZ_ATTEMPTS_KEY = 'studysprint_quiz_attempts_v1';
const TERMS_ACCEPTED_KEY = 'studysprint_terms_accepted_v1';
const CELEBRATED_MILESTONES_KEY = 'studysprint_celebrated_milestones_v1';
const CELEBRATED_STREAK_MILESTONES_KEY =
  'studysprint_celebrated_streak_milestones_v1';

const MILESTONE_HOUR_TIERS = [5, 10, 25, 50, 100, 150, 250, 500];
const STREAK_DAY_TIERS = [3, 7, 14, 30, 60, 100];

export const DEFAULT_SETTINGS: StudySettings = {
  weeklyGoalHours: 10,
  weeklyGoalCompletionTarget: 100,
  subjectSessionGoals: {},
  dailyStreakGoalMinutes: 10,
  selectedSubjects: [...DEFAULT_ACTIVE_SUBJECTS],
  subjectPreferences: {},
  theme: 'dark',
  preferredMode: 'online',
};

export function generateId(prefix = 'ss'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function isValidConfidence(val: unknown): val is ConfidenceLevel {
  return (
    typeof val === 'number' &&
    Number.isInteger(val) &&
    val >= 1 &&
    val <= 5
  );
}

const VALID_SESSION_SOURCES: SessionSource[] = [
  'manual',
  'timer',
  'planner-block',
  'quiz',
  'sm2',
];

export function sanitizeSessionRecord(raw: unknown): StudySession | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;

  if (typeof r.date !== 'string' || !isValidCalendarDate(r.date)) return null;
  if (typeof r.subject !== 'string' || r.subject.trim().length === 0) return null;
  if (
    typeof r.minutes !== 'number' ||
    !Number.isFinite(r.minutes) ||
    r.minutes <= 0
  ) {
    return null;
  }
  const roundedMinutes = Math.round(r.minutes * 10) / 10;
  if (roundedMinutes <= 0 || roundedMinutes > 1440) {
    return null;
  }
  if (!isValidConfidence(r.confidence)) return null;

  const nowIso = new Date().toISOString();
  const source =
    typeof r.source === 'string' &&
    VALID_SESSION_SOURCES.includes(r.source as SessionSource)
      ? (r.source as SessionSource)
      : undefined;
  const sourceRefId =
    typeof r.sourceRefId === 'string' && r.sourceRefId.trim().length > 0
      ? r.sourceRefId.trim()
      : undefined;
  const plannedMinutes =
    typeof r.plannedMinutes === 'number' &&
    Number.isFinite(r.plannedMinutes) &&
    r.plannedMinutes > 0 &&
    r.plannedMinutes <= 1440
      ? Math.round(r.plannedMinutes * 10) / 10
      : undefined;
  const chapterId =
    typeof r.chapterId === 'string' && r.chapterId.trim().length > 0
      ? r.chapterId.trim()
      : undefined;
  const loggedAtHour =
    typeof r.loggedAtHour === 'number' &&
    Number.isInteger(r.loggedAtHour) &&
    r.loggedAtHour >= 0 &&
    r.loggedAtHour <= 23
      ? r.loggedAtHour
      : undefined;
  const distractions = Array.isArray(r.distractions)
    ? r.distractions
        .filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
        .map((d) => d.trim().slice(0, 60))
        .slice(0, 20)
    : undefined;
  const tag =
    typeof r.tag === 'string' && r.tag.trim().length > 0
      ? r.tag.trim().slice(0, 40)
      : undefined;
  const tags = Array.isArray(r.tags)
    ? r.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 40))
        .slice(0, 10)
    : undefined;
  const reflectionNote =
    typeof r.reflectionNote === 'string' && r.reflectionNote.trim().length > 0
      ? r.reflectionNote.trim().slice(0, 1000)
      : undefined;

  return {
    id:
      typeof r.id === 'string' && r.id.trim().length > 0
        ? r.id.trim()
        : generateId('session'),
    date: r.date.trim(),
    subject: r.subject.trim(),
    topic: typeof r.topic === 'string' ? r.topic.trim() : '',
    minutes: roundedMinutes,
    confidence: r.confidence,
    ...(tag ? { tag } : {}),
    ...(tags && tags.length > 0 ? { tags } : {}),
    ...(source ? { source } : {}),
    ...(sourceRefId ? { sourceRefId } : {}),
    ...(plannedMinutes !== undefined ? { plannedMinutes } : {}),
    ...(chapterId ? { chapterId } : {}),
    ...(loggedAtHour !== undefined ? { loggedAtHour } : {}),
    ...(distractions && distractions.length > 0 ? { distractions } : {}),
    ...(reflectionNote ? { reflectionNote } : {}),
    createdAt:
      typeof r.createdAt === 'string' && r.createdAt.length > 0
        ? r.createdAt
        : nowIso,
    updatedAt:
      typeof r.updatedAt === 'string' && r.updatedAt.length > 0
        ? r.updatedAt
        : nowIso,
    isSample: Boolean(r.isSample),
  };
}

export function sortSessionsNewestFirst(
  sessions: StudySession[]
): StudySession[] {
  return [...sessions].sort((a, b) => {
    if (a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function loadSessionsFromStorage(): StudySession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: StudySession[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeSessionRecord(item);
      if (sanitized) valid.push(sanitized);
    }
    return sortSessionsNewestFirst(valid);
  } catch {
    return [];
  }
}

export function saveSessionsToStorage(sessions: StudySession[]): void {
  try {
    localStorage.setItem(
      SESSIONS_KEY,
      JSON.stringify(sortSessionsNewestFirst(sessions))
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function sanitizeSubjectPreferences(raw: unknown): SubjectPreferencesMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: SubjectPreferencesMap = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || !val || typeof val !== 'object') continue;
    const obj = val as Record<string, unknown>;
    if (isValidSubjectColor(obj.color) && isValidSubjectIcon(obj.icon)) {
      result[cleanKey] = {
        color: obj.color,
        icon: obj.icon,
      };
    }
  }
  return result;
}

function sanitizeSelectedSubjects(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...DEFAULT_ACTIVE_SUBJECTS];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.toLowerCase() === 'other') continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function sanitizeCompletionTarget(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw * 10) / 10;
    if (rounded >= 1 && rounded <= 200) {
      return rounded;
    }
  }
  return DEFAULT_SETTINGS.weeklyGoalCompletionTarget;
}

function sanitizeSubjectSessionGoals(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = key.trim();
    if (!cleanKey || cleanKey.toLowerCase() === 'other') continue;
    if (
      typeof val === 'number' &&
      Number.isFinite(val) &&
      Number.isInteger(val) &&
      val >= 1 &&
      val <= 50
    ) {
      result[cleanKey] = val;
    }
  }
  return result;
}

function sanitizeDailyStreakGoalMinutes(raw: unknown): number {
  if (
    typeof raw === 'number' &&
    Number.isFinite(raw) &&
    Number.isInteger(raw) &&
    raw >= 1 &&
    raw <= 720
  ) {
    return raw;
  }
  return DEFAULT_SETTINGS.dailyStreakGoalMinutes;
}

function sanitizeTheme(val: unknown): ThemeMode {
  if (val === 'light' || val === 'dark' || val === 'system') {
    return val;
  }
  return DEFAULT_SETTINGS.theme;
}

function sanitizePreferredMode(val: unknown): AppConnectivityMode {
  if (val === 'online' || val === 'offline') {
    return val;
  }
  return DEFAULT_SETTINGS.preferredMode;
}

const VALID_ACCENT_COLORS: AccentColorKey[] = [
  'orange',
  'indigo',
  'teal',
  'emerald',
  'rose',
];

function sanitizeAccentColor(val: unknown): AccentColorKey | undefined {
  if (
    typeof val === 'string' &&
    VALID_ACCENT_COLORS.includes(val as AccentColorKey)
  ) {
    return val as AccentColorKey;
  }
  return undefined;
}

function sanitizeDashboardWidgets(raw: unknown): DashboardWidgetPrefs | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const prefs: DashboardWidgetPrefs = {};
  if (typeof obj.showQuickPomodoro === 'boolean') {
    prefs.showQuickPomodoro = obj.showQuickPomodoro;
  }
  if (typeof obj.showTodayPlanner === 'boolean') {
    prefs.showTodayPlanner = obj.showTodayPlanner;
  }
  if (typeof obj.showStreakWidgets === 'boolean') {
    prefs.showStreakWidgets = obj.showStreakWidgets;
  }
  if (typeof obj.showUpcomingExams === 'boolean') {
    prefs.showUpcomingExams = obj.showUpcomingExams;
  }
  if (typeof obj.showChecklist === 'boolean') {
    prefs.showChecklist = obj.showChecklist;
  }
  if (typeof obj.showSmartAlerts === 'boolean') {
    prefs.showSmartAlerts = obj.showSmartAlerts;
  }
  return Object.keys(prefs).length > 0 ? prefs : undefined;
}

export function loadSettingsFromStorage(): StudySettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const roundedGoal =
        typeof parsed.weeklyGoalHours === 'number' &&
        Number.isFinite(parsed.weeklyGoalHours)
          ? Math.round(parsed.weeklyGoalHours * 100) / 100
          : 0;
      const weeklyGoalHours =
        roundedGoal > 0 && roundedGoal <= 168
          ? roundedGoal
          : DEFAULT_SETTINGS.weeklyGoalHours;

      const weeklyGoalCompletionTarget = sanitizeCompletionTarget(
        parsed.weeklyGoalCompletionTarget
      );

      const subjectSessionGoals = sanitizeSubjectSessionGoals(
        parsed.subjectSessionGoals
      );

      const dailyStreakGoalMinutes = sanitizeDailyStreakGoalMinutes(
        parsed.dailyStreakGoalMinutes
      );

      const selectedSubjects =
        parsed.selectedSubjects !== undefined
          ? sanitizeSelectedSubjects(parsed.selectedSubjects)
          : [...DEFAULT_ACTIVE_SUBJECTS];

      const subjectPreferences = sanitizeSubjectPreferences(
        parsed.subjectPreferences
      );

      const theme = sanitizeTheme(parsed.theme);
      const preferredMode = sanitizePreferredMode(parsed.preferredMode);

      return {
        weeklyGoalHours,
        weeklyGoalCompletionTarget,
        subjectSessionGoals,
        dailyStreakGoalMinutes,
        selectedSubjects,
        subjectPreferences,
        theme,
        preferredMode,
        ...(typeof parsed.streakFreezes === 'number'
          ? { streakFreezes: Math.max(0, Math.min(50, Math.round(parsed.streakFreezes))) }
          : {}),
        ...(Array.isArray(parsed.streakFreezeDates)
          ? {
              streakFreezeDates: parsed.streakFreezeDates.filter(
                (d: unknown): d is string => typeof d === 'string'
              ),
            }
          : {}),
        ...(Array.isArray(parsed.subjectGradeTargets)
          ? { subjectGradeTargets: parsed.subjectGradeTargets }
          : {}),
        ...(Array.isArray(parsed.customChallenges)
          ? { customChallenges: parsed.customChallenges }
          : {}),
        ...(parsed.subjectPomodoroPresets &&
        typeof parsed.subjectPomodoroPresets === 'object'
          ? { subjectPomodoroPresets: parsed.subjectPomodoroPresets }
          : {}),
        ...(typeof parsed.remindersEnabled === 'boolean'
          ? { remindersEnabled: parsed.remindersEnabled }
          : {}),
        ...(sanitizeAccentColor(parsed.accentColor)
          ? { accentColor: sanitizeAccentColor(parsed.accentColor) }
          : {}),
        ...(typeof parsed.compactMode === 'boolean'
          ? { compactMode: parsed.compactMode }
          : {}),
        ...(typeof parsed.timerChimeEnabled === 'boolean'
          ? { timerChimeEnabled: parsed.timerChimeEnabled }
          : {}),
        ...(sanitizeDashboardWidgets(parsed.dashboardWidgets)
          ? { dashboardWidgets: sanitizeDashboardWidgets(parsed.dashboardWidgets) }
          : {}),
      };
    }
    return DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettingsToStorage(settings: StudySettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function sanitizeExamRecord(raw: unknown): ExamCountdown | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.name !== 'string' ||
    item.name.trim().length === 0 ||
    typeof item.date !== 'string' ||
    !isValidCalendarDate(item.date)
  ) {
    return null;
  }
  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('exam'),
    name: item.name.trim(),
    date: item.date.trim(),
    subject: typeof item.subject === 'string' ? item.subject.trim() : '',
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : new Date().toISOString(),
  };
}

export function loadExamsFromStorage(): ExamCountdown[] {
  try {
    const raw = localStorage.getItem(EXAMS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: ExamCountdown[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeExamRecord(item);
      if (sanitized) valid.push(sanitized);
    }
    return valid.sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return [];
  }
}

export function saveExamsToStorage(exams: ExamCountdown[]): void {
  try {
    localStorage.setItem(
      EXAMS_KEY,
      JSON.stringify([...exams].sort((a, b) => a.date.localeCompare(b.date)))
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

const VALID_TASK_CATEGORIES: AcademicTaskCategory[] = [
  'Homework',
  'Assignment',
  'School Project',
  'Practical Record',
  'Portfolio',
  'Competition Prep',
  'Personal Goal',
];

const VALID_TASK_PRIORITIES: TaskPriority[] = ['high', 'medium', 'low'];

const VALID_TASK_RECURRENCES: TaskRecurrence[] = [
  'none',
  'daily',
  'weekly',
  'monthly',
];

export function sanitizeTaskRecord(raw: unknown): StudyTask | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.title !== 'string' || item.title.trim().length === 0) {
    return null;
  }

  const category =
    typeof item.category === 'string' &&
    VALID_TASK_CATEGORIES.includes(item.category as AcademicTaskCategory)
      ? (item.category as AcademicTaskCategory)
      : undefined;

  const priority =
    typeof item.priority === 'string' &&
    VALID_TASK_PRIORITIES.includes(item.priority as TaskPriority)
      ? (item.priority as TaskPriority)
      : undefined;

  const dueDate =
    typeof item.dueDate === 'string' && isValidCalendarDate(item.dueDate.trim())
      ? item.dueDate.trim()
      : undefined;

  const recurrence =
    typeof item.recurrence === 'string' &&
    VALID_TASK_RECURRENCES.includes(item.recurrence as TaskRecurrence)
      ? (item.recurrence as TaskRecurrence)
      : undefined;

  const chapterId =
    typeof item.chapterId === 'string' && item.chapterId.trim().length > 0
      ? item.chapterId.trim()
      : undefined;

  const examId =
    typeof item.examId === 'string' && item.examId.trim().length > 0
      ? item.examId.trim()
      : undefined;

  const notes =
    typeof item.notes === 'string' && item.notes.trim().length > 0
      ? item.notes.trim()
      : undefined;

  const substeps: TaskSubstep[] | undefined = Array.isArray(item.substeps)
    ? item.substeps
        .map((st): TaskSubstep | null => {
          if (!st || typeof st !== 'object') return null;
          const s = st as Record<string, unknown>;
          if (typeof s.title !== 'string' || !s.title.trim()) return null;
          return {
            id:
              typeof s.id === 'string' && s.id.trim().length > 0
                ? s.id.trim()
                : generateId('step'),
            title: s.title.trim(),
            completed: Boolean(s.completed),
          };
        })
        .filter((x): x is TaskSubstep => x !== null)
    : undefined;

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('task'),
    title: item.title.trim(),
    subject: typeof item.subject === 'string' ? item.subject.trim() : '',
    completed: Boolean(item.completed),
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : new Date().toISOString(),
    ...(category ? { category } : {}),
    ...(priority ? { priority } : {}),
    ...(dueDate ? { dueDate } : {}),
    ...(recurrence ? { recurrence } : {}),
    ...(chapterId ? { chapterId } : {}),
    ...(examId ? { examId } : {}),
    ...(notes ? { notes } : {}),
    ...(substeps && substeps.length > 0 ? { substeps } : {}),
    ...(typeof item.updatedAt === 'string' && item.updatedAt.length > 0
      ? { updatedAt: item.updatedAt }
      : {}),
  };
}

export function loadTasksFromStorage(): StudyTask[] {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: StudyTask[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeTaskRecord(item);
      if (sanitized) valid.push(sanitized);
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveTasksToStorage(tasks: StudyTask[]): void {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadTermsAcceptedFromStorage(): boolean {
  try {
    return localStorage.getItem(TERMS_ACCEPTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveTermsAcceptedToStorage(accepted: boolean): void {
  try {
    localStorage.setItem(TERMS_ACCEPTED_KEY, accepted ? 'true' : 'false');
  } catch {
    // Ignore storage errors gracefully
  }
}

export function sanitizePlannerBlock(raw: unknown): PlannedStudyBlock | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.dayOfWeek !== 'number' ||
    !Number.isInteger(item.dayOfWeek) ||
    item.dayOfWeek < 0 ||
    item.dayOfWeek > 6
  ) {
    return null;
  }
  if (
    typeof item.startTime !== 'string' ||
    !/^([01]\d|2[0-3]):([0-5]\d)$/.test(item.startTime.trim())
  ) {
    return null;
  }
  if (
    typeof item.durationMinutes !== 'number' ||
    !Number.isFinite(item.durationMinutes) ||
    item.durationMinutes < 5 ||
    item.durationMinutes > 360
  ) {
    return null;
  }
  if (typeof item.subject !== 'string' || item.subject.trim().length === 0) {
    return null;
  }

  const completedDates = Array.isArray(item.completedDates)
    ? Array.from(
        new Set(
          item.completedDates.filter(
            (d): d is string =>
              typeof d === 'string' && isValidCalendarDate(d.trim())
          )
        )
      )
    : [];

  const priority =
    item.priority === 'high' ||
    item.priority === 'medium' ||
    item.priority === 'low'
      ? item.priority
      : undefined;
  const blockType =
    item.blockType === 'study' || item.blockType === 'break'
      ? item.blockType
      : undefined;

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('plan'),
    dayOfWeek: item.dayOfWeek as WeekdayNumber,
    startTime: item.startTime.trim(),
    durationMinutes: Math.round(item.durationMinutes),
    subject: item.subject.trim(),
    topic: typeof item.topic === 'string' ? item.topic.trim() : '',
    completedDates,
    ...(priority ? { priority } : {}),
    ...(blockType ? { blockType } : {}),
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : new Date().toISOString(),
  };
}

export function sortPlannerBlocks(
  blocks: PlannedStudyBlock[]
): PlannedStudyBlock[] {
  return [...blocks].sort((a, b) => {
    if (a.dayOfWeek !== b.dayOfWeek) {
      // Sort Monday(1)..Saturday(6)..Sunday(0)
      const orderA = (a.dayOfWeek + 6) % 7;
      const orderB = (b.dayOfWeek + 6) % 7;
      return orderA - orderB;
    }
    return a.startTime.localeCompare(b.startTime);
  });
}

export function loadPlannerBlocksFromStorage(): PlannedStudyBlock[] {
  try {
    const raw = localStorage.getItem(PLANNER_BLOCKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: PlannedStudyBlock[] = [];
    for (const item of parsed) {
      const sanitized = sanitizePlannerBlock(item);
      if (sanitized) valid.push(sanitized);
    }
    return sortPlannerBlocks(valid);
  } catch {
    return [];
  }
}

export function savePlannerBlocksToStorage(blocks: PlannedStudyBlock[]): void {
  try {
    localStorage.setItem(
      PLANNER_BLOCKS_KEY,
      JSON.stringify(sortPlannerBlocks(blocks))
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadCelebratedMilestonesFromStorage(): number[] | null {
  try {
    const raw = localStorage.getItem(CELEBRATED_MILESTONES_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is number =>
        typeof n === 'number' && MILESTONE_HOUR_TIERS.includes(n)
    );
  } catch {
    return [];
  }
}

export function saveCelebratedMilestonesToStorage(hoursList: number[]): void {
  try {
    const unique = Array.from(
      new Set(hoursList.filter((n) => MILESTONE_HOUR_TIERS.includes(n)))
    ).sort((a, b) => a - b);
    localStorage.setItem(CELEBRATED_MILESTONES_KEY, JSON.stringify(unique));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function loadCelebratedStreakMilestonesFromStorage(): number[] | null {
  try {
    const raw = localStorage.getItem(CELEBRATED_STREAK_MILESTONES_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is number =>
        typeof n === 'number' && STREAK_DAY_TIERS.includes(n)
    );
  } catch {
    return [];
  }
}

export function saveCelebratedStreakMilestonesToStorage(
  daysList: number[]
): void {
  try {
    const unique = Array.from(
      new Set(daysList.filter((n) => STREAK_DAY_TIERS.includes(n)))
    ).sort((a, b) => a - b);
    localStorage.setItem(
      CELEBRATED_STREAK_MILESTONES_KEY,
      JSON.stringify(unique)
    );
  } catch {
    // Ignore storage errors gracefully
  }
}

/**
 * Generates fictional sample study sessions anchored to today's local date.
 * Includes recent sessions plus an intentionally inactive Science subject (4 days ago)
 * so smart alerts and weakest subject indicators are immediately demonstrable.
 */
export function buildSampleSessions(
  referenceDate: Date = new Date()
): StudySession[] {
  const today = getLocalDateString(referenceDate);
  const now = new Date().toISOString();

  const definitions: Array<{
    id: string;
    offsetDays: number;
    subject: string;
    topic: string;
    minutes: number;
    confidence: ConfidenceLevel;
  }> = [
    {
      id: 'sample-1',
      offsetDays: 0,
      subject: 'Mathematics',
      topic: 'Quadratic Equations & Roots',
      minutes: 60,
      confidence: 4,
    },
    {
      id: 'sample-2',
      offsetDays: -1,
      subject: 'Computer Science',
      topic: 'Recursion & Binary Trees',
      minutes: 75,
      confidence: 5,
    },
    {
      id: 'sample-3',
      offsetDays: -2,
      subject: 'English',
      topic: 'Analytical Essay Structure',
      minutes: 45,
      confidence: 4,
    },
    {
      id: 'sample-4',
      offsetDays: -2,
      subject: 'Mathematics',
      topic: 'Trigonometric Identities',
      minutes: 50,
      confidence: 3,
    },
    {
      id: 'sample-5',
      offsetDays: -4,
      subject: 'Science',
      topic: 'Chemical Equilibrium',
      minutes: 40,
      confidence: 2,
    },
    {
      id: 'sample-6',
      offsetDays: -5,
      subject: 'Social Science',
      topic: 'Industrial Revolution Timeline',
      minutes: 35,
      confidence: 3,
    },
    {
      id: 'sample-7',
      offsetDays: -6,
      subject: 'Hindi',
      topic: 'Grammar & Comprehension',
      minutes: 30,
      confidence: 4,
    },
    {
      id: 'sample-8',
      offsetDays: -9,
      subject: 'Mathematics',
      topic: 'Linear Inequalities',
      minutes: 55,
      confidence: 4,
    },
    {
      id: 'sample-9',
      offsetDays: -11,
      subject: 'Science',
      topic: 'Optics & Refraction',
      minutes: 45,
      confidence: 2,
    },
  ];

  return definitions.map((d) => ({
    id: d.id,
    date: shiftLocalDate(today, d.offsetDays),
    subject: d.subject,
    topic: d.topic,
    minutes: d.minutes,
    confidence: d.confidence,
    createdAt: now,
    updatedAt: now,
    isSample: true,
  }));
}

export interface LegacyCollectionsSnapshot {
  sessions: StudySession[];
  exams: ExamCountdown[];
  tasks: StudyTask[];
  plannerBlocks: PlannedStudyBlock[];
  quizQuestions: QuizQuestion[];
  quizAttempts: QuizAttemptRecord[];
  presentKeys: string[];
}

export function readLegacyCollectionsFromStorage(): LegacyCollectionsSnapshot {
  const keys = [
    SESSIONS_KEY,
    EXAMS_KEY,
    TASKS_KEY,
    PLANNER_BLOCKS_KEY,
    QUIZ_QUESTIONS_KEY,
    QUIZ_ATTEMPTS_KEY,
  ];
  const presentKeys: string[] = [];
  try {
    for (const key of keys) {
      if (localStorage.getItem(key) !== null) {
        presentKeys.push(key);
      }
    }
  } catch {
    // Ignore storage access errors
  }

  return {
    sessions: loadSessionsFromStorage(),
    exams: loadExamsFromStorage(),
    tasks: loadTasksFromStorage(),
    plannerBlocks: loadPlannerBlocksFromStorage(),
    quizQuestions: loadQuizQuestionsFromStorage(),
    quizAttempts: loadQuizAttemptsFromStorage(),
    presentKeys,
  };
}

export function clearLegacyCollectionsFromStorage(): void {
  const keys = [
    SESSIONS_KEY,
    EXAMS_KEY,
    TASKS_KEY,
    PLANNER_BLOCKS_KEY,
    QUIZ_QUESTIONS_KEY,
    QUIZ_ATTEMPTS_KEY,
  ];
  try {
    for (const key of keys) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function exportAllDataToJson(
  sessions: StudySession[],
  settings: StudySettings,
  exams: ExamCountdown[],
  tasks: StudyTask[] = [],
  plannerBlocks: PlannedStudyBlock[] = [],
  quizQuestions: QuizQuestion[] = [],
  quizAttempts: QuizAttemptRecord[] = [],
  flashcardDecks: FlashcardDeck[] = [],
  flashcards: FlashcardItem[] = [],
  notes: StudyNote[] = [],
  subjects: AcademicSubject[] = [],
  chapters: SyllabusChapter[] = [],
  aiChats: unknown[] = [],
  holidayCountry?: string
): string {
  return JSON.stringify(
    {
      app: 'StudySprint',
      schemaVersion: 3,
      version: 5,
      exportedAt: new Date().toISOString(),
      sessions: sortSessionsNewestFirst(sessions),
      settings,
      exams: [...exams].sort((a, b) => a.date.localeCompare(b.date)),
      tasks,
      plannerBlocks: sortPlannerBlocks(plannerBlocks),
      quizQuestions,
      quizAttempts,
      flashcardDecks,
      flashcards,
      notes,
      subjects,
      chapters,
      aiChats,
      ...(holidayCountry ? { holidayCountry } : {}),
    },
    null,
    2
  );
}

function escapeCsvField(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportSessionsToCsv(sessions: StudySession[]): string {
  const headers = [
    'ID',
    'Date',
    'Subject',
    'Topic',
    'Minutes',
    'Confidence',
    'CreatedAt',
    'UpdatedAt',
  ];
  const rows = sortSessionsNewestFirst(sessions).map((s) =>
    [
      escapeCsvField(s.id),
      escapeCsvField(s.date),
      escapeCsvField(s.subject),
      escapeCsvField(s.topic),
      escapeCsvField(s.minutes),
      escapeCsvField(s.confidence),
      escapeCsvField(s.createdAt),
      escapeCsvField(s.updatedAt),
    ].join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export interface ImportedBackupResult {
  sessions: StudySession[];
  settings?: Partial<StudySettings>;
  exams?: ExamCountdown[];
  tasks?: StudyTask[];
  plannerBlocks?: PlannedStudyBlock[];
  quizQuestions?: QuizQuestion[];
  quizAttempts?: QuizAttemptRecord[];
  flashcardDecks?: FlashcardDeck[];
  flashcards?: FlashcardItem[];
  notes?: StudyNote[];
  subjects?: AcademicSubject[];
  chapters?: SyllabusChapter[];
  aiChats?: AIChatThread[];
  holidayCountry?: string;
  skippedSessions: number;
  skippedExams: number;
  isFullBackup: boolean;
  schemaVersion?: number;
  error?: string;
}

export interface BackupDuplicateStats {
  sessions: number;
  exams: number;
  tasks: number;
  plannerBlocks: number;
  quizQuestions: number;
  flashcardDecks: number;
  flashcards: number;
  notes: number;
  subjects: number;
  chapters: number;
  totalDuplicates: number;
}

export function computeBackupDuplicateStats(
  incoming: ImportedBackupResult,
  existing: {
    sessions: StudySession[];
    exams: ExamCountdown[];
    tasks: StudyTask[];
    plannerBlocks: PlannedStudyBlock[];
    quizQuestions: QuizQuestion[];
    flashcardDecks: FlashcardDeck[];
    flashcards: FlashcardItem[];
    notes: StudyNote[];
    subjects: AcademicSubject[];
    chapters: SyllabusChapter[];
  }
): BackupDuplicateStats {
  const sessionIds = new Set(existing.sessions.map((s) => s.id));
  const sessionRefs = new Set(
    existing.sessions
      .map((s) => s.sourceRefId)
      .filter((r): r is string => Boolean(r))
  );
  const sessionsDup = incoming.sessions.filter(
    (s) =>
      sessionIds.has(s.id) || Boolean(s.sourceRefId && sessionRefs.has(s.sourceRefId))
  ).length;

  const examIds = new Set(existing.exams.map((x) => x.id));
  const examsDup = (incoming.exams ?? []).filter((x) => examIds.has(x.id)).length;

  const taskIds = new Set(existing.tasks.map((x) => x.id));
  const tasksDup = (incoming.tasks ?? []).filter((x) => taskIds.has(x.id)).length;

  const blockIds = new Set(existing.plannerBlocks.map((x) => x.id));
  const plannerBlocksDup = (incoming.plannerBlocks ?? []).filter((x) =>
    blockIds.has(x.id)
  ).length;

  const qIds = new Set(existing.quizQuestions.map((x) => x.id));
  const quizQuestionsDup = (incoming.quizQuestions ?? []).filter((x) =>
    qIds.has(x.id)
  ).length;

  const deckIds = new Set(existing.flashcardDecks.map((x) => x.id));
  const flashcardDecksDup = (incoming.flashcardDecks ?? []).filter((x) =>
    deckIds.has(x.id)
  ).length;

  const cardIds = new Set(existing.flashcards.map((x) => x.id));
  const flashcardsDup = (incoming.flashcards ?? []).filter((x) =>
    cardIds.has(x.id)
  ).length;

  const noteIds = new Set(existing.notes.map((x) => x.id));
  const notesDup = (incoming.notes ?? []).filter((x) => noteIds.has(x.id)).length;

  const subjectIds = new Set(existing.subjects.map((x) => x.id));
  const subjectNames = new Set(
    existing.subjects.map((x) => x.name.trim().toLowerCase())
  );
  const subjectsDup = (incoming.subjects ?? []).filter(
    (x) =>
      subjectIds.has(x.id) || subjectNames.has(x.name.trim().toLowerCase())
  ).length;

  const chapterIds = new Set(existing.chapters.map((x) => x.id));
  const chaptersDup = (incoming.chapters ?? []).filter((x) =>
    chapterIds.has(x.id)
  ).length;

  return {
    sessions: sessionsDup,
    exams: examsDup,
    tasks: tasksDup,
    plannerBlocks: plannerBlocksDup,
    quizQuestions: quizQuestionsDup,
    flashcardDecks: flashcardDecksDup,
    flashcards: flashcardsDup,
    notes: notesDup,
    subjects: subjectsDup,
    chapters: chaptersDup,
    totalDuplicates:
      sessionsDup +
      examsDup +
      tasksDup +
      plannerBlocksDup +
      quizQuestionsDup +
      flashcardDecksDup +
      flashcardsDup +
      notesDup +
      subjectsDup +
      chaptersDup,
  };
}

export function sanitizeFlashcardDeck(raw: unknown): FlashcardDeck | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.title !== 'string' || item.title.trim().length === 0) {
    return null;
  }
  if (typeof item.subject !== 'string' || item.subject.trim().length === 0) {
    return null;
  }
  const nowIso = new Date().toISOString();
  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('deck'),
    title: item.title.trim(),
    subject: item.subject.trim(),
    chapter:
      typeof item.chapter === 'string' && item.chapter.trim().length > 0
        ? item.chapter.trim()
        : 'General',
    description:
      typeof item.description === 'string' && item.description.trim().length > 0
        ? item.description.trim()
        : undefined,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : nowIso,
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.length > 0
        ? item.updatedAt
        : nowIso,
    isSample: Boolean(item.isSample),
  };
}

export function sanitizeFlashcardItem(raw: unknown): FlashcardItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.deckId !== 'string' ||
    item.deckId.trim().length === 0 ||
    typeof item.front !== 'string' ||
    item.front.trim().length === 0 ||
    typeof item.back !== 'string' ||
    item.back.trim().length === 0
  ) {
    return null;
  }
  const nowIso = new Date().toISOString();
  const todayStr = getLocalDateString();
  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('card'),
    deckId: item.deckId.trim(),
    subject:
      typeof item.subject === 'string' && item.subject.trim().length > 0
        ? item.subject.trim()
        : 'General',
    chapter:
      typeof item.chapter === 'string' && item.chapter.trim().length > 0
        ? item.chapter.trim()
        : 'General',
    front: item.front.trim(),
    back: item.back.trim(),
    hint:
      typeof item.hint === 'string' && item.hint.trim().length > 0
        ? item.hint.trim()
        : undefined,
    tags: Array.isArray(item.tags)
      ? item.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
      : undefined,
    easeFactor:
      typeof item.easeFactor === 'number' && Number.isFinite(item.easeFactor)
        ? Math.max(1.3, item.easeFactor)
        : 2.5,
    intervalDays:
      typeof item.intervalDays === 'number' &&
      Number.isFinite(item.intervalDays) &&
      item.intervalDays >= 0
        ? Math.round(item.intervalDays)
        : 0,
    repetitions:
      typeof item.repetitions === 'number' &&
      Number.isFinite(item.repetitions) &&
      item.repetitions >= 0
        ? Math.round(item.repetitions)
        : 0,
    lapses:
      typeof item.lapses === 'number' &&
      Number.isFinite(item.lapses) &&
      item.lapses >= 0
        ? Math.round(item.lapses)
        : 0,
    nextReviewDate:
      typeof item.nextReviewDate === 'string' &&
      isValidCalendarDate(item.nextReviewDate)
        ? item.nextReviewDate
        : todayStr,
    lastReviewedAt:
      typeof item.lastReviewedAt === 'string' && item.lastReviewedAt.length > 0
        ? item.lastReviewedAt
        : undefined,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : nowIso,
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.length > 0
        ? item.updatedAt
        : nowIso,
    isSample: Boolean(item.isSample),
  };
}

const VALID_SUBJECT_CATEGORIES: SubjectCategory[] = [
  'Core',
  'Language',
  'Elective',
  'Lab',
  'Exam Prep',
  'Other',
];

const VALID_CHAPTER_STATUSES: ChapterStatus[] = [
  'not-started',
  'learning',
  'completed',
  'needs-revision',
  'fully-revised',
];

export function sanitizeAcademicSubject(raw: unknown): AcademicSubject | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.name !== 'string' || item.name.trim().length === 0) {
    return null;
  }
  const nowIso = new Date().toISOString();
  const category =
    typeof item.category === 'string' &&
    VALID_SUBJECT_CATEGORIES.includes(item.category as SubjectCategory)
      ? (item.category as SubjectCategory)
      : 'Core';
  const branches = Array.isArray(item.branches)
    ? Array.from(
        new Set(
          item.branches
            .filter((b): b is string => typeof b === 'string')
            .map((b) => b.trim())
            .filter((b) => b.length > 0)
        )
      )
    : [];

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('subj'),
    name: item.name.trim(),
    category,
    description:
      typeof item.description === 'string' && item.description.trim().length > 0
        ? item.description.trim()
        : undefined,
    branches,
    targetGrade:
      typeof item.targetGrade === 'string' && item.targetGrade.trim().length > 0
        ? item.targetGrade.trim()
        : undefined,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : nowIso,
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.length > 0
        ? item.updatedAt
        : nowIso,
  };
}

export function sanitizeSyllabusChapter(raw: unknown): SyllabusChapter | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (
    typeof item.subjectId !== 'string' ||
    item.subjectId.trim().length === 0 ||
    typeof item.title !== 'string' ||
    item.title.trim().length === 0
  ) {
    return null;
  }
  const nowIso = new Date().toISOString();
  const status =
    typeof item.status === 'string' &&
    VALID_CHAPTER_STATUSES.includes(item.status as ChapterStatus)
      ? (item.status as ChapterStatus)
      : 'not-started';
  const difficulty: ConfidenceLevel = isValidConfidence(item.difficulty)
    ? item.difficulty
    : 3;
  const confidence: ConfidenceLevel = isValidConfidence(item.confidence)
    ? item.confidence
    : 3;
  const topics: SyllabusTopic[] = Array.isArray(item.topics)
    ? item.topics
        .map((t): SyllabusTopic | null => {
          if (!t || typeof t !== 'object') return null;
          const obj = t as Record<string, unknown>;
          if (typeof obj.title !== 'string' || !obj.title.trim()) return null;
          return {
            id:
              typeof obj.id === 'string' && obj.id.trim().length > 0
                ? obj.id.trim()
                : generateId('topic'),
            title: obj.title.trim(),
            completed: Boolean(obj.completed),
          };
        })
        .filter((x): x is SyllabusTopic => x !== null)
    : [];

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('chap'),
    subjectId: item.subjectId.trim(),
    subjectName:
      typeof item.subjectName === 'string' && item.subjectName.trim().length > 0
        ? item.subjectName.trim()
        : 'General',
    branch:
      typeof item.branch === 'string' && item.branch.trim().length > 0
        ? item.branch.trim()
        : undefined,
    title: item.title.trim(),
    orderIndex:
      typeof item.orderIndex === 'number' && Number.isFinite(item.orderIndex)
        ? Math.round(item.orderIndex)
        : 0,
    status,
    difficulty,
    confidence,
    important: Boolean(item.important),
    notesSummary:
      typeof item.notesSummary === 'string' &&
      item.notesSummary.trim().length > 0
        ? item.notesSummary.trim()
        : undefined,
    topics,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : nowIso,
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.length > 0
        ? item.updatedAt
        : nowIso,
  };
}

export function sanitizeStudyNote(raw: unknown): StudyNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.title !== 'string' || item.title.trim().length === 0) {
    return null;
  }
  const nowIso = new Date().toISOString();
  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('note'),
    title: item.title.trim(),
    subject:
      typeof item.subject === 'string' && item.subject.trim().length > 0
        ? item.subject.trim()
        : 'General',
    chapter:
      typeof item.chapter === 'string' && item.chapter.trim().length > 0
        ? item.chapter.trim()
        : 'General',
    folder:
      typeof item.folder === 'string' && item.folder.trim().length > 0
        ? item.folder.trim()
        : 'All Notes',
    content: typeof item.content === 'string' ? item.content : '',
    important: Boolean(item.important),
    attachmentIds: Array.isArray(item.attachmentIds)
      ? item.attachmentIds.filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      : [],
    ...(typeof item.chapterId === 'string' && item.chapterId.trim().length > 0
      ? { chapterId: item.chapterId.trim() }
      : {}),
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : nowIso,
    updatedAt:
      typeof item.updatedAt === 'string' && item.updatedAt.length > 0
        ? item.updatedAt
        : nowIso,
    ...(typeof item.lastAccessedAt === 'string' &&
    item.lastAccessedAt.length > 0
      ? { lastAccessedAt: item.lastAccessedAt }
      : {}),
    isSample: Boolean(item.isSample),
  };
}

export function parseImportedBackupJson(
  jsonText: string
): ImportedBackupResult {
  try {
    const parsed = JSON.parse(jsonText);
    const isArrayRoot = Array.isArray(parsed);
    const isObjectRoot = Boolean(
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    );

    if (!isArrayRoot && !isObjectRoot) {
      return {
        sessions: [],
        skippedSessions: 0,
        skippedExams: 0,
        isFullBackup: false,
        error:
          'Invalid file format. Expected a StudySprint JSON backup or an array of study sessions.',
      };
    }

    const obj = isObjectRoot ? (parsed as Record<string, unknown>) : null;
    const rawSessions = isArrayRoot
      ? parsed
      : obj && Array.isArray(obj.sessions)
        ? obj.sessions
        : null;

    if (
      !rawSessions &&
      !(
        obj &&
        (Array.isArray(obj.exams) ||
          Array.isArray(obj.tasks) ||
          Array.isArray(obj.plannerBlocks) ||
          Array.isArray(obj.quizQuestions) ||
          Array.isArray(obj.quizAttempts) ||
          Array.isArray(obj.flashcardDecks) ||
          Array.isArray(obj.flashcards) ||
          Array.isArray(obj.notes) ||
          Array.isArray(obj.subjects) ||
          Array.isArray(obj.chapters) ||
          obj.settings)
      )
    ) {
      return {
        sessions: [],
        skippedSessions: 0,
        skippedExams: 0,
        isFullBackup: false,
        error:
          'Invalid file format. Expected a StudySprint JSON export with "sessions", "settings", "tasks", "subjects", "notes", "quizQuestions", or "exams".',
      };
    }

    const validSessions: StudySession[] = [];
    let skippedSessions = 0;

    if (rawSessions) {
      for (const item of rawSessions) {
        const sanitized = sanitizeSessionRecord(item);
        if (!sanitized || isFutureLocalDate(sanitized.date)) {
          skippedSessions += 1;
          continue;
        }
        validSessions.push({
          ...sanitized,
          isSample: Boolean(sanitized.isSample),
        });
      }
    }

    let validExams: ExamCountdown[] | undefined;
    let skippedExams = 0;
    if (obj && Array.isArray(obj.exams)) {
      validExams = [];
      for (const item of obj.exams) {
        const sanitizedExam = sanitizeExamRecord(item);
        if (!sanitizedExam) {
          skippedExams += 1;
          continue;
        }
        validExams.push(sanitizedExam);
      }
      validExams.sort((a, b) => a.date.localeCompare(b.date));
    }

    let validTasks: StudyTask[] | undefined;
    if (obj && Array.isArray(obj.tasks)) {
      validTasks = [];
      for (const item of obj.tasks) {
        const sanitizedTask = sanitizeTaskRecord(item);
        if (sanitizedTask) {
          validTasks.push(sanitizedTask);
        }
      }
    }

    let validPlannerBlocks: PlannedStudyBlock[] | undefined;
    if (obj && Array.isArray(obj.plannerBlocks)) {
      validPlannerBlocks = [];
      for (const item of obj.plannerBlocks) {
        const sanitizedBlock = sanitizePlannerBlock(item);
        if (sanitizedBlock) {
          validPlannerBlocks.push(sanitizedBlock);
        }
      }
      validPlannerBlocks = sortPlannerBlocks(validPlannerBlocks);
    }

    let validQuizQuestions: QuizQuestion[] | undefined;
    if (obj && Array.isArray(obj.quizQuestions)) {
      validQuizQuestions = [];
      for (const item of obj.quizQuestions) {
        const sanitizedQ = sanitizeQuizQuestion(item);
        if (sanitizedQ) {
          validQuizQuestions.push(sanitizedQ);
        }
      }
    }

    let validQuizAttempts: QuizAttemptRecord[] | undefined;
    if (obj && Array.isArray(obj.quizAttempts)) {
      validQuizAttempts = [];
      for (const item of obj.quizAttempts) {
        const sanitizedA = sanitizeQuizAttempt(item);
        if (sanitizedA) {
          validQuizAttempts.push(sanitizedA);
        }
      }
      validQuizAttempts.sort((a, b) =>
        b.completedAt.localeCompare(a.completedAt)
      );
    }

    let parsedSettings: Partial<StudySettings> | undefined;
    if (obj && obj.settings && typeof obj.settings === 'object' && !Array.isArray(obj.settings)) {
      const sObj = obj.settings as Record<string, unknown>;
      parsedSettings = {};
      if (
        typeof sObj.weeklyGoalHours === 'number' &&
        Number.isFinite(sObj.weeklyGoalHours) &&
        sObj.weeklyGoalHours > 0 &&
        sObj.weeklyGoalHours <= 168
      ) {
        parsedSettings.weeklyGoalHours =
          Math.round(sObj.weeklyGoalHours * 100) / 100;
      }
      if (sObj.weeklyGoalCompletionTarget !== undefined) {
        parsedSettings.weeklyGoalCompletionTarget = sanitizeCompletionTarget(
          sObj.weeklyGoalCompletionTarget
        );
      }
      if (sObj.subjectSessionGoals !== undefined) {
        parsedSettings.subjectSessionGoals = sanitizeSubjectSessionGoals(
          sObj.subjectSessionGoals
        );
      }
      if (sObj.dailyStreakGoalMinutes !== undefined) {
        parsedSettings.dailyStreakGoalMinutes = sanitizeDailyStreakGoalMinutes(
          sObj.dailyStreakGoalMinutes
        );
      }
      if (Array.isArray(sObj.selectedSubjects)) {
        parsedSettings.selectedSubjects = sanitizeSelectedSubjects(
          sObj.selectedSubjects
        );
      }
      if (sObj.subjectPreferences) {
        parsedSettings.subjectPreferences = sanitizeSubjectPreferences(
          sObj.subjectPreferences
        );
      }
      if (
        sObj.theme === 'dark' ||
        sObj.theme === 'light' ||
        sObj.theme === 'system'
      ) {
        parsedSettings.theme = sObj.theme;
      }
      if (sObj.preferredMode === 'online' || sObj.preferredMode === 'offline') {
        parsedSettings.preferredMode = sObj.preferredMode;
      }
      if (typeof sObj.streakFreezes === 'number') {
        parsedSettings.streakFreezes = Math.max(0, Math.min(50, Math.round(sObj.streakFreezes)));
      }
      if (Array.isArray(sObj.streakFreezeDates)) {
        parsedSettings.streakFreezeDates = sObj.streakFreezeDates.filter(
          (d: unknown): d is string => typeof d === 'string'
        );
      }
      if (Array.isArray(sObj.subjectGradeTargets)) {
        parsedSettings.subjectGradeTargets = sObj.subjectGradeTargets;
      }
      if (Array.isArray(sObj.customChallenges)) {
        parsedSettings.customChallenges = sObj.customChallenges;
      }
      if (
        sObj.subjectPomodoroPresets &&
        typeof sObj.subjectPomodoroPresets === 'object'
      ) {
        parsedSettings.subjectPomodoroPresets = sObj.subjectPomodoroPresets as StudySettings['subjectPomodoroPresets'];
      }
      if (typeof sObj.remindersEnabled === 'boolean') {
        parsedSettings.remindersEnabled = sObj.remindersEnabled;
      }
      const cleanAccent = sanitizeAccentColor(sObj.accentColor);
      if (cleanAccent) {
        parsedSettings.accentColor = cleanAccent;
      }
      if (typeof sObj.compactMode === 'boolean') {
        parsedSettings.compactMode = sObj.compactMode;
      }
      if (typeof sObj.timerChimeEnabled === 'boolean') {
        parsedSettings.timerChimeEnabled = sObj.timerChimeEnabled;
      }
      const cleanWidgets = sanitizeDashboardWidgets(sObj.dashboardWidgets);
      if (cleanWidgets) {
        parsedSettings.dashboardWidgets = cleanWidgets;
      }
    }

    const validAiChats: AIChatThread[] | undefined =
      obj && Array.isArray(obj.aiChats)
        ? obj.aiChats
            .map((raw): AIChatThread | null => {
              if (!raw || typeof raw !== 'object') return null;
              const c = raw as Record<string, unknown>;
              if (typeof c.id !== 'string' || !Array.isArray(c.messages)) return null;
              const messages: AIChatMessage[] = c.messages
                .map((mRaw): AIChatMessage | null => {
                  if (!mRaw || typeof mRaw !== 'object') return null;
                  const m = mRaw as Record<string, unknown>;
                  if (typeof m.content !== 'string') return null;
                  const role: 'user' | 'assistant' =
                    m.role === 'user' ? 'user' : 'assistant';
                  const ts =
                    typeof m.timestamp === 'string' && m.timestamp
                      ? m.timestamp
                      : typeof m.createdAt === 'string' && m.createdAt
                      ? m.createdAt
                      : new Date().toISOString();
                  return {
                    id: typeof m.id === 'string' && m.id ? m.id : generateId('msg'),
                    role,
                    content: m.content,
                    ...(typeof m.usedNote === 'boolean' ? { usedNote: m.usedNote } : {}),
                    timestamp: ts,
                  };
                })
                .filter((m): m is AIChatMessage => m !== null);
              return {
                id: c.id,
                subject: typeof c.subject === 'string' ? c.subject : 'General',
                title: typeof c.title === 'string' ? c.title : 'AI Study Chat',
                messages,
                updatedAt:
                  typeof c.updatedAt === 'string' && c.updatedAt
                    ? c.updatedAt
                    : new Date().toISOString(),
              };
            })
            .filter((t): t is AIChatThread => t !== null)
        : undefined;

    let validFlashcardDecks: FlashcardDeck[] | undefined;
    if (obj && Array.isArray(obj.flashcardDecks)) {
      validFlashcardDecks = [];
      for (const item of obj.flashcardDecks) {
        const sanitizedDeck = sanitizeFlashcardDeck(item);
        if (sanitizedDeck) {
          validFlashcardDecks.push(sanitizedDeck);
        }
      }
    }

    let validFlashcards: FlashcardItem[] | undefined;
    if (obj && Array.isArray(obj.flashcards)) {
      validFlashcards = [];
      for (const item of obj.flashcards) {
        const sanitizedCard = sanitizeFlashcardItem(item);
        if (sanitizedCard) {
          validFlashcards.push(sanitizedCard);
        }
      }
    }

    let validNotes: StudyNote[] | undefined;
    if (obj && Array.isArray(obj.notes)) {
      validNotes = [];
      for (const item of obj.notes) {
        const sanitizedNote = sanitizeStudyNote(item);
        if (sanitizedNote) {
          validNotes.push(sanitizedNote);
        }
      }
    }

    let validSubjects: AcademicSubject[] | undefined;
    if (obj && Array.isArray(obj.subjects)) {
      validSubjects = [];
      for (const item of obj.subjects) {
        const sanitizedSubj = sanitizeAcademicSubject(item);
        if (sanitizedSubj) {
          validSubjects.push(sanitizedSubj);
        }
      }
    }

    let validChapters: SyllabusChapter[] | undefined;
    if (obj && Array.isArray(obj.chapters)) {
      validChapters = [];
      for (const item of obj.chapters) {
        const sanitizedChap = sanitizeSyllabusChapter(item);
        if (sanitizedChap) {
          validChapters.push(sanitizedChap);
        }
      }
    }

    const totalRawSessions = rawSessions ? rawSessions.length : 0;
    if (
      totalRawSessions > 0 &&
      validSessions.length === 0 &&
      !validExams?.length &&
      !validTasks?.length &&
      !validPlannerBlocks?.length &&
      !validQuizQuestions?.length &&
      !validQuizAttempts?.length &&
      !validFlashcardDecks?.length &&
      !validFlashcards?.length &&
      !validNotes?.length &&
      !validSubjects?.length &&
      !validChapters?.length &&
      !validAiChats?.length &&
      !parsedSettings
    ) {
      return {
        sessions: [],
        skippedSessions,
        skippedExams,
        isFullBackup: false,
        error:
          'No valid study sessions were found in the imported file. Check dates, positive minutes, subjects, and confidence ratings (1–5).',
      };
    }

    const schemaVersion =
      obj && typeof obj.schemaVersion === 'number'
        ? obj.schemaVersion
        : obj && typeof obj.version === 'number'
          ? obj.version
          : undefined;

    const isFullBackup = Boolean(
      obj &&
        (obj.schemaVersion === 2 ||
          obj.schemaVersion === 3 ||
          obj.version === 2 ||
          obj.version === 3 ||
          obj.version === 4 ||
          obj.version === 5 ||
          obj.settings !== undefined ||
          obj.exams !== undefined ||
          obj.tasks !== undefined ||
          obj.plannerBlocks !== undefined ||
          obj.quizQuestions !== undefined ||
          obj.quizAttempts !== undefined ||
          obj.flashcardDecks !== undefined ||
          obj.flashcards !== undefined ||
          obj.notes !== undefined ||
          obj.subjects !== undefined ||
          obj.chapters !== undefined ||
          obj.aiChats !== undefined)
    );

    return {
      sessions: sortSessionsNewestFirst(validSessions),
      settings: parsedSettings,
      exams: validExams,
      tasks: validTasks,
      plannerBlocks: validPlannerBlocks,
      quizQuestions: validQuizQuestions,
      quizAttempts: validQuizAttempts,
      flashcardDecks: validFlashcardDecks,
      flashcards: validFlashcards,
      notes: validNotes,
      subjects: validSubjects,
      chapters: validChapters,
      aiChats: validAiChats,
      holidayCountry:
        obj && typeof obj.holidayCountry === 'string' && obj.holidayCountry.trim()
          ? obj.holidayCountry.trim()
          : undefined,
      skippedSessions,
      skippedExams,
      isFullBackup,
      schemaVersion,
    };
  } catch {
    return {
      sessions: [],
      skippedSessions: 0,
      skippedExams: 0,
      isFullBackup: false,
      error: 'Could not parse JSON file. Please verify the file is valid JSON.',
    };
  }
}

function sanitizeQuizDifficulty(val: unknown): QuizDifficulty {
  if (val === 'easy' || val === 'medium' || val === 'hard') return val;
  return 'medium';
}

const VALID_QUIZ_FORMATS: QuizQuestionFormat[] = [
  'mcq',
  'multi-select',
  'true-false',
  'recall',
  'fill-blank',
  'numeric',
  'matching',
  'ordering',
  'assertion-reason',
];

function sanitizeQuizFormat(val: unknown): QuizQuestionFormat | null {
  if (typeof val === 'string' && VALID_QUIZ_FORMATS.includes(val as QuizQuestionFormat)) {
    return val as QuizQuestionFormat;
  }
  return null;
}

function sanitizeQuizPracticeMode(val: unknown): QuizPracticeMode {
  if (
    val === 'mixed' ||
    val === 'mcq' ||
    val === 'recall' ||
    val === 'weak-only' ||
    val === 'mock-exam' ||
    val === 'objective-only' ||
    (typeof val === 'string' && VALID_QUIZ_FORMATS.includes(val as QuizQuestionFormat))
  ) {
    return val as QuizPracticeMode;
  }
  return 'mixed';
}

export function sanitizeQuizQuestion(raw: unknown): QuizQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const format = sanitizeQuizFormat(item.format);
  if (!format) return null;
  if (typeof item.subject !== 'string' || item.subject.trim().length === 0) {
    return null;
  }
  if (typeof item.prompt !== 'string' || item.prompt.trim().length === 0) {
    return null;
  }

  let options: string[] | undefined;
  let correctOptionIndex: number | undefined;
  let correctOptionIndices: number[] | undefined;
  let acceptedAnswers: string[] | undefined;
  let numericAnswer: number | undefined;
  let numericTolerance: number | undefined;
  let matchingPairs: Array<{ left: string; right: string }> | undefined;
  let orderingItems: string[] | undefined;
  let assertionText: string | undefined;
  let reasonText: string | undefined;

  let expectedAnswer =
    typeof item.expectedAnswer === 'string' ? item.expectedAnswer.trim() : '';

  if (format === 'mcq') {
    if (!Array.isArray(item.options)) return null;
    options = item.options
      .filter((o): o is string => typeof o === 'string')
      .map((o) => o.trim())
      .filter((o) => o.length > 0)
      .slice(0, 6);
    if (options.length < 2) return null;
    const idx =
      typeof item.correctOptionIndex === 'number' &&
      Number.isInteger(item.correctOptionIndex) &&
      item.correctOptionIndex >= 0 &&
      item.correctOptionIndex < options.length
        ? item.correctOptionIndex
        : 0;
    correctOptionIndex = idx;
    if (!expectedAnswer) expectedAnswer = options[idx];
  } else if (format === 'multi-select') {
    if (!Array.isArray(item.options)) return null;
    options = item.options
      .filter((o): o is string => typeof o === 'string')
      .map((o) => o.trim())
      .filter((o) => o.length > 0)
      .slice(0, 6);
    if (options.length < 2) return null;
    const validIndices = Array.isArray(item.correctOptionIndices)
      ? Array.from(
          new Set(
            item.correctOptionIndices.filter(
              (n): n is number =>
                typeof n === 'number' &&
                Number.isInteger(n) &&
                n >= 0 &&
                n < (options?.length ?? 0)
            )
          )
        ).sort((a, b) => a - b)
      : [];
    correctOptionIndices = validIndices.length > 0 ? validIndices : [0];
    if (!expectedAnswer) {
      expectedAnswer = correctOptionIndices.map((i) => options![i]).join(', ');
    }
  } else if (format === 'true-false') {
    options = ['True', 'False'];
    const inferredIdx =
      typeof item.correctOptionIndex === 'number' &&
      (item.correctOptionIndex === 0 || item.correctOptionIndex === 1)
        ? item.correctOptionIndex
        : expectedAnswer.toLowerCase() === 'false'
          ? 1
          : 0;
    correctOptionIndex = inferredIdx;
    if (!expectedAnswer) expectedAnswer = options[inferredIdx];
  } else if (format === 'fill-blank') {
    if (Array.isArray(item.acceptedAnswers)) {
      acceptedAnswers = Array.from(
        new Set(
          item.acceptedAnswers
            .filter((a): a is string => typeof a === 'string')
            .map((a) => a.trim())
            .filter(Boolean)
        )
      ).slice(0, 12);
    }
    if (!expectedAnswer && acceptedAnswers && acceptedAnswers.length > 0) {
      expectedAnswer = acceptedAnswers[0];
    }
    if (!expectedAnswer) return null;
  } else if (format === 'numeric') {
    const numVal =
      typeof item.numericAnswer === 'number' && Number.isFinite(item.numericAnswer)
        ? item.numericAnswer
        : expectedAnswer
          ? Number(expectedAnswer)
          : NaN;
    if (!Number.isFinite(numVal)) return null;
    numericAnswer = numVal;
    numericTolerance =
      typeof item.numericTolerance === 'number' &&
      Number.isFinite(item.numericTolerance) &&
      item.numericTolerance >= 0
        ? item.numericTolerance
        : 0.01;
    if (!expectedAnswer) expectedAnswer = String(numericAnswer);
  } else if (format === 'matching') {
    if (!Array.isArray(item.matchingPairs)) return null;
    matchingPairs = item.matchingPairs
      .map((p) => {
        if (!p || typeof p !== 'object') return null;
        const obj = p as Record<string, unknown>;
        const left = typeof obj.left === 'string' ? obj.left.trim() : '';
        const right = typeof obj.right === 'string' ? obj.right.trim() : '';
        if (!left || !right) return null;
        return { left, right };
      })
      .filter((x): x is { left: string; right: string } => x !== null)
      .slice(0, 8);
    if (matchingPairs.length < 2) return null;
    if (!expectedAnswer) {
      expectedAnswer = matchingPairs.map((p) => `${p.left} -> ${p.right}`).join('; ');
    }
  } else if (format === 'ordering') {
    if (!Array.isArray(item.orderingItems)) return null;
    orderingItems = item.orderingItems
      .filter((o): o is string => typeof o === 'string')
      .map((o) => o.trim())
      .filter(Boolean)
      .slice(0, 8);
    if (orderingItems.length < 2) return null;
    if (!expectedAnswer) {
      expectedAnswer = orderingItems.join(' -> ');
    }
  } else if (format === 'assertion-reason') {
    assertionText =
      typeof item.assertionText === 'string' && item.assertionText.trim()
        ? item.assertionText.trim()
        : undefined;
    reasonText =
      typeof item.reasonText === 'string' && item.reasonText.trim()
        ? item.reasonText.trim()
        : undefined;
    const defaultAROptions = [
      'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A',
      'Both Assertion (A) and Reason (R) are true, but R is NOT the correct explanation of A',
      'Assertion (A) is true, but Reason (R) is false',
      'Assertion (A) is false, but Reason (R) is true',
    ];
    options = Array.isArray(item.options) && item.options.length >= 2
      ? item.options
          .filter((o): o is string => typeof o === 'string')
          .map((o) => o.trim())
          .filter(Boolean)
          .slice(0, 4)
      : defaultAROptions;
    const idx =
      typeof item.correctOptionIndex === 'number' &&
      Number.isInteger(item.correctOptionIndex) &&
      item.correctOptionIndex >= 0 &&
      item.correctOptionIndex < options.length
        ? item.correctOptionIndex
        : 0;
    correctOptionIndex = idx;
    if (!expectedAnswer) expectedAnswer = options[idx];
  } else if (!expectedAnswer) {
    return null;
  }

  const attemptsCount =
    typeof item.attemptsCount === 'number' &&
    Number.isFinite(item.attemptsCount) &&
    item.attemptsCount >= 0
      ? Math.round(item.attemptsCount)
      : 0;
  const correctCount =
    typeof item.correctCount === 'number' &&
    Number.isFinite(item.correctCount) &&
    item.correctCount >= 0
      ? Math.min(attemptsCount, Math.round(item.correctCount))
      : 0;

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('quizq'),
    subject: item.subject.trim(),
    topic:
      typeof item.topic === 'string' && item.topic.trim().length > 0
        ? item.topic.trim()
        : 'General Concepts',
    format,
    prompt: item.prompt.trim(),
    ...(options ? { options } : {}),
    ...(correctOptionIndex !== undefined ? { correctOptionIndex } : {}),
    ...(correctOptionIndices ? { correctOptionIndices } : {}),
    ...(acceptedAnswers && acceptedAnswers.length > 0 ? { acceptedAnswers } : {}),
    ...(numericAnswer !== undefined ? { numericAnswer } : {}),
    ...(numericTolerance !== undefined ? { numericTolerance } : {}),
    ...(matchingPairs ? { matchingPairs } : {}),
    ...(orderingItems ? { orderingItems } : {}),
    ...(assertionText ? { assertionText } : {}),
    ...(reasonText ? { reasonText } : {}),
    expectedAnswer,
    explanation:
      typeof item.explanation === 'string' && item.explanation.trim().length > 0
        ? item.explanation.trim()
        : undefined,
    difficulty: sanitizeQuizDifficulty(item.difficulty),
    attemptsCount,
    correctCount,
    lastResult:
      item.lastResult === 'correct' || item.lastResult === 'incorrect'
        ? item.lastResult
        : undefined,
    lastAttemptedAt:
      typeof item.lastAttemptedAt === 'string' &&
      item.lastAttemptedAt.length > 0
        ? item.lastAttemptedAt
        : undefined,
    createdAt:
      typeof item.createdAt === 'string' && item.createdAt.length > 0
        ? item.createdAt
        : new Date().toISOString(),
    isSample: Boolean(item.isSample),
  };
}

export function sanitizeQuizAttempt(raw: unknown): QuizAttemptRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.date !== 'string' || !isValidCalendarDate(item.date)) {
    return null;
  }
  if (
    typeof item.totalQuestions !== 'number' ||
    !Number.isFinite(item.totalQuestions) ||
    item.totalQuestions <= 0
  ) {
    return null;
  }
  const totalQuestions = Math.round(item.totalQuestions);
  const correctCount =
    typeof item.correctCount === 'number' && Number.isFinite(item.correctCount)
      ? Math.max(0, Math.min(totalQuestions, Math.round(item.correctCount)))
      : 0;
  const accuracyPercent = Math.round((correctCount / totalQuestions) * 100);

  const weakTopics: QuizTopicBreakdown[] = Array.isArray(item.weakTopics)
    ? item.weakTopics
        .filter((w): w is QuizTopicBreakdown =>
          Boolean(
            w &&
              typeof w === 'object' &&
              typeof (w as QuizTopicBreakdown).subject === 'string' &&
              typeof (w as QuizTopicBreakdown).topic === 'string'
          )
        )
        .slice(0, 20)
    : [];

  const questionResults: QuizQuestionResult[] = Array.isArray(
    item.questionResults
  )
    ? item.questionResults.filter((r): r is QuizQuestionResult =>
        Boolean(
          r &&
            typeof r === 'object' &&
            typeof (r as QuizQuestionResult).questionId === 'string' &&
            typeof (r as QuizQuestionResult).isCorrect === 'boolean'
        )
      )
    : [];

  return {
    id:
      typeof item.id === 'string' && item.id.trim().length > 0
        ? item.id.trim()
        : generateId('quiza'),
    date: item.date,
    subjectFilter:
      typeof item.subjectFilter === 'string' &&
      item.subjectFilter.trim().length > 0
        ? item.subjectFilter.trim()
        : 'All',
    topicFilter:
      typeof item.topicFilter === 'string' && item.topicFilter.trim().length > 0
        ? item.topicFilter.trim()
        : undefined,
    mode: sanitizeQuizPracticeMode(item.mode),
    totalQuestions,
    correctCount,
    accuracyPercent,
    durationSeconds:
      typeof item.durationSeconds === 'number' &&
      Number.isFinite(item.durationSeconds) &&
      item.durationSeconds >= 0
        ? Math.round(item.durationSeconds)
        : 0,
    weakTopics,
    questionResults,
    completedAt:
      typeof item.completedAt === 'string' && item.completedAt.length > 0
        ? item.completedAt
        : new Date().toISOString(),
  };
}

export function loadQuizQuestionsFromStorage(): QuizQuestion[] {
  try {
    const raw = localStorage.getItem(QUIZ_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: QuizQuestion[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeQuizQuestion(item);
      if (sanitized) valid.push(sanitized);
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveQuizQuestionsToStorage(questions: QuizQuestion[]): void {
  try {
    localStorage.setItem(QUIZ_QUESTIONS_KEY, JSON.stringify(questions));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadQuizAttemptsFromStorage(): QuizAttemptRecord[] {
  try {
    const raw = localStorage.getItem(QUIZ_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid: QuizAttemptRecord[] = [];
    for (const item of parsed) {
      const sanitized = sanitizeQuizAttempt(item);
      if (sanitized) valid.push(sanitized);
    }
    return valid.sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  } catch {
    return [];
  }
}

export function saveQuizAttemptsToStorage(attempts: QuizAttemptRecord[]): void {
  try {
    const sorted = [...attempts].sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt)
    );
    localStorage.setItem(QUIZ_ATTEMPTS_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function buildSampleQuizQuestions(): QuizQuestion[] {
  const now = new Date().toISOString();
  const base: Array<
    Omit<QuizQuestion, 'attemptsCount' | 'correctCount' | 'createdAt' | 'isSample'>
  > = [
    {
      id: 'sample-quiz-1',
      subject: 'Mathematics',
      topic: 'Quadratic Equations & Roots',
      format: 'mcq',
      prompt:
        'If the discriminant (b² - 4ac) of a quadratic equation ax² + bx + c = 0 is zero, how many distinct real roots does it have?',
      options: [
        'No real roots',
        'One repeated real root',
        'Two distinct rational roots',
        'Infinitely many roots',
      ],
      correctOptionIndex: 1,
      expectedAnswer: 'One repeated real root',
      explanation:
        'When b² - 4ac = 0, both roots equal -b / (2a), producing exactly one real repeated root.',
      difficulty: 'easy',
    },
    {
      id: 'sample-quiz-2',
      subject: 'Mathematics',
      topic: 'Trigonometric Identities',
      format: 'multi-select',
      prompt: 'Select ALL identities that hold true for every acute angle θ:',
      options: [
        'sin²θ + cos²θ = 1',
        '1 + tan²θ = sec²θ',
        '1 + cot²θ = tan²θ',
        'sec²θ - tan²θ = 1',
      ],
      correctOptionIndices: [0, 1, 3],
      expectedAnswer: 'sin²θ + cos²θ = 1, 1 + tan²θ = sec²θ, sec²θ - tan²θ = 1',
      explanation:
        'Dividing sin²θ + cos²θ = 1 by cos²θ gives 1 + tan²θ = sec²θ, equivalently sec²θ - tan²θ = 1.',
      difficulty: 'medium',
    },
    {
      id: 'sample-quiz-3',
      subject: 'Mathematics',
      topic: 'Trigonometric Identities',
      format: 'recall',
      prompt:
        'State the exact values of sin 30°, cos 60°, and tan 45° from memory.',
      expectedAnswer: 'sin 30° = 1/2, cos 60° = 1/2, and tan 45° = 1.',
      explanation:
        'sin θ and cos(90° - θ) are co-functions, so sin 30° equals cos 60°.',
      difficulty: 'easy',
    },
    {
      id: 'sample-quiz-4',
      subject: 'Science',
      topic: 'Optics & Refraction',
      format: 'true-false',
      prompt:
        'True or False: When light travels from air into glass, its frequency decreases inside the glass.',
      options: ['True', 'False'],
      correctOptionIndex: 1,
      expectedAnswer: 'False',
      explanation:
        'Speed and wavelength decrease in an optically denser medium, whereas frequency depends strictly on the source and stays constant.',
      difficulty: 'easy',
    },
    {
      id: 'sample-quiz-5',
      subject: 'Science',
      topic: 'Chemical Equilibrium',
      format: 'fill-blank',
      prompt:
        'According to ____ Principle, a system at equilibrium shifts to oppose any imposed change in concentration, pressure, or temperature.',
      acceptedAnswers: ["Le Chatelier's", 'Le Chatelier', "Le Chatelier's Principle"],
      expectedAnswer: "Le Chatelier's",
      explanation:
        'Henri Le Chatelier formulated this equilibrium response rule in 1884.',
      difficulty: 'medium',
    },
    {
      id: 'sample-quiz-6',
      subject: 'Mathematics',
      topic: 'Quadratic Equations & Roots',
      format: 'numeric',
      prompt:
        'Calculate the discriminant (b² - 4ac) of the quadratic equation 2x² - 6x + 4 = 0.',
      numericAnswer: 4,
      numericTolerance: 0,
      expectedAnswer: '4',
      explanation: 'b² - 4ac = (-6)² - 4(2)(4) = 36 - 32 = 4.',
      difficulty: 'easy',
    },
    {
      id: 'sample-quiz-7',
      subject: 'Computer Science',
      topic: 'Recursion & Binary Trees',
      format: 'matching',
      prompt: 'Match each tree traversal or complexity property to its accurate description:',
      matchingPairs: [
        { left: 'In-order traversal (BST)', right: 'Sorted ascending order' },
        { left: 'Balanced BST search', right: 'O(log N) time' },
        { left: 'Recursive base case', right: 'Stops infinite recursion' },
        { left: 'Hash table average lookup', right: 'O(1) time' },
      ],
      expectedAnswer:
        'In-order traversal (BST) -> Sorted ascending order; Balanced BST search -> O(log N) time; Recursive base case -> Stops infinite recursion; Hash table average lookup -> O(1) time',
      explanation:
        'Understanding traversal invariants and Big-O bounds is foundational for tree algorithms.',
      difficulty: 'medium',
    },
    {
      id: 'sample-quiz-8',
      subject: 'Social Science',
      topic: 'Industrial Revolution Timeline',
      format: 'ordering',
      prompt:
        'Arrange these Industrial Revolution milestones in chronological order (earliest to latest):',
      orderingItems: [
        'Spinning Jenny invented (1764)',
        'James Watt patents separate-condenser steam engine (1769)',
        'First public steam railway opens (1825)',
        'Bessemer steel-making process patented (1856)',
      ],
      expectedAnswer:
        'Spinning Jenny invented (1764) -> James Watt patents separate-condenser steam engine (1769) -> First public steam railway opens (1825) -> Bessemer steel-making process patented (1856)',
      explanation:
        'Textile mechanization preceded stationary steam power, which then enabled locomotives and mass steel production.',
      difficulty: 'medium',
    },
    {
      id: 'sample-quiz-9',
      subject: 'Science',
      topic: 'Chemical Equilibrium',
      format: 'assertion-reason',
      prompt: 'Evaluate the following Assertion (A) and Reason (R):',
      assertionText:
        'Adding a positive catalyst speeds up a reversible chemical reaction without shifting the equilibrium yield.',
      reasonText:
        'A catalyst lowers the activation energy equally for both the forward and reverse reactions.',
      options: [
        'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A',
        'Both Assertion (A) and Reason (R) are true, but R is NOT the correct explanation of A',
        'Assertion (A) is true, but Reason (R) is false',
        'Assertion (A) is false, but Reason (R) is true',
      ],
      correctOptionIndex: 0,
      expectedAnswer:
        'Both Assertion (A) and Reason (R) are true, and R is the correct explanation of A',
      explanation:
        'Because both forward and reverse barriers drop by the same amount, equilibrium is reached faster with unchanged Kc.',
      difficulty: 'hard',
    },
    {
      id: 'sample-quiz-10',
      subject: 'English',
      topic: 'Analytical Essay Structure',
      format: 'mcq',
      prompt:
        'Which component belongs at the start of a body paragraph to anchor its single main claim?',
      options: [
        'Counterargument rebuttal',
        'Topic sentence',
        'Works cited entry',
        'Concluding hook',
      ],
      correctOptionIndex: 1,
      expectedAnswer: 'Topic sentence',
      explanation:
        'A clear topic sentence links the paragraph claim directly back to the central thesis.',
      difficulty: 'easy',
    },
    {
      id: 'sample-quiz-11',
      subject: 'Computer Science',
      topic: 'Recursion & Binary Trees',
      format: 'recall',
      prompt:
        'What are the two essential parts every valid recursive function needs to avoid infinite recursion, and which traversal visits a BST in sorted ascending order?',
      expectedAnswer:
        'Base case and recursive step (moving toward the base case); In-order traversal (Left -> Root -> Right) yields ascending sorted order.',
      difficulty: 'medium',
    },
    {
      id: 'sample-quiz-12',
      subject: 'Mathematics',
      topic: 'Linear Inequalities',
      format: 'numeric',
      prompt:
        'Solve -3x + 5 = 17 for x (enter the exact numerical root):',
      numericAnswer: -4,
      numericTolerance: 0,
      expectedAnswer: '-4',
      explanation: '-3x = 12, so dividing both sides by -3 gives x = -4.',
      difficulty: 'medium',
    },
  ];

  return base.map((item) => ({
    ...item,
    attemptsCount: 0,
    correctCount: 0,
    createdAt: now,
    isSample: true,
  }));
}
