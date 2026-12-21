import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookMarked,
  Brain,
  CalendarClock,
  CheckSquare,
  Disc3,
  Download,
  FileText,
  Globe,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListChecks,
  Maximize2,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import type {
  AcademicSubject,
  ExamCountdown,
  FlashcardDeck,
  NavSection,
  QuizQuestion,
  StudyNote,
  StudyTask,
  SyllabusChapter,
} from '../types/study';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenNewSession: () => void;
  onStartMockExam: () => void;
  onExportWeeklyPdf: () => void;
  onExportCalendarIcs?: () => void;
  onToggleTimerRunning?: () => void;
  onToggleLofiPlay?: () => void;
  onOpenZenFocus?: () => void;
  onToggleTheme: () => void;
  onSelectNote: (noteId: string) => void;
  subjects: AcademicSubject[];
  chapters: SyllabusChapter[];
  notes: StudyNote[];
  decks: FlashcardDeck[];
  tasks: StudyTask[];
  exams: ExamCountdown[];
  quizQuestions: QuizQuestion[];
}

interface PaletteEntry {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onOpenNewSession,
  onStartMockExam,
  onExportWeeklyPdf,
  onExportCalendarIcs,
  onToggleTimerRunning,
  onToggleLofiPlay,
  onOpenZenFocus,
  onToggleTheme,
  onSelectNote,
  subjects,
  chapters,
  notes,
  decks,
  tasks,
  exams,
  quizQuestions,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 10);
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const closeAnd = (fn: () => void) => () => {
      onClose();
      fn();
    };

    const list: PaletteEntry[] = [
      // Quick Actions
      {
        id: 'act-log',
        group: 'Quick Actions',
        title: 'Log Study Session',
        subtitle: 'Record completed study minutes & confidence (Alt+N)',
        icon: Plus,
        action: closeAnd(onOpenNewSession),
      },
      ...(onToggleTimerRunning
        ? [
            {
              id: 'act-toggle-timer',
              group: 'Quick Actions',
              title: 'Start / Pause Focus Timer',
              subtitle: 'Toggle active Pomodoro countdown anywhere (Alt+P)',
              icon: Timer,
              action: closeAnd(onToggleTimerRunning),
            },
          ]
        : []),
      ...(onToggleLofiPlay
        ? [
            {
              id: 'act-toggle-lofi',
              group: 'Quick Actions',
              title: 'Play / Pause Lo-Fi Beats',
              subtitle: 'Toggle built-in offline study beats player (Alt+M)',
              icon: Disc3,
              action: closeAnd(onToggleLofiPlay),
            },
          ]
        : []),
      ...(onOpenZenFocus
        ? [
            {
              id: 'act-zen-mode',
              group: 'Quick Actions',
              title: 'Toggle Zen Focus Mode',
              subtitle: 'Open distraction-free timer & beats room (Alt+Z)',
              icon: Maximize2,
              action: closeAnd(onOpenZenFocus),
            },
          ]
        : []),
      {
        id: 'act-mock',
        group: 'Quick Actions',
        title: 'Start Timed Mock Exam',
        subtitle: 'Run a timed paper from Question Bank or AI',
        icon: GraduationCap,
        action: closeAnd(onStartMockExam),
      },
      {
        id: 'act-ai',
        group: 'Quick Actions',
        title: 'Ask AI Study Tutor',
        subtitle: 'Chat, summarize PDFs, generate quizzes or cards',
        icon: Sparkles,
        action: closeAnd(() => onNavigate('ai-assistant')),
      },
      {
        id: 'act-timer',
        group: 'Quick Actions',
        title: 'Open Pomodoro Focus Timer',
        subtitle: 'Start focused cycle with auto-breaks',
        icon: Timer,
        action: closeAnd(() => onNavigate('goals')),
      },
      {
        id: 'act-pdf',
        group: 'Quick Actions',
        title: 'Export Weekly PDF Report Card',
        subtitle: 'Download printable weekly study summary',
        icon: Download,
        action: closeAnd(onExportWeeklyPdf),
      },
      ...(onExportCalendarIcs
        ? [
            {
              id: 'act-ics',
              group: 'Quick Actions',
              title: 'Export Study Schedule & Exams (.ics)',
              subtitle: 'Download calendar file for Google, Apple & Outlook',
              icon: CalendarClock,
              action: closeAnd(onExportCalendarIcs),
            },
          ]
        : []),
      {
        id: 'act-theme',
        group: 'Quick Actions',
        title: 'Toggle Light / Dark Theme',
        subtitle: 'Switch appearance immediately',
        icon: Moon,
        action: closeAnd(onToggleTheme),
      },
      // Pages
      { id: 'nav-dashboard', group: 'Pages', title: 'Dashboard', icon: LayoutDashboard, action: closeAnd(() => onNavigate('dashboard')) },
      { id: 'nav-planner', group: 'Pages', title: 'Weekly & Monthly Planner', icon: CalendarClock, action: closeAnd(() => onNavigate('planner')) },
      { id: 'nav-examprep', group: 'Pages', title: 'Exam Prep Hub', icon: GraduationCap, action: closeAnd(() => onNavigate('exam-prep')) },
      { id: 'nav-tasks', group: 'Pages', title: 'Tasks & Reminders', icon: CheckSquare, action: closeAnd(() => onNavigate('tasks')) },
      { id: 'nav-subjects', group: 'Pages', title: 'My Subjects & Syllabus', icon: BookMarked, action: closeAnd(() => onNavigate('subjects')) },
      { id: 'nav-notes', group: 'Pages', title: 'Notes & PDFs', icon: FileText, action: closeAnd(() => onNavigate('notes')) },
      { id: 'nav-flashcards', group: 'Pages', title: 'Flashcards (SM-2)', icon: Layers, action: closeAnd(() => onNavigate('flashcards')) },
      { id: 'nav-quiz', group: 'Pages', title: 'Quiz Studio', icon: Brain, action: closeAnd(() => onNavigate('quiz')) },
      { id: 'nav-ai', group: 'Pages', title: 'AI Assistant', icon: Sparkles, action: closeAnd(() => onNavigate('ai-assistant')) },
      { id: 'nav-sessions', group: 'Pages', title: 'Study Sessions', icon: ListChecks, action: closeAnd(() => onNavigate('sessions')) },
      { id: 'nav-analytics', group: 'Pages', title: 'Analytics', icon: BarChart3, action: closeAnd(() => onNavigate('analytics')) },
      { id: 'nav-readiness', group: 'Pages', title: 'Readiness, GPA & XP Hub', icon: Award, action: closeAnd(() => onNavigate('readiness')) },
      { id: 'nav-goals', group: 'Pages', title: 'Goals & Focus Timer', icon: Target, action: closeAnd(() => onNavigate('goals')) },
      { id: 'nav-resources', group: 'Pages', title: 'Online Resources', icon: Globe, action: closeAnd(() => onNavigate('resources')) },
      { id: 'nav-settings', group: 'Pages', title: 'Settings & Cloud Sync', icon: Settings, action: closeAnd(() => onNavigate('settings')) },
    ];

    // User Records
    for (const n of notes.slice(0, 60)) {
      list.push({
        id: `note-${n.id}`,
        group: 'Notes',
        title: n.title || 'Untitled Note',
        subtitle: `${n.subject}${n.chapter ? ` · ${n.chapter}` : ''}`,
        icon: FileText,
        action: closeAnd(() => onSelectNote(n.id)),
      });
    }
    for (const ex of exams.slice(0, 20)) {
      list.push({
        id: `exam-${ex.id}`,
        group: 'Exams',
        title: ex.name,
        subtitle: `${ex.subject || 'All Subjects'} · ${ex.date}`,
        icon: GraduationCap,
        action: closeAnd(() => onNavigate('exam-prep')),
      });
    }
    for (const s of subjects.slice(0, 30)) {
      list.push({
        id: `subj-${s.id}`,
        group: 'Subjects',
        title: s.name,
        subtitle: s.category,
        icon: BookMarked,
        action: closeAnd(() => onNavigate('subjects')),
      });
    }
    for (const ch of chapters.slice(0, 40)) {
      list.push({
        id: `ch-${ch.id}`,
        group: 'Chapters',
        title: ch.title,
        subtitle: `${ch.subjectName} · ${ch.status}`,
        icon: BookMarked,
        action: closeAnd(() => onNavigate('exam-prep')),
      });
    }
    for (const d of decks.slice(0, 30)) {
      list.push({
        id: `deck-${d.id}`,
        group: 'Flashcard Decks',
        title: d.title,
        subtitle: `${d.subject} · ${d.chapter}`,
        icon: Layers,
        action: closeAnd(() => onNavigate('flashcards')),
      });
    }
    for (const t of tasks.filter((x) => !x.completed).slice(0, 30)) {
      list.push({
        id: `task-${t.id}`,
        group: 'Open Tasks',
        title: t.title,
        subtitle: `${t.subject}${t.dueDate ? ` · due ${t.dueDate}` : ''}`,
        icon: CheckSquare,
        action: closeAnd(() => onNavigate('tasks')),
      });
    }
    for (const q of quizQuestions.slice(0, 25)) {
      list.push({
        id: `quiz-${q.id}`,
        group: 'Quiz Questions',
        title: q.prompt,
        subtitle: `${q.subject} · ${q.topic}`,
        icon: Brain,
        action: closeAnd(() => onNavigate('quiz')),
      });
    }

    return list;
  }, [
    onClose,
    onNavigate,
    onOpenNewSession,
    onToggleTimerRunning,
    onToggleLofiPlay,
    onOpenZenFocus,
    onStartMockExam,
    onExportWeeklyPdf,
    onExportCalendarIcs,
    onToggleTheme,
    onSelectNote,
    subjects,
    chapters,
    notes,
    decks,
    tasks,
    exams,
    quizQuestions,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 18);
    return entries
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          (item.subtitle ?? '').toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 24);
  }, [entries, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search and command palette"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-3 pt-16 backdrop-blur-sm sm:pt-24"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#141418]"
      >
        <div className="flex items-center gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <Search className="h-4.5 w-4.5 shrink-0 text-zinc-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, note, chapter, exam, or quick action…"
            className="w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
          />
          <kbd className="hidden rounded border border-zinc-300 bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-500 sm:inline dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
              No matches found for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                    selected
                      ? 'bg-orange-600/15 text-orange-950 dark:bg-orange-500/20 dark:text-orange-100'
                      : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.title}</p>
                      {item.subtitle && (
                        <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 px-4 py-2 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <span>↑ ↓ navigate · Enter open · Alt+P Timer · Alt+M Beats · Alt+Z Zen · Alt+N Log</span>
          <span>Ctrl+K / ⌘K anywhere</span>
        </div>
      </div>
    </div>
  );
};
