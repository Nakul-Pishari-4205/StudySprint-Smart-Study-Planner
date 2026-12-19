export type NavSection =
  | 'dashboard'
  | 'planner'
  | 'exam-prep'
  | 'tasks'
  | 'subjects'
  | 'notes'
  | 'flashcards'
  | 'quiz'
  | 'ai-assistant'
  | 'sessions'
  | 'analytics'
  | 'readiness'
  | 'goals'
  | 'insights'
  | 'resources'
  | 'settings'
  | 'pdf-study'
  | 'terms';

export const DEFAULT_ACTIVE_SUBJECTS = [
  'Mathematics',
  'Science',
  'English',
  'Social Science',
  'Computer Science',
  'Hindi',
  'Telugu',
  'Sanskrit',
] as const;

export const COMMON_SUBJECTS = [
  ...DEFAULT_ACTIVE_SUBJECTS,
  'Other',
] as const;

export type ConfidenceLevel = 1 | 2 | 3 | 4 | 5;

export type SessionSource =
  | 'manual'
  | 'timer'
  | 'planner-block'
  | 'quiz'
  | 'sm2';

export interface StudySession {
  id: string;
  date: string; // Local YYYY-MM-DD
  subject: string;
  topic: string;
  minutes: number;
  confidence: ConfidenceLevel;
  source?: SessionSource;
  sourceRefId?: string;
  plannedMinutes?: number;
  chapterId?: string;
  loggedAtHour?: number; // 0..23
  distractions?: string[];
  reflectionNote?: string;
  tag?: string;
  tags?: string[];
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  isSample?: boolean;
}

export interface StudySessionInput {
  date: string;
  subject: string;
  topic: string;
  minutes: number;
  confidence: ConfidenceLevel;
  tag?: string;
  tags?: string[];
  source?: SessionSource;
  sourceRefId?: string;
  plannedMinutes?: number;
  chapterId?: string;
  loggedAtHour?: number;
  distractions?: string[];
  reflectionNote?: string;
}

export type SubjectColorKey =
  | 'orange'
  | 'red'
  | 'amber'
  | 'emerald'
  | 'sky'
  | 'indigo'
  | 'rose'
  | 'teal'
  | 'violet';

export type SubjectIconKey =
  | 'calculator'
  | 'flask'
  | 'book-open'
  | 'globe'
  | 'code'
  | 'languages'
  | 'book-marked'
  | 'atom'
  | 'pen-tool'
  | 'cpu'
  | 'compass'
  | 'music';

export interface SubjectPreference {
  color: SubjectColorKey;
  icon: SubjectIconKey;
}

export type SubjectPreferencesMap = Record<string, SubjectPreference>;

export type ThemeMode = 'dark' | 'light' | 'system';

export type FocusTimerMode = 'focus' | 'shortBreak' | 'longBreak';

export type AppConnectivityMode = 'online' | 'offline';

export interface LinkedPlannerTimerTarget {
  blockId: string;
  dateStr: string;
  topic?: string;
}

export interface FocusTimerState {
  mode: FocusTimerMode;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  secondsLeft: number;
  totalSeconds: number;
  isRunning: boolean;
  subject: string;
  linkedBlock?: LinkedPlannerTimerTarget;
  autoCycleBreaks?: boolean;
  completedFocusCycles?: number;
}

export type AmbientSoundType =
  | 'rain'
  | 'cafe'
  | 'white'
  | 'forest'
  | 'fireplace'
  | 'ocean';

export interface AmbientSoundState {
  sound: AmbientSoundType;
  isPlaying: boolean;
  volume: number;
}

export interface SubjectGradeTarget {
  subject: string;
  targetPercent: number; // e.g. 90
  currentPercent?: number; // e.g. 84
  creditWeight: number; // e.g. 4
  examWeightPercent?: number; // e.g. 40
}

export interface CustomStudyChallenge {
  id: string;
  title: string;
  metric: 'minutes' | 'sessions' | 'quizzes' | 'flashcards';
  targetValue: number;
  period: 'daily' | 'weekly' | 'weekend';
  createdAt: string;
}

export interface SubjectPomodoroPreset {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
}

export type AccentColorKey = 'orange' | 'indigo' | 'teal' | 'emerald' | 'rose';

export interface DashboardWidgetPrefs {
  showQuickPomodoro?: boolean;
  showTodayPlanner?: boolean;
  showStreakWidgets?: boolean;
  showUpcomingExams?: boolean;
  showChecklist?: boolean;
  showSmartAlerts?: boolean;
}

export interface StudySettings {
  weeklyGoalHours: number;
  weeklyGoalCompletionTarget: number;
  subjectSessionGoals: Record<string, number>;
  dailyStreakGoalMinutes: number;
  selectedSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  theme: ThemeMode;
  preferredMode: AppConnectivityMode;
  streakFreezes?: number;
  streakFreezeDates?: string[];
  subjectGradeTargets?: SubjectGradeTarget[];
  customChallenges?: CustomStudyChallenge[];
  subjectPomodoroPresets?: Record<string, SubjectPomodoroPreset>;
  remindersEnabled?: boolean;
  accentColor?: AccentColorKey;
  compactMode?: boolean;
  timerChimeEnabled?: boolean;
  dashboardWidgets?: DashboardWidgetPrefs;
}

export interface SubjectSessionGoalProgress {
  subject: string;
  targetSessions: number;
  completedSessions: number;
  remainingSessions: number;
  progressPercent: number;
  achieved: boolean;
}

export interface ExamCountdown {
  id: string;
  name: string;
  date: string; // Local YYYY-MM-DD
  subject: string;
  createdAt: string;
}

export interface SmartAlert {
  id: string;
  type: 'inactivity' | 'goal' | 'success';
  title: string;
  message: string;
  subject?: string;
  daysInactive?: number;
}

export interface RevisionReminder {
  id: string;
  subject: string;
  reason: 'inactive' | 'low-confidence' | 'both';
  daysSinceLastStudied: number;
  averageConfidence: number;
  message: string;
}

export interface SubjectStats {
  subject: string;
  totalMinutes: number;
  totalHours: number;
  sessionsCount: number;
  averageConfidence: number;
  lastStudiedDate: string;
  daysSinceLastStudied: number;
}

export interface DailyActivityPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  minutes: number;
  hours: number;
  sessions: number;
}

export interface DailyStreak30DayPoint {
  date: string;
  shortLabel: string;
  fullLabel: string;
  dayNumber: string;
  monthShort: string;
  weekdayIndex: number;
  minutes: number;
  sessions: number;
  subjects: string[];
  studied: boolean;
  goalMet: boolean;
  isStartInWindow: boolean;
  isToday: boolean;
}

export interface ConfidenceDistributionPoint {
  rating: string;
  level: ConfidenceLevel;
  label: string;
  count: number;
}

export interface CoachObservation {
  id: string;
  label: string;
  detail: string;
}

export interface CoachSuggestion {
  id: string;
  title: string;
  recommendation: string;
  actionSubject?: string;
}

export type MilestoneHours = 5 | 10 | 25 | 50 | 100 | 150 | 250 | 500;

export interface StudyMilestone {
  hoursRequired: MilestoneHours;
  title: string;
  subtitle: string;
  unlocked: boolean;
  unlockedDate?: string;
  progressPercent: number;
  hoursRemaining: number;
}

export type StreakMilestoneDays = 3 | 7 | 14 | 30 | 60 | 100;

export interface StreakMilestone {
  daysRequired: StreakMilestoneDays;
  title: string;
  subtitle: string;
  unlocked: boolean;
  activeNow: boolean;
  progressPercent: number;
  daysRemaining: number;
}

export type WeekdayNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PlannerBlockType = 'study' | 'break';

export interface PlannedStudyBlock {
  id: string;
  dayOfWeek: WeekdayNumber; // 0 = Sun, 1 = Mon ... 6 = Sat
  startTime: string; // HH:mm 24-hour format
  durationMinutes: number; // 10 - 360
  subject: string;
  topic: string;
  priority?: TaskPriority;
  blockType?: PlannerBlockType;
  completedDates: string[]; // Local YYYY-MM-DD dates when completed
  createdAt: string;
}

export type SubjectCategory =
  | 'Core'
  | 'Language'
  | 'Elective'
  | 'Lab'
  | 'Exam Prep'
  | 'Other';

export type ChapterStatus =
  | 'not-started'
  | 'learning'
  | 'completed'
  | 'needs-revision'
  | 'fully-revised';

export interface SyllabusTopic {
  id: string;
  title: string;
  completed: boolean;
}

export interface AcademicSubject {
  id: string;
  name: string;
  category: SubjectCategory;
  description?: string;
  branches: string[];
  targetGrade?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicSubjectInput {
  name: string;
  category: SubjectCategory;
  description?: string;
  branches: string[];
  targetGrade?: string;
}

export interface SyllabusChapter {
  id: string;
  subjectId: string;
  subjectName: string;
  branch?: string;
  title: string;
  orderIndex: number;
  status: ChapterStatus;
  difficulty: ConfidenceLevel;
  confidence: ConfidenceLevel;
  important: boolean;
  notesSummary?: string;
  topics: SyllabusTopic[];
  createdAt: string;
  updatedAt: string;
}

export interface SyllabusChapterInput {
  subjectId: string;
  subjectName: string;
  branch?: string;
  title: string;
  status: ChapterStatus;
  difficulty: ConfidenceLevel;
  confidence: ConfidenceLevel;
  important: boolean;
  notesSummary?: string;
  topics: SyllabusTopic[];
}

export type AcademicTaskCategory =
  | 'Homework'
  | 'Assignment'
  | 'School Project'
  | 'Practical Record'
  | 'Portfolio'
  | 'Competition Prep'
  | 'Personal Goal';

export type TaskPriority = 'high' | 'medium' | 'low';

export type TaskRecurrence = 'none' | 'daily' | 'weekly' | 'monthly';

export interface TaskSubstep {
  id: string;
  title: string;
  completed: boolean;
}

export interface StudyTask {
  id: string;
  title: string;
  subject: string;
  completed: boolean;
  createdAt: string;
  category?: AcademicTaskCategory;
  priority?: TaskPriority;
  dueDate?: string; // Local YYYY-MM-DD
  recurrence?: TaskRecurrence;
  chapterId?: string;
  examId?: string;
  notes?: string;
  substeps?: TaskSubstep[];
  updatedAt?: string;
}

export interface StudyTaskInput {
  title: string;
  subject: string;
  category?: AcademicTaskCategory;
  priority?: TaskPriority;
  dueDate?: string;
  recurrence?: TaskRecurrence;
  chapterId?: string;
  examId?: string;
  notes?: string;
  substeps?: TaskSubstep[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

export interface HolidayEntry {
  date: string; // YYYY-MM-DD
  localName: string;
  name: string;
  countryCode: string;
}

export interface OnlineConceptSummary {
  title: string;
  description: string;
  extract: string;
  articleUrl: string;
  thumbnailUrl?: string;
}

export interface OnlineDictionaryEntry {
  word: string;
  phonetic?: string;
  meanings: Array<{
    partOfSpeech: string;
    definitions: string[];
    synonyms: string[];
  }>;
}

export interface OnlineBookReference {
  key: string;
  title: string;
  authors: string[];
  firstPublishYear?: number;
  medianPages?: number;
  url: string;
}

export type QuizQuestionFormat =
  | 'mcq'
  | 'multi-select'
  | 'true-false'
  | 'recall'
  | 'fill-blank'
  | 'numeric'
  | 'matching'
  | 'ordering'
  | 'assertion-reason';

export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export type QuizPracticeMode =
  | 'mixed'
  | 'mcq'
  | 'recall'
  | 'weak-only'
  | 'mock-exam'
  | 'objective-only'
  | QuizQuestionFormat;

export interface QuizMatchingPair {
  left: string;
  right: string;
}

export interface QuizQuestion {
  id: string;
  subject: string;
  topic: string;
  format: QuizQuestionFormat;
  prompt: string;
  options?: string[]; // Choices for mcq / multi-select / true-false / assertion-reason
  correctOptionIndex?: number;
  correctOptionIndices?: number[]; // multi-select
  acceptedAnswers?: string[]; // fill-blank alternatives
  numericAnswer?: number; // numeric
  numericTolerance?: number; // numeric tolerance (+/-)
  matchingPairs?: QuizMatchingPair[]; // matching
  orderingItems?: string[]; // ordering (in correct sequence)
  assertionText?: string; // assertion-reason
  reasonText?: string; // assertion-reason
  expectedAnswer: string;
  explanation?: string;
  difficulty: QuizDifficulty;
  attemptsCount: number;
  correctCount: number;
  lastResult?: 'correct' | 'incorrect';
  lastAttemptedAt?: string;
  createdAt: string;
  isSample?: boolean;
}

export interface QuizQuestionInput {
  subject: string;
  topic: string;
  format: QuizQuestionFormat;
  prompt: string;
  options?: string[];
  correctOptionIndex?: number;
  correctOptionIndices?: number[];
  acceptedAnswers?: string[];
  numericAnswer?: number;
  numericTolerance?: number;
  matchingPairs?: QuizMatchingPair[];
  orderingItems?: string[];
  assertionText?: string;
  reasonText?: string;
  expectedAnswer: string;
  explanation?: string;
  difficulty: QuizDifficulty;
}

export interface QuizQuestionResult {
  questionId: string;
  subject: string;
  topic: string;
  format: QuizQuestionFormat;
  isCorrect: boolean;
  selectedOptionIndex?: number;
  selectedOptionIndices?: number[];
  recalledText?: string;
  numericInput?: number;
  matchingAnswer?: string[];
  orderingAnswer?: string[];
}

export interface QuizTopicBreakdown {
  subject: string;
  topic: string;
  attemptsCount: number;
  correctCount: number;
  missedCount: number;
  accuracyPercent: number;
  questionCount: number;
  status: 'weak' | 'needs-review' | 'strong';
}

export interface QuizSubjectBreakdown {
  subject: string;
  attemptsCount: number;
  correctCount: number;
  accuracyPercent: number;
  questionCount: number;
}

export interface QuizAttemptRecord {
  id: string;
  date: string; // Local YYYY-MM-DD
  subjectFilter: string;
  topicFilter?: string;
  mode: QuizPracticeMode;
  examId?: string;
  examName?: string;
  timeLimitMinutes?: number;
  flaggedCount?: number;
  totalQuestions: number;
  correctCount: number;
  accuracyPercent: number;
  durationSeconds: number;
  weakTopics: QuizTopicBreakdown[];
  questionResults: QuizQuestionResult[];
  completedAt: string; // ISO string
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  usedNote?: boolean;
  timestamp: string;
}

export interface AIChatThread {
  id: string;
  subject: string;
  title: string;
  messages: AIChatMessage[];
  updatedAt: string;
}

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardDeck {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface FlashcardDeckInput {
  title: string;
  subject: string;
  chapter: string;
  description?: string;
}

export interface FlashcardItem {
  id: string;
  deckId: string;
  subject: string;
  chapter: string;
  front: string;
  back: string;
  hint?: string;
  tags?: string[];
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  nextReviewDate: string; // Local YYYY-MM-DD
  lastReviewedAt?: string;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface FlashcardInput {
  deckId: string;
  subject: string;
  chapter: string;
  front: string;
  back: string;
  hint?: string;
}

export interface StudyNote {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  folder: string;
  content: string;
  important: boolean;
  attachmentIds: string[];
  chapterId?: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt?: string;
  isSample?: boolean;
}

export interface StudyNoteInput {
  title: string;
  subject: string;
  chapter: string;
  folder: string;
  content: string;
  important: boolean;
  chapterId?: string;
}

export interface StoredStudyBlob {
  id: string;
  noteId?: string;
  subject: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  createdAt: string;
}

export type StoredStudyBlobMeta = Omit<StoredStudyBlob, 'blob'>;

export type StorageEngineType = 'indexeddb' | 'localstorage';

export type WorkspaceCollectionKey =
  | 'sessions'
  | 'exams'
  | 'tasks'
  | 'plannerBlocks'
  | 'quizQuestions'
  | 'quizAttempts';

export interface StorageDiagnostics {
  engine: StorageEngineType;
  migratedFromLocalStorage: boolean;
  migratedAt?: string;
  migratedRecordsCount: number;
  usageBytes?: number;
  quotaBytes?: number;
  persisted?: boolean;
  counts: {
    flashcardDecks: number;
    flashcards: number;
    notes: number;
    attachments: number;
    attachmentBytes: number;
    subjects?: number;
    chapters?: number;
  };
}

export interface ConceptMapNode {
  id: string;
  label: string;
  group: 'core' | 'subtopic' | 'example' | 'formula';
  summary: string;
}

export interface ConceptMapEdge {
  from: string;
  to: string;
  label: string;
}

export interface ConceptMapData {
  title: string;
  nodes: ConceptMapNode[];
  edges: ConceptMapEdge[];
}

export interface SharedDeckCardPayload {
  front: string;
  back: string;
  hint?: string;
}

export interface SharedDeckRecord {
  shareCode: string;
  ownerId: string;
  ownerName: string;
  title: string;
  subject: string;
  chapter: string;
  description?: string;
  groupName?: string;
  cards: SharedDeckCardPayload[];
  createdAt?: string;
  updatedAt?: string;
}

export type AmbientChannelVolumes = Record<AmbientSoundType, number>;
