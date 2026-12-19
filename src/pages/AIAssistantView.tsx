import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Brain,
  CalendarClock,
  Check,
  CheckCircle2,
  FileSearch,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  MessageSquare,
  Mic,
  Network,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  WifiOff,
} from 'lucide-react';
import type {
  AIChatMessage,
  AIChatThread,
  ExamCountdown,
  FlashcardDeck,
  FlashcardInput,
  NavSection,
  QuizDifficulty,
  QuizQuestionFormat,
  QuizQuestionInput,
  StoredStudyBlobMeta,
  StudyNote,
} from '../types/study';
import type { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import { getQuizFormatMeta, QUIZ_FORMATS } from '../utils/quizFormats';
import { daysBetweenLocalDates, getLocalDateString } from '../utils/dateUtils';
import { getStudyBlob, listStudyBlobMetas } from '../utils/indexedDb';
import { generateId } from '../utils/storage';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { AIExtraTools } from '../components/AIExtraTools';

export interface AIAssistantInitialContext {
  tab?: 'tutor' | 'quiz' | 'flashcards' | 'doc-analyzer' | 'briefing' | 'cheat-sheet' | 'concept-map' | 'oral-exam';
  subject?: string;
  chapter?: string;
  noteId?: string;
  blobId?: string;
  prompt?: string;
}

interface AIAssistantViewProps {
  availableSubjects: string[];
  notes: StudyNote[];
  flashcardDecks: FlashcardDeck[];
  exams: ExamCountdown[];
  aiChats: AIChatThread[];
  quizAnalytics?: QuizAnalyticsSummary;
  dueFlashcardsCount?: number;
  hoursThisWeek?: number;
  weeklyGoalHours?: number;
  isOnline: boolean;
  initialContext?: AIAssistantInitialContext | null;
  onClearInitialContext?: () => void;
  onSaveChatThread: (thread: AIChatThread) => void;
  onDeleteChatThread: (id: string) => void;
  onSaveSummaryToNote: (params: {
    noteId?: string;
    title: string;
    subject: string;
    chapter: string;
    summaryMarkdown: string;
  }) => void;
  onSaveGeneratedQuizQuestions: (questions: QuizQuestionInput[]) => void;
  onSaveGeneratedFlashcards: (params: {
    deckId?: string;
    newDeckTitle?: string;
    subject: string;
    chapter: string;
    cards: Array<Omit<FlashcardInput, 'deckId'>>;
  }) => Promise<void> | void;
  onNavigate: (section: NavSection) => void;
  onSwitchOnlineMode?: () => void;
}

type AITab =
  | 'tutor'
  | 'briefing'
  | 'doc-analyzer'
  | 'cheat-sheet'
  | 'concept-map'
  | 'oral-exam'
  | 'quiz'
  | 'flashcards';

const QUICK_PROMPTS = [
  'Explain this concept step by step with a simple example',
  'Summarize the key points I must remember for the exam',
  'Ask me 3 quick practice questions to check my understanding',
  'What are the most common mistakes students make here?',
];

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',').pop() || '' : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read file data.'));
    reader.readAsDataURL(blob);
  });
}

export const AIAssistantView: React.FC<AIAssistantViewProps> = ({
  availableSubjects,
  notes,
  flashcardDecks,
  exams,
  aiChats,
  quizAnalytics,
  dueFlashcardsCount = 0,
  hoursThisWeek = 0,
  weeklyGoalHours = 10,
  isOnline,
  initialContext,
  onClearInitialContext,
  onSaveChatThread,
  onDeleteChatThread,
  onSaveSummaryToNote,
  onSaveGeneratedQuizQuestions,
  onSaveGeneratedFlashcards,
  onNavigate,
  onSwitchOnlineMode,
}) => {
  const [activeTab, setActiveTab] = useState<AITab>('tutor');
  const [serverAvailable, setServerAvailable] = useState<boolean | null>(null);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const speechOk = useMemo(() => isSpeechSupported(), []);

  // Shared context state
  const [subject, setSubject] = useState<string>(availableSubjects[0] ?? 'Mathematics');
  const [chapter, setChapter] = useState<string>('');
  const [selectedNoteId, setSelectedNoteId] = useState<string>('');

  // Persisted Tutor Chat State
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [questionInput, setQuestionInput] = useState<string>('');
  const [tutorBusy, setTutorBusy] = useState<boolean>(false);
  const [tutorError, setTutorError] = useState<string>('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Document Analyzer state
  const [allAttachmentMetas, setAllAttachmentMetas] = useState<StoredStudyBlobMeta[]>([]);
  const [selectedBlobId, setSelectedBlobId] = useState<string>('');
  const [localDocFile, setLocalDocFile] = useState<File | null>(null);
  const [docMode, setDocMode] = useState<'summary' | 'qa' | 'flashcards' | 'quiz'>('summary');
  const [docQuestion, setDocQuestion] = useState<string>('');
  const [docBusy, setDocBusy] = useState<boolean>(false);
  const [docError, setDocError] = useState<string>('');
  const [docTextResult, setDocTextResult] = useState<string>('');
  const [docResultFileName, setDocResultFileName] = useState<string>('');
  const [docSavedToNote, setDocSavedToNote] = useState<boolean>(false);
  const [docCards, setDocCards] = useState<
    Array<{ front: string; back: string; hint?: string; subject: string; chapter: string }>
  >([]);
  const [docCardsSaved, setDocCardsSaved] = useState<boolean>(false);
  const [docQuestions, setDocQuestions] = useState<QuizQuestionInput[]>([]);
  const [docQuestionsSaved, setDocQuestionsSaved] = useState<boolean>(false);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);

  // Quiz generator state
  const [quizFormat, setQuizFormat] = useState<'mixed' | QuizQuestionFormat>('mcq');
  const [quizDifficulty, setQuizDifficulty] = useState<QuizDifficulty>('medium');
  const [quizCount, setQuizCount] = useState<number>(5);
  const [quizSourceText, setQuizSourceText] = useState<string>('');
  const [quizBusy, setQuizBusy] = useState<boolean>(false);
  const [quizError, setQuizError] = useState<string>('');
  const [generatedQuestions, setGeneratedQuestions] = useState<QuizQuestionInput[]>([]);
  const [savedQuizIndices, setSavedQuizIndices] = useState<Set<number>>(new Set());

  // Flashcard generator state
  const [cardCount, setCardCount] = useState<number>(6);
  const [cardSourceText, setCardSourceText] = useState<string>('');
  const [targetDeckId, setTargetDeckId] = useState<string>(flashcardDecks[0]?.id ?? '__new__');
  const [newDeckTitle, setNewDeckTitle] = useState<string>('');
  const [cardBusy, setCardBusy] = useState<boolean>(false);
  const [cardError, setCardError] = useState<string>('');
  const [generatedCards, setGeneratedCards] = useState<
    Array<{ front: string; back: string; hint?: string; subject: string; chapter: string }>
  >([]);
  const [cardsSaved, setCardsSaved] = useState<boolean>(false);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  // Load saved IndexedDB attachments for Doc Analyzer
  useEffect(() => {
    let cancelled = false;
    void listStudyBlobMetas()
      .then((list) => {
        if (!cancelled) {
          setAllAttachmentMetas(list);
        }
      })
      .catch(() => {
        if (!cancelled) setAllAttachmentMetas([]);
      });
    return () => {
      cancelled = true;
    };
  }, [notes.length, activeTab]);

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const subjectThreads = useMemo(
    () =>
      aiChats
        .filter((t) => t.subject.toLowerCase() === subject.toLowerCase())
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [aiChats, subject]
  );

  const weakTopicLabels = useMemo(() => {
    if (!quizAnalytics) return [];
    return quizAnalytics.weakTopics
      .filter((t) => t.subject === subject || !subject)
      .slice(0, 6)
      .map((t) => `${t.topic} (${Math.round(t.accuracyPercent)}%)`);
  }, [quizAnalytics, subject]);

  const upcomingExamContext = useMemo(() => {
    const today = getLocalDateString();
    const relevant = exams
      .filter((e) => !e.subject || e.subject === subject)
      .map((e) => ({ e, days: daysBetweenLocalDates(today, e.date) }))
      .filter(({ days }) => days >= 0)
      .sort((a, b) => a.days - b.days)[0];
    if (!relevant) return '';
    return `${relevant.e.name} in ${relevant.days === 0 ? 'today' : `${relevant.days} days`}`;
  }, [exams, subject]);

  // Apply one-shot initial context
  useEffect(() => {
    if (!initialContext) return;
    if (initialContext.tab) setActiveTab(initialContext.tab);
    if (initialContext.subject) setSubject(initialContext.subject);
    if (initialContext.chapter !== undefined) setChapter(initialContext.chapter);
    if (initialContext.noteId !== undefined) setSelectedNoteId(initialContext.noteId);
    if (initialContext.blobId) {
      setSelectedBlobId(initialContext.blobId);
      setLocalDocFile(null);
    }
    if (initialContext.prompt) setQuestionInput(initialContext.prompt);
    onClearInitialContext?.();
  }, [initialContext, onClearInitialContext]);

  // Check server AI readiness when online
  useEffect(() => {
    if (!isOnline) {
      setServerAvailable(null);
      return;
    }
    let cancelled = false;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { available?: boolean } | null) => {
        if (!cancelled) setServerAvailable(Boolean(data?.available));
      })
      .catch(() => {
        if (!cancelled) setServerAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOnline]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, tutorBusy]);

  const handleLoadThread = (thread: AIChatThread) => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setActiveThreadId(thread.id);
    setMessages(thread.messages);
    setSubject(thread.subject);
    setTutorError('');
  };

  const handleStartNewChat = () => {
    stopSpeaking();
    setSpeakingMsgId(null);
    setActiveThreadId(null);
    setMessages([]);
    setTutorError('');
  };

  const handleToggleSpeak = (msgId: string, content: string) => {
    if (speakingMsgId === msgId) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    const ok = speakText(content, () => setSpeakingMsgId(null));
    if (ok) setSpeakingMsgId(msgId);
  };

  const handleSendTutorMessage = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? questionInput).trim();
    if (!text || tutorBusy) return;
    if (!isOnline) {
      setTutorError('AI Tutor needs an active internet connection and Online mode.');
      return;
    }

    const userMsg: AIChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestionInput('');
    setTutorError('');
    setTutorBusy(true);

    const threadId = activeThreadId ?? generateId('chat');
    if (!activeThreadId) setActiveThreadId(threadId);
    const existingThread = aiChats.find((t) => t.id === threadId);
    const threadTitle =
      existingThread?.title ||
      (chapter.trim() ? `${chapter.trim()}: ${text.slice(0, 48)}` : text.slice(0, 60));

    try {
      const response = await fetch('/api/ai/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          subject,
          chapter,
          noteTitle: selectedNote?.title ?? '',
          noteContent: selectedNote?.content ?? '',
          weakTopics: weakTopicLabels,
          examContext: upcomingExamContext,
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        usedNote?: boolean;
        error?: string;
      };
      if (!response.ok || !data.reply) {
        throw new Error(data.error || 'Could not get a response from StudySprint Tutor.');
      }

      const assistantMsg: AIChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        usedNote: data.usedNote,
        timestamp: new Date().toISOString(),
      };
      const finalMessages = [...nextHistory, assistantMsg];
      setMessages(finalMessages);

      onSaveChatThread({
        id: threadId,
        subject,
        title: threadTitle,
        messages: finalMessages.slice(-60),
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      setTutorError(
        error instanceof Error ? error.message : 'Unable to reach StudySprint AI right now.'
      );
    } finally {
      setTutorBusy(false);
    }
  };

  // Document Analyzer handler
  const handleAnalyzeDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (docBusy) return;
    if (!isOnline) {
      setDocError('PDF & Image AI analysis requires Online mode.');
      return;
    }

    let fileName = '';
    let mimeType = '';
    let targetBlob: Blob | null = null;

    if (localDocFile) {
      fileName = localDocFile.name;
      mimeType = localDocFile.type;
      targetBlob = localDocFile;
    } else if (selectedBlobId) {
      const record = await getStudyBlob(selectedBlobId);
      if (!record) {
        setDocError('Could not load the selected attachment from local storage.');
        return;
      }
      fileName = record.fileName;
      mimeType = record.mimeType;
      targetBlob = record.blob;
    } else {
      setDocError('Select a saved note attachment or upload a PDF/image file first.');
      return;
    }

    if (targetBlob.size > 8 * 1024 * 1024) {
      setDocError('Please choose a PDF or image smaller than 8 MB for AI analysis.');
      return;
    }

    setDocBusy(true);
    setDocError('');
    setDocTextResult('');
    setDocCards([]);
    setDocQuestions([]);
    setDocSavedToNote(false);
    setDocCardsSaved(false);
    setDocQuestionsSaved(false);

    try {
      const base64Data = await blobToBase64(targetBlob);
      const response = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName,
          mimeType,
          base64Data,
          mode: docMode,
          question: docQuestion.trim(),
          subject,
          chapter: chapter.trim(),
          count: 6,
        }),
      });
      const data = (await response.json()) as {
        text?: string;
        cards?: Array<{
          front: string;
          back: string;
          hint?: string;
          subject: string;
          chapter: string;
        }>;
        questions?: QuizQuestionInput[];
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || 'Could not analyze this document.');
      }

      setDocResultFileName(fileName);
      if (docMode === 'summary' || docMode === 'qa') {
        setDocTextResult(data.text || '');
      } else if (docMode === 'flashcards') {
        setDocCards(data.cards || []);
      } else {
        setDocQuestions(data.questions || []);
      }
    } catch (error) {
      setDocError(
        error instanceof Error ? error.message : 'Unable to analyze document right now.'
      );
    } finally {
      setDocBusy(false);
    }
  };

  const handleSaveDocSummary = () => {
    if (!docTextResult.trim() || docSavedToNote) return;
    onSaveSummaryToNote({
      noteId: selectedNote?.id || undefined,
      title: `AI Summary: ${docResultFileName || chapter || subject}`,
      subject,
      chapter: chapter.trim() || docResultFileName.replace(/\.[^.]+$/, '') || 'General',
      summaryMarkdown: docTextResult,
    });
    setDocSavedToNote(true);
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (quizBusy) return;
    if (!isOnline) {
      setQuizError('Quiz generation requires an active internet connection and Online mode.');
      return;
    }

    const combinedSource = [selectedNote?.content ?? '', quizSourceText.trim()]
      .filter(Boolean)
      .join('\n\n');

    if (!chapter.trim() && !combinedSource) {
      setQuizError('Enter a chapter/topic above, pick a study note, or paste study text.');
      return;
    }

    setQuizBusy(true);
    setQuizError('');
    setSavedQuizIndices(new Set());
    try {
      const response = await fetch('/api/ai/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          topic: chapter.trim(),
          format: quizFormat,
          difficulty: quizDifficulty,
          count: quizCount,
          sourceText: combinedSource,
        }),
      });
      const data = (await response.json()) as {
        questions?: QuizQuestionInput[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.questions)) {
        throw new Error(data.error || 'Failed to generate quiz questions.');
      }
      setGeneratedQuestions(data.questions);
    } catch (error) {
      setQuizError(
        error instanceof Error ? error.message : 'Unable to generate quiz questions right now.'
      );
    } finally {
      setQuizBusy(false);
    }
  };

  const handleSaveAllQuizQuestions = () => {
    const unsaved = generatedQuestions.filter((_, i) => !savedQuizIndices.has(i));
    if (unsaved.length === 0) return;
    onSaveGeneratedQuizQuestions(unsaved);
    setSavedQuizIndices(new Set(generatedQuestions.map((_, i) => i)));
  };

  const handleSaveSingleQuizQuestion = (index: number) => {
    if (savedQuizIndices.has(index)) return;
    const item = generatedQuestions[index];
    if (!item) return;
    onSaveGeneratedQuizQuestions([item]);
    setSavedQuizIndices((prev) => new Set(prev).add(index));
  };

  const handleGenerateFlashcards = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cardBusy) return;
    if (!isOnline) {
      setCardError('Flashcard generation requires an active internet connection and Online mode.');
      return;
    }

    const combinedSource = [selectedNote?.content ?? '', cardSourceText.trim()]
      .filter(Boolean)
      .join('\n\n');

    if (!chapter.trim() && !combinedSource) {
      setCardError('Enter a chapter/topic above, pick a study note, or paste study text.');
      return;
    }

    setCardBusy(true);
    setCardError('');
    setCardsSaved(false);
    try {
      const response = await fetch('/api/ai/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          chapter: chapter.trim() || selectedNote?.chapter || 'General',
          count: cardCount,
          sourceText: combinedSource,
        }),
      });
      const data = (await response.json()) as {
        cards?: Array<{
          front: string;
          back: string;
          hint?: string;
          subject: string;
          chapter: string;
        }>;
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.cards)) {
        throw new Error(data.error || 'Failed to generate flashcards.');
      }
      setGeneratedCards(data.cards);
      if (!newDeckTitle.trim()) {
        setNewDeckTitle(
          chapter.trim()
            ? `${subject}: ${chapter.trim()}`
            : selectedNote?.title || `${subject} Study Deck`
        );
      }
    } catch (error) {
      setCardError(
        error instanceof Error ? error.message : 'Unable to generate flashcards right now.'
      );
    } finally {
      setCardBusy(false);
    }
  };

  const handleSaveGeneratedCards = async () => {
    if (generatedCards.length === 0 || cardsSaved) return;
    const isNewDeck = targetDeckId === '__new__' || flashcardDecks.length === 0;
    await onSaveGeneratedFlashcards({
      deckId: isNewDeck ? undefined : targetDeckId,
      newDeckTitle: isNewDeck
        ? newDeckTitle.trim() || `${subject}${chapter.trim() ? `: ${chapter.trim()}` : ''} AI Deck`
        : undefined,
      subject,
      chapter: chapter.trim() || selectedNote?.chapter || 'General',
      cards: generatedCards,
    });
    setCardsSaved(true);
  };

  const subjectChoices = useMemo(() => {
    const set = new Set(availableSubjects);
    for (const n of notes) {
      if (n.subject.trim()) set.add(n.subject.trim());
    }
    return Array.from(set);
  }, [availableSubjects, notes]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            AI Study Assistant
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Saved tutor conversations per subject, PDF &amp; image analysis with one-click note
            summaries, voice read-aloud, and quiz or flashcard generators.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 text-xs font-medium">
          {isOnline ? (
            serverAvailable === false ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-700 dark:text-amber-300">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>AI key setup needed</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-indigo-700 dark:text-indigo-300">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Online · Gemini Tutor Ready</span>
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-amber-700 dark:text-amber-300">
              <WifiOff className="h-3.5 w-3.5" />
              <span>Offline Mode</span>
            </span>
          )}
        </div>
      </div>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">AI Assistant requires Online mode</p>
              <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
                Your saved tutor chats, Notes, Flashcards, Quiz Studio, Planner, and Exam Prep
                stay readable offline. Switch online anytime to ask new questions.
              </p>
            </div>
          </div>
          {onSwitchOnlineMode && (
            <button
              type="button"
              onClick={onSwitchOnlineMode}
              className="inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
            >
              Switch to Online
            </button>
          )}
        </div>
      )}

      {/* Study Context Selector Strip */}
      <section className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label
              htmlFor="ai-subject-select"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Subject
            </label>
            <select
              id="ai-subject-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              {subjectChoices.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="ai-chapter-input"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Chapter or Topic
            </label>
            <input
              id="ai-chapter-input"
              type="text"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder="e.g. Quadratic Equations, Newton's Laws"
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          <div>
            <label
              htmlFor="ai-note-select"
              className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400"
            >
              Ground in / Save to Note (optional)
            </label>
            <select
              id="ai-note-select"
              value={selectedNoteId}
              onChange={(e) => setSelectedNoteId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              <option value="">Create new note / general curriculum</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title || 'Untitled Note'} — {n.subject}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(selectedNote || weakTopicLabels.length > 0 || upcomingExamContext) && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-zinc-200 pt-3 text-xs text-zinc-600 dark:border-zinc-800/80 dark:text-zinc-400">
            {selectedNote && (
              <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400">
                <FileText className="h-3.5 w-3.5" />
                <span>
                  Note: <strong>{selectedNote.title || 'Untitled'}</strong> (
                  {selectedNote.content.length} chars)
                </span>
              </span>
            )}
            {upcomingExamContext && (
              <span className="inline-flex items-center gap-1.5 text-orange-700 dark:text-orange-400">
                <BookOpen className="h-3.5 w-3.5" />
                <span>Exam: {upcomingExamContext}</span>
              </span>
            )}
            {weakTopicLabels.length > 0 && (
              <span className="truncate">
                Weak topics: {weakTopicLabels.slice(0, 2).join(', ')}
              </span>
            )}
          </div>
        )}
      </section>

      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label="AI Study Assistant Tools"
        className="flex flex-wrap gap-1 border-b border-zinc-200 pb-0 dark:border-zinc-800"
      >
        {[
          { id: 'tutor' as const, label: 'AI Tutor', icon: MessageSquare },
          { id: 'briefing' as const, label: 'Daily Briefing', icon: CalendarClock },
          { id: 'doc-analyzer' as const, label: 'PDF & Image', icon: FileSearch },
          { id: 'cheat-sheet' as const, label: 'Cheat Sheet', icon: BookOpen },
          { id: 'concept-map' as const, label: 'Concept Map', icon: Network },
          { id: 'oral-exam' as const, label: 'Oral Exam', icon: Mic },
          { id: 'quiz' as const, label: 'Quiz Gen', icon: Brain },
          { id: 'flashcards' as const, label: 'Flashcards Gen', icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-indigo-500 text-indigo-700 dark:text-indigo-300'
                  : 'border-transparent text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PERSISTED AI TUTOR CHAT */}
      {activeTab === 'tutor' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Saved Chats Sidebar */}
          <aside className="ss-glow-box flex flex-col rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418] lg:col-span-3">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
              <h2 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Saved {subject} Chats
              </h2>
              <button
                type="button"
                onClick={handleStartNewChat}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                <Plus className="h-3 w-3" />
                <span>New</span>
              </button>
            </div>
            <div className="mt-2.5 max-h-[340px] space-y-1.5 overflow-y-auto">
              {subjectThreads.length === 0 ? (
                <p className="py-6 text-center text-[11px] text-zinc-500">
                  Chats for {subject} sync automatically to your account once you send a message.
                </p>
              ) : (
                subjectThreads.map((t) => {
                  const selected = t.id === activeThreadId;
                  return (
                    <div
                      key={t.id}
                      className={`group flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                        selected
                          ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-900 dark:text-indigo-200'
                          : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadThread(t)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-medium">{t.title}</p>
                        <p className="text-[10px] text-zinc-500">
                          {t.messages.length} msgs · {t.updatedAt.slice(0, 10)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete chat ${t.title}`}
                        onClick={() => {
                          onDeleteChatThread(t.id);
                          if (activeThreadId === t.id) handleStartNewChat();
                        }}
                        className="rounded p-1 text-zinc-400 opacity-0 hover:bg-red-500/15 hover:text-red-500 group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Chat Canvas */}
          <section className="ss-glow-box flex flex-col rounded-xl border border-zinc-200 bg-white dark:border-zinc-800/90 dark:bg-[#141418] lg:col-span-9">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-3 dark:border-zinc-800/80">
              <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                <span>
                  Step-by-step tutoring for{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {chapter.trim() || subject}
                  </strong>
                </span>
              </div>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleStartNewChat}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>New Chat</span>
                </button>
              )}
            </div>

            <div className="min-h-[340px] max-h-[520px] flex-1 space-y-4 overflow-y-auto p-5">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                    <Sparkles className="h-6 w-6" />
                  </div>
                  <h2 className="mt-4 font-display text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                    Ask anything about {subject}
                  </h2>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    Conversations save automatically per subject and sync across your devices.
                    Attach a note above for grounded answers, or pick a prompt:
                  </p>
                  <div className="mt-5 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        disabled={!isOnline || tutorBusy}
                        onClick={() => void handleSendTutorMessage(qp)}
                        className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-left text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-500/50 hover:bg-indigo-500/5 disabled:opacity-50 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:border-indigo-500/50"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${
                        msg.role === 'user'
                          ? 'bg-indigo-600 text-white'
                          : 'border border-zinc-200 bg-zinc-50 text-zinc-900 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-100'
                      }`}
                    >
                      {msg.role === 'assistant' ? (
                        <>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            {msg.usedNote ? (
                              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                                <FileText className="h-3 w-3" />
                                <span>Grounded with note</span>
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                StudySprint Tutor
                              </span>
                            )}
                            {speechOk && (
                              <button
                                type="button"
                                onClick={() => handleToggleSpeak(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-zinc-500 hover:bg-zinc-200/70 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                              >
                                {speakingMsgId === msg.id ? (
                                  <>
                                    <Square className="h-3 w-3 text-orange-500" />
                                    <span>Stop</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3 w-3" />
                                    <span>Read</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                          <MarkdownPreview content={msg.content} />
                        </>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))
              )}

              {tutorBusy && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                  <span>Thinking through your question…</span>
                </div>
              )}

              {tutorError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{tutorError}</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSendTutorMessage();
              }}
              className="flex items-end gap-2 border-t border-zinc-200 p-3.5 dark:border-zinc-800/80"
            >
              <textarea
                rows={2}
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendTutorMessage();
                  }
                }}
                placeholder={
                  isOnline
                    ? `Ask StudySprint Tutor about ${chapter.trim() || subject}… (Enter to send)`
                    : 'Switch to Online mode to ask the AI tutor'
                }
                disabled={!isOnline || tutorBusy}
                className="flex-1 resize-none rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={!isOnline || tutorBusy || !questionInput.trim()}
                className="inline-flex h-[44px] items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 2: PDF & IMAGE DOCUMENT ANALYZER */}
      {activeTab === 'doc-analyzer' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleAnalyzeDocument(e)}
            className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Pick Saved Note Attachment (PDF / Image)
                </label>
                <select
                  value={selectedBlobId}
                  onChange={(e) => {
                    setSelectedBlobId(e.target.value);
                    if (e.target.value) setLocalDocFile(null);
                  }}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value="">
                    {allAttachmentMetas.length > 0
                      ? 'Choose an attachment from Notes…'
                      : 'No attachments saved in Notes yet'}
                  </option>
                  {allAttachmentMetas.map((meta) => (
                    <option key={meta.id} value={meta.id}>
                      {meta.fileName} ({meta.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Or Upload a Local PDF / Image (max 8 MB)
                </label>
                <input
                  ref={docFileInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (f) {
                      setLocalDocFile(f);
                      setSelectedBlobId('');
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => docFileInputRef.current?.click()}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-zinc-400 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-700 hover:border-indigo-500 hover:bg-indigo-500/5 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300"
                >
                  {localDocFile ? (
                    <>
                      {localDocFile.type.startsWith('image/') ? (
                        <ImageIcon className="h-4 w-4 text-teal-500" />
                      ) : (
                        <FileText className="h-4 w-4 text-orange-500" />
                      )}
                      <span className="truncate">{localDocFile.name}</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>Select PDF or Image from Device</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'summary', label: 'Summarize to Note' },
                  { id: 'qa', label: 'Ask a Question' },
                  { id: 'flashcards', label: 'Generate Flashcards' },
                  { id: 'quiz', label: 'Generate MCQ Quiz' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDocMode(m.id)}
                  className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                    docMode === m.id
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : 'border-zinc-300 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-300'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {docMode === 'qa' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Your Question about this PDF / Image
                </label>
                <input
                  type="text"
                  value={docQuestion}
                  onChange={(e) => setDocQuestion(e.target.value)}
                  placeholder="e.g. Explain the diagram on page 2 or solve problem #4"
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
            )}

            {docError && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{docError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Files stay locally on your device; only extracted text summaries save to Notes &amp;
                Cloud Sync.
              </p>
              <button
                type="submit"
                disabled={!isOnline || docBusy}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {docBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{docBusy ? 'Analyzing File…' : 'Analyze with AI'}</span>
              </button>
            </div>
          </form>

          {docTextResult && (
            <section className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    {docMode === 'summary' ? 'Structured Summary' : 'Document Answer'} ·{' '}
                    {docResultFileName}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {selectedNote
                      ? `Will append straight into "${selectedNote.title || 'Untitled Note'}"`
                      : 'Will create a new Markdown note and sync it to your account'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={docSavedToNote}
                  onClick={handleSaveDocSummary}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  {docSavedToNote ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {docSavedToNote
                      ? 'Saved to Notes'
                      : selectedNote
                        ? 'Append Summary to Note'
                        : 'Save Summary as New Note'}
                  </span>
                </button>
              </div>
              <MarkdownPreview content={docTextResult} />
            </section>
          )}

          {docCards.length > 0 && (
            <section className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Generated Flashcards from {docResultFileName} ({docCards.length})
                </h2>
                <button
                  type="button"
                  disabled={docCardsSaved}
                  onClick={async () => {
                    await onSaveGeneratedFlashcards({
                      newDeckTitle: `${subject}: ${docResultFileName.replace(/\.[^.]+$/, '')}`,
                      subject,
                      chapter: chapter.trim() || docResultFileName.replace(/\.[^.]+$/, ''),
                      cards: docCards,
                    });
                    setDocCardsSaved(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{docCardsSaved ? 'Saved New Deck' : 'Save All to New Deck'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {docCards.map((c, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-[#0E0E12]"
                  >
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">{c.front}</p>
                    <p className="mt-1.5 text-zinc-600 dark:text-zinc-300">{c.back}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {docQuestions.length > 0 && (
            <section className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  Generated Quiz from {docResultFileName} ({docQuestions.length})
                </h2>
                <button
                  type="button"
                  disabled={docQuestionsSaved}
                  onClick={() => {
                    onSaveGeneratedQuizQuestions(docQuestions);
                    setDocQuestionsSaved(true);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{docQuestionsSaved ? 'Saved to Quiz Bank' : 'Save All to Quiz Studio'}</span>
                </button>
              </div>
              <div className="space-y-2.5">
                {docQuestions.map((q, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-[#0E0E12]"
                  >
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {idx + 1}. {q.prompt}
                    </p>
                    <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                      Answer: {q.expectedAnswer}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: QUIZ GENERATOR */}
      {activeTab === 'quiz' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleGenerateQuiz(e)}
            className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Question Format
                </label>
                <select
                  value={quizFormat}
                  onChange={(e) =>
                    setQuizFormat(e.target.value as 'mixed' | QuizQuestionFormat)
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value="mixed">Mixed (All 9 Formats)</option>
                  {QUIZ_FORMATS.map((fmt) => (
                    <option key={fmt.id} value={fmt.id}>
                      {fmt.label} ({fmt.shortLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Difficulty
                </label>
                <select
                  value={quizDifficulty}
                  onChange={(e) => setQuizDifficulty(e.target.value as QuizDifficulty)}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value="easy">Easy (Foundations)</option>
                  <option value="medium">Medium (Exam Level)</option>
                  <option value="hard">Hard (Mastery)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Questions
                </label>
                <select
                  value={quizCount}
                  onChange={(e) => setQuizCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value={3}>3 questions</option>
                  <option value={5}>5 questions</option>
                  <option value={8}>8 questions</option>
                  <option value={10}>10 questions</option>
                </select>
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Extra Study Material (optional — combined with selected note above)
              </label>
              <textarea
                rows={3}
                value={quizSourceText}
                onChange={(e) => setQuizSourceText(e.target.value)}
                placeholder="Paste a textbook excerpt, definitions, or lecture summary to generate grounded questions…"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            {quizError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{quizError}</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Generated questions can be saved straight into Quiz Studio.
              </p>
              <button
                type="submit"
                disabled={!isOnline || quizBusy}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
              >
                {quizBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{quizBusy ? 'Generating…' : 'Generate Questions'}</span>
              </button>
            </div>
          </form>

          {generatedQuestions.length > 0 && (
            <section className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Generated Questions ({generatedQuestions.length})
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {savedQuizIndices.size} of {generatedQuestions.length} saved to Quiz Studio
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveAllQuizQuestions}
                    disabled={savedQuizIndices.size === generatedQuestions.length}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>
                      {savedQuizIndices.size === generatedQuestions.length
                        ? 'All Saved'
                        : 'Save All to Quiz Studio'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('quiz')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <span>Open Quiz Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {generatedQuestions.map((q, idx) => {
                  const isSaved = savedQuizIndices.has(idx);
                  return (
                    <div
                      key={`${q.prompt.slice(0, 20)}-${idx}`}
                      className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                            <span
                              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                getQuizFormatMeta(q.format).badgeClass
                              }`}
                            >
                              {getQuizFormatMeta(q.format).shortLabel}
                            </span>
                            <span>{q.topic}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{q.difficulty}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {idx + 1}. {q.prompt}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveSingleQuizQuestion(idx)}
                          disabled={isSaved}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${
                            isSaved
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                          }`}
                        >
                          {isSaved ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          <span>{isSaved ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>

                      {q.format === 'assertion-reason' && (q.assertionText || q.reasonText) && (
                        <div className="mt-2.5 space-y-1 rounded-md border border-cyan-500/30 bg-cyan-500/[0.05] p-2.5 text-xs">
                          <p><strong>Assertion:</strong> {q.assertionText}</p>
                          <p><strong>Reason:</strong> {q.reasonText}</p>
                        </div>
                      )}

                      {(q.format === 'mcq' ||
                        q.format === 'true-false' ||
                        q.format === 'multi-select' ||
                        q.format === 'assertion-reason') &&
                        q.options && (
                          <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
                            {q.options.map((opt, optIdx) => {
                              const isCorrectChoice =
                                q.format === 'multi-select'
                                  ? (q.correctOptionIndices ?? []).includes(optIdx)
                                  : optIdx === q.correctOptionIndex;
                              return (
                                <li
                                  key={optIdx}
                                  className={`rounded-md border px-2.5 py-1.5 ${
                                    isCorrectChoice
                                      ? 'border-emerald-500/40 bg-emerald-500/10 font-medium text-emerald-800 dark:text-emerald-300'
                                      : 'border-zinc-200 bg-white text-zinc-700 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-300'
                                  }`}
                                >
                                  {String.fromCharCode(65 + optIdx)}. {opt}
                                </li>
                              );
                            })}
                          </ul>
                        )}

                      {q.format === 'matching' && q.matchingPairs && (
                        <ul className="mt-2.5 space-y-1 text-xs">
                          {q.matchingPairs.map((pair, pIdx) => (
                            <li key={pIdx} className="text-zinc-700 dark:text-zinc-300">
                              <span className="font-medium">{pair.left}</span> → <span className="text-emerald-700 dark:text-emerald-400">{pair.right}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {q.format === 'ordering' && q.orderingItems && (
                        <ol className="mt-2.5 list-inside list-decimal space-y-1 text-xs text-zinc-700 dark:text-zinc-300">
                          {q.orderingItems.map((step, sIdx) => (
                            <li key={sIdx}>{step}</li>
                          ))}
                        </ol>
                      )}

                      {(q.format === 'recall' ||
                        q.format === 'fill-blank' ||
                        q.format === 'numeric') && (
                        <p className="mt-2.5 text-xs text-emerald-700 dark:text-emerald-400">
                          <strong>Answer:</strong> {q.expectedAnswer}
                          {q.format === 'numeric' && typeof q.numericTolerance === 'number'
                            ? ` (± ${q.numericTolerance})`
                            : ''}
                        </p>
                      )}

                      {q.explanation && (
                        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 4: FLASHCARD GENERATOR */}
      {activeTab === 'flashcards' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => void handleGenerateFlashcards(e)}
            className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Cards to Generate
                </label>
                <select
                  value={cardCount}
                  onChange={(e) => setCardCount(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value={4}>4 flashcards</option>
                  <option value={6}>6 flashcards</option>
                  <option value={8}>8 flashcards</option>
                  <option value={12}>12 flashcards</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  Save to Flashcard Deck
                </label>
                <select
                  value={targetDeckId}
                  onChange={(e) => setTargetDeckId(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                >
                  <option value="__new__">+ Create a new deck automatically</option>
                  {flashcardDecks.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title} ({d.subject})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {targetDeckId === '__new__' && (
              <div className="mt-4">
                <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  New Deck Title
                </label>
                <input
                  type="text"
                  value={newDeckTitle}
                  onChange={(e) => setNewDeckTitle(e.target.value)}
                  placeholder={`${subject}: ${chapter.trim() || 'Key Concepts'}`}
                  className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
                />
              </div>
            )}

            <div className="mt-4">
              <label className="mb-1 block text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Extra Notes or Key Terms (optional — combined with selected note above)
              </label>
              <textarea
                rows={3}
                value={cardSourceText}
                onChange={(e) => setCardSourceText(e.target.value)}
                placeholder="Paste formulas, vocabulary, or summary notes to convert into SM-2 flashcards…"
                className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            {cardError && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{cardError}</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Cards are scheduled straight into your SM-2 daily review queue.
              </p>
              <button
                type="submit"
                disabled={!isOnline || cardBusy}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-orange-500 disabled:opacity-50"
              >
                {cardBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{cardBusy ? 'Generating…' : 'Generate Flashcards'}</span>
              </button>
            </div>
          </form>

          {generatedCards.length > 0 && (
            <section className="ss-glow-box space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800/90 dark:bg-[#141418] sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
                <div>
                  <h2 className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                    Preview Flashcards ({generatedCards.length})
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Remove any card you don&apos;t need before adding to your SM-2 deck.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveGeneratedCards()}
                    disabled={cardsSaved}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                  >
                    {cardsSaved ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>{cardsSaved ? 'Added to Deck' : 'Add All to Deck'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('flashcards')}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <span>Open Flashcards</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {generatedCards.map((card, idx) => (
                  <div
                    key={`${card.front.slice(0, 16)}-${idx}`}
                    className="relative rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]"
                  >
                    {!cardsSaved && (
                      <button
                        type="button"
                        aria-label="Remove flashcard"
                        onClick={() =>
                          setGeneratedCards((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="absolute right-3 top-3 rounded p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                      Front
                    </p>
                    <p className="mt-1 pr-6 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {card.front}
                    </p>
                    <div className="my-2.5 border-t border-zinc-200 dark:border-zinc-800" />
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
                      Back
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {card.back}
                    </p>
                    {card.hint && (
                      <p className="mt-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        Hint: {card.hint}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {(activeTab === 'briefing' ||
        activeTab === 'cheat-sheet' ||
        activeTab === 'concept-map' ||
        activeTab === 'oral-exam') && (
        <AIExtraTools
          mode={activeTab}
          subject={subject}
          chapter={chapter}
          selectedNote={selectedNote}
          availableSubjects={availableSubjects}
          exams={exams}
          quizAnalytics={quizAnalytics}
          dueFlashcardsCount={dueFlashcardsCount}
          hoursThisWeek={hoursThisWeek}
          weeklyGoalHours={weeklyGoalHours}
          isOnline={isOnline}
          onSaveSummaryToNote={onSaveSummaryToNote}
        />
      )}
    </div>
  );
};
