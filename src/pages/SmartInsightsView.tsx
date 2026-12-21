import React from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Compass,
  Database,
  Flame,
  Lightbulb,
  Plus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { SubjectPreferencesMap } from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import { formatHoursClean, formatMinutesAsDuration } from '../utils/dateUtils';
import { SubjectBadge } from '../components/SubjectBadge';
import { WeeklyAiInsightsWidget } from '../components/WeeklyAiInsightsWidget';

interface SmartInsightsViewProps {
  analytics: DashboardAnalytics;
  totalSessionsCount: number;
  subjectPreferences: SubjectPreferencesMap;
  onOpenNewSession: (presetSubject?: string) => void;
  isOnline?: boolean;
}

export const SmartInsightsView: React.FC<SmartInsightsViewProps> = ({
  analytics,
  totalSessionsCount,
  subjectPreferences,
  onOpenNewSession,
  isOnline = true,
}) => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800/80">
        <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Smart Insights & Study Coach
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          Dynamic alerts, revision reminders for neglected or low-confidence
          subjects, and rule-based coaching derived from your study logs.
        </p>
      </div>

      {/* Dedicated AI Weekly Study Insights Report */}
      <WeeklyAiInsightsWidget
        analytics={analytics}
        subjectPreferences={subjectPreferences}
        isOnline={isOnline}
        onOpenNewSession={onOpenNewSession}
      />

      {/* Active Alerts Section (F6) */}
      <section aria-labelledby="smart-alerts-title" className="space-y-3">
        <h2
          id="smart-alerts-title"
          className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Active Alerts & Goal Reminders
        </h2>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {analytics.alerts.map((alert) => {
            const isSuccess = alert.type === 'success';
            const isInactivity = alert.type === 'inactivity';

            return (
              <div
                key={alert.id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-start sm:gap-4 ${
                  isSuccess
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : isInactivity
                      ? 'border-red-500/35 bg-red-500/10'
                      : 'border-orange-500/35 bg-orange-500/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  {isSuccess ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertCircle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        isInactivity
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-orange-600 dark:text-orange-400'
                      }`}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {alert.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
                      {alert.message}
                    </p>
                  </div>
                </div>

                {alert.subject && (
                  <button
                    type="button"
                    onClick={() => onOpenNewSession(alert.subject)}
                    className="inline-flex min-h-[40px] shrink-0 items-center gap-1 self-start rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 whitespace-nowrap dark:border-zinc-700 dark:bg-[#141418] dark:text-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Log {alert.subject}</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Revision Reminders (Inactive >= 3 days & Low Confidence < 3.5) */}
      <section
        aria-labelledby="revision-reminders-title"
        data-box-detail="smart-coach-summary"
        className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="revision-reminders-title"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Revision Reminders
            </h2>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Subjects inactive 3+ days or averaging under 3.5/5 confidence
          </span>
        </div>

        {analytics.revisionReminders.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-5 text-center dark:border-zinc-800 dark:bg-[#0F0F13]">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {totalSessionsCount === 0
                ? 'No revision reminders yet'
                : 'All studied subjects are up to date'}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {totalSessionsCount === 0
                ? 'Log sessions to start tracking subject recency and confidence.'
                : 'Every recorded subject has been studied recently with solid confidence.'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {analytics.revisionReminders.map((rem) => (
              <div
                key={rem.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0F0F13] sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SubjectBadge
                      subject={rem.subject}
                      preferences={subjectPreferences}
                      size="sm"
                    />
                    <span
                      className={`text-xs font-medium ${
                        rem.reason === 'both'
                          ? 'text-red-600 dark:text-red-400'
                          : rem.reason === 'inactive'
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rem.reason === 'both'
                        ? 'Inactive & Low Confidence'
                        : rem.reason === 'inactive'
                          ? 'Inactive 3+ Days'
                          : 'Low Confidence'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {rem.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenNewSession(rem.subject)}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 self-start rounded-lg border border-orange-500/40 bg-orange-500/12 px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:self-auto whitespace-nowrap dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Revise {rem.subject}</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Key Data-Backed Insights Grid */}
      <section aria-labelledby="key-patterns-title" className="space-y-3">
        <h2
          id="key-patterns-title"
          className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
        >
          Study Patterns & Comparisons
        </h2>

        {totalSessionsCount === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#141418]">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-300">
              No study records available for pattern analysis
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Add study sessions to compare your most studied, least studied,
              and week-over-week trends.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Most Studied Subject */}
            <div
              data-box-detail="subject-chart"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Most Studied Subject (Last 7 Days)
              </p>
              <div className="mt-2.5">
                {analytics.mostStudiedSubject7Days ? (
                  <SubjectBadge
                    subject={analytics.mostStudiedSubject7Days.subject}
                    preferences={subjectPreferences}
                    size="md"
                  />
                ) : analytics.mostStudiedSubjectAllTime ? (
                  <SubjectBadge
                    subject={analytics.mostStudiedSubjectAllTime.subject}
                    preferences={subjectPreferences}
                    size="md"
                  />
                ) : (
                  <span className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    —
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                {analytics.mostStudiedSubject7Days
                  ? `${formatMinutesAsDuration(analytics.mostStudiedSubject7Days.totalMinutes)} across ${analytics.mostStudiedSubject7Days.sessionsCount} sessions`
                  : analytics.mostStudiedSubjectAllTime
                    ? `${formatMinutesAsDuration(analytics.mostStudiedSubjectAllTime.totalMinutes)} all time`
                    : 'No sessions'}
              </p>
            </div>

            {/* Least Studied Subject */}
            <div
              data-box-detail="analytics-subjects-covered"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Least Studied Subject (Recorded)
              </p>
              <div className="mt-2.5">
                {analytics.leastStudiedSubjectAllTime ? (
                  <SubjectBadge
                    subject={analytics.leastStudiedSubjectAllTime.subject}
                    preferences={subjectPreferences}
                    size="md"
                  />
                ) : (
                  <span className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    —
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                {analytics.leastStudiedSubjectAllTime
                  ? `${formatMinutesAsDuration(analytics.leastStudiedSubjectAllTime.totalMinutes)} total · ${analytics.leastStudiedSubjectAllTime.daysSinceLastStudied}d ago`
                  : 'No sessions'}
              </p>
            </div>

            {/* Lowest Confidence Subject */}
            <div
              data-box-detail="weakest-subject"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Lowest Confidence Subject
              </p>
              <div className="mt-2.5">
                {analytics.weakestSubject ? (
                  <SubjectBadge
                    subject={analytics.weakestSubject.subject}
                    preferences={subjectPreferences}
                    size="md"
                  />
                ) : (
                  <span className="font-display text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                    —
                  </span>
                )}
              </div>
              <p className="mt-2 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                {analytics.weakestSubject
                  ? `Avg ${analytics.weakestSubject.averageConfidence.toFixed(1)}/5 over ${analytics.weakestSubject.sessionsCount} ${analytics.weakestSubject.sessionsCount === 1 ? 'session' : 'sessions'}`
                  : 'No sessions'}
              </p>
            </div>

            {/* Weekly Consistency */}
            <div
              data-box-detail="analytics-activity-calendar"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Weekly Consistency
              </p>
              <p className="mt-2 font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {analytics.activeDaysLast7Days} / 7 Days Active
              </p>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                {analytics.activeDaysLast7Days >= 5
                  ? 'Strong daily study rhythm this week.'
                  : analytics.activeDaysLast7Days >= 3
                    ? 'Steady progress; aim for 5+ days.'
                    : 'Try shorter daily sessions to build momentum.'}
              </p>
            </div>

            {/* Comparison vs Previous 7-Day Period */}
            <div
              data-box-detail="kpi-7d-hours"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                vs Previous 7-Day Period
              </p>
              <div className="mt-2 flex items-center gap-2">
                {analytics.weekOverWeekDeltaHours >= 0 ? (
                  <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <TrendingDown className="h-4 w-4 text-red-600 dark:text-red-400" />
                )}
                <span className="font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {analytics.weekOverWeekDeltaHours >= 0 ? '+' : ''}
                  {formatHoursClean(analytics.weekOverWeekDeltaHours)} hrs
                </span>
              </div>
              <p className="mt-1 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
                {analytics.previous7DaysHours > 0 &&
                analytics.weekOverWeekDeltaPercent !== null
                  ? `${analytics.weekOverWeekDeltaPercent >= 0 ? '+' : ''}${analytics.weekOverWeekDeltaPercent}% compared to prior 7 days (${formatHoursClean(analytics.previous7DaysHours)}h)`
                  : `Prior 7 days had ${formatHoursClean(analytics.previous7DaysHours)} hrs logged`}
              </p>
            </div>

            {/* Study Streak */}
            <div
              data-box-detail="kpi-7d-sessions"
              className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none"
            >
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Current & Longest Streak
              </p>
              <div className="mt-2 flex items-center gap-2">
                <Flame className="h-4 w-4 text-orange-500 dark:text-orange-400" />
                <span className="font-mono-tabular text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {analytics.studyStreakDays}{' '}
                  {analytics.studyStreakDays === 1 ? 'Day' : 'Days'}
                </span>
                <span className="font-mono-tabular text-xs text-zinc-500">
                  (Best: {analytics.longestStudyStreakDays}d)
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                Consecutive calendar days with at least one logged session.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Smart Study Coach: Data Observations vs Actionable Recommendations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Data-Based Observations */}
        <section
          aria-labelledby="data-observations-title"
          data-box-detail="smart-coach-summary"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6 lg:col-span-5"
        >
          <div className="mb-4 flex items-center gap-2">
            <Database className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="data-observations-title"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Data-Based Observations
            </h2>
          </div>

          <div className="space-y-3">
            {analytics.coachObservations.map((obs) => (
              <div
                key={obs.id}
                className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800/80 dark:bg-[#0F0F13]"
              >
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {obs.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {obs.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Actionable Study Coach Recommendations */}
        <section
          aria-labelledby="study-coach-title"
          data-box-detail="smart-coach-summary"
          className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6 lg:col-span-7"
        >
          <div className="mb-4 flex items-center gap-2">
            <Compass className="h-4 w-4 text-orange-500 dark:text-orange-400" />
            <h2
              id="study-coach-title"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Actionable Coach Recommendations
            </h2>
          </div>

          <div className="space-y-3">
            {analytics.coachSuggestions.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800/80 dark:bg-[#0F0F13] sm:flex-row sm:items-center"
              >
                <div className="flex items-start gap-3">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-orange-500 dark:text-orange-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                      {item.recommendation}
                    </p>
                  </div>
                </div>
                {item.actionSubject && (
                  <button
                    type="button"
                    onClick={() => onOpenNewSession(item.actionSubject)}
                    className="min-h-[40px] shrink-0 self-start rounded-lg border border-orange-500/40 bg-orange-500/12 px-3.5 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:self-auto whitespace-nowrap dark:bg-orange-600/15 dark:text-orange-300 dark:hover:bg-orange-600/25"
                  >
                    Schedule {item.actionSubject}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
