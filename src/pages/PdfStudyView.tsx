import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Brain,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  Loader2,
  Presentation,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  FlashcardDeck,
  FlashcardInput,
  NavSection,
  QuizQuestionInput,
  StoredStudyBlobMeta,
  StudyNoteInput,
} from '../types/study';
import {
  deleteStudyBlob,
  formatStorageBytes,
  getStudyBlob,
  listStudyBlobMetas,
  saveStudyBlob,
} from '../utils/indexedDb';
import { MarkdownPreview } from '../components/MarkdownPreview';
import {
  classifyDocument,
  DOCUMENT_ACCEPT_ATTR,
  getCanonicalMimeType,
  getFileExtension,
  getFormatBadgeLabel,
  isDirectlySentAsBinary,
  SUPPORTED_FORMATS_SUMMARY,
} from '../utils/documentFormats';
import { extractDocumentTextFromBlob } from '../utils/documentExtractor';

const PDF_HUB_META_KEY = 'studysprint_pdf_hub_v1';
const PDF_HUB_NOTE_TAG = 'pdf-study-hub';
const MAX_FILE_BYTES = 12 * 1024 * 1024; // 12 MB

interface PdfQaMessage {
  id: string;
  q: string;
  a: string;
  askedAt: string;
}

interface PdfStudyMeta {
  id: string;
  blobId: string;
  name: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  subject: string;
  summary: string;
  textSnippet?: string;
  flashcardsCount: number;
  quizCount: number;
  isAiAnalyzed?: boolean;
  qaHistory: PdfQaMessage[];
}

interface PdfStudyViewProps {
  onNavigate: (section: NavSection) => void;
  onCreateNote: (input: StudyNoteInput) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
  onSaveGeneratedFlashcards?: (params: {
    deckId?: string;
    newDeckTitle?: string;
    subject: string;
    chapter: string;
    cards: Array<Omit<FlashcardInput, 'deckId'>>;
  }) => void | Promise<void>;
  onSaveGeneratedQuizQuestions?: (inputs: QuizQuestionInput[]) => void;
  onOpenInAiAssistant?: (params: {
    blobId: string;
    subject: string;
    chapter: string;
    prompt?: string;
  }) => void;
  subjects?: string[];
  flashcardDecks?: FlashcardDeck[];
  isOnline?: boolean;
}

function readStoredMetas(): PdfStudyMeta[] {
  try {
    const raw = window.localStorage.getItem(PDF_HUB_META_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is PdfStudyMeta => Boolean(item && item.id && item.blobId && item.name))
      .map((item) => ({
        ...item,
        qaHistory: Array.isArray(item.qaHistory) ? item.qaHistory : [],
      }));
  } catch {
    return [];
  }
}

function writeStoredMetas(items: PdfStudyMeta[]): void {
  try {
    window.localStorage.setItem(PDF_HUB_META_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function isPdfDocument(name: string, mimeType: string): boolean {
  return classifyDocument(name, mimeType) === 'pdf';
}

function isRasterImageDocument(name: string, mimeType: string): boolean {
  return classifyDocument(name, mimeType) === 'image' && isDirectlySentAsBinary(name, mimeType);
}

function isSupportedStudyDocument(name: string, mimeType: string): boolean {
  return classifyDocument(name, mimeType) !== 'unsupported';
}

async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      resolve(result.includes(',') ? result.split(',').pop() || '' : result);
    };
    reader.onerror = () => reject(new Error('Could not read file contents.'));
    reader.readAsDataURL(blob);
  });
}

export const PdfStudyView: React.FC<PdfStudyViewProps> = ({
  onNavigate,
  onCreateNote,
  onNotify,
  onSaveGeneratedFlashcards,
  onSaveGeneratedQuizQuestions,
  onOpenInAiAssistant,
  subjects = ['General Study'],
  flashcardDecks = [],
  isOnline = true,
}) => {
  const availableSubjects = useMemo(() => {
    const clean = subjects.filter((s) => Boolean(s && s.trim()));
    return clean.length > 0 ? clean : ['General Study'];
  }, [subjects]);

  const [docs, setDocs] = useState<PdfStudyMeta[]>(() => readStoredMetas());
  const [selectedDocId, setSelectedDocId] = useState<string | null>(() => {
    const initial = readStoredMetas();
    return initial[0]?.id ?? null;
  });
  const [noteBlobs, setNoteBlobs] = useState<StoredStudyBlobMeta[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [analyzingMode, setAnalyzingMode] = useState<
    'summary' | 'flashcards' | 'quiz' | 'qa' | null
  >(null);
  const [qaQuestion, setQaQuestion] = useState('');
  const [showPreview, setShowPreview] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewNote, setPreviewNote] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [targetDeckId, setTargetDeckId] = useState<string>('__new__');
  const [generateCount, setGenerateCount] = useState<number>(6);
  const [aiServerStatus, setAiServerStatus] = useState<{
    available: boolean;
    checked: boolean;
  }>({ available: false, checked: false });
  const prevUrlRef = useRef<string | null>(null);

  // Persist metadata whenever docs change
  useEffect(() => {
    writeStoredMetas(docs);
  }, [docs]);

  // Check server AI status on mount
  useEffect(() => {
    let isMounted = true;
    if (!isOnline) {
      setAiServerStatus({ available: false, checked: true });
      return;
    }
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (isMounted) {
          setAiServerStatus({
            available: Boolean(data.available),
            checked: true,
          });
        }
      })
      .catch(() => {
        if (isMounted) {
          setAiServerStatus({ available: false, checked: true });
        }
      });
    return () => {
      isMounted = false;
    };
  }, [isOnline]);

  // Load existing Notes Library attachments so users can import them in one click
  useEffect(() => {
    let active = true;
    void listStudyBlobMetas()
      .then((metas) => {
        if (!active) return;
        setNoteBlobs(
          metas.filter(
            (m) =>
              m.noteId !== PDF_HUB_NOTE_TAG &&
              isSupportedStudyDocument(m.fileName, m.mimeType)
          )
        );
      })
      .catch(() => {
        if (active) setNoteBlobs([]);
      });
    return () => {
      active = false;
    };
  }, [docs.length]);

  const activeDoc = docs.find((d) => d.id === selectedDocId) ?? docs[0] ?? null;

  // Load preview object URL / text from IndexedDB for the active document
  useEffect(() => {
    let cancelled = false;

    const clearPrevUrl = () => {
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
      }
    };

    if (!activeDoc || !showPreview) {
      clearPrevUrl();
      setPreviewUrl(null);
      setPreviewText(null);
      setPreviewNote(null);
      setPreviewLoading(false);
      return;
    }

    setPreviewLoading(true);
    setPreviewText(null);
    setPreviewNote(null);
    clearPrevUrl();
    setPreviewUrl(null);

    void getStudyBlob(activeDoc.blobId)
      .then(async (record) => {
        if (cancelled) return;
        if (!record) {
          setPreviewLoading(false);
          return;
        }
        const url = URL.createObjectURL(record.blob);
        prevUrlRef.current = url;
        setPreviewUrl(url);

        if (!isDirectlySentAsBinary(activeDoc.name, activeDoc.mimeType)) {
          const extracted = await extractDocumentTextFromBlob(
            record.blob,
            activeDoc.name,
            activeDoc.mimeType
          );
          if (!cancelled) {
            setPreviewText(extracted.text);
            setPreviewNote(extracted.previewNote ?? null);
          }
        }
        if (!cancelled) setPreviewLoading(false);
      })
      .catch(() => {
        if (!cancelled) setPreviewLoading(false);
      });

    return () => {
      cancelled = true;
      clearPrevUrl();
    };
  }, [activeDoc?.id, activeDoc?.blobId, activeDoc?.name, activeDoc?.mimeType, showPreview]);

  // Reset target deck selection cleanly when switching document
  useEffect(() => {
    setTargetDeckId('__new__');
  }, [activeDoc?.id]);

  const updateDoc = (id: string, updater: (doc: PdfStudyMeta) => PdfStudyMeta) => {
    setDocs((prev) => prev.map((d) => (d.id === id ? updater(d) : d)));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    const fileList = Array.from(files);
    let addedCount = 0;

    for (const file of fileList) {
      const category = classifyDocument(file.name, file.type);

      if (category === 'unsupported') {
        onNotify(
          'error',
          `"${file.name}" is not supported. Supported formats: ${SUPPORTED_FORMATS_SUMMARY}.`
        );
        continue;
      }

      if (file.size > MAX_FILE_BYTES) {
        onNotify(
          'error',
          `"${file.name}" exceeds the 12 MB limit. Please upload a smaller file.`
        );
        continue;
      }

      try {
        const mimeType = getCanonicalMimeType(file.name, file.type);
        const defaultSubject = availableSubjects[0];
        const savedMeta = await saveStudyBlob({
          noteId: PDF_HUB_NOTE_TAG,
          subject: defaultSubject,
          file,
          fileName: file.name,
        });

        let textSnippet = '';
        if (!isDirectlySentAsBinary(file.name, mimeType)) {
          const extracted = await extractDocumentTextFromBlob(file, file.name, mimeType);
          textSnippet = extracted.text.slice(0, 600);
        }

        const newDoc: PdfStudyMeta = {
          id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          blobId: savedMeta.id,
          name: file.name,
          size: file.size,
          mimeType,
          uploadedAt: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          subject: defaultSubject,
          summary: `Indexed locally in IndexedDB ("${file.name}"). Click **Summarize & Takeaways** to extract an exam-ready study summary, or ask questions below.`,
          textSnippet: textSnippet || undefined,
          flashcardsCount: 0,
          quizCount: 0,
          isAiAnalyzed: false,
          qaHistory: [],
        };

        setDocs((prev) => [newDoc, ...prev]);
        setSelectedDocId(newDoc.id);
        addedCount += 1;
      } catch {
        onNotify('error', `Could not save "${file.name}" to local browser storage.`);
      }
    }

    setIsUploading(false);
    e.target.value = '';
    if (addedCount > 0) {
      onNotify(
        'success',
        `Saved ${addedCount} ${addedCount === 1 ? 'document' : 'documents'} to your Document Study Hub.`
      );
    }
  };

  const handleImportNoteBlob = (blobMeta: StoredStudyBlobMeta) => {
    const existing = docs.find((d) => d.blobId === blobMeta.id);
    if (existing) {
      setSelectedDocId(existing.id);
      onNotify('info', `"${blobMeta.fileName}" is already in your Document Study Hub.`);
      return;
    }

    const newDoc: PdfStudyMeta = {
      id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      blobId: blobMeta.id,
      name: blobMeta.fileName,
      size: blobMeta.sizeBytes,
      mimeType: blobMeta.mimeType,
      uploadedAt: new Date(blobMeta.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      subject: blobMeta.subject || availableSubjects[0],
      summary: `Linked from your Notes Library ("${blobMeta.fileName}"). Run **Summarize & Takeaways**, generate flashcards/quizzes, or ask grounded questions below.`,
      flashcardsCount: 0,
      quizCount: 0,
      isAiAnalyzed: false,
      qaHistory: [],
    };

    setDocs((prev) => [newDoc, ...prev]);
    setSelectedDocId(newDoc.id);
    onNotify('success', `Opened "${blobMeta.fileName}" from your Notes Library.`);
  };

  const handleDeleteDoc = async (doc: PdfStudyMeta) => {
    setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    if (selectedDocId === doc.id) {
      setSelectedDocId(null);
    }
    try {
      // Only delete binary blob if it belongs to PDF Study Hub (never break Notes Library attachments)
      const record = await getStudyBlob(doc.blobId);
      if (record && record.noteId === PDF_HUB_NOTE_TAG) {
        await deleteStudyBlob(doc.blobId);
      }
    } catch {
      // Ignore cleanup errors
    }
    onNotify('info', `Removed "${doc.name}" from Document Study Hub.`);
  };

  const buildAnalyzePayload = async (
    doc: PdfStudyMeta,
    extra: Record<string, unknown>
  ): Promise<Record<string, unknown>> => {
    const record = await getStudyBlob(doc.blobId);
    if (!record) {
      throw new Error(
        'This document file is no longer in local browser storage. Please re-upload it.'
      );
    }
    if (!isDirectlySentAsBinary(doc.name, doc.mimeType)) {
      const extracted = await extractDocumentTextFromBlob(record.blob, doc.name, doc.mimeType);
      const textContent = extracted.text.slice(0, 45000);
      if (!textContent.trim()) {
        const ext = getFileExtension(doc.name);
        throw new Error(
          ext === '.doc' || ext === '.ppt'
            ? 'Could not extract readable text from this legacy Office file. Please re-save it as .docx or .pptx and try again.'
            : extracted.previewNote || 'This document appears to be empty or unreadable.'
        );
      }
      return {
        fileName: doc.name,
        mimeType: doc.mimeType,
        textContent,
        ...extra,
      };
    }

    const base64Data = await blobToBase64(record.blob);
    return {
      fileName: doc.name,
      mimeType: doc.mimeType,
      base64Data,
      ...extra,
    };
  };

  const ensureCanRunAi = (): boolean => {
    if (!isOnline) {
      onNotify('error', 'You are offline. Switch to Online mode to analyze documents with AI.');
      return false;
    }
    if (aiServerStatus.checked && !aiServerStatus.available) {
      onNotify(
        'error',
        'AI analysis requires GEMINI_API_KEY configured on the server.'
      );
      return false;
    }
    return true;
  };

  const handleSummarizeDocument = async (doc: PdfStudyMeta) => {
    if (analyzingMode || !ensureCanRunAi()) return;
    setAnalyzingMode('summary');
    try {
      const payload = await buildAnalyzePayload(doc, { mode: 'summary' });
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };
      if (!resp.ok || !data.text) {
        throw new Error(data.error || `Server returned status ${resp.status}.`);
      }
      updateDoc(doc.id, (prev) => ({
        ...prev,
        summary: data.text ?? prev.summary,
        isAiAnalyzed: true,
      }));
      onNotify('success', `Generated AI summary for "${doc.name}".`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Summary failed.');
    } finally {
      setAnalyzingMode(null);
    }
  };

  const handleGenerateFlashcards = async (doc: PdfStudyMeta) => {
    if (analyzingMode || !ensureCanRunAi()) return;
    setAnalyzingMode('flashcards');
    try {
      const chapterName = doc.name.replace(/\.[^.]+$/, '');
      const payload = await buildAnalyzePayload(doc, {
        mode: 'flashcards',
        subject: doc.subject,
        chapter: chapterName,
        count: generateCount,
      });
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        cards?: Array<{
          front: string;
          back: string;
          hint?: string;
          subject?: string;
          chapter?: string;
        }>;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || `Server returned status ${resp.status}.`);
      }
      const generatedCards = Array.isArray(data.cards) ? data.cards : [];
      if (generatedCards.length === 0) {
        throw new Error('No flashcards could be generated from this file.');
      }

      if (onSaveGeneratedFlashcards) {
        const useExisting = targetDeckId !== '__new__' && flashcardDecks.some((d) => d.id === targetDeckId);
        await onSaveGeneratedFlashcards({
          ...(useExisting
            ? { deckId: targetDeckId }
            : { newDeckTitle: `${doc.subject}: ${chapterName}` }),
          subject: doc.subject,
          chapter: chapterName,
          cards: generatedCards.map((c) => ({
            front: c.front,
            back: c.back,
            hint: c.hint,
            subject: c.subject || doc.subject,
            chapter: c.chapter || chapterName,
          })),
        });
      }

      updateDoc(doc.id, (prev) => ({
        ...prev,
        flashcardsCount: prev.flashcardsCount + generatedCards.length,
        isAiAnalyzed: true,
      }));
      onNotify(
        'success',
        `Saved ${generatedCards.length} flashcards to ${doc.subject} in Spaced Repetition.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Flashcard generation failed.');
    } finally {
      setAnalyzingMode(null);
    }
  };

  const handleGenerateQuiz = async (doc: PdfStudyMeta) => {
    if (analyzingMode || !ensureCanRunAi()) return;
    setAnalyzingMode('quiz');
    try {
      const chapterName = doc.name.replace(/\.[^.]+$/, '');
      const payload = await buildAnalyzePayload(doc, {
        mode: 'quiz',
        subject: doc.subject,
        chapter: chapterName,
        count: generateCount,
      });
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        questions?: QuizQuestionInput[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || `Server returned status ${resp.status}.`);
      }
      const generatedQuestions = Array.isArray(data.questions) ? data.questions : [];
      if (generatedQuestions.length === 0) {
        throw new Error('No quiz questions could be generated from this file.');
      }
      if (onSaveGeneratedQuizQuestions) {
        onSaveGeneratedQuizQuestions(generatedQuestions);
      }
      updateDoc(doc.id, (prev) => ({
        ...prev,
        quizCount: prev.quizCount + generatedQuestions.length,
        isAiAnalyzed: true,
      }));
      onNotify(
        'success',
        `Added ${generatedQuestions.length} practice questions to Quiz Studio.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setAnalyzingMode(null);
    }
  };

  const handleAskQa = async () => {
    if (!qaQuestion.trim() || !activeDoc || analyzingMode || !ensureCanRunAi()) return;
    const q = qaQuestion.trim();
    const docId = activeDoc.id;
    setQaQuestion('');
    setAnalyzingMode('qa');
    try {
      const payload = await buildAnalyzePayload(activeDoc, {
        mode: 'qa',
        question: q,
      });
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };
      if (!resp.ok || !data.text) {
        throw new Error(data.error || `Server returned status ${resp.status}.`);
      }
      const entry: PdfQaMessage = {
        id: `qa-${Date.now()}`,
        q,
        a: data.text,
        askedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      updateDoc(docId, (prev) => ({
        ...prev,
        isAiAnalyzed: true,
        qaHistory: [entry, ...prev.qaHistory].slice(0, 20),
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Question failed.';
      onNotify('error', msg);
    } finally {
      setAnalyzingMode(null);
    }
  };

  const handleConvertToNotes = (doc: PdfStudyMeta) => {
    const qaSection =
      doc.qaHistory.length > 0
        ? `\n\n---\n\n### Document Q&A\n${doc.qaHistory
            .map((item) => `**Q: ${item.q}**\n\n${item.a}`)
            .join('\n\n')}`
        : '';
    onCreateNote({
      title: `Study Notes: ${doc.name.replace(/\.[^.]+$/, '')}`,
      subject: doc.subject,
      chapter: doc.name.replace(/\.[^.]+$/, ''),
      content: `### Document Overview: ${doc.name}\n\n${doc.summary}${qaSection}\n\n---\n*Saved from StudySprint Document Study Hub on ${doc.uploadedAt}*`,
      important: true,
      folder: 'PDF Materials',
    });
    onNotify('success', `Saved notes & Q&A from "${doc.name}" to your Notes Library.`);
  };

  const unlinkedNoteBlobs = useMemo(
    () => noteBlobs.filter((b) => !docs.some((d) => d.blobId === b.id)),
    [noteBlobs, docs]
  );

  const DocIcon = (doc: { name: string; mimeType: string }) => {
    const category = classifyDocument(doc.name, doc.mimeType);
    if (category === 'image') {
      return <ImageIcon className="h-4 w-4 shrink-0 text-teal-500" />;
    }
    if (category === 'spreadsheet') {
      return <FileSpreadsheet className="h-4 w-4 shrink-0 text-emerald-500" />;
    }
    if (category === 'presentation') {
      return <Presentation className="h-4 w-4 shrink-0 text-orange-500" />;
    }
    if (category === 'word') {
      return <FileText className="h-4 w-4 shrink-0 text-blue-500" />;
    }
    if (category === 'text') {
      return <FileCode2 className="h-4 w-4 shrink-0 text-violet-500" />;
    }
    return <FileText className="h-4 w-4 shrink-0 text-indigo-500" />;
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <FileSearch className="h-4 w-4" />
            <span>Saved locally in IndexedDB</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Document Study Hub &amp; AI Analyst
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Upload PDF, Word, Excel, PowerPoint, TXT, Markdown, HTML, CSV, or images to preview side-by-side, generate summaries, flashcards, and quizzes, and ask grounded questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('notes')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-500" />
            <span>Notes Library</span>
          </button>
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 whitespace-nowrap">
            {isUploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            <span>{isUploading ? 'Saving…' : 'Upload Document'}</span>
            <input
              type="file"
              accept={DOCUMENT_ACCEPT_ATTR}
              multiple
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Honest AI / Offline Status Banner */}
      {(!isOnline || (aiServerStatus.checked && !aiServerStatus.available)) && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <span className="font-semibold">
              {!isOnline ? 'Offline Mode Active:' : 'Local Document Mode:'}
            </span>{' '}
            Your uploaded documents still save and preview locally in IndexedDB.{' '}
            {!isOnline
              ? 'Switch back to Online mode to run AI summaries, flashcards, quizzes, and Q&A.'
              : 'Configure GEMINI_API_KEY on the backend server to enable AI summaries, flashcard generation, quizzes, and grounded Q&A.'}
          </div>
        </div>
      )}

      {/* One-click import of PDFs already attached inside Notes Library */}
      {unlinkedNoteBlobs.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#141418]">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <FolderOpen className="h-4 w-4 text-teal-500" />
            <span>Open from Notes Library Attachments</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {unlinkedNoteBlobs.slice(0, 6).map((blob) => (
              <button
                key={blob.id}
                type="button"
                onClick={() => handleImportNoteBlob(blob)}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-indigo-400 hover:bg-indigo-500/10 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-200 dark:hover:border-indigo-500/50"
              >
                <DocIcon name={blob.fileName} mimeType={blob.mimeType} />
                <span className="max-w-[180px] truncate">{blob.fileName}</span>
                <span className="text-[10px] text-zinc-500 font-mono-tabular">
                  {formatStorageBytes(blob.sizeBytes)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {docs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#141418]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <FileSearch className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-zinc-900 dark:text-white">
            No Study Documents Uploaded Yet
          </h3>
          <p className="mx-auto mt-1 max-w-lg text-sm text-zinc-600 dark:text-zinc-400">
            Upload PDF, Word, Excel, PowerPoint, TXT, Markdown, HTML, CSV, or images (up to 12 MB). Everything persists across browser refreshes in IndexedDB.
          </p>
          <label className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500">
            <Upload className="h-4 w-4" />
            <span>Select Document</span>
            <input
              type="file"
              accept={DOCUMENT_ACCEPT_ATTR}
              multiple
              onChange={(e) => void handleFileUpload(e)}
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Document List Sidebar */}
          <div className="space-y-3 xl:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Saved Documents ({docs.length})
            </h3>
            <div className="space-y-2">
              {docs.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/10 shadow-xs dark:bg-indigo-600/20'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#141418] dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="mt-0.5">
                          <DocIcon name={doc.name} mimeType={doc.mimeType} />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {doc.name}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {getFormatBadgeLabel(doc.name, doc.mimeType)} · {doc.subject} · {formatStorageBytes(doc.size)}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-500">
                            <span>{doc.uploadedAt}</span>
                            {doc.flashcardsCount > 0 && (
                              <span className="font-medium text-orange-600 dark:text-orange-400">
                                {doc.flashcardsCount} cards
                              </span>
                            )}
                            {doc.quizCount > 0 && (
                              <span className="font-medium text-teal-600 dark:text-teal-400">
                                {doc.quizCount} Qs
                              </span>
                            )}
                            {doc.qaHistory.length > 0 && (
                              <span className="font-medium text-indigo-600 dark:text-indigo-400">
                                {doc.qaHistory.length} Q&amp;A
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteDoc(doc);
                        }}
                        className="rounded p-1 text-zinc-400 transition-colors hover:bg-rose-500/10 hover:text-rose-500"
                        aria-label={`Remove ${doc.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active Document Study Workspace */}
          {activeDoc && (
            <div className="space-y-4 xl:col-span-9">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141418]">
                {/* Header & Handoff Actions */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                  <div className="min-w-0">
                    <h2 className="flex items-center gap-2 font-display text-lg font-bold text-zinc-900 dark:text-white">
                      <DocIcon name={activeDoc.name} mimeType={activeDoc.mimeType} />
                      <span className="truncate">{activeDoc.name}</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-zinc-500 font-mono-tabular">
                      {getFormatBadgeLabel(activeDoc.name, activeDoc.mimeType)} · {activeDoc.uploadedAt} · {formatStorageBytes(activeDoc.size)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPreview((p) => !p)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      {showPreview ? (
                        <EyeOff className="h-3.5 w-3.5 text-zinc-500" />
                      ) : (
                        <Eye className="h-3.5 w-3.5 text-indigo-500" />
                      )}
                      <span>{showPreview ? 'Hide Preview' : 'Show Preview'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConvertToNotes(activeDoc)}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                    >
                      <Download className="h-3.5 w-3.5 text-teal-500" />
                      <span>Save to Notes</span>
                    </button>
                    {onOpenInAiAssistant && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenInAiAssistant({
                            blobId: activeDoc.blobId,
                            subject: activeDoc.subject,
                            chapter: activeDoc.name.replace(/\.[^.]+$/, ''),
                          })
                        }
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>AI Assistant</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Target Subject, Deck & Item Count Controls */}
                <div className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-[#0E0E12] sm:grid-cols-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Target Subject
                    </span>
                    <select
                      value={activeDoc.subject}
                      onChange={(e) =>
                        updateDoc(activeDoc.id, (prev) => ({
                          ...prev,
                          subject: e.target.value,
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {availableSubjects.map((subj) => (
                        <option key={subj} value={subj}>
                          {subj}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Flashcard Destination
                    </span>
                    <select
                      value={targetDeckId}
                      onChange={(e) => setTargetDeckId(e.target.value)}
                      className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value="__new__">Create new deck from file</option>
                      {flashcardDecks.map((deck) => (
                        <option key={deck.id} value={deck.id}>
                          {deck.title} ({deck.subject})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Items to Generate
                    </span>
                    <select
                      value={generateCount}
                      onChange={(e) => setGenerateCount(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-zinc-300 bg-white px-2.5 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      <option value={4}>4 cards / questions</option>
                      <option value={6}>6 cards / questions</option>
                      <option value={8}>8 cards / questions</option>
                    </select>
                  </label>
                </div>

                {/* Action Cards */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => void handleSummarizeDocument(activeDoc)}
                    className="flex flex-col items-center justify-center rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3 text-center transition-colors hover:bg-indigo-500/20 disabled:opacity-50 dark:bg-indigo-600/15"
                  >
                    {analyzingMode === 'summary' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Sparkles className="mb-1.5 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    )}
                    <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                      {analyzingMode === 'summary'
                        ? 'Summarizing…'
                        : 'Summarize & Takeaways'}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Exam-focused key concepts
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => void handleGenerateFlashcards(activeDoc)}
                    className="flex flex-col items-center justify-center rounded-xl border border-orange-500/35 bg-orange-500/10 p-3 text-center transition-colors hover:bg-orange-500/20 disabled:opacity-50 dark:bg-orange-600/15"
                  >
                    {analyzingMode === 'flashcards' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-orange-600 dark:text-orange-400" />
                    ) : (
                      <Layers className="mb-1.5 h-5 w-5 text-orange-600 dark:text-orange-400" />
                    )}
                    <span className="text-xs font-semibold text-orange-900 dark:text-orange-200">
                      {analyzingMode === 'flashcards'
                        ? 'Generating…'
                        : `Generate ${generateCount} Flashcards`}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Saved to {activeDoc.subject} ({activeDoc.flashcardsCount})
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => void handleGenerateQuiz(activeDoc)}
                    className="flex flex-col items-center justify-center rounded-xl border border-teal-500/35 bg-teal-500/10 p-3 text-center transition-colors hover:bg-teal-500/20 disabled:opacity-50 dark:bg-teal-600/15"
                  >
                    {analyzingMode === 'quiz' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
                    ) : (
                      <Brain className="mb-1.5 h-5 w-5 text-teal-600 dark:text-teal-400" />
                    )}
                    <span className="text-xs font-semibold text-teal-900 dark:text-teal-200">
                      {analyzingMode === 'quiz'
                        ? 'Generating…'
                        : `Generate ${generateCount} Quiz Qs`}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Added to Quiz Studio ({activeDoc.quizCount})
                    </span>
                  </button>
                </div>

                {/* Split-Pane Document Preview + Analysis / Q&A */}
                <div
                  className={`mt-5 grid grid-cols-1 gap-4 ${
                    showPreview ? 'lg:grid-cols-2' : ''
                  }`}
                >
                  {showPreview && (
                    <div className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-[#0E0E12]">
                      <div className="flex items-center justify-between border-b border-zinc-200 px-3.5 py-2 dark:border-zinc-800">
                        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                          Document Preview
                        </span>
                        {previewUrl && (
                          <a
                            href={previewUrl}
                            download={activeDoc.name}
                            className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            Download
                          </a>
                        )}
                      </div>
                      <div className="flex min-h-[340px] max-h-[520px] flex-1 items-center justify-center overflow-auto">
                        {previewLoading ? (
                          <Loader2 className="h-5 w-5 animate-spin text-zinc-400" />
                        ) : previewUrl && isRasterImageDocument(activeDoc.name, activeDoc.mimeType) ? (
                          <img
                            src={previewUrl}
                            alt={activeDoc.name}
                            className="max-h-[500px] w-full object-contain p-2"
                          />
                        ) : previewUrl && isPdfDocument(activeDoc.name, activeDoc.mimeType) ? (
                          <iframe
                            title={`Preview of ${activeDoc.name}`}
                            src={previewUrl}
                            className="h-[500px] w-full border-0 bg-white"
                          />
                        ) : previewText !== null ? (
                          <div className="h-full w-full overflow-auto p-4 text-left">
                            {previewNote && (
                              <div className="mb-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                                {previewNote}
                              </div>
                            )}
                            {!previewText.trim() ? (
                              <p className="py-10 text-center text-xs text-zinc-500">
                                No readable text could be extracted from this file. You can still download the original file above.
                              </p>
                            ) : /\.(md|markdown|pptx|odp|xlsx|xls|ods)$/i.test(activeDoc.name) ? (
                              <MarkdownPreview content={previewText} />
                            ) : (
                              <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                                {previewText}
                              </pre>
                            )}
                          </div>
                        ) : (
                          <p className="p-6 text-center text-xs text-zinc-500">
                            File preview unavailable in browser storage. Try re-uploading this document.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Summary + Per-Document Q&A */}
                  <div className="space-y-4">
                    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                          <span>Summary &amp; Key Takeaways</span>
                        </h4>
                        {activeDoc.isAiAnalyzed && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            AI Grounded
                          </span>
                        )}
                      </div>
                      <div className="max-h-[260px] overflow-y-auto pr-1">
                        <MarkdownPreview content={activeDoc.summary} />
                      </div>
                    </div>

                    {/* Per-Document Grounded Q&A */}
                    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                          Ask This Document
                        </h4>
                        {activeDoc.qaHistory.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDoc(activeDoc.id, (prev) => ({
                                ...prev,
                                qaHistory: [],
                              }))
                            }
                            className="text-[11px] text-zinc-500 hover:text-rose-500"
                          >
                            Clear Q&amp;A
                          </button>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={qaQuestion}
                          onChange={(e) => setQaQuestion(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleAskQa();
                          }}
                          placeholder={`Ask about "${activeDoc.name}"...`}
                          className="min-h-[38px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          disabled={analyzingMode !== null || !qaQuestion.trim()}
                          onClick={() => void handleAskQa()}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
                        >
                          {analyzingMode === 'qa' ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>Ask</span>
                        </button>
                      </div>

                      {activeDoc.qaHistory.length > 0 ? (
                        <div className="max-h-[260px] space-y-2.5 overflow-y-auto pr-1">
                          {activeDoc.qaHistory.map((item) => (
                            <div
                              key={item.id}
                              className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 dark:bg-indigo-600/15"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                                  Q: {item.q}
                                </p>
                                <span className="shrink-0 text-[10px] text-zinc-500 font-mono-tabular">
                                  {item.askedAt}
                                </span>
                              </div>
                              <div className="mt-1.5">
                                <MarkdownPreview content={item.a} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-zinc-500">
                          Answers are saved per document and grounded strictly in this file.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
