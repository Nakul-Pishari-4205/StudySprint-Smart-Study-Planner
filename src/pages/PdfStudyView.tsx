import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Download,
  FileText,
  Info,
  Layers,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  FlashcardInput,
  NavSection,
  QuizQuestionInput,
  StudyNoteInput,
} from '../types/study';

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
  subjects?: string[];
}

interface UploadedPdfItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  base64Data: string;
  uploadedAt: string;
  extractedText: string;
  summary: string;
  flashcardsCount: number;
  quizCount: number;
  isAiAnalyzed?: boolean;
}

export const PdfStudyView: React.FC<PdfStudyViewProps> = ({
  onNavigate,
  onCreateNote,
  onNotify,
  onSaveGeneratedFlashcards,
  onSaveGeneratedQuizQuestions,
  subjects = ['General Study'],
}) => {
  const [pdfs, setPdfs] = useState<UploadedPdfItem[]>([]);
  const [selectedPdfId, setSelectedPdfId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [analyzingMode, setAnalyzingMode] = useState<
    'summary' | 'flashcards' | 'quiz' | 'qa' | null
  >(null);
  const [qaQuestion, setQaQuestion] = useState('');
  const [qaAnswers, setQaAnswers] = useState<Array<{ q: string; a: string }>>([]);
  const [aiServerStatus, setAiServerStatus] = useState<{
    available: boolean;
    checked: boolean;
  }>({ available: false, checked: false });

  // Check server AI status on mount
  useEffect(() => {
    let isMounted = true;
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
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    const validFiles = Array.from(files);
    let processedCount = 0;

    validFiles.forEach((file) => {
      // Validate file type
      const isPdf =
        file.type === 'application/pdf' ||
        file.name.toLowerCase().endsWith('.pdf');
      const isText =
        file.type.startsWith('text/') ||
        file.name.toLowerCase().endsWith('.txt') ||
        file.name.toLowerCase().endsWith('.md');

      if (!isPdf && !isText) {
        onNotify(
          'error',
          `"${file.name}" is not a supported file. Please upload PDF, TXT, or Markdown documents.`
        );
        processedCount += 1;
        if (processedCount === validFiles.length) setIsUploading(false);
        return;
      }

      // Check max size: 12MB
      if (file.size > 12 * 1024 * 1024) {
        onNotify(
          'error',
          `"${file.name}" exceeds the 12MB limit. Please upload a smaller document.`
        );
        processedCount += 1;
        if (processedCount === validFiles.length) setIsUploading(false);
        return;
      }

      const reader = new FileReader();
      reader.onload = (event) => {
        const resultString = event.target?.result as string;
        // DataURL format: "data:application/pdf;base64,JVBERi0xLjc..."
        const rawBase64 = resultString.includes(',')
          ? resultString.split(',').pop() || ''
          : resultString;

        const mimeType = isPdf ? 'application/pdf' : file.type || 'text/plain';

        const newPdf: UploadedPdfItem = {
          id: `pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: file.name,
          size: file.size,
          mimeType,
          base64Data: rawBase64,
          uploadedAt: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          extractedText: `[Document: ${file.name} · ${Math.round(file.size / 1024)} KB]`,
          summary: `Document indexed: "${file.name}". Click "Summarize & Takeaways" to generate a comprehensive AI study summary using Gemini, or ask questions below.`,
          flashcardsCount: 0,
          quizCount: 0,
          isAiAnalyzed: false,
        };

        setPdfs((prev) => [newPdf, ...prev]);
        setSelectedPdfId(newPdf.id);
        processedCount += 1;
        if (processedCount === validFiles.length) setIsUploading(false);
        onNotify(
          'success',
          `Successfully loaded "${file.name}" into your PDF Study Hub!`
        );
      };

      reader.onerror = () => {
        processedCount += 1;
        if (processedCount === validFiles.length) setIsUploading(false);
        onNotify('error', `Failed to read "${file.name}".`);
      };

      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  const activePdf = pdfs.find((p) => p.id === selectedPdfId) ?? pdfs[0] ?? null;

  const handleConvertToNotes = (pdf: UploadedPdfItem) => {
    onCreateNote({
      title: `Study Notes: ${pdf.name}`,
      subject: subjects[0] || 'General Study',
      chapter: pdf.name.replace(/\.[^.]+$/, ''),
      content: `### Document Overview: ${pdf.name}\n\n${pdf.summary}\n\n---\n*Uploaded into StudySprint PDF Study Hub on ${pdf.uploadedAt}*`,
      important: true,
      folder: 'PDF Materials',
    });
    onNotify(
      'success',
      `Saved document notes from "${pdf.name}" to your Notes Library!`
    );
  };

  // 1. Real AI Document Summarization
  const handleSummarizeDocument = async (pdf: UploadedPdfItem) => {
    if (analyzingMode) return;
    setAnalyzingMode('summary');

    try {
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: pdf.name,
          mimeType: pdf.mimeType,
          base64Data: pdf.base64Data,
          mode: 'summary',
        }),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            `Server returned status ${resp.status}. Ensure GEMINI_API_KEY is configured.`
        );
      }

      const data = (await resp.json()) as { text: string };
      setPdfs((prev) =>
        prev.map((p) =>
          p.id === pdf.id
            ? { ...p, summary: data.text, isAiAnalyzed: true }
            : p
        )
      );
      onNotify('success', `Generated AI study summary for "${pdf.name}"!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Analysis failed.';
      onNotify('error', msg);
    } finally {
      setAnalyzingMode(null);
    }
  };

  // 2. Real AI Flashcard Generation from Document
  const handleGenerateFlashcards = async (pdf: UploadedPdfItem) => {
    if (analyzingMode) return;
    setAnalyzingMode('flashcards');

    try {
      const targetSubject = subjects[0] || 'General Study';
      const targetChapter = pdf.name.replace(/\.[^.]+$/, '');

      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: pdf.name,
          mimeType: pdf.mimeType,
          base64Data: pdf.base64Data,
          mode: 'flashcards',
          subject: targetSubject,
          chapter: targetChapter,
          count: 5,
        }),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            `Server returned status ${resp.status}. Ensure GEMINI_API_KEY is configured.`
        );
      }

      const data = (await resp.json()) as {
        cards?: Array<{
          front: string;
          back: string;
          hint?: string;
          subject?: string;
          chapter?: string;
        }>;
      };

      const generatedCards = Array.isArray(data.cards) ? data.cards : [];

      if (generatedCards.length === 0) {
        throw new Error(
          'No flashcards could be extracted from this document. Try a different section or file.'
        );
      }

      if (onSaveGeneratedFlashcards) {
        await onSaveGeneratedFlashcards({
          newDeckTitle: `PDF: ${targetChapter}`,
          subject: targetSubject,
          chapter: targetChapter,
          cards: generatedCards.map((c) => ({
            front: c.front,
            back: c.back,
            hint: c.hint,
            subject: c.subject || targetSubject,
            chapter: c.chapter || targetChapter,
          })),
        });
      }

      setPdfs((prev) =>
        prev.map((p) =>
          p.id === pdf.id
            ? {
                ...p,
                flashcardsCount: p.flashcardsCount + generatedCards.length,
                isAiAnalyzed: true,
              }
            : p
        )
      );

      onNotify(
        'success',
        `Generated and saved ${generatedCards.length} flashcards to your Spaced Repetition queue!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      onNotify('error', msg);
    } finally {
      setAnalyzingMode(null);
    }
  };

  // 3. Real AI Practice Quiz Generation from Document
  const handleGenerateQuiz = async (pdf: UploadedPdfItem) => {
    if (analyzingMode) return;
    setAnalyzingMode('quiz');

    try {
      const targetSubject = subjects[0] || 'General Study';
      const targetTopic = pdf.name.replace(/\.[^.]+$/, '');

      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: pdf.name,
          mimeType: pdf.mimeType,
          base64Data: pdf.base64Data,
          mode: 'quiz',
          subject: targetSubject,
          chapter: targetTopic,
          count: 5,
        }),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            `Server returned status ${resp.status}. Ensure GEMINI_API_KEY is configured.`
        );
      }

      const data = (await resp.json()) as {
        questions?: QuizQuestionInput[];
      };

      const generatedQuestions = Array.isArray(data.questions)
        ? data.questions
        : [];

      if (generatedQuestions.length === 0) {
        throw new Error(
          'No quiz questions could be extracted from this document.'
        );
      }

      if (onSaveGeneratedQuizQuestions) {
        onSaveGeneratedQuizQuestions(generatedQuestions);
      }

      setPdfs((prev) =>
        prev.map((p) =>
          p.id === pdf.id
            ? {
                ...p,
                quizCount: p.quizCount + generatedQuestions.length,
                isAiAnalyzed: true,
              }
            : p
        )
      );

      onNotify(
        'success',
        `Generated and added ${generatedQuestions.length} practice questions to Quiz Studio!`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Generation failed.';
      onNotify('error', msg);
    } finally {
      setAnalyzingMode(null);
    }
  };

  // 4. Real AI Document Q&A
  const handleAskQa = async () => {
    if (!qaQuestion.trim() || !activePdf || analyzingMode) return;
    const q = qaQuestion.trim();
    setQaQuestion('');
    setAnalyzingMode('qa');

    try {
      const resp = await fetch('/api/ai/analyze-document', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: activePdf.name,
          mimeType: activePdf.mimeType,
          base64Data: activePdf.base64Data,
          mode: 'qa',
          question: q,
        }),
      });

      if (!resp.ok) {
        const errData = (await resp.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(
          errData.error ||
            `Server returned status ${resp.status}. Ensure GEMINI_API_KEY is configured.`
        );
      }

      const data = (await resp.json()) as { text: string };
      setQaAnswers((prev) => [{ q, a: data.text }, ...prev]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Question failed.';
      setQaAnswers((prev) => [
        {
          q,
          a: `Error answering question: ${msg}`,
        },
        ...prev,
      ]);
      onNotify('error', msg);
    } finally {
      setAnalyzingMode(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            PDF Study Hub &amp; Document AI
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Upload course guides, lecture slides, or textbooks to extract structured summaries, generate flashcards, and query documents using multimodal Gemini AI.
          </p>
        </div>

        <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap">
          <Upload className="h-4 w-4" />
          <span>Upload Document</span>
          <input
            type="file"
            accept="application/pdf,.pdf,.txt,.md"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>

      {/* AI Connection Status Banner */}
      {aiServerStatus.checked && !aiServerStatus.available && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div>
            <span className="font-semibold">Local / Offline Document Mode:</span>{' '}
            Server-side <code className="font-mono text-[11px] bg-amber-500/20 px-1 py-0.5 rounded">GEMINI_API_KEY</code> is not currently set in your backend environment. You can still upload, view, and save PDF study notes locally. To enable AI summaries, auto-generated flashcards, and Q&amp;A, set your API key in environment variables.
          </div>
        </div>
      )}

      {pdfs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#141418]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <FileText className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-zinc-900 dark:text-white">
            No PDF Documents Uploaded Yet
          </h3>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400 max-w-md mx-auto">
            Upload your course syllabi, lecture notes, textbooks, or revision guides (PDF, TXT, or Markdown) to begin AI-powered study analysis.
          </p>
          <label className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500">
            <Upload className="h-4 w-4" />
            <span>Select PDF File</span>
            <input
              type="file"
              accept="application/pdf,.pdf,.txt,.md"
              multiple
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Document list sidebar */}
          <div className="space-y-3 lg:col-span-1">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Uploaded Documents ({pdfs.length})
            </h3>
            <div className="space-y-2">
              {pdfs.map((pdf) => {
                const isSelected = activePdf?.id === pdf.id;
                return (
                  <div
                    key={pdf.id}
                    onClick={() => setSelectedPdfId(pdf.id)}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/10 shadow-xs dark:bg-indigo-600/20'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#141418] dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="h-5 w-5 shrink-0 text-indigo-500" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {pdf.name}
                          </p>
                          <p className="text-[11px] text-zinc-500 font-mono-tabular">
                            {Math.round(pdf.size / 1024)} KB · {pdf.uploadedAt}
                          </p>
                          {(pdf.flashcardsCount > 0 || pdf.quizCount > 0) && (
                            <div className="mt-1 flex items-center gap-2 text-[10px] text-zinc-500">
                              {pdf.flashcardsCount > 0 && (
                                <span className="text-orange-600 dark:text-orange-400 font-medium">
                                  {pdf.flashcardsCount} cards
                                </span>
                              )}
                              {pdf.quizCount > 0 && (
                                <span className="text-teal-600 dark:text-teal-400 font-medium">
                                  {pdf.quizCount} quiz Qs
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPdfs((prev) => prev.filter((p) => p.id !== pdf.id));
                          if (selectedPdfId === pdf.id) {
                            setSelectedPdfId(null);
                          }
                          onNotify('info', `Removed "${pdf.name}".`);
                        }}
                        className="rounded p-1 text-zinc-400 hover:text-rose-500"
                        aria-label="Delete PDF"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Active PDF Study Panel */}
          {activePdf && (
            <div className="space-y-4 lg:col-span-2">
              <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#141418]">
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800">
                  <div>
                    <h2 className="font-display text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                      <FileText className="h-5 w-5 text-indigo-500" />
                      <span>{activePdf.name}</span>
                    </h2>
                    <p className="text-xs text-zinc-500 font-mono-tabular">
                      Uploaded on {activePdf.uploadedAt} · {Math.round(activePdf.size / 1024)} KB · {activePdf.mimeType}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleConvertToNotes(activePdf)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                      title="Save summary to Study Notes library"
                    >
                      <Download className="h-3.5 w-3.5 text-teal-500" />
                      <span>Save to Notes</span>
                    </button>
                  </div>
                </div>

                {/* PDF Study Options / Actions */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => handleSummarizeDocument(activePdf)}
                    className="flex flex-col items-center justify-center rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-3 text-center transition-colors hover:bg-indigo-500/20 disabled:opacity-50 dark:bg-indigo-600/15"
                  >
                    {analyzingMode === 'summary' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-indigo-600 dark:text-indigo-400" />
                    ) : (
                      <Sparkles className="mb-1.5 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                    )}
                    <span className="text-xs font-semibold text-indigo-900 dark:text-indigo-200">
                      {analyzingMode === 'summary' ? 'Summarizing…' : 'Summarize & Takeaways'}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Exam-focused core concepts
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => handleGenerateFlashcards(activePdf)}
                    className="flex flex-col items-center justify-center rounded-xl border border-orange-500/35 bg-orange-500/10 p-3 text-center transition-colors hover:bg-orange-500/20 disabled:opacity-50 dark:bg-orange-600/15"
                  >
                    {analyzingMode === 'flashcards' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-orange-600 dark:text-orange-400" />
                    ) : (
                      <Layers className="mb-1.5 h-5 w-5 text-orange-600 dark:text-orange-400" />
                    )}
                    <span className="text-xs font-semibold text-orange-900 dark:text-orange-200">
                      {analyzingMode === 'flashcards' ? 'Generating…' : 'Create Flashcards'}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Active recall SM-2 deck ({activePdf.flashcardsCount})
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={analyzingMode !== null}
                    onClick={() => handleGenerateQuiz(activePdf)}
                    className="flex flex-col items-center justify-center rounded-xl border border-teal-500/35 bg-teal-500/10 p-3 text-center transition-colors hover:bg-teal-500/20 disabled:opacity-50 dark:bg-teal-600/15"
                  >
                    {analyzingMode === 'quiz' ? (
                      <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-teal-600 dark:text-teal-400" />
                    ) : (
                      <Brain className="mb-1.5 h-5 w-5 text-teal-600 dark:text-teal-400" />
                    )}
                    <span className="text-xs font-semibold text-teal-900 dark:text-teal-200">
                      {analyzingMode === 'quiz' ? 'Generating…' : 'Create Practice Quiz'}
                    </span>
                    <span className="text-[10px] text-zinc-500">
                      Quiz Studio questions ({activePdf.quizCount})
                    </span>
                  </button>
                </div>

                {/* Summary / Takeaways */}
                <div className="mt-5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <div className="flex items-center justify-between">
                    <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                      Document Analysis &amp; Key Takeaways
                    </h4>
                    {activePdf.isAiAnalyzed && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        AI Verified
                      </span>
                    )}
                  </div>
                  <div className="mt-2 text-xs leading-relaxed text-zinc-700 whitespace-pre-wrap dark:text-zinc-300 font-sans">
                    {activePdf.summary}
                  </div>
                </div>

                {/* Q&A Assistant for PDF */}
                <div className="mt-5 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                    Ask Document Questions
                  </h4>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={qaQuestion}
                      onChange={(e) => setQaQuestion(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAskQa();
                      }}
                      placeholder={`Ask anything about "${activePdf.name}" (e.g. key formulas, definitions, main thesis)...`}
                      className="min-h-[40px] flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <button
                      type="button"
                      disabled={analyzingMode !== null || !qaQuestion.trim()}
                      onClick={handleAskQa}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      {analyzingMode === 'qa' ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>Ask AI</span>
                    </button>
                  </div>

                  {qaAnswers.length > 0 && (
                    <div className="space-y-2.5 pt-2">
                      {qaAnswers.map((item, idx) => (
                        <div
                          key={idx}
                          className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs dark:bg-indigo-600/15"
                        >
                          <p className="font-semibold text-indigo-900 dark:text-indigo-200">
                            Q: {item.q}
                          </p>
                          <p className="mt-1.5 text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                            {item.a}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
