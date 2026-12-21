import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit3,
  Filter,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  ConfidenceLevel,
  StudySession,
  StudySessionInput,
  SubjectPreferencesMap,
} from '../types/study';
import { CONFIDENCE_LABELS } from '../utils/analytics';
import { formatMinutesAsDuration, formatReadableDate } from '../utils/dateUtils';
import { SessionForm } from '../components/SessionForm';
import { SubjectBadge } from '../components/SubjectBadge';
import { MultiSubjectFilterBar } from '../components/MultiSubjectFilterBar';

interface StudySessionsViewProps {
  sessions: StudySession[];
  selectedSubjects: string[];
  subjectPreferences: SubjectPreferencesMap;
  selectedSubjectFilters?: string[];
  onToggleSubjectFilter?: (subject: string) => void;
  onClearSubjectFilters?: () => void;
  onAddSession: (data: StudySessionInput) => void;
  onEditSession: (session: StudySession) => void;
  onRequestDeleteSession: (session: StudySession) => void;
  onRequestClearAll: () => void;
  onOpenSubjectManager: () => void;
}

export const StudySessionsView: React.FC<StudySessionsViewProps> = ({
  sessions,
  selectedSubjects,
  subjectPreferences,
  selectedSubjectFilters,
  onToggleSubjectFilter,
  onClearSubjectFilters,
  onAddSession,
  onEditSession,
  onRequestDeleteSession,
  onRequestClearAll,
  onOpenSubjectManager,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [localSubjectFilters, setLocalSubjectFilters] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedConfidences, setSelectedConfidences] = useState<
    ConfidenceLevel[]
  >([]);
  const [minMinutes, setMinMinutes] = useState('');
  const [maxMinutes, setMaxMinutes] = useState('');
  const [showInlineForm, setShowInlineForm] = useState(true);

  const filterSubjects = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      set.add(s.subject);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sessions]);

  const subjectCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of sessions) {
      counts[s.subject] = (counts[s.subject] ?? 0) + 1;
    }
    return counts;
  }, [sessions]);

  const rawSubjectFilters = selectedSubjectFilters ?? localSubjectFilters;

  const activeSubjectFilters = useMemo(() => {
    if (filterSubjects.length === 0) return [];
    const allowedMap = new Map(
      filterSubjects.map((s) => [s.trim().toLowerCase(), s])
    );
    return rawSubjectFilters
      .map((s) => allowedMap.get(s.trim().toLowerCase()))
      .filter((s): s is string => Boolean(s));
  }, [rawSubjectFilters, filterSubjects]);

  const activeSubjectSet = useMemo(
    () => new Set(activeSubjectFilters.map((s) => s.trim().toLowerCase())),
    [activeSubjectFilters]
  );

  const isSubjectSelected = (subject: string) =>
    activeSubjectSet.has(subject.trim().toLowerCase());

  const toggleSubjectFilter = (subject: string) => {
    if (onToggleSubjectFilter) {
      onToggleSubjectFilter(subject);
      return;
    }
    const targetLower = subject.trim().toLowerCase();
    setLocalSubjectFilters((prev) => {
      const exists = prev.some((s) => s.trim().toLowerCase() === targetLower);
      if (exists) {
        return prev.filter((s) => s.trim().toLowerCase() !== targetLower);
      }
      return [...prev, subject];
    });
  };

  const clearSubjectFilters = () => {
    if (onClearSubjectFilters) {
      onClearSubjectFilters();
      return;
    }
    setLocalSubjectFilters([]);
  };

  const handleSelectSingleDropdown = (value: string) => {
    if (value === '__MULTI__') return;
    if (value === 'ALL') {
      clearSubjectFilters();
      return;
    }
    if (selectedSubjectFilters && onClearSubjectFilters && onToggleSubjectFilter) {
      onClearSubjectFilters();
      onToggleSubjectFilter(value);
      return;
    }
    setLocalSubjectFilters([value]);
  };

  const filterTags = useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      if (s.tag) set.add(s.tag);
      if (s.tags) {
        for (const t of s.tags) set.add(t);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [sessions]);

  useEffect(() => {
    if (selectedSubjectFilters !== undefined) return;
    setLocalSubjectFilters((prev) =>
      prev.filter((subj) => filterSubjects.includes(subj))
    );
  }, [selectedSubjectFilters, filterSubjects]);

  const parsedMinMinutes =
    minMinutes.trim() !== '' && Number.isFinite(Number(minMinutes))
      ? Number(minMinutes)
      : null;
  const parsedMaxMinutes =
    maxMinutes.trim() !== '' && Number.isFinite(Number(maxMinutes))
      ? Number(maxMinutes)
      : null;

  const isDurationRangeInverted =
    parsedMinMinutes !== null &&
    parsedMaxMinutes !== null &&
    parsedMinMinutes > parsedMaxMinutes;

  const isDateRangeInverted = Boolean(
    startDate && endDate && startDate > endDate
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    activeSubjectFilters.length > 0 ||
    tagFilter !== 'ALL' ||
    startDate !== '' ||
    endDate !== '' ||
    selectedConfidences.length > 0 ||
    minMinutes.trim() !== '' ||
    maxMinutes.trim() !== '';

  const toggleConfidenceFilter = (level: ConfidenceLevel) => {
    setSelectedConfidences((prev) => {
      if (prev.includes(level)) {
        return prev.filter((c) => c !== level);
      }
      const next = [...prev, level].sort((a, b) => a - b);
      return next.length === 5 ? [] : next;
    });
  };

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((session) => {
      if (
        activeSubjectSet.size > 0 &&
        !activeSubjectSet.has(session.subject.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        tagFilter !== 'ALL' &&
        session.tag !== tagFilter &&
        (!session.tags || !session.tags.includes(tagFilter))
      ) {
        return false;
      }
      if (startDate && session.date < startDate) {
        return false;
      }
      if (endDate && session.date > endDate) {
        return false;
      }
      if (
        selectedConfidences.length > 0 &&
        !selectedConfidences.includes(session.confidence)
      ) {
        return false;
      }
      if (parsedMinMinutes !== null && session.minutes < parsedMinMinutes) {
        return false;
      }
      if (parsedMaxMinutes !== null && session.minutes > parsedMaxMinutes) {
        return false;
      }
      if (q) {
        const matchSubject = session.subject.toLowerCase().includes(q);
        const matchTopic = session.topic.toLowerCase().includes(q);
        const matchTag =
          (session.tag && session.tag.toLowerCase().includes(q)) ||
          (session.tags && session.tags.some((t) => t.toLowerCase().includes(q)));
        if (!matchSubject && !matchTopic && !matchTag) {
          return false;
        }
      }
      return true;
    });
  }, [
    sessions,
    searchQuery,
    activeSubjectSet,
    tagFilter,
    startDate,
    endDate,
    selectedConfidences,
    parsedMinMinutes,
    parsedMaxMinutes,
  ]);

  const clearFilters = () => {
    setSearchQuery('');
    clearSubjectFilters();
    setTagFilter('ALL');
    setStartDate('');
    setEndDate('');
    setSelectedConfidences([]);
    setMinMinutes('');
    setMaxMinutes('');
  };

  const filteredMinutes = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + s.minutes, 0),
    [filteredSessions]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Study Sessions
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Log new study sessions, search your history, and edit or remove any
            record.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowInlineForm((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showInlineForm ? 'Hide Add Form' : 'Show Add Form'}</span>
          </button>

          {sessions.length > 0 && (
            <button
              type="button"
              onClick={onRequestClearAll}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-300 whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear All Records</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline F1 Session Form */}
      {showInlineForm && (
        <section
          aria-labelledby="add-session-heading"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
        >
          <div className="mb-4 border-b border-zinc-200 pb-3 dark:border-zinc-800/80">
            <h2
              id="add-session-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Add New Study Session
            </h2>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              All fields marked with * are required. Future dates and zero or
              negative durations are rejected.
            </p>
          </div>
          <SessionForm
            existingSubjects={selectedSubjects}
            onSubmit={onAddSession}
            onOpenSubjectManager={onOpenSubjectManager}
          />
        </section>
      )}

      {/* Search and Filters (F4) */}
      <section
        aria-label="Search and Filter Sessions"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300">
            <Filter className="h-3.5 w-3.5 text-orange-500 dark:text-orange-400" />
            <span>Search &amp; Filter History</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-zinc-300 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>

        {filterSubjects.length > 0 && (
          <div className="mb-3.5 border-b border-zinc-200 pb-3.5 dark:border-zinc-800/70">
            <MultiSubjectFilterBar
              subjects={filterSubjects}
              selectedSubjects={activeSubjectFilters}
              subjectPreferences={subjectPreferences}
              onToggleSubject={toggleSubjectFilter}
              onClearAll={clearSubjectFilters}
              subjectCounts={subjectCounts}
              totalCount={sessions.length}
              compact
              ariaLabel="Quick multi-subject filter toggle bar"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Search input */}
          <div>
            <label
              htmlFor="filter-search"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              Search Subject or Topic
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400 dark:text-zinc-500" />
              <input
                id="filter-search"
                type="search"
                placeholder="e.g. Mathematics, Algebra..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
            </div>
          </div>

          {/* Subject Filter */}
          <div>
            <label
              htmlFor="filter-subject"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              Filter by Subject
            </label>
            <select
              id="filter-subject"
              value={
                activeSubjectFilters.length === 0
                  ? 'ALL'
                  : activeSubjectFilters.length === 1
                    ? activeSubjectFilters[0]
                    : '__MULTI__'
              }
              onChange={(e) => handleSelectSingleDropdown(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              <option value="ALL">All Subjects</option>
              {activeSubjectFilters.length > 1 && (
                <option value="__MULTI__">
                  Multiple ({activeSubjectFilters.length} selected)
                </option>
              )}
              {filterSubjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* Tag Filter */}
          <div>
            <label
              htmlFor="filter-tag"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              Filter by Context Tag
            </label>
            <select
              id="filter-tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="min-h-[40px] w-full rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            >
              <option value="ALL">All Tags</option>
              {['Deep Work', 'Exam Prep', 'Revision', 'Assignment', 'Quiz Drill', ...filterTags.filter(t => !['Deep Work', 'Exam Prep', 'Revision', 'Assignment', 'Quiz Drill'].includes(t))].map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>

          {/* Start Date */}
          <div className="min-w-0">
            <label
              htmlFor="filter-start-date"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              From Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-[42px] w-full min-w-0 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>

          {/* End Date */}
          <div className="min-w-0">
            <label
              htmlFor="filter-end-date"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              To Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-[42px] w-full min-w-0 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-orange-500 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Advanced Filters: Confidence Level & Min/Max Duration */}
        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800/70 sm:grid-cols-2 lg:grid-cols-4">
          {/* Confidence Multi-Select */}
          <div className="sm:col-span-2">
            <span className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400">
              Confidence Level
            </span>
            <div
              role="group"
              aria-label="Filter by confidence rating"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                aria-pressed={selectedConfidences.length === 0}
                onClick={() => setSelectedConfidences([])}
                className={`min-h-[42px] rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap ${
                  selectedConfidences.length === 0
                    ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                    : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                All
              </button>
              {([1, 2, 3, 4, 5] as ConfidenceLevel[]).map((level) => {
                const isSelected = selectedConfidences.includes(level);
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={isSelected}
                    title={`Confidence ${level} (${CONFIDENCE_LABELS[level]})`}
                    onClick={() => toggleConfidenceFilter(level)}
                    className={`min-h-[42px] min-w-[44px] rounded-lg border px-2.5 py-1.5 font-mono-tabular text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap ${
                      isSelected
                        ? 'border-orange-500 bg-orange-500/15 text-orange-700 dark:bg-orange-600/20 dark:text-orange-300'
                        : 'border-zinc-300 bg-zinc-50 text-zinc-600 hover:text-zinc-900 dark:border-zinc-700/90 dark:bg-[#0E0E12] dark:text-zinc-400 dark:hover:text-zinc-200'
                    }`}
                  >
                    {level}/5
                  </button>
                );
              })}
            </div>
          </div>

          {/* Min Study Duration */}
          <div>
            <label
              htmlFor="filter-min-minutes"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              Min Duration (minutes)
            </label>
            <input
              id="filter-min-minutes"
              type="number"
              inputMode="numeric"
              min="0"
              max="1440"
              step="5"
              placeholder="e.g. 30"
              value={minMinutes}
              onChange={(e) => setMinMinutes(e.target.value)}
              className={`min-h-[40px] w-full rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600 ${
                isDurationRangeInverted
                  ? 'border-amber-500/70'
                  : 'border-zinc-300 dark:border-zinc-700/90'
              }`}
            />
          </div>

          {/* Max Study Duration */}
          <div>
            <label
              htmlFor="filter-max-minutes"
              className="mb-1 block text-xs text-zinc-600 dark:text-zinc-400"
            >
              Max Duration (minutes)
            </label>
            <input
              id="filter-max-minutes"
              type="number"
              inputMode="numeric"
              min="0"
              max="1440"
              step="5"
              placeholder="e.g. 90"
              value={maxMinutes}
              onChange={(e) => setMaxMinutes(e.target.value)}
              className={`min-h-[40px] w-full rounded-lg border bg-zinc-50 px-3 py-2 text-sm text-zinc-900 font-mono-tabular placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600 ${
                isDurationRangeInverted
                  ? 'border-amber-500/70'
                  : 'border-zinc-300 dark:border-zinc-700/90'
              }`}
            />
          </div>
        </div>

        {isDurationRangeInverted && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400" role="alert">
            Minimum duration is greater than maximum duration, so no sessions
            can match.
          </p>
        )}
        {isDateRangeInverted && (
          <p className="mt-2 text-xs text-amber-600 dark:text-amber-400" role="alert">
            From Date is later than To Date, so no sessions can match.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs text-zinc-600 dark:border-zinc-800/70 dark:text-zinc-400">
          <span className="font-mono-tabular">
            Showing {filteredSessions.length} of {sessions.length}{' '}
            {sessions.length === 1 ? 'session' : 'sessions'}
          </span>
          <span className="font-mono-tabular">
            Filtered total: {formatMinutesAsDuration(filteredMinutes)}
          </span>
        </div>
      </section>

      {/* Saved History List (F2 & F3) */}
      <section aria-label="Saved Study History">
        {sessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#141418]">
            <p className="font-display text-base font-semibold text-zinc-800 dark:text-zinc-200">
              No study sessions saved yet
            </p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Use the form above to record your first study session. Your
              entries are saved automatically in this browser.
            </p>
          </div>
        ) : filteredSessions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#141418]">
            <p className="font-display text-base font-semibold text-zinc-800 dark:text-zinc-200">
              No matching sessions found
            </p>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Try adjusting your search term, subject, date range, confidence
              level, or duration filters.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear All Filters</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-hidden ss-glow-box rounded-xl border border-zinc-200 bg-white shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none md:block">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-[#101014] dark:text-zinc-400">
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Subject</th>
                      <th className="px-4 py-3">Topic</th>
                      <th className="px-4 py-3 text-right">Duration</th>
                      <th className="px-4 py-3 text-right">Confidence</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 text-sm dark:divide-zinc-800/70">
                    {filteredSessions.map((session) => (
                      <tr
                        key={session.id}
                        className="transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                      >
                        <td className="px-4 py-3 text-xs text-zinc-700 font-mono-tabular whitespace-nowrap dark:text-zinc-300">
                          {formatReadableDate(session.date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <SubjectBadge
                              subject={session.subject}
                              preferences={subjectPreferences}
                              size="sm"
                              active={isSubjectSelected(session.subject)}
                              onClick={() =>
                                toggleSubjectFilter(session.subject)
                              }
                              title={
                                isSubjectSelected(session.subject)
                                  ? `Remove ${session.subject} from multi-subject filter`
                                  : `Add ${session.subject} to multi-subject filter`
                              }
                              ariaLabel={
                                isSubjectSelected(session.subject)
                                  ? `Remove ${session.subject} from subject filter`
                                  : `Add ${session.subject} to subject filter`
                              }
                            />
                            {session.tag && (
                              <span className="rounded bg-orange-500/10 px-1.5 py-0.5 text-[10px] font-medium text-orange-700 transition-transform duration-200 hover:scale-105 shadow-xs hover:shadow-orange-500/30 cursor-pointer dark:bg-orange-600/20 dark:text-orange-300">
                                {session.tag}
                              </span>
                            )}
                            {session.isSample && (
                              <span className="text-xs font-normal text-zinc-500">
                                · Sample
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="max-w-xs truncate px-4 py-3 text-zinc-600 dark:text-zinc-400">
                          {session.topic ? session.topic : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular text-zinc-800 whitespace-nowrap dark:text-zinc-200">
                          {formatMinutesAsDuration(session.minutes)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                          <span
                            className={
                              session.confidence <= 2
                                ? 'text-red-600 dark:text-red-400'
                                : session.confidence === 3
                                  ? 'text-orange-600 dark:text-orange-300'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }
                          >
                            {session.confidence}/5
                          </span>
                          <span className="ml-1.5 text-xs text-zinc-500">
                            {CONFIDENCE_LABELS[session.confidence]}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditSession(session)}
                              aria-label={`Edit ${session.subject} session on ${session.date}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onRequestDeleteSession(session)}
                              aria-label={`Delete ${session.subject} session on ${session.date}`}
                              className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-500/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Responsive Cards */}
            <div className="space-y-3 md:hidden">
              {filteredSessions.map((session) => (
                <div
                  key={session.id}
                  className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <SubjectBadge
                          subject={session.subject}
                          preferences={subjectPreferences}
                          size="sm"
                          active={isSubjectSelected(session.subject)}
                          onClick={() => toggleSubjectFilter(session.subject)}
                          title={
                            isSubjectSelected(session.subject)
                              ? `Remove ${session.subject} from multi-subject filter`
                              : `Add ${session.subject} to multi-subject filter`
                          }
                          ariaLabel={
                            isSubjectSelected(session.subject)
                              ? `Remove ${session.subject} from subject filter`
                              : `Add ${session.subject} to subject filter`
                          }
                        />
                        {session.tag && (
                          <span className="rounded bg-orange-500/10 px-1.5 py-0.5 text-[10px] font-medium text-orange-700 transition-transform duration-200 hover:scale-105 shadow-xs hover:shadow-orange-500/30 cursor-pointer dark:bg-orange-600/20 dark:text-orange-300">
                            {session.tag}
                          </span>
                        )}
                        {session.isSample && (
                          <span className="text-xs text-zinc-500">
                            · Sample
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-zinc-500 font-mono-tabular dark:text-zinc-400">
                        {formatReadableDate(session.date)}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-sm font-semibold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                      {formatMinutesAsDuration(session.minutes)}
                    </span>
                  </div>

                  {session.topic && (
                    <p className="mt-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                      {session.topic}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 border-t border-zinc-200 pt-3 dark:border-zinc-800/80">
                    <span className="text-xs font-mono-tabular text-zinc-600 dark:text-zinc-400">
                      Confidence:{' '}
                      <span
                        className={
                          session.confidence <= 2
                            ? 'font-semibold text-red-600 dark:text-red-400'
                            : session.confidence === 3
                              ? 'font-semibold text-orange-600 dark:text-orange-300'
                              : 'font-semibold text-emerald-600 dark:text-emerald-400'
                        }
                      >
                        {session.confidence}/5
                      </span>{' '}
                      ({CONFIDENCE_LABELS[session.confidence]})
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditSession(session)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteSession(session)}
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
