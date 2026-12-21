import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  List,
  NotebookPen,
  Save,
  Trash2,
} from 'lucide-react';
import { StudyNoteInput } from '../types/study';
import { formatReadableDate, getLocalDateString } from '../utils/dateUtils';

interface QuickNotesScratchpadProps {
  availableSubjects: string[];
  onSaveToNotes?: (input: StudyNoteInput) => void;
  onOpenNotes: () => void;
}

interface ScratchpadDraft {
  title: string;
  subject: string;
  content: string;
  updatedAt: string | null;
}

const SCRATCHPAD_STORAGE_KEY = 'studysprint_quick_scratchpad_v1';

function readDraft(fallbackSubject: string): ScratchpadDraft {
  try {
    const raw = window.localStorage.getItem(SCRATCHPAD_STORAGE_KEY);
    if (!raw) {
      return {
        title: '',
        subject: fallbackSubject,
        content: '',
        updatedAt: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<ScratchpadDraft>;
    return {
      title: typeof parsed.title === 'string' ? parsed.title : '',
      subject:
        typeof parsed.subject === 'string' && parsed.subject.trim()
          ? parsed.subject
          : fallbackSubject,
      content: typeof parsed.content === 'string' ? parsed.content : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return {
      title: '',
      subject: fallbackSubject,
      content: '',
      updatedAt: null,
    };
  }
}

export const QuickNotesScratchpad: React.FC<QuickNotesScratchpadProps> = ({
  availableSubjects,
  onSaveToNotes,
  onOpenNotes,
}) => {
  const defaultSubject = availableSubjects[0] || 'General Study';
  const [draft, setDraft] = useState<ScratchpadDraft>(() =>
    readDraft(defaultSubject)
  );
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const subjectOptions = Array.from(
    new Set([
      ...(availableSubjects.length > 0 ? availableSubjects : ['General Study']),
      ...(draft.subject ? [draft.subject] : []),
    ])
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SCRATCHPAD_STORAGE_KEY,
        JSON.stringify(draft)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [draft]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  const updateField = (patch: Partial<ScratchpadDraft>) => {
    setSavedNotice(false);
    setConfirmClear(false);
    setDraft((prev) => ({
      ...prev,
      ...patch,
      updatedAt: new Date().toISOString(),
    }));
  };

  const insertSnippet = (snippet: string) => {
    updateField({
      content: draft.content
        ? draft.content.endsWith('\n')
          ? `${draft.content}${snippet}`
          : `${draft.content}\n${snippet}`
        : snippet,
    });
  };

  const handleInsertBullet = () => {
    insertSnippet('- ');
  };

  const handleInsertTimestamp = () => {
    const time = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    insertSnippet(`[${time}] `);
  };

  const handleCopy = async () => {
    if (!draft.content.trim()) return;
    try {
      await navigator.clipboard.writeText(draft.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const handleClear = () => {
    if (!draft.content.trim() && !draft.title.trim()) return;
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setDraft({
      title: '',
      subject: draft.subject || defaultSubject,
      content: '',
      updatedAt: null,
    });
    setConfirmClear(false);
  };

  const handleSaveToNotes = () => {
    if (!onSaveToNotes || !draft.content.trim()) return;
    const todayLabel = formatReadableDate(getLocalDateString());
    const resolvedTitle =
      draft.title.trim() || `Lecture Scratchpad · ${todayLabel}`;
    onSaveToNotes({
      title: resolvedTitle,
      subject: draft.subject || defaultSubject,
      chapter: '',
      folder: 'Lecture Notes',
      content: draft.content.trim(),
      important: false,
    });
    setDraft({
      title: '',
      subject: draft.subject || defaultSubject,
      content: '',
      updatedAt: null,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  const wordCount = draft.content.trim()
    ? draft.content.trim().split(/\s+/).length
    : 0;

  return (
    <section
      id="quick-notes-scratchpad"
      aria-labelledby="quick-scratchpad-heading"
      data-box-detail="quick-notes-scratchpad"
      className="ss-glow-box flex h-full flex-col rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header */}
      <div className="mb-3.5 flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <NotebookPen
              className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <h2
              id="quick-scratchpad-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Quick-Notes Scratchpad
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Autosaved locally for immediate lecture thoughts &amp; key takeaways
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNotes}
          className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 whitespace-nowrap"
        >
          <span>Notes Library</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Title & Subject Row */}
      <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="scratchpad-title" className="sr-only">
            Quick note title
          </label>
          <input
            id="scratchpad-title"
            type="text"
            value={draft.title}
            onChange={(e) => updateField({ title: e.target.value })}
            maxLength={100}
            placeholder="Lecture title (optional, e.g. Ch. 5 Key Formulas)"
            className="h-9 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>
        <div>
          <label htmlFor="scratchpad-subject" className="sr-only">
            Subject
          </label>
          <select
            id="scratchpad-subject"
            value={draft.subject}
            onChange={(e) => updateField({ subject: e.target.value })}
            className="h-9 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-200"
          >
            {subjectOptions.map((subj) => (
              <option key={subj} value={subj}>
                {subj}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Formatting Toolbar */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleInsertBullet}
            title="Insert bullet point"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <List className="h-3 w-3" aria-hidden="true" />
            <span>Bullet</span>
          </button>
          <button
            type="button"
            onClick={handleInsertTimestamp}
            title="Insert current time"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            <span>Time</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!draft.content.trim()}
            title="Copy scratchpad text"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-45 dark:border-zinc-700/80 dark:bg-[#0E0E12] dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-500" aria-hidden="true" />
                <span className="text-emerald-600 dark:text-emerald-400">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>

        <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
              <Check className="h-3 w-3" aria-hidden="true" />
              Saved to Notes
            </span>
          ) : (
            `${wordCount} ${wordCount === 1 ? 'word' : 'words'}${
              draft.updatedAt ? ' · Autosaved' : ''
            }`
          )}
        </span>
      </div>

      {/* Main Scratchpad Area */}
      <div className="flex-1">
        <label htmlFor="scratchpad-content" className="sr-only">
          Quick lecture thoughts
        </label>
        <textarea
          id="scratchpad-content"
          value={draft.content}
          onChange={(e) => updateField({ content: e.target.value })}
          rows={5}
          maxLength={4000}
          placeholder="Jot down lecture highlights, definitions, questions for office hours, or formulas to review later..."
          className="h-full min-h-[128px] w-full resize-y rounded-lg border border-zinc-300 bg-zinc-50/70 px-3 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-500"
        />
      </div>

      {/* Footer Actions */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={handleClear}
          disabled={!draft.content.trim() && !draft.title.trim()}
          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
            confirmClear
              ? 'border border-red-500/40 bg-red-500/12 text-red-700 hover:bg-red-500/20 dark:text-red-300'
              : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{confirmClear ? 'Click again to clear' : 'Clear'}</span>
        </button>

        {onSaveToNotes && (
          <button
            type="button"
            onClick={handleSaveToNotes}
            disabled={!draft.content.trim()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Save to Notes</span>
          </button>
        )}
      </div>
    </section>
  );
};
