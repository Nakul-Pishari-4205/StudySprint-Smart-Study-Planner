import React, { useState } from 'react';
import {
  BookMarked,
  BookOpen,
  CalendarPlus,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Plus,
  Search,
  Share2,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  OnlineBookReference,
  OnlineConceptSummary,
  OnlineDictionaryEntry,
} from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import { formatHoursClean } from '../utils/dateUtils';
import {
  fetchDictionaryDefinition,
  fetchReferenceBooks,
  fetchTopicConcept,
} from '../utils/onlineServices';

interface OnlineResourcesViewProps {
  isOnline: boolean;
  availableSubjects: string[];
  analytics: DashboardAnalytics;
  onAddChecklistTask: (title: string, subject: string) => void;
  onScheduleQuickBlock: (subject: string, topic: string) => void;
  onOpenNewSession: (subject?: string) => void;
  onNotify: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const OnlineResourcesView: React.FC<OnlineResourcesViewProps> = ({
  isOnline,
  availableSubjects,
  analytics,
  onAddChecklistTask,
  onScheduleQuickBlock,
  onOpenNewSession,
  onNotify,
}) => {
  const [query, setQuery] = useState<string>(
    analytics.weakestSubject?.subject || availableSubjects[0] || 'Calculus'
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<string>('');
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [concept, setConcept] = useState<OnlineConceptSummary | null>(null);
  const [dictionary, setDictionary] = useState<OnlineDictionaryEntry | null>(
    null
  );
  const [books, setBooks] = useState<OnlineBookReference[]>([]);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);

  const quickTopics = Array.from(
    new Set([
      ...(analytics.weakestSubject ? [analytics.weakestSubject.subject] : []),
      ...availableSubjects.slice(0, 6),
    ])
  );

  const runSearch = async (searchTerm: string) => {
    const clean = searchTerm.trim();
    if (!clean) {
      setSearchError('Enter a subject, concept, or vocabulary term.');
      return;
    }
    if (!isOnline) {
      setSearchError(
        'You are currently offline. Reconnect to search live concept summaries and textbooks.'
      );
      return;
    }

    setSearchError('');
    setLoading(true);
    setHasSearched(true);

    try {
      const [conceptRes, dictRes, booksRes] = await Promise.allSettled([
        fetchTopicConcept(clean),
        fetchDictionaryDefinition(clean),
        fetchReferenceBooks(clean),
      ]);

      const nextConcept =
        conceptRes.status === 'fulfilled' ? conceptRes.value : null;
      const nextDict = dictRes.status === 'fulfilled' ? dictRes.value : null;
      const nextBooks = booksRes.status === 'fulfilled' ? booksRes.value : [];

      setConcept(nextConcept);
      setDictionary(nextDict);
      setBooks(nextBooks);

      if (!nextConcept && !nextDict && nextBooks.length === 0) {
        setSearchError(
          `No live study articles or textbooks matched "${clean}". Try a broader concept name.`
        );
      }
    } catch {
      setSearchError(
        'Could not reach online reference services right now. Try again shortly.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query);
  };

  const buildProgressShareText = () => {
    const hrs = formatHoursClean(analytics.totalHoursLast7Days);
    const goal = formatHoursClean(analytics.weeklyGoalHours);
    const pct = analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '');
    const topSubj = analytics.mostStudiedSubject7Days
      ? `${analytics.mostStudiedSubject7Days.subject} (${formatHoursClean(
          analytics.mostStudiedSubject7Days.totalHours
        )}h)`
      : 'Getting started';

    return [
      'StudySprint Weekly Progress Snapshot',
      `• Last 7 Days: ${hrs}h / ${goal}h (${pct}% of weekly target)`,
      `• Sessions Logged: ${analytics.sessionsCountLast7Days} · Current Streak: ${analytics.studyStreakDays}d`,
      `• Top Subject: ${topSubj}`,
      'Plan Smarter. Study Better. Achieve More.',
    ].join('\n');
  };

  const handleShareProgress = async () => {
    const summaryText = buildProgressShareText();
    if (typeof navigator !== 'undefined' && navigator.share && isOnline) {
      try {
        await navigator.share({
          title: 'My StudySprint Progress',
          text: summaryText,
        });
        onNotify('success', 'Shared your StudySprint progress snapshot.');
        return;
      } catch {
        // User canceled or Web Share unavailable — fall back to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      onNotify('success', 'Progress snapshot copied to clipboard.');
      window.setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      onNotify('error', 'Clipboard copy was blocked in this browser.');
    }
  };

  const matchedSubject =
    availableSubjects.find(
      (s) => s.toLowerCase() === query.trim().toLowerCase()
    ) ||
    analytics.weakestSubject?.subject ||
    availableSubjects[0] ||
    '';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800/80 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <Globe className="h-3.5 w-3.5" />
            <span>Online Study Extras</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Live Study Resources
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Look up live encyclopedic topic summaries, definitions, and
            textbooks while online, while all core tracking runs both offline
            and online.
          </p>
        </div>

        <button
          type="button"
          onClick={handleShareProgress}
          className="inline-flex min-h-[42px] shrink-0 items-center gap-2 self-start rounded-lg border border-teal-500/40 bg-teal-500/10 px-4 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:text-teal-300 sm:self-auto whitespace-nowrap"
        >
          {copiedSummary ? (
            <Check className="h-3.5 w-3.5" />
          ) : typeof navigator !== 'undefined' && 'share' in navigator ? (
            <Share2 className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          <span>
            {copiedSummary ? 'Snapshot Copied!' : 'Share Progress Snapshot'}
          </span>
        </button>
      </div>

      {/* Offline Core vs Online Extras Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800/90 dark:bg-[#141418]">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Works Offline &amp; Online (Always Ready)
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            Session logging, Mon–Sun study planner, focus timer &amp; 6
            synthesized ambient sounds, 30-day streak calendar, charts, PDF/CSV
            exports, and checklists are cached locally for instant offline use.
          </p>
        </div>

        <div
          className={`ss-glow-box rounded-xl border p-4 ${
            isOnline
              ? 'border-indigo-500/40 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.08]'
              : 'border-amber-500/40 bg-amber-500/[0.08]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isOnline ? (
                <Wifi className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <WifiOff className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              )}
              <h2 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {isOnline
                  ? 'Online Mode Active · Extra Features Unlocked'
                  : 'Currently Offline · Online Extras Paused'}
              </h2>
            </div>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {isOnline
              ? 'Connected! Live Wikipedia concept summaries, dictionary lookups, Open Library textbook recommendations, and Planner holiday sync are active.'
              : 'No internet detected. Your offline planner, timer, and logs continue working normally—reconnect anytime to search live study materials or sync holidays.'}
          </p>
        </div>
      </div>

      {/* Live Concept & Textbook Search */}
      <section
        aria-labelledby="online-lookup-heading"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="flex flex-col justify-between gap-2 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-orange-500 dark:text-orange-400" />
              <h2
                id="online-lookup-heading"
                className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Live Concept, Dictionary &amp; Textbook Explorer
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Search any concept or textbook topic to read summaries and add
              revision tasks directly to your planner.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                aria-label="Search study topic, term, or textbook"
                placeholder="e.g. Photosynthesis, Linear Algebra, Macroeconomics..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (searchError) setSearchError('');
                }}
                className="min-h-[42px] w-full rounded-lg border border-zinc-300 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700 dark:bg-[#0E0E12] dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !isOnline}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Searching...</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5" />
                  <span>Explore Topic</span>
                </>
              )}
            </button>
          </div>

          {quickTopics.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-zinc-500">
                Quick topics:
              </span>
              {quickTopics.map((topicName) => (
                <button
                  key={topicName}
                  type="button"
                  disabled={!isOnline || loading}
                  onClick={() => {
                    setQuery(topicName);
                    void runSearch(topicName);
                  }}
                  className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-indigo-500/40 hover:text-indigo-700 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-indigo-300"
                >
                  {topicName}
                </button>
              ))}
            </div>
          )}

          {searchError && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {searchError}
            </p>
          )}
        </form>

        {/* Results */}
        {!isOnline ? (
          <div className="mt-5 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/[0.06] p-6 text-center">
            <WifiOff className="mx-auto h-6 w-6 text-amber-600 dark:text-amber-400" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Live Reference Lookup Requires Internet
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              You can keep logging study sessions, running the focus timer, and
              managing your weekly timetable offline. Live concept &amp; textbook
              results unlock as soon as you reconnect.
            </p>
          </div>
        ) : !hasSearched ? (
          <div className="mt-5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
            <BookOpen className="mx-auto h-6 w-6 text-indigo-500" />
            <p className="mt-2 text-sm font-medium text-zinc-800 dark:text-zinc-200">
              Pick a quick topic or enter any concept above
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Fetches live encyclopedic summaries, vocabulary definitions, and
              open textbook references directly inside StudySprint.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Wikipedia Concept Summary + Dictionary */}
            <div className="space-y-4 lg:col-span-7">
              {concept && (
                <article className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Concept Summary · Wikipedia
                      </span>
                      <h3 className="mt-1 font-display text-lg font-bold text-zinc-900 dark:text-zinc-50">
                        {concept.title}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {concept.description}
                      </p>
                    </div>
                    {concept.thumbnailUrl && (
                      <img
                        src={concept.thumbnailUrl}
                        alt={concept.title}
                        className="h-16 w-16 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
                      />
                    )}
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {concept.extract}
                  </p>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() =>
                        onAddChecklistTask(
                          `Review ${concept.title}`,
                          matchedSubject
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-500/20 dark:text-teal-300"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add to Checklist</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onScheduleQuickBlock(
                          matchedSubject || concept.title,
                          concept.title
                        )
                      }
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-700 hover:bg-orange-500/20 dark:text-orange-300"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      <span>Plan 45m Revision</span>
                    </button>

                    <a
                      href={concept.articleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      <span>Full Article</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </article>
              )}

              {dictionary && (
                <article className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                      Dictionary Definition
                    </span>
                    {dictionary.phonetic && (
                      <span className="font-mono-tabular text-xs text-zinc-500">
                        {dictionary.phonetic}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-base font-bold capitalize text-zinc-900 dark:text-zinc-100">
                    {dictionary.word}
                  </h3>
                  <div className="mt-2.5 space-y-2.5">
                    {dictionary.meanings.map((m, idx) => (
                      <div key={`${m.partOfSpeech}-${idx}`}>
                        <p className="text-xs font-semibold italic text-zinc-700 dark:text-zinc-300">
                          {m.partOfSpeech}
                        </p>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-zinc-600 dark:text-zinc-400">
                          {m.definitions.map((def, i) => (
                            <li key={i}>{def}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </article>
              )}
            </div>

            {/* Open Library Books */}
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
                <div className="flex items-center justify-between gap-2 border-b border-zinc-200 pb-2.5 dark:border-zinc-800">
                  <div className="flex items-center gap-1.5">
                    <BookMarked className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                    <h3 className="font-display text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Recommended Textbooks &amp; Guides
                    </h3>
                  </div>
                  <span className="text-[11px] text-zinc-500">Open Library</span>
                </div>

                {books.length === 0 ? (
                  <p className="py-5 text-center text-xs text-zinc-500">
                    No textbook matches returned for this query.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2.5">
                    {books.map((book) => (
                      <li
                        key={book.key}
                        className="rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#141418]"
                      >
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {book.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {book.authors.length > 0
                            ? book.authors.join(', ')
                            : 'Various Authors'}
                          {book.firstPublishYear
                            ? ` · ${book.firstPublishYear}`
                            : ''}
                          {book.medianPages
                            ? ` · ${book.medianPages} pages`
                            : ''}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onAddChecklistTask(
                                `Read "${book.title}"`,
                                matchedSubject
                              )
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline dark:text-teal-400"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Add Reading Task</span>
                          </button>

                          <a
                            href={book.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                          >
                            <span>View Book</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenNewSession(matchedSubject || undefined)
                    }
                    className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-orange-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Log Study Session Now</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
