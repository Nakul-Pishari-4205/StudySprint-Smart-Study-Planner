import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Network,
  Save,
  Send,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  ConceptMapData,
  ConceptMapNode,
  ExamCountdown,
  QuizDifficulty,
  StudyNote,
} from '../types/study';
import type { QuizAnalyticsSummary } from '../utils/quizAnalytics';
import { daysBetweenLocalDates, getLocalDateString } from '../utils/dateUtils';
import { isSpeechSupported, speakText, stopSpeaking } from '../utils/speech';
import { MarkdownPreview } from './MarkdownPreview';

interface DailyBriefingResult {
  headline: string;
  focusPriority: string;
  briefingMarkdown: string;
  actionItems: Array<{
    title: string;
    subject: string;
    durationMinutes: number;
    reason: string;
  }>;
}

interface OralEvalResult {
  score: number;
  verdict: string;
  strengths: string[];
  missingPoints: string[];
  idealAnswer: string;
  followUpQuestion: string;
}

export interface AIExtraToolsProps {
  mode: 'briefing' | 'cheat-sheet' | 'concept-map' | 'oral-exam';
  subject: string;
  chapter: string;
  selectedNote: StudyNote | null;
  availableSubjects: string[];
  exams: ExamCountdown[];
  quizAnalytics?: QuizAnalyticsSummary;
  dueFlashcardsCount?: number;
  hoursThisWeek?: number;
  weeklyGoalHours?: number;
  isOnline: boolean;
  onSaveSummaryToNote: (params: {
    noteId?: string;
    title: string;
    subject: string;
    chapter: string;
    summaryMarkdown: string;
  }) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const NODE_GROUP_COLORS: Record<
  ConceptMapNode['group'],
  { fill: string; stroke: string; badge: string }
> = {
  core: {
    fill: '#ea580c',
    stroke: '#fdba74',
    badge: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
  },
  subtopic: {
    fill: '#4f46e5',
    stroke: '#a5b4fc',
    badge: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
  },
  formula: {
    fill: '#0d9488',
    stroke: '#5eead4',
    badge: 'bg-teal-500/15 text-teal-600 dark:text-teal-300',
  },
  example: {
    fill: '#059669',
    stroke: '#6ee7b7',
    badge: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
  },
};

export const AIExtraTools: React.FC<AIExtraToolsProps> = ({
  mode,
  subject,
  chapter,
  selectedNote,
  availableSubjects,
  exams,
  quizAnalytics,
  dueFlashcardsCount = 0,
  hoursThisWeek = 0,
  weeklyGoalHours = 10,
  isOnline,
  onSaveSummaryToNote,
}) => {
  const speechOk = useMemo(() => isSpeechSupported(), []);
  const recSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  // Daily Briefing state
  const [briefing, setBriefing] = useState<DailyBriefingResult | null>(null);
  const [briefingBusy, setBriefingBusy] = useState(false);
  const [briefingError, setBriefingError] = useState('');

  // Cheat Sheet state
  const [sheetNotes, setSheetNotes] = useState('');
  const [sheetResult, setSheetResult] = useState<{ title: string; markdown: string } | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [sheetSaved, setSheetSaved] = useState(false);

  // Concept Map state
  const [mapResult, setMapResult] = useState<ConceptMapData | null>(null);
  const [mapBusy, setMapBusy] = useState(false);
  const [mapError, setMapError] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [mapSaved, setMapSaved] = useState(false);

  // Oral Exam state
  const [oralDifficulty, setOralDifficulty] = useState<QuizDifficulty>('medium');
  const [oralQuestion, setOralQuestion] = useState('');
  const [oralAnswer, setOralAnswer] = useState('');
  const [oralEval, setOralEval] = useState<OralEvalResult | null>(null);
  const [oralHistory, setOralHistory] = useState<string[]>([]);
  const [oralBusy, setOralBusy] = useState(false);
  const [oralError, setOralError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore stop errors
      }
    };
  }, []);

  const handleGenerateBriefing = async () => {
    setBriefingBusy(true);
    setBriefingError('');
    try {
      const today = getLocalDateString();
      const upcomingExams = exams
        .map((e) => ({ name: e.name, subject: e.subject, daysLeft: daysBetweenLocalDates(today, e.date) }))
        .filter((e) => e.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft)
        .slice(0, 5);
      const weakTopics = (quizAnalytics?.weakTopics ?? []).slice(0, 6).map((t) => ({
        subject: t.subject,
        topic: t.topic,
        accuracyPercent: Math.round(t.accuracyPercent),
      }));

      const res = await fetch('/api/ai/daily-briefing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exams: upcomingExams,
          weakTopics,
          dueFlashcardsCount,
          recentHours: hoursThisWeek,
          weeklyGoalHours,
          subjects: availableSubjects,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate daily briefing.');
      setBriefing(data as DailyBriefingResult);
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setBriefingBusy(false);
    }
  };

  const handleGenerateCheatSheet = async () => {
    setSheetBusy(true);
    setSheetError('');
    setSheetSaved(false);
    try {
      const sourceText = [selectedNote?.content ?? '', sheetNotes.trim()].filter(Boolean).join('\n\n');
      const res = await fetch('/api/ai/formula-sheet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          chapter: chapter.trim() || selectedNote?.chapter || 'Key Concepts',
          sourceText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not build cheat sheet.');
      setSheetResult(data as { title: string; markdown: string });
    } catch (err) {
      setSheetError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSheetBusy(false);
    }
  };

  const handleGenerateConceptMap = async () => {
    setMapBusy(true);
    setMapError('');
    setMapSaved(false);
    try {
      const res = await fetch('/api/ai/concept-map', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          chapter: chapter.trim() || selectedNote?.chapter || subject,
          sourceText: selectedNote?.content ?? '',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate concept map.');
      const mapData = data as ConceptMapData;
      setMapResult(mapData);
      setSelectedNodeId(mapData.nodes[0]?.id ?? null);
    } catch (err) {
      setMapError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setMapBusy(false);
    }
  };

  const nodePositions = useMemo(() => {
    if (!mapResult || mapResult.nodes.length === 0) return new Map<string, { x: number; y: number }>();
    const map = new Map<string, { x: number; y: number }>();
    const cx = 380;
    const cy = 220;
    map.set(mapResult.nodes[0].id, { x: cx, y: cy });
    const rest = mapResult.nodes.slice(1);
    const rx = 255;
    const ry = 155;
    rest.forEach((n, idx) => {
      const angle = (idx / Math.max(1, rest.length)) * Math.PI * 2 - Math.PI / 2;
      map.set(n.id, {
        x: Math.round(cx + Math.cos(angle) * rx),
        y: Math.round(cy + Math.sin(angle) * ry),
      });
    });
    return map;
  }, [mapResult]);

  const selectedNode = useMemo(
    () => mapResult?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [mapResult, selectedNodeId]
  );

  const handleSaveMapOutlineToNote = () => {
    if (!mapResult) return;
    const lines = [
      `## ${mapResult.title}`,
      '',
      ...mapResult.nodes.map((n) => `- **${n.label}** _(${n.group})_: ${n.summary}`),
      '',
      '### Connections',
      ...mapResult.edges.map((e) => {
        const fromLabel = mapResult.nodes.find((n) => n.id === e.from)?.label ?? e.from;
        const toLabel = mapResult.nodes.find((n) => n.id === e.to)?.label ?? e.to;
        return `- ${fromLabel} → **${e.label}** → ${toLabel}`;
      }),
    ];
    onSaveSummaryToNote({
      title: `${mapResult.title} Outline`,
      subject,
      chapter: chapter.trim() || selectedNote?.chapter || 'Concept Map',
      summaryMarkdown: lines.join('\n'),
    });
    setMapSaved(true);
  };

  const handleSpeak = (text: string) => {
    if (!speechOk || !text) return;
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    setIsSpeaking(true);
    speakText(text, () => setIsSpeaking(false));
  };

  const handleStartOralQuestion = async (overrideQuestion?: string) => {
    setOralBusy(true);
    setOralError('');
    setOralEval(null);
    setOralAnswer('');
    try {
      if (overrideQuestion) {
        setOralQuestion(overrideQuestion);
        setOralHistory((prev) => [...prev.slice(-6), overrideQuestion]);
        if (speechOk) {
          setIsSpeaking(true);
          speakText(overrideQuestion, () => setIsSpeaking(false));
        }
        setOralBusy(false);
        return;
      }
      const res = await fetch('/api/ai/oral-exam-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startNew: true,
          subject,
          topic: chapter.trim() || selectedNote?.chapter || 'Core Concepts',
          difficulty: oralDifficulty,
          previousQuestions: oralHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not start oral exam question.');
      const nextQ = String(data.question || '');
      setOralQuestion(nextQ);
      setOralHistory((prev) => [...prev.slice(-6), nextQ]);
      if (speechOk && nextQ) {
        setIsSpeaking(true);
        speakText(nextQ, () => setIsSpeaking(false));
      }
    } catch (err) {
      setOralError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setOralBusy(false);
    }
  };

  const handleSubmitOralAnswer = async () => {
    if (!oralQuestion || !oralAnswer.trim()) return;
    setOralBusy(true);
    setOralError('');
    try {
      const res = await fetch('/api/ai/oral-exam-evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          topic: chapter.trim() || selectedNote?.chapter || 'Core Concepts',
          difficulty: oralDifficulty,
          question: oralQuestion,
          userAnswer: oralAnswer.trim(),
          previousQuestions: oralHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not evaluate answer.');
      setOralEval(data as OralEvalResult);
    } catch (err) {
      setOralError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setOralBusy(false);
    }
  };

  const handleToggleListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const rec = new Ctor();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = true;
    rec.onresult = (e) => {
      let transcript = '';
      for (let i = 0; i < e.results.length; i += 1) {
        transcript += `${e.results[i][0]?.transcript ?? ''} `;
      }
      setOralAnswer(transcript.trim());
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    setIsListening(true);
    rec.start();
  };

  if (mode === 'briefing') {
    return (
      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              <CalendarClock className="h-5 w-5 text-orange-500" />
              Daily Study Briefing
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              AI reviews your upcoming exams, weak quiz topics, due flashcards ({dueFlashcardsCount}), and weekly goal progress.
            </p>
          </div>
          <button
            type="button"
            disabled={!isOnline || briefingBusy}
            onClick={() => void handleGenerateBriefing()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            {briefingBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{briefing ? 'Refresh Briefing' : 'Generate Today’s Briefing'}</span>
          </button>
        </div>

        {briefingError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{briefingError}</span>
          </div>
        )}

        {briefing && (
          <div className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                Top Priority: {briefing.focusPriority}
              </span>
              <h3 className="mt-0.5 font-display text-xl font-bold text-zinc-900 dark:text-white">
                {briefing.headline}
              </h3>
            </div>
            <div className="prose prose-sm max-w-none dark:prose-invert">
              <MarkdownPreview content={briefing.briefingMarkdown} />
            </div>
            {briefing.actionItems.length > 0 && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {briefing.actionItems.map((item, idx) => (
                  <div
                    key={`${item.title}-${idx}`}
                    className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#141418]"
                  >
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </p>
                    <p className="mt-0.5 font-mono-tabular text-[11px] text-teal-600 dark:text-teal-400">
                      {item.subject} · {item.durationMinutes} min
                    </p>
                    <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {item.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    );
  }

  if (mode === 'cheat-sheet') {
    return (
      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              <BookOpen className="h-5 w-5 text-teal-500" />
              Formula & Cheat Sheet Builder
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Distills your selected note or chapter into a scannable one-page revision sheet.
            </p>
          </div>
        </div>

        <textarea
          rows={4}
          value={sheetNotes}
          onChange={(e) => setSheetNotes(e.target.value)}
          placeholder="Optional: paste extra equations, notes, or key points to include..."
          className="w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-zinc-500">
            Using: <strong>{subject}</strong> · {chapter || selectedNote?.chapter || 'Key Concepts'}
          </span>
          <button
            type="button"
            disabled={!isOnline || sheetBusy}
            onClick={() => void handleGenerateCheatSheet()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {sheetBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>Build Cheat Sheet</span>
          </button>
        </div>

        {sheetError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{sheetError}</span>
          </div>
        )}

        {sheetResult && (
          <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
              <h3 className="font-display text-base font-semibold text-zinc-900 dark:text-white">
                {sheetResult.title}
              </h3>
              <button
                type="button"
                disabled={sheetSaved}
                onClick={() => {
                  onSaveSummaryToNote({
                    title: sheetResult.title,
                    subject,
                    chapter: chapter.trim() || selectedNote?.chapter || 'Cheat Sheet',
                    summaryMarkdown: sheetResult.markdown,
                  });
                  setSheetSaved(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
              >
                {sheetSaved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                <span>{sheetSaved ? 'Saved to Notes' : 'Save to Notes'}</span>
              </button>
            </div>
            <MarkdownPreview content={sheetResult.markdown} />
          </div>
        )}
      </section>
    );
  }

  if (mode === 'concept-map') {
    return (
      <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
              <Network className="h-5 w-5 text-indigo-500" />
              Interactive Concept Map Generator
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Visualize how core ideas, formulas, and examples connect for {chapter || subject}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {mapResult && (
              <button
                type="button"
                disabled={mapSaved}
                onClick={handleSaveMapOutlineToNote}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{mapSaved ? 'Outline Saved' : 'Save Outline'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={!isOnline || mapBusy}
              onClick={() => void handleGenerateConceptMap()}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {mapBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>Generate Concept Map</span>
            </button>
          </div>
        </div>

        {mapError && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{mapError}</span>
          </div>
        )}

        {mapResult && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-[#0B0B10] p-2 dark:border-zinc-800 lg:col-span-8">
              <svg viewBox="0 0 760 440" className="h-auto w-full min-w-[540px]">
                {mapResult.edges.map((e, idx) => {
                  const p1 = nodePositions.get(e.from);
                  const p2 = nodePositions.get(e.to);
                  if (!p1 || !p2) return null;
                  const mx = (p1.x + p2.x) / 2;
                  const my = (p1.y + p2.y) / 2;
                  return (
                    <g key={`${e.from}-${e.to}-${idx}`}>
                      <line
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="rgba(148,163,184,0.4)"
                        strokeWidth={1.5}
                      />
                      <text
                        x={mx}
                        y={my - 4}
                        textAnchor="middle"
                        fill="#a1a1aa"
                        fontSize="10"
                      >
                        {e.label}
                      </text>
                    </g>
                  );
                })}
                {mapResult.nodes.map((node) => {
                  const pos = nodePositions.get(node.id);
                  if (!pos) return null;
                  const style = NODE_GROUP_COLORS[node.group];
                  const isSel = selectedNodeId === node.id;
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={pos.x - 62}
                        y={pos.y - 20}
                        width={124}
                        height={40}
                        rx={10}
                        fill={style.fill}
                        stroke={isSel ? '#ffffff' : style.stroke}
                        strokeWidth={isSel ? 2.5 : 1.2}
                      />
                      <text
                        x={pos.x}
                        y={pos.y + 4}
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {node.label.length > 18 ? `${node.label.slice(0, 17)}…` : node.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12] lg:col-span-4">
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {mapResult.title}
              </h3>
              <p className="mt-0.5 text-[11px] text-zinc-500">
                Click any node on the map to inspect its summary.
              </p>
              {selectedNode && (
                <div className="mt-4 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-[#141418]">
                  <span
                    className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${NODE_GROUP_COLORS[selectedNode.group].badge}`}
                  >
                    {selectedNode.group}
                  </span>
                  <h4 className="mt-1.5 text-sm font-semibold text-zinc-900 dark:text-white">
                    {selectedNode.label}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                    {selectedNode.summary}
                  </p>
                </div>
              )}
              <div className="mt-4 space-y-1.5">
                {mapResult.nodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedNodeId(n.id)}
                    className={`block w-full truncate rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                      selectedNodeId === n.id
                        ? 'bg-indigo-600/15 font-medium text-indigo-700 dark:text-indigo-300'
                        : 'text-zinc-600 hover:bg-zinc-200/60 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  // Oral Exam & Voice Quizzer
  return (
    <section className="space-y-4 rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#141418]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-zinc-900 dark:text-white">
            <Mic className="h-5 w-5 text-rose-500" />
            Oral Exam & Voice Quizzer
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Practice answering verbally with mic transcription (or type your answer) and get graded by Gemini.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={oralDifficulty}
            onChange={(e) => setOralDifficulty(e.target.value as QuizDifficulty)}
            className="rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-[#0E0E12]"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button
            type="button"
            disabled={!isOnline || oralBusy}
            onClick={() => void handleStartOralQuestion()}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {oralBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{oralQuestion ? 'New Question' : 'Ask Me a Question'}</span>
          </button>
        </div>
      </div>

      {oralError && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{oralError}</span>
        </div>
      )}

      {oralQuestion && (
        <div className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
                Examiner Question
              </span>
              <p className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {oralQuestion}
              </p>
            </div>
            {speechOk && (
              <button
                type="button"
                onClick={() => handleSpeak(oralQuestion)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                {isSpeaking ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
              </button>
            )}
          </div>

          <textarea
            rows={3}
            value={oralAnswer}
            onChange={(e) => setOralAnswer(e.target.value)}
            placeholder={
              recSupported
                ? 'Tap Speak Answer to transcribe your voice, or type your response here...'
                : 'Type your answer as if explaining it aloud...'
            }
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {recSupported ? (
              <button
                type="button"
                onClick={handleToggleListening}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  isListening
                    ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200'
                }`}
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{isListening ? 'Stop Listening' : 'Speak Answer'}</span>
              </button>
            ) : (
              <span className="text-[11px] text-zinc-500">
                Voice dictation unavailable in this browser — typed fallback active.
              </span>
            )}

            <button
              type="button"
              disabled={!isOnline || oralBusy || !oralAnswer.trim()}
              onClick={() => void handleSubmitOralAnswer()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {oralBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              <span>Grade My Answer</span>
            </button>
          </div>
        </div>
      )}

      {oralEval && (
        <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-lg font-bold text-zinc-900 dark:text-white">
              Score: <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">{oralEval.score}/10</span> · {oralEval.verdict}
            </span>
            {oralEval.followUpQuestion && (
              <button
                type="button"
                onClick={() => void handleStartOralQuestion(oralEval.followUpQuestion)}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                Try Follow-Up
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Strengths</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-zinc-700 dark:text-zinc-300">
                {oralEval.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">To Strengthen</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-zinc-700 dark:text-zinc-300">
                {oralEval.missingPoints.map((m, i) => <li key={i}>{m}</li>)}
              </ul>
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-3 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-[#141418] dark:text-zinc-300">
            <span className="font-semibold text-zinc-900 dark:text-white">Model Spoken Answer: </span>
            {oralEval.idealAnswer}
          </div>
        </div>
      )}
    </section>
  );
};
