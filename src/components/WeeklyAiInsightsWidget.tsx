import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { SubjectPreferencesMap } from '../types/study';
import { DashboardAnalytics } from '../utils/analytics';
import { formatHoursClean, formatMinutesAsDuration } from '../utils/dateUtils';
import { resolveSubjectVisuals } from '../utils/subjectStyles';

const REPORT_STORAGE_KEY = 'studysprint_weekly_ai_insights_v1';

interface WeeklyInsightAction {
  title: string;
  subject: string;
  impact: string;
}

interface WeeklyAiInsightsReport {
  headline: string;
  trendLabel:
    | 'Accelerating'
    | 'Building Momentum'
    | 'Steady Pace'
    | 'Needs Rebalancing'
    | 'Recovering';
  balanceScore: number;
  executiveSummary: string;
  productivityTrend: string;
  focusDistributionAnalysis: string;
  keyWins: string[];
  nextWeekActions: WeeklyInsightAction[];
  generatedAt: string;
  dataSignature: string;
}

interface WeeklyAiInsightsWidgetProps {
  analytics: DashboardAnalytics;
  subjectPreferences: SubjectPreferencesMap;
  isOnline: boolean;
  onOpenNewSession: (presetSubject?: string) => void;
  onOpenSmartInsights?: () => void;
  compact?: boolean;
}

function readCachedReport(): WeeklyAiInsightsReport | null {
  try {
    const raw = window.localStorage.getItem(REPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WeeklyAiInsightsReport>;
    if (!parsed || typeof parsed.headline !== 'string' || !parsed.executiveSummary) {
      return null;
    }
    return {
      headline: parsed.headline,
      trendLabel: parsed.trendLabel ?? 'Steady Pace',
      balanceScore: typeof parsed.balanceScore === 'number' ? parsed.balanceScore : 0,
      executiveSummary: parsed.executiveSummary,
      productivityTrend: parsed.productivityTrend ?? '',
      focusDistributionAnalysis: parsed.focusDistributionAnalysis ?? '',
      keyWins: Array.isArray(parsed.keyWins) ? parsed.keyWins : [],
      nextWeekActions: Array.isArray(parsed.nextWeekActions) ? parsed.nextWeekActions : [],
      generatedAt: parsed.generatedAt ?? '',
      dataSignature: parsed.dataSignature ?? '',
    };
  } catch {
    return null;
  }
}

function saveCachedReport(report: WeeklyAiInsightsReport): void {
  try {
    window.localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(report));
  } catch {
    // Ignore storage quota errors
  }
}

function formatReportAsMarkdown(
  report: WeeklyAiInsightsReport,
  analytics: DashboardAnalytics
): string {
  const lines = [
    `# ${report.headline}`,
    `Generated: ${report.generatedAt ? new Date(report.generatedAt).toLocaleString() : 'Just now'}`,
    `Trend: ${report.trendLabel} · Balance Score: ${report.balanceScore}/100`,
    '',
    '## Weekly Snapshot',
    `- Study Time (7d): ${formatHoursClean(analytics.totalHoursLast7Days)} hrs (${analytics.goalCompletionPercent}% of ${formatHoursClean(analytics.weeklyGoalHours)} hrs goal)`,
    `- Sessions Logged: ${analytics.sessionsCountLast7Days} · Active Days: ${analytics.activeDaysLast7Days}/7`,
    `- Streak: ${analytics.studyStreakDays} days (Best: ${analytics.longestStudyStreakDays}d)`,
    analytics.averageConfidenceLast7Days !== null
      ? `- Avg Confidence: ${analytics.averageConfidenceLast7Days.toFixed(1)}/5`
      : '',
    '',
    '## Executive Summary',
    report.executiveSummary,
    '',
    '## Productivity Trend',
    report.productivityTrend,
    '',
    '## Focus Distribution Analysis',
    report.focusDistributionAnalysis,
    '',
    '## Key Wins',
    ...report.keyWins.map((w) => `- ${w}`),
    '',
    '## Next Week Focus Plan',
    ...report.nextWeekActions.map(
      (a) => `- **${a.title}** (${a.subject}) — ${a.impact}`
    ),
  ];
  return lines.filter((l) => l !== undefined).join('\n');
}

export const WeeklyAiInsightsWidget: React.FC<WeeklyAiInsightsWidgetProps> = ({
  analytics,
  subjectPreferences,
  isOnline,
  onOpenNewSession,
  onOpenSmartInsights,
  compact = false,
}) => {
  const [report, setReport] = useState<WeeklyAiInsightsReport | null>(() =>
    readCachedReport()
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [aiServerAvailable, setAiServerAvailable] = useState<boolean | null>(null);

  const totalMinutes7d = analytics.totalMinutesLast7Days;

  const subjectDistribution = useMemo(() => {
    const sorted = [...analytics.subjectStatsLast7Days].sort(
      (a, b) => b.totalMinutes - a.totalMinutes
    );
    return sorted.map((item) => {
      const sharePercent =
        totalMinutes7d > 0
          ? Math.round((item.totalMinutes / totalMinutes7d) * 100)
          : 0;
      const visuals = resolveSubjectVisuals(item.subject, subjectPreferences);
      return {
        subject: item.subject,
        totalMinutes: item.totalMinutes,
        hours: item.totalHours,
        sharePercent,
        sessions: item.sessionsCount,
        avgConfidence: item.averageConfidence,
        colorHex: visuals.colorOption.hex,
        swatchClass: visuals.colorOption.swatchClass,
      };
    });
  }, [analytics.subjectStatsLast7Days, subjectPreferences, totalMinutes7d]);

  const dataSignature = useMemo(() => {
    const subjSig = subjectDistribution
      .map((s) => `${s.subject}:${s.totalMinutes}`)
      .join('|');
    return `${analytics.sessionsCountLast7Days}-${totalMinutes7d}-${analytics.weeklyGoalHours}-${analytics.activeDaysLast7Days}-${subjSig}`;
  }, [
    analytics.activeDaysLast7Days,
    analytics.sessionsCountLast7Days,
    analytics.weeklyGoalHours,
    subjectDistribution,
    totalMinutes7d,
  ]);

  const hasSessions = analytics.sessionsCountLast7Days > 0 && totalMinutes7d > 0;
  const isStale = Boolean(report && report.dataSignature !== dataSignature);

  useEffect(() => {
    let active = true;
    if (!isOnline) {
      setAiServerAvailable(false);
      return;
    }
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((data: { available?: boolean }) => {
        if (active) setAiServerAvailable(Boolean(data.available));
      })
      .catch(() => {
        if (active) setAiServerAvailable(false);
      });
    return () => {
      active = false;
    };
  }, [isOnline]);

  const handleGenerateReport = async () => {
    if (!hasSessions || isLoading) return;
    if (!isOnline) {
      setError('Switch to Online mode to generate an AI study insights report.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/weekly-insights-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalHoursLast7Days: analytics.totalHoursLast7Days,
          previous7DaysHours: analytics.previous7DaysHours,
          weekOverWeekDeltaPercent: analytics.weekOverWeekDeltaPercent,
          weeklyGoalHours: analytics.weeklyGoalHours,
          goalCompletionPercent: analytics.goalCompletionPercent,
          sessionsCountLast7Days: analytics.sessionsCountLast7Days,
          activeDaysLast7Days: analytics.activeDaysLast7Days,
          averageConfidenceLast7Days: analytics.averageConfidenceLast7Days,
          studyStreakDays: analytics.studyStreakDays,
          longestStudyStreakDays: analytics.longestStudyStreakDays,
          mostStudiedSubject: analytics.mostStudiedSubject7Days?.subject ?? '',
          weakestSubject: analytics.weakestSubject?.subject ?? '',
          dailyActivity: analytics.dailyActivityLast7Days.map((d) => ({
            day: d.shortLabel,
            minutes: d.minutes,
            sessions: d.sessions,
          })),
          subjectDistribution: subjectDistribution.map((s) => ({
            subject: s.subject,
            hours: Number(s.hours.toFixed(2)),
            sharePercent: s.sharePercent,
            sessions: s.sessions,
            avgConfidence: Number(s.avgConfidence.toFixed(1)),
          })),
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as Partial<WeeklyAiInsightsReport> & {
        error?: string;
      };
      if (!resp.ok || !data.headline || !data.executiveSummary) {
        throw new Error(
          data.error || `Could not generate report (status ${resp.status}).`
        );
      }
      const nextReport: WeeklyAiInsightsReport = {
        headline: data.headline,
        trendLabel: data.trendLabel ?? 'Steady Pace',
        balanceScore: typeof data.balanceScore === 'number' ? data.balanceScore : 70,
        executiveSummary: data.executiveSummary,
        productivityTrend: data.productivityTrend ?? '',
        focusDistributionAnalysis: data.focusDistributionAnalysis ?? '',
        keyWins: Array.isArray(data.keyWins) ? data.keyWins : [],
        nextWeekActions: Array.isArray(data.nextWeekActions) ? data.nextWeekActions : [],
        generatedAt: data.generatedAt ?? new Date().toISOString(),
        dataSignature,
      };
      setReport(nextReport);
      saveCachedReport(nextReport);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to generate AI weekly insights report.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!report) return;
    try {
      await navigator.clipboard.writeText(
        formatReportAsMarkdown(report, analytics)
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const blob = new Blob([formatReportAsMarkdown(report, analytics)], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studysprint-weekly-insights-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const trendBadgeStyle =
    report?.trendLabel === 'Accelerating' || report?.trendLabel === 'Building Momentum'
      ? 'bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:text-emerald-300'
      : report?.trendLabel === 'Needs Rebalancing'
        ? 'bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300'
        : report?.trendLabel === 'Recovering'
          ? 'bg-orange-500/12 text-orange-700 border-orange-500/30 dark:text-orange-300'
          : 'bg-indigo-500/12 text-indigo-700 border-indigo-500/30 dark:text-indigo-300';

  const wowPercent = analytics.weekOverWeekDeltaPercent;
  const maxDailyMinutes = Math.max(
    1,
    ...analytics.dailyActivityLast7Days.map((d) => d.minutes)
  );

  return (
    <section
      aria-labelledby="ai-weekly-insights-heading"
      className="ss-glow-box rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800/90 dark:bg-[#141418] dark:shadow-none sm:p-6"
    >
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800/80 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
            <h2
              id="ai-weekly-insights-heading"
              className="font-display text-base font-semibold text-zinc-900 dark:text-zinc-100"
            >
              AI Weekly Study Insights Report
            </h2>
            {report && (
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${trendBadgeStyle}`}
              >
                {report.trendLabel}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Weekly productivity trends, pacing consistency, and subject focus distribution.
            {report?.generatedAt && (
              <>
                {' '}
                · Updated{' '}
                {new Date(report.generatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <>
              <button
                type="button"
                onClick={() => void handleCopyMarkdown()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                aria-label="Download insights report as Markdown"
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>.md</span>
              </button>
            </>
          )}
          <button
            type="button"
            disabled={!hasSessions || isLoading || !isOnline || aiServerAvailable === false}
            onClick={() => void handleGenerateReport()}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap"
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : report ? (
              <RefreshCw className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>
              {isLoading
                ? 'Analyzing…'
                : report
                  ? 'Refresh Report'
                  : 'Generate AI Report'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Snapshot + Focus Distribution Strip (works offline & online) */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 4 Key Weekly Metrics */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:col-span-5 lg:grid-cols-2">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">7-Day Study Time</p>
            <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
              {formatHoursClean(analytics.totalHoursLast7Days)} hrs
            </p>
            <p
              className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium ${
                wowPercent === null
                  ? 'text-zinc-500'
                  : wowPercent >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-orange-600 dark:text-orange-400'
              }`}
            >
              {wowPercent !== null &&
                (wowPercent >= 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : (
                  <TrendingDown className="h-3 w-3" />
                ))}
              <span>
                {wowPercent === null
                  ? `${analytics.goalCompletionPercent}% of goal`
                  : `${wowPercent >= 0 ? '+' : ''}${wowPercent}% vs prior 7d`}
              </span>
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Active Days</p>
            <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
              {analytics.activeDaysLast7Days} / 7
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {analytics.sessionsCountLast7Days}{' '}
              {analytics.sessionsCountLast7Days === 1 ? 'session' : 'sessions'} logged
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Avg Confidence</p>
            <p className="mt-0.5 font-mono-tabular text-base font-bold text-zinc-900 dark:text-zinc-100">
              {analytics.averageConfidenceLast7Days !== null
                ? `${analytics.averageConfidenceLast7Days.toFixed(1)} / 5`
                : '—'}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              {analytics.weakestSubject
                ? `Watch: ${analytics.weakestSubject.subject}`
                : 'Steady comprehension'}
            </p>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-[#0E0E12]">
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {report ? 'Balance Score' : 'Weekly Goal'}
            </p>
            <p className="mt-0.5 font-mono-tabular text-base font-bold text-indigo-600 dark:text-indigo-400">
              {report
                ? `${report.balanceScore} / 100`
                : `${analytics.goalCompletionPercent}%`}
            </p>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Streak: {analytics.studyStreakDays}d (best {analytics.longestStudyStreakDays}d)
            </p>
          </div>
        </div>

        {/* Visual Focus Distribution + 7-Day Rhythm */}
        <div className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/80 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12] lg:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Focus Distribution (Last 7 Days)
              </span>
              <span className="font-mono-tabular text-[11px] text-zinc-500 dark:text-zinc-400">
                {formatMinutesAsDuration(totalMinutes7d)} total
              </span>
            </div>

            {subjectDistribution.length === 0 ? (
              <p className="mt-2 text-xs text-zinc-500">
                No study sessions recorded in the past 7 days yet.
              </p>
            ) : (
              <>
                <div
                  className="mt-2.5 flex h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                  role="img"
                  aria-label="Subject focus distribution bar"
                >
                  {subjectDistribution.map((s) => (
                    <div
                      key={s.subject}
                      style={{
                        width: `${Math.max(s.sharePercent, 2)}%`,
                        backgroundColor: s.colorHex,
                      }}
                      title={`${s.subject}: ${formatMinutesAsDuration(s.totalMinutes)} (${s.sharePercent}%)`}
                      className="h-full transition-all duration-300 first:rounded-l-full last:rounded-r-full"
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3.5 gap-y-1.5">
                  {subjectDistribution.slice(0, 6).map((s) => (
                    <span
                      key={s.subject}
                      className="inline-flex items-center gap-1.5 text-[11px] text-zinc-700 dark:text-zinc-300"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: s.colorHex }}
                      />
                      <span className="font-medium">{s.subject}</span>
                      <span className="font-mono-tabular text-zinc-500 dark:text-zinc-400">
                        {s.sharePercent}%
                      </span>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Mini 7-day cadence bars */}
          <div className="border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800/80">
            <div className="flex items-end justify-between gap-1.5">
              {analytics.dailyActivityLast7Days.map((day) => {
                const heightPercent =
                  day.minutes > 0 ? Math.max(16, Math.round((day.minutes / maxDailyMinutes) * 100)) : 8;
                return (
                  <div
                    key={day.date}
                    className="flex flex-1 flex-col items-center gap-1"
                    title={`${day.fullLabel}: ${formatMinutesAsDuration(day.minutes)} (${day.sessions} sessions)`}
                  >
                    <div className="flex h-8 w-full items-end justify-center">
                      <div
                        className={`w-full max-w-[26px] rounded-t-sm transition-all duration-300 ${
                          day.minutes > 0
                            ? 'bg-teal-500 dark:bg-teal-400'
                            : 'bg-zinc-200 dark:bg-zinc-800'
                        }`}
                        style={{ height: `${heightPercent}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                      {day.shortLabel.slice(0, 3)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Offline / Unconfigured / Stale / Error Notices */}
      {(!isOnline || aiServerAvailable === false) && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <p>
            {!isOnline
              ? 'Offline Mode: Live focus metrics above are up to date. Switch to Online mode to generate a fresh AI narrative report.'
              : 'AI report generation requires GEMINI_API_KEY configured in Settings > Secrets. Your live weekly trends and focus distribution remain available.'}
          </p>
        </div>
      )}

      {isStale && isOnline && aiServerAvailable !== false && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-indigo-500/25 bg-indigo-500/10 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
          <span>Your study logs changed since this report was generated.</span>
          <button
            type="button"
            onClick={() => void handleGenerateReport()}
            className="font-semibold underline underline-offset-2 hover:text-indigo-600 dark:hover:text-indigo-100 whitespace-nowrap"
          >
            Refresh now
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-red-500/35 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-200"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{error}</span>
          </div>
          {hasSessions && isOnline && (
            <button
              type="button"
              onClick={() => void handleGenerateReport()}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* AI Generated Report Body */}
      {isLoading ? (
        <div className="mt-4 space-y-3 rounded-lg border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-[#0E0E12]">
          <div className="h-4 w-2/5 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
            <div className="h-16 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-16 animate-pulse rounded-lg bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      ) : report ? (
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/[0.06] p-4 dark:border-indigo-500/30 dark:bg-indigo-500/10">
            <h3 className="font-display text-sm font-bold text-zinc-900 dark:text-white">
              {report.headline}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-700 dark:text-zinc-200">
              {report.executiveSummary}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                <TrendingUp className="h-3.5 w-3.5 text-teal-500" />
                <span>Productivity Trend</span>
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                {report.productivityTrend}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400">
                <Target className="h-3.5 w-3.5 text-orange-500" />
                <span>Focus Distribution</span>
              </h4>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                {report.focusDistributionAnalysis}
              </p>
            </div>
          </div>

          {!compact && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {report.keyWins.length > 0 && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    Key Wins
                  </h4>
                  <ul className="mt-2 space-y-1.5">
                    {report.keyWins.map((win, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{win}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {report.nextWeekActions.length > 0 && (
                <div className="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-[#0E0E12]">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                    Next Week Focus Plan
                  </h4>
                  <ul className="mt-2 space-y-2">
                    {report.nextWeekActions.map((action, idx) => (
                      <li
                        key={idx}
                        className="flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {action.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                            {action.subject} · {action.impact}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenNewSession(action.subject)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-800 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Log</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : !hasSessions ? (
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-[#0E0E12] sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              No study sessions in the last 7 days
            </p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Log at least one study session to unlock your personalized AI weekly report.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenNewSession()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-orange-500 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Session</span>
          </button>
        </div>
      ) : (
        <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-indigo-500/30 bg-indigo-500/[0.04] p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Ready to synthesize your week
            </p>
            <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
              Generate a concise AI report analyzing your 7-day momentum, subject balance, and priority adjustments.
            </p>
          </div>
          <button
            type="button"
            disabled={!isOnline || aiServerAvailable === false}
            onClick={() => void handleGenerateReport()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Generate Report</span>
          </button>
        </div>
      )}

      {onOpenSmartInsights && (
        <div className="mt-4 flex justify-end border-t border-zinc-200 pt-3 dark:border-zinc-800/80">
          <button
            type="button"
            onClick={onOpenSmartInsights}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300"
          >
            <span>Open full Smart Insights &amp; Coach</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};
