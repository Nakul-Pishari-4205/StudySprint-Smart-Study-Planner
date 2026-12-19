import {
  AmbientSoundState,
  ExamCountdown,
  FocusTimerState,
  NavSection,
  PlannedStudyBlock,
  StudySession,
  StudyTask,
} from '../types/study';
import { CONFIDENCE_LABELS, DashboardAnalytics } from './analytics';
import {
  daysBetweenLocalDates,
  formatHoursClean,
  formatMinutesAsDuration,
  formatReadableDate,
  formatTimeRange,
  getCurrentWeekDaysMonToSun,
  getLocalDateString,
} from './dateUtils';

export interface BoxDetailMetric {
  label: string;
  value: string;
}

export interface BoxDetailRow {
  title: string;
  meta: string;
  value: string;
}

export interface BoxDetailContent {
  id: string;
  category: string;
  title: string;
  summary: string;
  calculationNote: string;
  metrics: BoxDetailMetric[];
  rowsTitle?: string;
  rows: BoxDetailRow[];
  actionLabel?: string;
  actionSection?: NavSection;
}

export function buildBoxDetailContent(
  boxId: string,
  analytics: DashboardAnalytics,
  sessions: StudySession[],
  exams: ExamCountdown[],
  focusTimer: FocusTimerState,
  ambientSound?: AmbientSoundState,
  tasks: StudyTask[] = [],
  plannerBlocks: PlannedStudyBlock[] = []
): BoxDetailContent | null {
  const todayStr = getLocalDateString();
  const byConf = [...analytics.subjectStatsAllTime].sort(
    (a, b) => b.averageConfidence - a.averageConfidence
  );

  switch (boxId) {
    case 'kpi-7d-hours':
      return {
        id: boxId,
        category: 'Dashboard KPI',
        title: 'Study Hours (Last 7 Days)',
        summary: `You have logged ${formatHoursClean(analytics.totalHoursLast7Days)} hours (${formatMinutesAsDuration(analytics.totalMinutesLast7Days)}) across ${analytics.sessionsCountLast7Days} ${analytics.sessionsCountLast7Days === 1 ? 'session' : 'sessions'} in the current 7-day rolling window.`,
        calculationNote:
          'Calculated from all non-future study sessions dated from 6 calendar days ago through today (inclusive).',
        metrics: [
          {
            label: '7-Day Total',
            value: `${formatHoursClean(analytics.totalHoursLast7Days)} hrs`,
          },
          {
            label: 'Previous 7 Days',
            value: `${formatHoursClean(analytics.previous7DaysHours)} hrs`,
          },
          {
            label: 'Week-over-Week',
            value: `${analytics.weekOverWeekDeltaHours >= 0 ? '+' : ''}${formatHoursClean(analytics.weekOverWeekDeltaHours)} hrs`,
          },
          {
            label: 'All-Time Total',
            value: `${formatHoursClean(analytics.totalHoursAllTime)} hrs`,
          },
        ],
        rowsTitle: 'Day-by-Day Breakdown (Last 7 Days)',
        rows: analytics.dailyActivityLast7Days.map((d) => ({
          title: d.fullLabel,
          meta: `${d.sessions} ${d.sessions === 1 ? 'session' : 'sessions'}`,
          value: d.minutes > 0 ? formatMinutesAsDuration(d.minutes) : '0m',
        })),
        actionLabel: 'Open Analytics',
        actionSection: 'analytics',
      };

    case 'kpi-7d-sessions':
      return {
        id: boxId,
        category: 'Dashboard KPI',
        title: 'Study Sessions & Streak',
        summary: `You completed ${analytics.sessionsCountLast7Days} study ${analytics.sessionsCountLast7Days === 1 ? 'session' : 'sessions'} over the last 7 days, staying active on ${analytics.activeDaysLast7Days} out of 7 days.`,
        calculationNote:
          'Current streak counts consecutive local calendar days with at least one logged session ending today or yesterday.',
        metrics: [
          {
            label: '7-Day Sessions',
            value: String(analytics.sessionsCountLast7Days),
          },
          {
            label: 'All-Time Sessions',
            value: String(sessions.length),
          },
          {
            label: 'Current Streak',
            value: `${analytics.studyStreakDays} ${analytics.studyStreakDays === 1 ? 'day' : 'days'}`,
          },
          {
            label: 'Longest Streak',
            value: `${analytics.longestStudyStreakDays} ${analytics.longestStudyStreakDays === 1 ? 'day' : 'days'}`,
          },
        ],
        rowsTitle: 'Latest Sessions',
        rows: sessions.slice(0, 5).map((s) => ({
          title: s.subject,
          meta: `${formatReadableDate(s.date)}${s.topic ? ` · ${s.topic}` : ''}`,
          value: `${formatMinutesAsDuration(s.minutes)} · ${s.confidence}/5`,
        })),
        actionLabel: 'Manage Sessions',
        actionSection: 'sessions',
      };

    case 'kpi-avg-confidence':
      return {
        id: boxId,
        category: 'Dashboard KPI',
        title: 'Average Confidence Rating',
        summary:
          analytics.averageConfidenceAllTime !== null
            ? `Your overall confidence averages ${analytics.averageConfidenceAllTime.toFixed(2)} / 5 across ${sessions.length} recorded sessions.`
            : 'No sessions logged yet to compute confidence ratings.',
        calculationNote:
          'Averages the 1–5 self-assessed confidence rating across all recorded sessions (and compares it against the last 7 days).',
        metrics: [
          {
            label: 'All-Time Avg',
            value:
              analytics.averageConfidenceAllTime !== null
                ? `${analytics.averageConfidenceAllTime.toFixed(1)} / 5`
                : '—',
          },
          {
            label: 'Last 7 Days Avg',
            value:
              analytics.averageConfidenceLast7Days !== null
                ? `${analytics.averageConfidenceLast7Days.toFixed(1)} / 5`
                : '—',
          },
          {
            label: 'Strongest Subject',
            value: byConf[0]
              ? `${byConf[0].subject} (${byConf[0].averageConfidence.toFixed(1)})`
              : '—',
          },
          {
            label: 'Weakest Subject',
            value: analytics.weakestSubject
              ? `${analytics.weakestSubject.subject} (${analytics.weakestSubject.averageConfidence.toFixed(1)})`
              : '—',
          },
        ],
        rowsTitle: 'Confidence Distribution',
        rows: analytics.confidenceDistribution.map((c) => ({
          title: `${c.rating} · ${c.label}`,
          meta: 'Total recorded sessions',
          value: `${c.count} ${c.count === 1 ? 'session' : 'sessions'}`,
        })),
        actionLabel: 'View Confidence Radar',
        actionSection: 'analytics',
      };

    case 'kpi-goal-completion':
    case 'weekly-progress':
    case 'analytics-weekly-target':
      return {
        id: boxId,
        category: 'Goal Tracking',
        title: 'Weekly Study Target Progress',
        summary: analytics.goalAchieved
          ? `Congratulations! You reached your ${formatHoursClean(analytics.weeklyGoalHours)}-hour weekly target with ${formatHoursClean(analytics.totalHoursLast7Days)} hours logged.`
          : `You are ${analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}% toward your ${formatHoursClean(analytics.weeklyGoalHours)}-hour target, with ${formatHoursClean(analytics.remainingGoalHours)} hours remaining.`,
        calculationNote:
          'Weekly completion divides your last 7 days of study hours by your configured weekly target in Goals.',
        metrics: [
          {
            label: 'Weekly Target',
            value: `${formatHoursClean(analytics.weeklyGoalHours)} hrs`,
          },
          {
            label: 'Completed (7d)',
            value: `${formatHoursClean(analytics.totalHoursLast7Days)} hrs`,
          },
          {
            label: 'Remaining',
            value: `${formatHoursClean(analytics.remainingGoalHours)} hrs`,
          },
          {
            label: 'Completion',
            value: `${analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%`,
          },
        ],
        rowsTitle: 'Last 7 Days Daily Pace',
        rows: analytics.dailyActivityLast7Days.map((d) => ({
          title: d.fullLabel,
          meta: `${d.sessions} ${d.sessions === 1 ? 'session' : 'sessions'}`,
          value: formatMinutesAsDuration(d.minutes),
        })),
        actionLabel: 'Adjust Weekly Goal',
        actionSection: 'goals',
      };

    case 'study-milestones': {
      const unlocked = analytics.milestones.filter((m) => m.unlocked).length;
      const totalTiers = analytics.milestones.length;
      return {
        id: boxId,
        category: 'Achievements',
        title: 'Study Milestones (5h to 500h)',
        summary: `You have logged ${formatHoursClean(analytics.totalHoursAllTime)} total study hours and unlocked ${unlocked} of ${totalTiers} milestone badges.`,
        calculationNote:
          'Milestones unlock permanently as your cumulative all-time study hours cross 5, 10, 25, 50, 100, 150, 250, and 500 hours. Exact unlock dates track the session date where each threshold was crossed.',
        metrics: [
          {
            label: 'Total Hours Logged',
            value: `${formatHoursClean(analytics.totalHoursAllTime)} hrs`,
          },
          {
            label: 'Badges Unlocked',
            value: `${unlocked} / ${totalTiers}`,
          },
        ],
        rowsTitle: 'All Milestone Tiers',
        rows: analytics.milestones.map((m) => ({
          title: `${m.title} (${m.hoursRequired}h)`,
          meta: m.subtitle,
          value: m.unlocked
            ? `Unlocked${m.unlockedDate ? ` · ${formatReadableDate(m.unlockedDate)}` : ''}`
            : `${Math.floor(m.progressPercent)}% · ${formatHoursClean(m.hoursRemaining)}h left`,
        })),
        actionLabel: 'Log Study Session',
        actionSection: 'sessions',
      };
    }

    case 'subject-chart':
    case 'analytics-subjects-covered':
    case 'analytics-subject-table':
      return {
        id: boxId,
        category: 'Subject Distribution',
        title: 'Subject-Wise Study Breakdown',
        summary: `Across all recorded logs, you have studied ${analytics.subjectStatsAllTime.length} ${analytics.subjectStatsAllTime.length === 1 ? 'subject' : 'subjects'} totaling ${formatHoursClean(analytics.totalHoursAllTime)} hours.`,
        calculationNote:
          'Subjects are sorted by total minutes logged. Share % reflects each subject’s portion of your all-time recorded minutes.',
        metrics: [
          {
            label: 'Subjects Covered',
            value: String(analytics.subjectStatsAllTime.length),
          },
          {
            label: 'Most Studied',
            value: analytics.mostStudiedSubjectAllTime
              ? `${analytics.mostStudiedSubjectAllTime.subject} (${formatHoursClean(analytics.mostStudiedSubjectAllTime.totalHours)}h)`
              : '—',
          },
          {
            label: 'Least Studied',
            value: analytics.leastStudiedSubjectAllTime
              ? `${analytics.leastStudiedSubjectAllTime.subject} (${formatHoursClean(analytics.leastStudiedSubjectAllTime.totalHours)}h)`
              : '—',
          },
          {
            label: 'All-Time Hours',
            value: `${formatHoursClean(analytics.totalHoursAllTime)} hrs`,
          },
        ],
        rowsTitle: 'Subject Performance Summary',
        rows: analytics.subjectStatsAllTime.map((st) => ({
          title: st.subject,
          meta: `${st.sessionsCount} ${st.sessionsCount === 1 ? 'session' : 'sessions'} · Avg ${st.averageConfidence.toFixed(1)}/5`,
          value: formatMinutesAsDuration(st.totalMinutes),
        })),
        actionLabel: 'Open Analytics',
        actionSection: 'analytics',
      };

    case 'weakest-subject': {
      const weakest = analytics.weakestSubject;
      const relatedSessions = weakest
        ? sessions.filter((s) => s.subject === weakest.subject).slice(0, 5)
        : [];
      return {
        id: boxId,
        category: 'Priority Subject',
        title: weakest
          ? `Weakest Subject · ${weakest.subject}`
          : 'Weakest Subject',
        summary: weakest
          ? `${weakest.subject} currently has the lowest average confidence (${weakest.averageConfidence.toFixed(1)}/5) across ${weakest.sessionsCount} ${weakest.sessionsCount === 1 ? 'session' : 'sessions'}.`
          : 'No subjects logged yet. Add study sessions with confidence ratings to identify your weakest subject.',
        calculationNote:
          'Determined by sorting studied subjects by lowest average confidence rating (with total minutes and session count as tie-breakers).',
        metrics: weakest
          ? [
              {
                label: 'Avg Confidence',
                value: `${weakest.averageConfidence.toFixed(1)} / 5`,
              },
              {
                label: 'Total Time',
                value: formatMinutesAsDuration(weakest.totalMinutes),
              },
              {
                label: 'Sessions',
                value: String(weakest.sessionsCount),
              },
              {
                label: 'Last Studied',
                value:
                  weakest.daysSinceLastStudied === 0
                    ? 'Today'
                    : `${weakest.daysSinceLastStudied}d ago`,
              },
            ]
          : [],
        rowsTitle: weakest ? `Recent ${weakest.subject} Sessions` : undefined,
        rows: relatedSessions.map((s) => ({
          title: s.topic || s.subject,
          meta: formatReadableDate(s.date),
          value: `${formatMinutesAsDuration(s.minutes)} · ${s.confidence}/5`,
        })),
        actionLabel: 'View Study Coach',
        actionSection: 'insights',
      };
    }

    case 'focus-timer': {
      const clock = `${String(Math.floor(focusTimer.secondsLeft / 60)).padStart(
        2,
        '0'
      )}:${String(focusTimer.secondsLeft % 60).padStart(2, '0')}`;
      const soundLabels: Record<string, string> = {
        rain: 'Rain',
        cafe: 'Cafe',
        white: 'White Noise',
        forest: 'Forest',
        fireplace: 'Fireplace',
        ocean: 'Ocean',
      };
      const soundLabel = ambientSound
        ? (soundLabels[ambientSound.sound] ?? 'Rain')
        : 'Rain';
      const ambientSummary = ambientSound
        ? ambientSound.isPlaying
          ? `${soundLabel} (${Math.round(ambientSound.volume * 100)}%)`
          : `${soundLabel} (Paused)`
        : 'Rain / Cafe / White Noise / Forest / Fireplace / Ocean';
      return {
        id: boxId,
        category: 'Productivity Tool',
        title: 'Persistent Focus Timer & Ambient Audio',
        summary: `Currently set to ${focusTimer.mode === 'focus' ? `Focus (${focusTimer.subject})` : focusTimer.mode === 'shortBreak' ? 'Short Break' : 'Long Break'} with ${clock} remaining and ${ambientSummary} ambient sound.`,
        calculationNote:
          'Uses wall-clock timing and built-in Web Audio synthesis (Rain, Cafe, White Noise, Forest, Fireplace, Ocean) so both your countdown and focus soundscape stay active across tabs.',
        metrics: [
          {
            label: 'Focus Length',
            value: `${focusTimer.focusMinutes} min`,
          },
          {
            label: 'Short Break',
            value: `${focusTimer.shortBreakMinutes} min`,
          },
          {
            label: 'Long Break',
            value: `${focusTimer.longBreakMinutes} min`,
          },
          {
            label: 'Ambient Sound',
            value: ambientSummary,
          },
        ],
        rows: [],
        actionLabel: 'Open Full Timer Controls',
        actionSection: 'goals',
      };
    }

    case 'upcoming-exams': {
      const sorted = [...exams].sort((a, b) => a.date.localeCompare(b.date));
      return {
        id: boxId,
        category: 'Exam Tracker',
        title: 'Exam Countdown Overview',
        summary:
          sorted.length > 0
            ? `Tracking ${sorted.length} scheduled ${sorted.length === 1 ? 'examination' : 'examinations'} in chronological order.`
            : 'No examinations scheduled yet. Add exam dates in Goals & Study Tools to track days remaining.',
        calculationNote:
          'Exams within 7 days are highlighted as approaching, and exams within 3 days are highlighted as urgent.',
        metrics: [
          {
            label: 'Total Scheduled',
            value: String(sorted.length),
          },
          {
            label: 'Approaching (<= 7d)',
            value: String(
              sorted.filter((e) => {
                const d = daysBetweenLocalDates(todayStr, e.date);
                return d >= 0 && d <= 7;
              }).length
            ),
          },
        ],
        rowsTitle: 'Scheduled Examinations',
        rows: sorted.map((exam) => {
          const d = daysBetweenLocalDates(todayStr, exam.date);
          return {
            title: `${exam.name}${exam.subject ? ` · ${exam.subject}` : ''}`,
            meta: formatReadableDate(exam.date),
            value:
              d < 0
                ? 'Completed'
                : d === 0
                  ? 'Today'
                  : d === 1
                    ? '1 day left'
                    : `${d} days left`,
          };
        }),
        actionLabel: 'Manage Exams in Goals',
        actionSection: 'goals',
      };
    }

    case 'smart-coach-summary':
      return {
        id: boxId,
        category: 'Study Coach',
        title: 'Study Coach & Revision Priorities',
        summary: `Generated ${analytics.coachObservations.length} data observations, ${analytics.coachSuggestions.length} actionable recommendations, and ${analytics.revisionReminders.length} revision reminders from your logs.`,
        calculationNote:
          'Revision reminders flag any subject inactive for 3+ days or averaging below 3.5/5 confidence.',
        metrics: [
          {
            label: 'Revision Reminders',
            value: String(analytics.revisionReminders.length),
          },
          {
            label: 'Coach Tips',
            value: String(analytics.coachSuggestions.length),
          },
        ],
        rowsTitle: 'Actionable Recommendations',
        rows: analytics.coachSuggestions.map((item) => ({
          title: item.title,
          meta: item.recommendation,
          value: item.actionSubject ?? 'General',
        })),
        actionLabel: 'Open Smart Insights',
        actionSection: 'insights',
      };

    case 'smart-alerts':
      return {
        id: boxId,
        category: 'Smart Alerts',
        title: 'Active Study Alerts & Reminders',
        summary: `Currently monitoring ${analytics.alerts.length} active alert ${analytics.alerts.length === 1 ? 'message' : 'messages'} based on subject recency and weekly target pacing.`,
        calculationNote:
          'Inactivity alerts trigger when a previously studied subject has no session in 3+ calendar days and clear automatically once a recent session is added.',
        metrics: [
          {
            label: 'Active Alerts',
            value: String(analytics.alerts.length),
          },
          {
            label: 'Goal Status',
            value: analytics.goalAchieved ? 'Target Met' : 'In Progress',
          },
        ],
        rowsTitle: 'Current Alerts',
        rows: analytics.alerts.map((a) => ({
          title: a.title,
          meta: a.message,
          value: a.subject ?? 'Weekly Goal',
        })),
        actionLabel: 'Open Smart Insights',
        actionSection: 'insights',
      };

    case 'recent-sessions':
      return {
        id: boxId,
        category: 'Study History',
        title: 'Recent Study Sessions',
        summary: `Showing your latest study sessions out of ${sessions.length} total saved records.`,
        calculationNote:
          'Sessions are stored locally in browser LocalStorage and sorted newest date first.',
        metrics: [
          {
            label: 'Total Saved',
            value: String(sessions.length),
          },
          {
            label: 'Avg Session Length',
            value: `${analytics.averageSessionMinutesAllTime} min`,
          },
        ],
        rowsTitle: 'Most Recent Entries',
        rows: sessions.slice(0, 6).map((s) => ({
          title: `${s.subject}${s.topic ? ` · ${s.topic}` : ''}`,
          meta: formatReadableDate(s.date),
          value: `${formatMinutesAsDuration(s.minutes)} · ${s.confidence}/5`,
        })),
        actionLabel: 'View Full History',
        actionSection: 'sessions',
      };

    case 'analytics-total-time':
    case 'analytics-total-sessions':
    case 'analytics-avg-length':
      return {
        id: boxId,
        category: 'Analytics Summary',
        title: 'All-Time Study Volume Summary',
        summary: `You have logged ${formatHoursClean(analytics.totalHoursAllTime)} total hours across ${sessions.length} study sessions, averaging ${analytics.averageSessionMinutesAllTime} minutes per session.`,
        calculationNote:
          'Aggregates all valid non-future sessions stored in your browser.',
        metrics: [
          {
            label: 'All-Time Hours',
            value: `${formatHoursClean(analytics.totalHoursAllTime)} hrs`,
          },
          {
            label: 'Total Minutes',
            value: formatMinutesAsDuration(analytics.totalMinutesAllTime),
          },
          {
            label: 'Total Sessions',
            value: String(sessions.length),
          },
          {
            label: 'Avg Length',
            value: `${analytics.averageSessionMinutesAllTime}m`,
          },
        ],
        rowsTitle: 'Top Studied Subjects',
        rows: analytics.subjectStatsAllTime.slice(0, 6).map((st) => ({
          title: st.subject,
          meta: `${st.sessionsCount} sessions`,
          value: formatMinutesAsDuration(st.totalMinutes),
        })),
      };

    case 'analytics-daily-activity':
    case 'analytics-activity-calendar':
      return {
        id: boxId,
        category: 'Consistency',
        title: '7-Day Daily Study Activity',
        summary: `You studied on ${analytics.activeDaysLast7Days} of the last 7 calendar days for a total of ${formatMinutesAsDuration(analytics.totalMinutesLast7Days)}.`,
        calculationNote:
          'Each day cell tracks total minutes and session count for that local calendar date.',
        metrics: [
          {
            label: 'Active Days',
            value: `${analytics.activeDaysLast7Days} / 7`,
          },
          {
            label: 'Current Streak',
            value: `${analytics.studyStreakDays}d`,
          },
          {
            label: 'Longest Streak',
            value: `${analytics.longestStudyStreakDays}d`,
          },
          {
            label: '7-Day Total',
            value: formatMinutesAsDuration(analytics.totalMinutesLast7Days),
          },
        ],
        rowsTitle: 'Daily Log Totals',
        rows: analytics.dailyActivityLast7Days.map((d) => ({
          title: d.fullLabel,
          meta: `${d.sessions} ${d.sessions === 1 ? 'session' : 'sessions'}`,
          value: formatMinutesAsDuration(d.minutes),
        })),
      };

    case 'analytics-confidence-radar':
    case 'analytics-confidence-dist':
      return {
        id: boxId,
        category: 'Confidence Analytics',
        title: 'Subject Confidence Comparison',
        summary:
          analytics.averageConfidenceAllTime !== null
            ? `Compares average confidence (1–5) across all ${analytics.subjectStatsAllTime.length} studied subjects. Overall average is ${analytics.averageConfidenceAllTime.toFixed(2)}/5.`
            : 'No confidence ratings recorded yet.',
        calculationNote:
          'The radar chart plots each subject’s mean confidence score from 0 to 5, making low-confidence subjects stand out immediately for revision.',
        metrics: [
          {
            label: 'Overall Avg',
            value:
              analytics.averageConfidenceAllTime !== null
                ? `${analytics.averageConfidenceAllTime.toFixed(1)} / 5`
                : '—',
          },
          {
            label: 'Highest Rated',
            value: byConf[0]
              ? `${byConf[0].subject} (${byConf[0].averageConfidence.toFixed(1)})`
              : '—',
          },
          {
            label: 'Lowest Rated',
            value: analytics.weakestSubject
              ? `${analytics.weakestSubject.subject} (${analytics.weakestSubject.averageConfidence.toFixed(1)})`
              : '—',
          },
          {
            label: 'Subjects Rated',
            value: String(analytics.subjectStatsAllTime.length),
          },
        ],
        rowsTitle: 'Subject Confidence Ranking',
        rows: byConf.map((st) => {
          const lvl = Math.min(5, Math.max(1, Math.round(st.averageConfidence))) as
            | 1
            | 2
            | 3
            | 4
            | 5;
          return {
            title: st.subject,
            meta: `${st.sessionsCount} ${st.sessionsCount === 1 ? 'session' : 'sessions'} · ${CONFIDENCE_LABELS[lvl]}`,
            value: `${st.averageConfidence.toFixed(2)} / 5`,
          };
        }),
      };

    case 'daily-streak': {
      const unlocked = analytics.streakMilestones.filter((m) => m.unlocked).length;
      const totalTiers = analytics.streakMilestones.length;
      return {
        id: boxId,
        category: 'Consistency & Streaks',
        title: 'Daily Study Streak Tracker',
        summary: `Current streak is ${analytics.studyStreakDays} ${analytics.studyStreakDays === 1 ? 'day' : 'days'} (longest record: ${analytics.longestStudyStreakDays}d). ${unlocked} of ${totalTiers} streak milestones unlocked.`,
        calculationNote:
          'Counts consecutive local calendar days with at least one logged session. Whenever your active streak increases, the streak badge pulses with a multi-color glow and reaching 3, 7, 14, 30, 60, or 100 consecutive days triggers confetti.',
        metrics: [
          {
            label: 'Current Streak',
            value: `${analytics.studyStreakDays}d`,
          },
          {
            label: 'Longest Streak',
            value: `${analytics.longestStudyStreakDays}d`,
          },
          {
            label: "Today's Status",
            value: analytics.studiedToday ? 'Logged' : 'Pending',
          },
          {
            label: 'Tiers Unlocked',
            value: `${unlocked} / ${totalTiers}`,
          },
        ],
        rowsTitle: 'Daily Streak Milestone Tiers',
        rows: analytics.streakMilestones.map((m) => ({
          title: `${m.title} (${m.daysRequired}d)`,
          meta: m.subtitle,
          value: m.unlocked
            ? 'Unlocked'
            : `${m.daysRemaining} ${m.daysRemaining === 1 ? 'day' : 'days'} left`,
        })),
        actionLabel: 'View Streak Calendar in Goals',
        actionSection: 'goals',
      };
    }

    case 'streak-calendar-30d': {
      const studiedDays = analytics.dailyActivityLast30Days.filter(
        (d) => d.studied
      );
      return {
        id: boxId,
        category: '30-Day Consistency',
        title: '30-Day Study Consistency Calendar',
        summary: `Active on ${analytics.activeDaysLast30Days} of the last 30 days (${formatMinutesAsDuration(analytics.totalMinutesLast30Days)} total) and reached your ${analytics.dailyStreakGoalMinutes}-minute daily goal on ${analytics.goalMetDaysLast30Days} days.`,
        calculationNote: `Every calendar day with at least 1 minute logged counts as studied; days reaching your configurable ${analytics.dailyStreakGoalMinutes}-minute target are marked as Goal Met. The Start flag marks your earliest logged day in the 30-day window.`,
        metrics: [
          {
            label: 'Active Days (30d)',
            value: `${analytics.activeDaysLast30Days} / 30`,
          },
          {
            label: `Goal Met (${analytics.dailyStreakGoalMinutes}m+)`,
            value: `${analytics.goalMetDaysLast30Days} / 30`,
          },
          {
            label: 'Started (30d)',
            value: analytics.startedInLast30DaysDate
              ? formatReadableDate(analytics.startedInLast30DaysDate)
              : 'Not yet',
          },
          {
            label: '30-Day Volume',
            value: formatMinutesAsDuration(analytics.totalMinutesLast30Days),
          },
        ],
        rowsTitle: 'Active Study Days (Most Recent First)',
        rows: [...studiedDays]
          .reverse()
          .slice(0, 10)
          .map((d) => ({
            title: `${d.fullLabel}${d.isStartInWindow ? ' · Start in 30d' : ''}`,
            meta: `${d.sessions} ${d.sessions === 1 ? 'session' : 'sessions'}${
              d.subjects.length > 0 ? ` · ${d.subjects.join(', ')}` : ''
            }`,
            value: `${formatMinutesAsDuration(d.minutes)} · ${
              d.goalMet ? 'Goal Met' : 'Light'
            }`,
          })),
      };
    }

    case 'study-tasks': {
      const completed = tasks.filter((t) => t.completed).length;
      const pending = tasks.length - completed;
      return {
        id: boxId,
        category: 'Daily Planning',
        title: 'Daily Study Checklist',
        summary:
          tasks.length > 0
            ? `Tracking ${tasks.length} study ${tasks.length === 1 ? 'task' : 'tasks'}: ${completed} completed and ${pending} remaining.`
            : 'No checklist tasks added yet. Add bite-sized study items on the dashboard to organize your next sprint.',
        calculationNote:
          'Tasks are stored locally in browser LocalStorage and included in full JSON backups exported from Settings.',
        metrics: [
          {
            label: 'Total Tasks',
            value: String(tasks.length),
          },
          {
            label: 'Completed',
            value: String(completed),
          },
          {
            label: 'Remaining',
            value: String(pending),
          },
        ],
        rowsTitle: 'Checklist Items',
        rows: tasks.slice(0, 8).map((t) => ({
          title: t.title,
          meta: t.subject || 'General',
          value: t.completed ? 'Done' : 'Pending',
        })),
      };
    }

    case 'today-planner': {
      const weekSlots = getCurrentWeekDaysMonToSun();
      const todaySlot = weekSlots.find((s) => s.isToday) ?? weekSlots[0];
      const todayBlocks = plannerBlocks
        .filter((b) => b.dayOfWeek === todaySlot.dayOfWeek)
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      const completedToday = todayBlocks.filter((b) =>
        b.completedDates.includes(todaySlot.date)
      ).length;
      const totalMinutesWeek = plannerBlocks.reduce(
        (acc, b) => acc + b.durationMinutes,
        0
      );

      return {
        id: boxId,
        category: 'Weekly Timetable',
        title: `Study Planner · ${todaySlot.fullDay}`,
        summary:
          todayBlocks.length > 0
            ? `${completedToday} of ${todayBlocks.length} blocks completed today (${plannerBlocks.length} total scheduled across the week).`
            : `No blocks scheduled for ${todaySlot.fullDay}. You have ${plannerBlocks.length} blocks planned across the rest of the week.`,
        calculationNote:
          'Recurring weekly study blocks reset completion checkboxes automatically at the start of each calendar week while keeping each block’s time slot and subject.',
        metrics: [
          {
            label: "Today's Blocks",
            value: `${completedToday} / ${todayBlocks.length}`,
          },
          {
            label: 'Weekly Blocks',
            value: String(plannerBlocks.length),
          },
          {
            label: 'Weekly Planned Time',
            value: formatMinutesAsDuration(totalMinutesWeek),
          },
        ],
        rowsTitle:
          todayBlocks.length > 0 ? "Today's Planned Blocks" : 'Weekly Schedule',
        rows: (todayBlocks.length > 0 ? todayBlocks : plannerBlocks.slice(0, 8)).map(
          (b) => {
            const slot = weekSlots.find((s) => s.dayOfWeek === b.dayOfWeek);
            return {
              title: `${b.subject}${b.topic ? ` · ${b.topic}` : ''}`,
              meta: `${slot ? slot.shortDay : ''} · ${formatTimeRange(
                b.startTime,
                b.durationMinutes
              )}`,
              value: formatMinutesAsDuration(b.durationMinutes),
            };
          }
        ),
        actionLabel: 'Open Study Planner',
        actionSection: 'planner',
      };
    }

    default:
      return null;
  }
}
