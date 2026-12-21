import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bold,
  Brain,
  CalendarPlus,
  CheckSquare,
  Code,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  Globe,
  Heading2,
  Image as ImageIcon,
  Italic,
  Layers,
  List,
  Paperclip,
  Pin,
  Plus,
  Quote,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  NavSection,
  StoredStudyBlobMeta,
  StudyNote,
  StudyNoteInput,
  SubjectPreferencesMap,
  SyllabusChapter,
} from '../types/study';
import {
  formatStorageBytes,
  getStudyBlob,
  listStudyBlobMetas,
} from '../utils/indexedDb';
import { formatReadableDate } from '../utils/dateUtils';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { MarkdownPreview } from '../components/MarkdownPreview';
import { SubjectBadge } from '../components/SubjectBadge';

interface NotesViewProps {
  notes: StudyNote[];
  chapters: SyllabusChapter[];
  availableSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  storageEngine: 'indexeddb' | 'localstorage';
  initialSelectedNoteId?: string | null;
  onClearInitialSelectedNote?: () => void;
  onCreateNote: (input: StudyNoteInput) => StudyNote;
  onUpdateNote: (id: string, updates: Partial<StudyNote>) => void;
  onDeleteNote: (id: string) => void;
  onUploadAttachment: (noteId: string, subject: string, file: File) => Promise<void>;
  onDeleteAttachment: (noteId: string, blobId: string) => Promise<void>;
  onConvertNoteToFlashcard: (note: StudyNote) => void;
  onConvertNoteToQuiz: (note: StudyNote) => void;
  onAnalyzeAttachment?: (params: {
    noteId: string;
    blobId: string;
    subject: string;
    chapter: string;
  }) => void;
  onOpenNoteStudyKit?: (note: StudyNote) => void;
  onScheduleNoteReview?: (note: StudyNote) => void;
  onNavigate: (section: NavSection) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

const ACCEPTED_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB per file

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  chapters,
  availableSubjects,
  subjectPreferences,
  storageEngine,
  initialSelectedNoteId,
  onClearInitialSelectedNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onUploadAttachment,
  onDeleteAttachment,
  onConvertNoteToFlashcard,
  onConvertNoteToQuiz,
  onAnalyzeAttachment,
  onOpenNoteStudyKit,
  onScheduleNoteReview,
  onNavigate,
  onNotify,
}) => {
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    initialSelectedNoteId ?? notes[0]?.id ?? null
  );
  const [mobileShowEditor, setMobileShowEditor] = useState<boolean>(
    Boolean(initialSelectedNoteId)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [folderFilter, setFolderFilter] = useState('All');
  const [importantOnly, setImportantOnly] = useState(false);

  const [editorMode, setEditorMode] = useState<'edit' | 'preview' | 'split'>('edit');
  const [noteToDelete, setNoteToDelete] = useState<StudyNote | null>(null);
  const [blobMetas, setBlobMetas] = useState<StoredStudyBlobMeta[]>([]);
  const [previewBlob, setPreviewBlob] = useState<{
    meta: StoredStudyBlobMeta;
    url: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialSelectedNoteId) {
      setSelectedNoteId(initialSelectedNoteId);
      setMobileShowEditor(true);
      onClearInitialSelectedNote?.();
    }
  }, [initialSelectedNoteId, onClearInitialSelectedNote]);

  // Revoke any active object URL when preview changes or component unmounts
  useEffect(() => {
    return () => {
      if (previewBlob?.url) {
        URL.revokeObjectURL(previewBlob.url);
      }
    };
  }, [previewBlob]);

  const activeNote = useMemo(() => {
    if (!selectedNoteId) return null;
    return notes.find((n) => n.id === selectedNoteId) ?? null;
  }, [notes, selectedNoteId]);

  // Load attachment metadata for active note
  useEffect(() => {
    let cancelled = false;
    setPreviewBlob((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (!activeNote || storageEngine !== 'indexeddb') {
      setBlobMetas([]);
      return;
    }
    void listStudyBlobMetas(activeNote.id)
      .then((list) => {
        if (!cancelled) setBlobMetas(list);
      })
      .catch(() => {
        if (!cancelled) setBlobMetas([]);
      });
    return () => {
      cancelled = true;
    };
  }, [activeNote?.id, activeNote?.attachmentIds.length, storageEngine]);

  const folders = useMemo(() => {
    const set = new Set<string>(['All Notes']);
    for (const n of notes) {
      if (n.folder.trim()) set.add(n.folder.trim());
    }
    return Array.from(set);
  }, [notes]);

  const subjectOptions = useMemo(() => {
    const set = new Set(availableSubjects);
    for (const n of notes) {
      if (n.subject.trim()) set.add(n.subject.trim());
    }
    return Array.from(set);
  }, [availableSubjects, notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (subjectFilter !== 'All' && n.subject !== subjectFilter) return false;
        if (folderFilter !== 'All' && n.folder !== folderFilter) return false;
        if (importantOnly && !n.important) return false;
        if (q) {
          const hay = `${n.title} ${n.subject} ${n.chapter} ${n.folder} ${n.content}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.important !== b.important) return a.important ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, searchQuery, subjectFilter, folderFilter, importantOnly]);

  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) =>
        (b.lastAccessedAt ?? b.updatedAt).localeCompare(
          a.lastAccessedAt ?? a.updatedAt
        )
      )
      .slice(0, 3);
  }, [notes]);

  const handleSelectNote = (note: StudyNote) => {
    setSelectedNoteId(note.id);
    setMobileShowEditor(true);
    onUpdateNote(note.id, { lastAccessedAt: new Date().toISOString() });
  };

  const handleCreateNewNote = () => {
    const created = onCreateNote({
      title: 'Untitled Study Note',
      subject: subjectFilter !== 'All' ? subjectFilter : availableSubjects[0] ?? 'General',
      chapter: 'General',
      folder: folderFilter !== 'All' ? folderFilter : 'All Notes',
      content: '## Key Ideas\n\n- \n',
      important: false,
    });
    setSelectedNoteId(created.id);
    setMobileShowEditor(true);
    setEditorMode('edit');
  };

  const insertFormatting = (before: string, after = '', placeholder = 'text') => {
    if (!activeNote || !textareaRef.current) return;
    const el = textareaRef.current;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = activeNote.content.slice(start, end) || placeholder;
    const nextContent =
      activeNote.content.slice(0, start) +
      before +
      selected +
      after +
      activeNote.content.slice(end);
    onUpdateNote(activeNote.id, { content: nextContent });
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(
        start + before.length,
        start + before.length + selected.length
      );
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file || !activeNote) return;

    if (storageEngine !== 'indexeddb') {
      onNotify(
        'error',
        'PDF and image attachments require IndexedDB storage (unavailable in this browser mode).'
      );
      return;
    }
    if (!ACCEPTED_TYPES.has(file.type)) {
      onNotify(
        'error',
        'Unsupported file type. Upload a PDF or PNG, JPG, WEBP, or GIF image.'
      );
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      onNotify(
        'error',
        'File exceeds the 15 MB per-attachment limit. Please compress or split it.'
      );
      return;
    }

    setUploading(true);
    try {
      await onUploadAttachment(activeNote.id, activeNote.subject, file);
      const updated = await listStudyBlobMetas(activeNote.id);
      setBlobMetas(updated);
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewAttachment = async (meta: StoredStudyBlobMeta) => {
    try {
      const record = await getStudyBlob(meta.id);
      if (!record) {
        onNotify('error', 'Attachment file could not be found in local storage.');
        return;
      }
      const nextUrl = URL.createObjectURL(record.blob);
      setPreviewBlob((prev) => {
        if (prev?.url) URL.revokeObjectURL(prev.url);
        return { meta, url: nextUrl };
      });
    } catch {
      onNotify('error', 'Could not open this attachment preview.');
    }
  };

  const handleDownloadAttachment = async (meta: StoredStudyBlobMeta) => {
    try {
      const record = await getStudyBlob(meta.id);
      if (!record) return;
      const url = URL.createObjectURL(record.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = meta.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      onNotify('error', 'Failed to download attachment.');
    }
  };

  const matchingChapters = useMemo(() => {
    if (!activeNote) return [];
    return chapters.filter(
      (c) => c.subjectName.toLowerCase() === activeNote.subject.toLowerCase()
    );
  }, [chapters, activeNote]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-teal-700 dark:text-teal-400">
            <FileText className="h-3.5 w-3.5" />
            <span>Offline Markdown &amp; Resource Vault</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-3xl">
            Notes &amp; PDFs
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Write structured Markdown notes, attach PDFs or images locally in
            IndexedDB, and convert key notes into flashcards or quiz questions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('resources')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <Globe className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span>Online Research</span>
          </button>
          <button
            type="button"
            onClick={handleCreateNewNote}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-orange-500 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Note</span>
          </button>
        </div>
      </div>

      {/* Recently Accessed Strip */}
      {recentNotes.length > 0 && !mobileShowEditor && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
          <span className="font-semibold text-zinc-500">Recent:</span>
          {recentNotes.map((n, idx) => (
            <React.Fragment key={n.id}>
              {idx > 0 && <span aria-hidden="true">·</span>}
              <button
                type="button"
                onClick={() => handleSelectNote(n)}
                className="font-medium text-zinc-800 hover:text-orange-600 hover:underline dark:text-zinc-200 dark:hover:text-orange-400"
              >
                {n.title}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left List Pane */}
        <aside
          className={`space-y-3 lg:col-span-4 ${
            mobileShowEditor ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-3.5 dark:border-zinc-800/90 dark:bg-[#141418] space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes & content..."
                className="min-h-[38px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-9 pr-3 text-xs text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Filter notes by subject"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
              >
                <option value="All">All Subjects</option>
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter notes by folder"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
                className="min-h-[34px] rounded-lg border border-zinc-300 bg-zinc-50 px-2 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
              >
                <option value="All">All Folders</option>
                {folders.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              aria-pressed={importantOnly}
              onClick={() => setImportantOnly((v) => !v)}
              className={`inline-flex min-h-[32px] w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                importantOnly
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-400'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span>Pinned Only</span>
            </button>
          </div>

          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-0.5">
            {filteredNotes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-6 text-center dark:border-zinc-700 dark:bg-[#141418]">
                <FileText className="mx-auto h-6 w-6 text-zinc-400" />
                <p className="mt-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  No notes found
                </p>
                <button
                  type="button"
                  onClick={handleCreateNewNote}
                  className="mt-3 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                >
                  Create your first note
                </button>
              </div>
            ) : (
              filteredNotes.map((note) => {
                const isSelected = activeNote?.id === note.id;
                return (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => handleSelectNote(note)}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/10 dark:bg-[#191920]'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800/90 dark:bg-[#141418] dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {note.title || 'Untitled Note'}
                      </p>
                      {note.important && (
                        <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-500" />
                      )}
                    </div>
                    <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {note.subject} · {note.chapter}
                      {note.attachmentIds.length > 0
                        ? ` · ${note.attachmentIds.length} file${
                            note.attachmentIds.length === 1 ? '' : 's'
                          }`
                        : ''}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-600 dark:text-zinc-400">
                      {note.content.replace(/[#>*`_-]/g, '').trim() ||
                        'Empty note'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Editor & Attachments Workspace */}
        <section
          className={`lg:col-span-8 ${
            !mobileShowEditor && notes.length > 0 ? 'hidden lg:block' : 'block'
          }`}
        >
          {!activeNote ? (
            <div className="ss-glow-box rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-[#141418]">
              <FileText className="mx-auto h-9 w-9 text-zinc-400" />
              <h2 className="mt-3 font-display text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Select or create a study note
              </h2>
              <p className="mx-auto mt-1 max-w-md text-xs text-zinc-600 dark:text-zinc-400">
                All notes and PDF/image attachments are saved privately in your
                browser IndexedDB and stay available offline.
              </p>
              <button
                type="button"
                onClick={handleCreateNewNote}
                className="mt-5 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500"
              >
                <Plus className="h-4 w-4" />
                <span>Create First Note</span>
              </button>
            </div>
          ) : (
            <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800/90 dark:bg-[#141418] space-y-4">
              {/* Top Mobile Back + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileShowEditor(false)}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-700 lg:hidden dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Notes</span>
                  </button>
                  <SubjectBadge
                    subject={activeNote.subject}
                    preferences={subjectPreferences}
                    size="sm"
                  />
                  <span className="hidden text-xs font-mono-tabular text-zinc-500 sm:inline">
                    Updated {formatReadableDate(activeNote.updatedAt.slice(0, 10))}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNote(activeNote.id, {
                        important: !activeNote.important,
                      })
                    }
                    aria-pressed={activeNote.important}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap ${
                      activeNote.important
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">
                      {activeNote.important ? 'Pinned' : 'Pin'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onConvertNoteToFlashcard(activeNote)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300 whitespace-nowrap"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>To Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onConvertNoteToQuiz(activeNote)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300 whitespace-nowrap"
                  >
                    <Brain className="h-3.5 w-3.5" />
                    <span>To Quiz</span>
                  </button>

                  {onOpenNoteStudyKit && (
                    <button
                      type="button"
                      onClick={() => onOpenNoteStudyKit(activeNote)}
                      title="Open this note in AI Assistant for summaries, quizzes, and flashcards"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-orange-500/40 bg-orange-500/10 px-2.5 text-xs font-semibold text-orange-700 hover:bg-orange-500/20 dark:text-orange-300 whitespace-nowrap"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Study Kit</span>
                    </button>
                  )}

                  {onScheduleNoteReview && (
                    <button
                      type="button"
                      onClick={() => onScheduleNoteReview(activeNote)}
                      title="Schedule a 35-minute spaced review block in Study Planner"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="hidden sm:inline">Plan Review</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setNoteToDelete(activeNote)}
                    aria-label="Delete note"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Title & Metadata Fields */}
              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={120}
                  value={activeNote.title}
                  onChange={(e) =>
                    onUpdateNote(activeNote.id, { title: e.target.value })
                  }
                  placeholder="Note title..."
                  className="w-full bg-transparent font-display text-xl font-bold text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-50"
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <select
                    aria-label="Note subject"
                    value={activeNote.subject}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, { subject: e.target.value })
                    }
                    className="min-h-[36px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                  >
                    {subjectOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    list="note-chapters-datalist"
                    maxLength={80}
                    value={activeNote.chapter}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, { chapter: e.target.value })
                    }
                    placeholder="Chapter / Topic"
                    className="min-h-[36px] rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                  />
                  <datalist id="note-chapters-datalist">
                    {matchingChapters.map((ch) => (
                      <option key={ch.id} value={ch.title} />
                    ))}
                  </datalist>

                  <div className="relative">
                    <Folder className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      maxLength={40}
                      value={activeNote.folder}
                      onChange={(e) =>
                        onUpdateNote(activeNote.id, { folder: e.target.value })
                      }
                      placeholder="Folder (e.g. Exam Prep)"
                      className="min-h-[36px] w-full rounded-lg border border-zinc-300 bg-zinc-50 pl-8 pr-2.5 text-xs text-zinc-800 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-200"
                    />
                  </div>
                </div>
              </div>

              {/* Editor Toolbar + Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-y border-zinc-200 py-2 dark:border-zinc-800/80">
                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    title="Heading"
                    onClick={() => insertFormatting('## ', '', 'Heading')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <Heading2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Bold"
                    onClick={() => insertFormatting('**', '**', 'bold')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Italic"
                    onClick={() => insertFormatting('*', '*', 'italic')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Bullet List"
                    onClick={() => insertFormatting('- ', '', 'list item')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Checklist"
                    onClick={() => insertFormatting('- [ ] ', '', 'task')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Blockquote"
                    onClick={() => insertFormatting('> ', '', 'quote')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <Quote className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Inline Code"
                    onClick={() => insertFormatting('`', '`', 'formula')}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
                  >
                    <Code className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-[#0E0E12]">
                  {(['edit', 'split', 'preview'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setEditorMode(mode)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                        editorMode === mode
                          ? 'bg-orange-600 text-white'
                          : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                      } ${mode === 'split' ? 'hidden md:inline-flex' : ''}`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Editor / Preview Pane */}
              <div
                className={
                  editorMode === 'split'
                    ? 'grid grid-cols-1 gap-4 md:grid-cols-2'
                    : ''
                }
              >
                {(editorMode === 'edit' || editorMode === 'split') && (
                  <textarea
                    ref={textareaRef}
                    value={activeNote.content}
                    onChange={(e) =>
                      onUpdateNote(activeNote.id, { content: e.target.value })
                    }
                    placeholder="Write Markdown notes, formulas, summaries, or paste study takeaways..."
                    rows={12}
                    className="w-full resize-y rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 font-mono text-xs leading-relaxed text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-800 dark:bg-[#0E0E12] dark:text-zinc-100"
                  />
                )}

                {(editorMode === 'preview' || editorMode === 'split') && (
                  <div className="min-h-[240px] rounded-lg border border-zinc-200 bg-zinc-50/50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]/60">
                    <MarkdownPreview content={activeNote.content} />
                  </div>
                )}
              </div>

              {/* Local PDF & Image Attachments */}
              <div className="border-t border-zinc-200 pt-4 dark:border-zinc-800/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                    <Paperclip className="h-3.5 w-3.5 text-orange-500" />
                    <span>
                      Local Attachments ({blobMetas.length})
                    </span>
                    <span className="font-normal text-zinc-500">
                      · PDF or images up to 15 MB
                    </span>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleFileChange}
                      className="sr-only"
                      id="note-attachment-input"
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1 text-xs font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{uploading ? 'Saving...' : 'Attach PDF / Image'}</span>
                    </button>
                  </div>
                </div>

                {blobMetas.length > 0 && (
                  <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
                    {blobMetas.map((meta) => {
                      const isImage = meta.mimeType.startsWith('image/');
                      return (
                        <div
                          key={meta.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isImage ? (
                              <ImageIcon className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                            ) : (
                              <FileText className="h-4 w-4 shrink-0 text-orange-600 dark:text-orange-400" />
                            )}
                            <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                              {meta.fileName}
                            </span>
                            <span className="shrink-0 font-mono-tabular text-zinc-500">
                              {formatStorageBytes(meta.sizeBytes)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {onAnalyzeAttachment && (
                              <button
                                type="button"
                                onClick={() =>
                                  onAnalyzeAttachment({
                                    noteId: activeNote.id,
                                    blobId: meta.id,
                                    subject: activeNote.subject,
                                    chapter: activeNote.chapter,
                                  })
                                }
                                className="inline-flex h-7 items-center gap-1 rounded border border-indigo-500/40 bg-indigo-500/10 px-2 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/20 dark:text-indigo-300"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>Analyze AI</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handlePreviewAttachment(meta)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-zinc-300 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                            >
                              <Eye className="h-3 w-3" />
                              <span>Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDownloadAttachment(meta)}
                              className="inline-flex h-7 items-center gap-1 rounded border border-zinc-300 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                            >
                              <Download className="h-3 w-3" />
                              <span>Save</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (previewBlob?.meta.id === meta.id) {
                                  URL.revokeObjectURL(previewBlob.url);
                                  setPreviewBlob(null);
                                }
                                await onDeleteAttachment(activeNote.id, meta.id);
                                setBlobMetas((prev) =>
                                  prev.filter((item) => item.id !== meta.id)
                                );
                              }}
                              aria-label={`Remove ${meta.fileName}`}
                              className="flex h-7 w-7 items-center justify-center rounded border border-red-500/25 bg-red-500/10 text-red-600 hover:bg-red-500/20 dark:text-red-400"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {previewBlob && (
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-[#0E0E12] space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-zinc-800 dark:text-zinc-200">
                        Preview: {previewBlob.meta.fileName}
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={previewBlob.url}
                          download={previewBlob.meta.fileName}
                          className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Download</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(previewBlob.url);
                            setPreviewBlob(null);
                          }}
                          className="text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                    {previewBlob.meta.mimeType.startsWith('image/') ? (
                      <img
                        src={previewBlob.url}
                        alt={previewBlob.meta.fileName}
                        className="max-h-[420px] w-auto rounded-lg object-contain"
                      />
                    ) : (
                      <iframe
                        src={previewBlob.url}
                        title={previewBlob.meta.fileName}
                        className="h-[460px] w-full rounded-lg border border-zinc-200 bg-white dark:border-zinc-800"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(noteToDelete)}
        title="Delete Study Note?"
        description={`Remove "${noteToDelete?.title ?? ''}" and all attached PDF/image files saved with it?`}
        confirmLabel="Delete Note"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() => {
          if (noteToDelete) {
            onDeleteNote(noteToDelete.id);
            if (selectedNoteId === noteToDelete.id) {
              const remaining = notes.filter((n) => n.id !== noteToDelete.id);
              setSelectedNoteId(remaining[0]?.id ?? null);
              setMobileShowEditor(false);
            }
          }
          setNoteToDelete(null);
        }}
        onCancel={() => setNoteToDelete(null)}
      />
    </div>
  );
};
