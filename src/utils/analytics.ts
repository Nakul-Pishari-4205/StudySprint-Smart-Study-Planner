import {
  CoachObservation,
  CoachSuggestion,
  ConfidenceDistributionPoint,
  ConfidenceLevel,
  DailyActivityPoint,
  DailyStreak30DayPoint,
  MilestoneHours,
  RevisionReminder,
  SmartAlert,
  StreakMilestone,
  StreakMilestoneDays,
  StudyMilestone,
  StudySession,
  SubjectSessionGoalProgress,
  SubjectStats,
} from '../types/study';
import {
  daysBetweenLocalDates,
  formatHoursClean,
  formatShortWeekdayDate,
  getLastNDaysDates,
  getLocalDateString,
  isValidCalendarDate,
  isWithinLastNDays,
  isWithinPrevious7Days,
  parseLocalDate,
  shiftLocalDate,
} from './dateUtils';

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  1: 'Very Low',
  2: 'Low',
  3: 'Moderate',
  4: 'Good',
  5: 'Strong',
};

export interface DashboardAnalytics {
  last7DaysSessions: StudySession[];
  totalMinutesLast7Days: number;
  totalHoursLast7Days: number;
  sessionsCountLast7Days: number;
  averageConfidenceAllTime: number | null;
  averageConfidenceLast7Days: number | null;
  weeklyGoalHours: number;
  weeklyGoalCompletionTarget: number;
  remainingGoalHours: number;
  goalCompletionPercent: number;
  goalAchieved: boolean;
  goalCompletionTargetReached: boolean;
  subjectSessionGoalProgress: SubjectSessionGoalProgress[];
  subjectStatsLast7Days: SubjectStats[];
  subjectStatsAllTime: SubjectStats[];
  weakestSubject: SubjectStats | null;
  mostStudiedSubject7Days: SubjectStats | null;
  leastStudiedSubject7Days: SubjectStats | null;
  mostStudiedSubjectAllTime: SubjectStats | null;
  leastStudiedSubjectAllTime: SubjectStats | null;
  dailyActivityLast7Days: DailyActivityPoint[];
  dailyActivityLast30Days: DailyStreak30DayPoint[];
  dailyStreakGoalMinutes: number;
  activeDaysLast30Days: number;
  goalMetDaysLast30Days: number;
  totalMinutesLast30Days: number;
  startedInLast30DaysDate: string | null;
  firstEverSessionDate: string | null;
  confidenceDistribution: ConfidenceDistributionPoint[];
  activeDaysLast7Days: number;
  previous7DaysHours: number;
  weekOverWeekDeltaHours: number;
  weekOverWeekDeltaPercent: number | null;
  studyStreakDays: number;
  longestStudyStreakDays: number;
  studiedToday: boolean;
  alerts: SmartAlert[];
  revisionReminders: RevisionReminder[];
  coachObservations: CoachObservation[];
  coachSuggestions: CoachSuggestion[];
  milestones: StudyMilestone[];
  streakMilestones: StreakMilestone[];
  totalMinutesAllTime: number;
  totalHoursAllTime: number;
  averageSessionMinutesAllTime: number;
}

function buildSubjectStats(
  sessions: StudySession[],
  todayStr: string
): SubjectStats[] {
  const map = new Map<
    string,
    {
      minutes: number;
      count: number;
      confidenceSum: number;
      lastDate: string;
    }
  >();

  for (const s of sessions) {
    const key = s.subject.trim();
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        minutes: s.minutes,
        count: 1,
        confidenceSum: s.confidence,
        lastDate: s.date,
      });
    } else {
      existing.minutes += s.minutes;
      existing.count += 1;
      existing.confidenceSum += s.confidence;
      if (s.date > existing.lastDate) {
        existing.lastDate = s.date;
      }
    }
  }

  const list: SubjectStats[] = [];
  for (const [subject, data] of map.entries()) {
    const daysSince = Math.max(
      0,
      daysBetweenLocalDates(data.lastDate, todayStr)
    );
    list.push({
      subject,
      totalMinutes: Math.round(data.minutes * 10) / 10,
      totalHours: Math.round((data.minutes / 60) * 100) / 100,
      sessionsCount: data.count,
      averageConfidence:
        Math.round((data.confidenceSum / data.count) * 100) / 100,
      lastStudiedDate: data.lastDate,
      daysSinceLastStudied: daysSince,
    });
  }

  return list.sort((a, b) => b.totalMinutes - a.totalMinutes);
}

export function computeStudyStreak(
  sessions: StudySession[],
  todayStr: string,
  streakFreezeDates: string[] = []
): number {
  const studiedDates = new Set(
    sessions.filter((s) => s.date <= todayStr).map((s) => s.date)
  );
  if (studiedDates.size === 0) return 0;

  const frozenDates = new Set(
    streakFreezeDates.filter((d) => isValidCalendarDate(d) && d <= todayStr)
  );

  let cursor = todayStr;
  if (!studiedDates.has(cursor) && !frozenDates.has(cursor)) {
    const yesterdayStr = shiftLocalDate(todayStr, -1);
    if (!studiedDates.has(yesterdayStr) && !frozenDates.has(yesterdayStr)) {
      return 0;
    }
    cursor = yesterdayStr;
  }

  let streak = 0;
  let guard = 0;
  while ((studiedDates.has(cursor) || frozenDates.has(cursor)) && guard < 3650) {
    if (studiedDates.has(cursor)) {
      streak += 1;
    }
    cursor = shiftLocalDate(cursor, -1);
    guard += 1;
  }
  return streak;
}

export function computeLongestStudyStreak(
  sessions: StudySession[],
  todayStr: string,
  streakFreezeDates: string[] = []
): number {
  const studiedDates = new Set(
    sessions.filter((s) => s.date <= todayStr).map((s) => s.date)
  );
  if (studiedDates.size === 0) return 0;

  const frozenDates = new Set(
    streakFreezeDates.filter((d) => isValidCalendarDate(d) && d <= todayStr)
  );

  const coveredDates = Array.from(
    new Set([...studiedDates, ...frozenDates])
  ).sort((a, b) => a.localeCompare(b));

  let longest = 0;
  let current = studiedDates.has(coveredDates[0]) ? 1 : 0;
  if (current > longest) longest = current;

  for (let i = 1; i < coveredDates.length; i++) {
    const expectedNext = shiftLocalDate(coveredDates[i - 1], 1);
    const studiedThisDay = studiedDates.has(coveredDates[i]);
    if (coveredDates[i] === expectedNext) {
      if (studiedThisDay) {
        current += 1;
        if (current > longest) {
          longest = current;
        }
      }
    } else {
      current = studiedThisDay ? 1 : 0;
      if (current > longest) {
        longest = current;
      }
    }
  }

  return longest;
}

export function computeAnalytics(
  sessions: StudySession[],
  weeklyGoalHours: number,
  referenceDate: Date = new Date(),
  weeklyGoalCompletionTarget: number = 100,
  subjectSessionGoals: Record<string, number> = {},
  dailyStreakGoalMinutes: number = 10,
  streakFreezeDates: string[] = []
): DashboardAnalytics {
  const todayStr = getLocalDateString(referenceDate);
  const safeGoal =
    Number.isFinite(weeklyGoalHours) && weeklyGoalHours > 0
      ? weeklyGoalHours
      : 10;
  const safeCompletionTarget =
    Number.isFinite(weeklyGoalCompletionTarget) &&
    weeklyGoalCompletionTarget >= 1 &&
    weeklyGoalCompletionTarget <= 200
      ? Math.round(weeklyGoalCompletionTarget * 10) / 10
      : 100;
  const safeDailyStreakGoalMinutes =
    Number.isFinite(dailyStreakGoalMinutes) &&
    Number.isInteger(dailyStreakGoalMinutes) &&
    dailyStreakGoalMinutes >= 1 &&
    dailyStreakGoalMinutes <= 720
      ? dailyStreakGoalMinutes
      : 10;

  // Exclude any invalid or accidentally stored future sessions from current week stats
  const nonFutureSessions = sessions.filter(
    (s) => isValidCalendarDate(s.date) && s.date.trim() <= todayStr
  );
  const last7DaysSessions = nonFutureSessions.filter((s) =>
    isWithinLastNDays(s.date, 7, referenceDate)
  );
  const previous7DaysSessions = nonFutureSessions.filter((s) =>
    isWithinPrevious7Days(s.date, referenceDate)
  );

  const totalMinutesLast7Days = last7DaysSessions.reduce(
    (sum, s) => sum + s.minutes,
    0
  );
  const totalHoursLast7Days = totalMinutesLast7Days / 60;

  const previous7DaysMinutes = previous7DaysSessions.reduce(
    (sum, s) => sum + s.minutes,
    0
  );
  const previous7DaysHours = previous7DaysMinutes / 60;

  const totalMinutesAllTime = nonFutureSessions.reduce(
    (sum, s) => sum + s.minutes,
    0
  );
  const totalHoursAllTime = totalMinutesAllTime / 60;

  const averageSessionMinutesAllTime =
    nonFutureSessions.length > 0
      ? Math.round(totalMinutesAllTime / nonFutureSessions.length)
      : 0;

  const averageConfidenceAllTime =
    nonFutureSessions.length > 0
      ? Math.round(
          (nonFutureSessions.reduce((sum, s) => sum + s.confidence, 0) /
            nonFutureSessions.length) *
            100
        ) / 100
      : null;

  const averageConfidenceLast7Days =
    last7DaysSessions.length > 0
      ? Math.round(
          (last7DaysSessions.reduce((sum, s) => sum + s.confidence, 0) /
            last7DaysSessions.length) *
            100
        ) / 100
      : null;

  const rawRemainingGoalHours = Math.max(0, safeGoal - totalHoursLast7Days);
  const goalAchieved = rawRemainingGoalHours <= 0.0001;
  const remainingGoalHours = goalAchieved
    ? 0
    : Math.max(0.01, Math.round(rawRemainingGoalHours * 100) / 100);
  const rawGoalPercent = (totalHoursLast7Days / safeGoal) * 100;
  const roundedGoalPercent = Math.round(rawGoalPercent * 10) / 10;
  const goalCompletionPercent = goalAchieved
    ? roundedGoalPercent
    : Math.min(99.9, roundedGoalPercent);
  const goalCompletionTargetReached =
    goalCompletionPercent >= safeCompletionTarget;

  const subjectStatsLast7Days = buildSubjectStats(last7DaysSessions, todayStr);
  const subjectStatsAllTime = buildSubjectStats(nonFutureSessions, todayStr);

  const countBySubject7Days = new Map<string, number>();
  for (const st of subjectStatsLast7Days) {
    countBySubject7Days.set(st.subject.toLowerCase(), st.sessionsCount);
  }
  const subjectSessionGoalProgress: SubjectSessionGoalProgress[] = Object.entries(
    subjectSessionGoals
  )
    .filter(
      ([subj, target]) =>
        subj.trim().length > 0 &&
        Number.isInteger(target) &&
        target >= 1 &&
        target <= 50
    )
    .map(([subj, target]) => {
      const completed = countBySubject7Days.get(subj.trim().toLowerCase()) ?? 0;
      const remaining = Math.max(0, target - completed);
      const progressPercent = Math.min(
        100,
        Math.round((completed / target) * 100)
      );
      return {
        subject: subj.trim(),
        targetSessions: target,
        completedSessions: completed,
        remainingSessions: remaining,
        progressPercent,
        achieved: completed >= target,
      };
    })
    .sort((a, b) => a.subject.localeCompare(b.subject));

  // Weakest subject based on lowest recorded confidence rating
  let weakestSubject: SubjectStats | null = null;
  if (subjectStatsAllTime.length > 0) {
    const sortedByConfidence = [...subjectStatsAllTime].sort((a, b) => {
      if (a.averageConfidence !== b.averageConfidence) {
        return a.averageConfidence - b.averageConfidence;
      }
      if (a.totalMinutes !== b.totalMinutes) {
        return a.totalMinutes - b.totalMinutes;
      }
      if (a.sessionsCount !== b.sessionsCount) {
        return a.sessionsCount - b.sessionsCount;
      }
      return a.subject.localeCompare(b.subject);
    });
    weakestSubject = sortedByConfidence[0];
  }

  const mostStudiedSubject7Days =
    subjectStatsLast7Days.length > 0 ? subjectStatsLast7Days[0] : null;
  const leastStudiedSubject7Days =
    subjectStatsLast7Days.length > 0
      ? subjectStatsLast7Days[subjectStatsLast7Days.length - 1]
      : null;

  const mostStudiedSubjectAllTime =
    subjectStatsAllTime.length > 0 ? subjectStatsAllTime[0] : null;
  const leastStudiedSubjectAllTime =
    subjectStatsAllTime.length > 0
      ? subjectStatsAllTime[subjectStatsAllTime.length - 1]
      : null;

  // Daily activity over last 7 days
  const last7Dates = getLastNDaysDates(7, referenceDate);
  const dailyMap = new Map<string, { minutes: number; sessions: number }>();
  for (const d of last7Dates) {
    dailyMap.set(d, { minutes: 0, sessions: 0 });
  }
  for (const s of last7DaysSessions) {
    const bucket = dailyMap.get(s.date);
    if (bucket) {
      bucket.minutes += s.minutes;
      bucket.sessions += 1;
    }
  }

  const dailyActivityLast7Days: DailyActivityPoint[] = last7Dates.map((d) => {
    const bucket = dailyMap.get(d)!;
    const { shortLabel, fullLabel } = formatShortWeekdayDate(d);
    return {
      date: d,
      shortLabel,
      fullLabel,
      minutes: Math.round(bucket.minutes),
      hours: Math.round((bucket.minutes / 60) * 100) / 100,
      sessions: bucket.sessions,
    };
  });

  const activeDaysLast7Days = dailyActivityLast7Days.filter(
    (d) => d.sessions > 0
  ).length;

  // Daily consistency over last 30 days
  const last30Dates = getLastNDaysDates(30, referenceDate);
  const map30 = new Map<
    string,
    { minutes: number; sessions: number; subjects: string[] }
  >();
  for (const d of last30Dates) {
    map30.set(d, { minutes: 0, sessions: 0, subjects: [] });
  }
  for (const s of nonFutureSessions) {
    const bucket = map30.get(s.date);
    if (bucket) {
      bucket.minutes += s.minutes;
      bucket.sessions += 1;
      const cleanSubj = s.subject.trim();
      if (
        cleanSubj &&
        !bucket.subjects.some((x) => x.toLowerCase() === cleanSubj.toLowerCase())
      ) {
        bucket.subjects.push(cleanSubj);
      }
    }
  }

  let startedInLast30DaysDate: string | null = null;
  for (const d of last30Dates) {
    const bucket = map30.get(d)!;
    if (bucket.minutes > 0) {
      startedInLast30DaysDate = d;
      break;
    }
  }

  let firstEverSessionDate: string | null = null;
  for (const s of nonFutureSessions) {
    if (!firstEverSessionDate || s.date < firstEverSessionDate) {
      firstEverSessionDate = s.date;
    }
  }

  const dailyActivityLast30Days: DailyStreak30DayPoint[] = last30Dates.map(
    (d) => {
      const bucket = map30.get(d)!;
      const { shortLabel, fullLabel } = formatShortWeekdayDate(d);
      const parsed = parseLocalDate(d);
      const roundedMinutes = Math.round(bucket.minutes * 10) / 10;
      const studied = roundedMinutes > 0;
      const goalMet = roundedMinutes >= safeDailyStreakGoalMinutes;
      const weekdayIndex = parsed ? parsed.date.getDay() : 0;
      const monthShort = parsed
        ? parsed.date.toLocaleDateString('en-US', { month: 'short' })
        : '';

      return {
        date: d,
        shortLabel,
        fullLabel,
        dayNumber: String(Number(d.slice(8))),
        monthShort,
        weekdayIndex,
        minutes: roundedMinutes,
        sessions: bucket.sessions,
        subjects: bucket.subjects,
        studied,
        goalMet,
        isStartInWindow: startedInLast30DaysDate === d,
        isToday: d === todayStr,
      };
    }
  );

  const activeDaysLast30Days = dailyActivityLast30Days.filter(
    (d) => d.studied
  ).length;
  const goalMetDaysLast30Days = dailyActivityLast30Days.filter(
    (d) => d.goalMet
  ).length;
  const totalMinutesLast30Days =
    Math.round(
      dailyActivityLast30Days.reduce((sum, d) => sum + d.minutes, 0) * 10
    ) / 10;

  // Confidence distribution (1 to 5)
  const confCounts: Record<ConfidenceLevel, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  for (const s of nonFutureSessions) {
    confCounts[s.confidence] = (confCounts[s.confidence] || 0) + 1;
  }
  const confidenceDistribution: ConfidenceDistributionPoint[] = (
    [1, 2, 3, 4, 5] as ConfidenceLevel[]
  ).map((lvl) => ({
    rating: `${lvl}/5`,
    level: lvl,
    label: CONFIDENCE_LABELS[lvl],
    count: confCounts[lvl],
  }));

  const weekOverWeekDeltaHours =
    Math.round((totalHoursLast7Days - previous7DaysHours) * 100) / 100;
  const weekOverWeekDeltaPercent =
    previous7DaysHours > 0
      ? Math.round(
          ((totalHoursLast7Days - previous7DaysHours) / previous7DaysHours) *
            100
        )
      : null;

  const studyStreakDays = computeStudyStreak(
    nonFutureSessions,
    todayStr,
    streakFreezeDates
  );
  const longestStudyStreakDays = Math.max(
    studyStreakDays,
    computeLongestStudyStreak(nonFutureSessions, todayStr, streakFreezeDates)
  );
  const studiedToday = nonFutureSessions.some((s) => s.date === todayStr);

  // Build Smart Alerts (F6)
  const alerts: SmartAlert[] = [];

  // Alert 1: Inactive subjects (>= 3 full days since last recorded session)
  const inactiveSubjects = subjectStatsAllTime
    .filter((st) => st.daysSinceLastStudied >= 3)
    .sort((a, b) => b.daysSinceLastStudied - a.daysSinceLastStudied);

  for (const st of inactiveSubjects) {
    alerts.push({
      id: `inactive-${st.subject}`,
      type: 'inactivity',
      title: `${st.subject} needs attention`,
      message: `You haven't studied ${st.subject} for ${st.daysSinceLastStudied} days. Time to revise it!`,
      subject: st.subject,
      daysInactive: st.daysSinceLastStudied,
    });
  }

  // Alert 2: Weekly Goal Reminder
  if (goalAchieved) {
    alerts.push({
      id: 'goal-achieved',
      type: 'success',
      title: 'Weekly goal reached',
      message: "Congratulations! You've achieved your weekly study goal.",
    });
  } else {
    const cleanRemaining = formatHoursClean(remainingGoalHours);
    const unit = Number(cleanRemaining) === 1 ? 'hour' : 'hours';
    alerts.push({
      id: 'goal-shortfall',
      type: 'goal',
      title: 'Weekly target reminder',
      message: `You're ${cleanRemaining} ${unit} short of this week's target.`,
    });
  }

  // Revision Reminders: inactive subjects (>= 3 days) OR low confidence (< 3.5)
  const revisionReminders: RevisionReminder[] = subjectStatsAllTime
    .filter((st) => st.daysSinceLastStudied >= 3 || st.averageConfidence < 3.5)
    .map((st) => {
      const isInactive = st.daysSinceLastStudied >= 3;
      const isLowConf = st.averageConfidence < 3.5;
      const reason: RevisionReminder['reason'] =
        isInactive && isLowConf
          ? 'both'
          : isInactive
            ? 'inactive'
            : 'low-confidence';
      let message = '';
      if (reason === 'both') {
        message = `Inactive for ${st.daysSinceLastStudied} days with ${st.averageConfidence.toFixed(1)}/5 average confidence — high priority for revision.`;
      } else if (reason === 'inactive') {
        message = `No study session recorded in ${st.daysSinceLastStudied} days. Revisit key topics to keep recall fresh.`;
      } else {
        message = `Average confidence is ${st.averageConfidence.toFixed(1)}/5 across ${st.sessionsCount} ${st.sessionsCount === 1 ? 'session' : 'sessions'}. Focused practice can raise mastery.`;
      }
      return {
        id: `rev-${st.subject}`,
        subject: st.subject,
        reason,
        daysSinceLastStudied: st.daysSinceLastStudied,
        averageConfidence: st.averageConfidence,
        message,
      };
    })
    .sort((a, b) => {
      const rank = (r: RevisionReminder['reason']) =>
        r === 'both' ? 0 : r === 'inactive' ? 1 : 2;
      const diff = rank(a.reason) - rank(b.reason);
      if (diff !== 0) return diff;
      return a.averageConfidence - b.averageConfidence;
    });

  // Distinct Data-Based Observations vs Actionable Coach Recommendations
  const coachObservations: CoachObservation[] = [];
  const coachSuggestions: CoachSuggestion[] = [];

  if (nonFutureSessions.length === 0) {
    coachObservations.push({
      id: 'obs-empty',
      label: 'Study Baseline',
      detail: 'No study sessions have been recorded yet.',
    });
    coachSuggestions.push({
      id: 'coach-start',
      title: 'Build your baseline',
      recommendation:
        'Log your first study session to unlock tailored revision recommendations, confidence tracking, and weekly pacing insights.',
    });
  } else {
    if (mostStudiedSubjectAllTime) {
      coachObservations.push({
        id: 'obs-most',
        label: 'Most Studied Subject',
        detail: `${mostStudiedSubjectAllTime.subject} leads your logs with ${formatHoursClean(mostStudiedSubjectAllTime.totalHours)} hrs across ${mostStudiedSubjectAllTime.sessionsCount} ${mostStudiedSubjectAllTime.sessionsCount === 1 ? 'session' : 'sessions'}.`,
      });
    }
    if (
      leastStudiedSubjectAllTime &&
      mostStudiedSubjectAllTime &&
      leastStudiedSubjectAllTime.subject !== mostStudiedSubjectAllTime.subject
    ) {
      coachObservations.push({
        id: 'obs-least',
        label: 'Least Studied Subject',
        detail: `${leastStudiedSubjectAllTime.subject} has the lowest recorded time (${formatHoursClean(leastStudiedSubjectAllTime.totalHours)} hrs, last studied ${leastStudiedSubjectAllTime.daysSinceLastStudied === 0 ? 'today' : `${leastStudiedSubjectAllTime.daysSinceLastStudied}d ago`}).`,
      });
    }
    if (weakestSubject) {
      coachObservations.push({
        id: 'obs-weakest',
        label: 'Lowest Confidence Rating',
        detail: `${weakestSubject.subject} averages ${weakestSubject.averageConfidence.toFixed(1)}/5 confidence across ${weakestSubject.sessionsCount} ${weakestSubject.sessionsCount === 1 ? 'session' : 'sessions'}.`,
      });
    }
    coachObservations.push({
      id: 'obs-consistency',
      label: 'Weekly Cadence & Streak',
      detail: `Active on ${activeDaysLast7Days} of the last 7 days (${formatHoursClean(totalHoursLast7Days)} hrs logged). Current streak: ${studyStreakDays} ${studyStreakDays === 1 ? 'day' : 'days'} (longest: ${longestStudyStreakDays}).`,
    });

    // Actionable Recommendations
    if (inactiveSubjects.length > 0) {
      const topInactive = inactiveSubjects[0];
      coachSuggestions.push({
        id: 'coach-revise-inactive',
        title: `Revise ${topInactive.subject} next`,
        recommendation: `You haven't reviewed ${topInactive.subject} in ${topInactive.daysSinceLastStudied} days. Start a 25-minute Focus Timer session today to refresh key concepts.`,
        actionSubject: topInactive.subject,
      });
    }

    if (weakestSubject && weakestSubject.averageConfidence < 4) {
      coachSuggestions.push({
        id: 'coach-confidence',
        title: `Boost ${weakestSubject.subject} confidence`,
        recommendation: `${weakestSubject.subject} is your lowest-confidence subject (${weakestSubject.averageConfidence.toFixed(1)}/5). Break revision into active problem sets or self-testing rather than passive reading.`,
        actionSubject: weakestSubject.subject,
      });
    }

    if (
      mostStudiedSubject7Days &&
      leastStudiedSubject7Days &&
      mostStudiedSubject7Days.subject !== leastStudiedSubject7Days.subject &&
      mostStudiedSubject7Days.totalMinutes >=
        leastStudiedSubject7Days.totalMinutes * 1.5
    ) {
      coachSuggestions.push({
        id: 'coach-balance',
        title: 'Rebalance weekly subject share',
        recommendation: `This week you spent ${formatHoursClean(mostStudiedSubject7Days.totalHours)} hrs on ${mostStudiedSubject7Days.subject} vs ${formatHoursClean(leastStudiedSubject7Days.totalHours)} hrs on ${leastStudiedSubject7Days.subject}. Shift your next block to ${leastStudiedSubject7Days.subject}.`,
        actionSubject: leastStudiedSubject7Days.subject,
      });
    }

    if (!goalAchieved && remainingGoalHours > 0) {
      const suggestedDailyMinutes = Math.min(
        180,
        Math.max(20, Math.round((remainingGoalHours * 60) / 3))
      );
      coachSuggestions.push({
        id: 'coach-pacing',
        title: 'Close your weekly target gap',
        recommendation: `You have ${formatHoursClean(remainingGoalHours)} hrs remaining toward your ${formatHoursClean(safeGoal)}-hr target. Aim for ~${suggestedDailyMinutes} minutes per day over the next 3 days to catch up steadily.`,
      });
    } else if (goalAchieved) {
      coachSuggestions.push({
        id: 'coach-goal-met',
        title: 'Maintain mastery momentum',
        recommendation: `You've met your ${formatHoursClean(safeGoal)}-hr weekly goal. Use lighter spaced-repetition reviews on your weakest topics to lock in retention.`,
      });
    }

    if (activeDaysLast7Days < 4 && last7DaysSessions.length > 0) {
      coachSuggestions.push({
        id: 'coach-consistency',
        title: 'Build daily study consistency',
        recommendation: `You studied on ${activeDaysLast7Days} of the last 7 days. Logging even a single 25-minute sprint on off-days protects your streak and reduces cramming.`,
      });
    }
  }

  const milestones = computeStudyMilestones(nonFutureSessions, totalMinutesAllTime);
  const streakMilestones = computeStreakMilestones(
    studyStreakDays,
    longestStudyStreakDays
  );

  return {
    last7DaysSessions,
    totalMinutesLast7Days: Math.round(totalMinutesLast7Days * 10) / 10,
    totalHoursLast7Days: Math.round(totalHoursLast7Days * 100) / 100,
    sessionsCountLast7Days: last7DaysSessions.length,
    averageConfidenceAllTime,
    averageConfidenceLast7Days,
    weeklyGoalHours: safeGoal,
    weeklyGoalCompletionTarget: safeCompletionTarget,
    remainingGoalHours,
    goalCompletionPercent,
    goalAchieved,
    goalCompletionTargetReached,
    subjectSessionGoalProgress,
    subjectStatsLast7Days,
    subjectStatsAllTime,
    weakestSubject,
    mostStudiedSubject7Days,
    leastStudiedSubject7Days,
    mostStudiedSubjectAllTime,
    leastStudiedSubjectAllTime,
    dailyActivityLast7Days,
    dailyActivityLast30Days,
    dailyStreakGoalMinutes: safeDailyStreakGoalMinutes,
    activeDaysLast30Days,
    goalMetDaysLast30Days,
    totalMinutesLast30Days,
    startedInLast30DaysDate,
    firstEverSessionDate,
    confidenceDistribution,
    activeDaysLast7Days,
    previous7DaysHours: Math.round(previous7DaysHours * 100) / 100,
    weekOverWeekDeltaHours,
    weekOverWeekDeltaPercent,
    studyStreakDays,
    longestStudyStreakDays,
    studiedToday,
    alerts,
    revisionReminders,
    coachObservations,
    coachSuggestions,
    milestones,
    streakMilestones,
    totalMinutesAllTime: Math.round(totalMinutesAllTime * 10) / 10,
    totalHoursAllTime: Math.round(totalHoursAllTime * 100) / 100,
    averageSessionMinutesAllTime,
  };
}

const MILESTONE_DEFINITIONS: Array<{
  hoursRequired: MilestoneHours;
  title: string;
  subtitle: string;
}> = [
  {
    hoursRequired: 5,
    title: 'First Steps',
    subtitle: 'First 5 cumulative study hours logged',
  },
  {
    hoursRequired: 10,
    title: 'Momentum Starter',
    subtitle: 'First 10 total study hours completed',
  },
  {
    hoursRequired: 25,
    title: 'Dedicated Scholar',
    subtitle: '25 cumulative study hours logged',
  },
  {
    hoursRequired: 50,
    title: 'Deep Focus Master',
    subtitle: '50 cumulative study hours logged',
  },
  {
    hoursRequired: 100,
    title: 'Century Achiever',
    subtitle: '100 cumulative study hours conquered',
  },
  {
    hoursRequired: 150,
    title: 'Academic Trailblazer',
    subtitle: '150 cumulative study hours achieved',
  },
  {
    hoursRequired: 250,
    title: 'Grand Scholar',
    subtitle: '250 cumulative study hours mastered',
  },
  {
    hoursRequired: 500,
    title: 'Study Legend',
    subtitle: '500 cumulative study hours dedicated',
  },
];

export function computeStudyMilestones(
  nonFutureSessions: StudySession[],
  totalMinutesAllTime: number
): StudyMilestone[] {
  const chronological = [...nonFutureSessions].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    return a.createdAt.localeCompare(b.createdAt);
  });

  const unlockedDateByHours = new Map<MilestoneHours, string>();
  let runningMinutes = 0;

  for (const session of chronological) {
    runningMinutes += session.minutes;
    for (const def of MILESTONE_DEFINITIONS) {
      if (
        !unlockedDateByHours.has(def.hoursRequired) &&
        Math.round(runningMinutes * 10) >= def.hoursRequired * 600
      ) {
        unlockedDateByHours.set(def.hoursRequired, session.date);
      }
    }
  }

  const totalHoursExact = totalMinutesAllTime / 60;

  return MILESTONE_DEFINITIONS.map((def) => {
    const requiredMinutes = def.hoursRequired * 60;
    const unlocked = Math.round(totalMinutesAllTime * 10) >= requiredMinutes * 10;
    const unlockedDate = unlocked
      ? unlockedDateByHours.get(def.hoursRequired)
      : undefined;
    const progressPercent = unlocked
      ? 100
      : Math.min(
          99.9,
          Math.max(0, Math.round((totalMinutesAllTime / requiredMinutes) * 1000) / 10)
        );
    const hoursRemaining = unlocked
      ? 0
      : Math.max(
          0,
          Math.round((def.hoursRequired - totalHoursExact) * 100) / 100
        );

    return {
      hoursRequired: def.hoursRequired,
      title: def.title,
      subtitle: def.subtitle,
      unlocked,
      unlockedDate,
      progressPercent,
      hoursRemaining,
    };
  });
}

const STREAK_MILESTONE_DEFINITIONS: Array<{
  daysRequired: StreakMilestoneDays;
  title: string;
  subtitle: string;
}> = [
  {
    daysRequired: 3,
    title: '3-Day Spark',
    subtitle: '3 consecutive days of study',
  },
  {
    daysRequired: 7,
    title: 'Weekly Rhythm',
    subtitle: '7-day unbroken study streak',
  },
  {
    daysRequired: 14,
    title: 'Fortnight Focus',
    subtitle: '14 straight days of consistency',
  },
  {
    daysRequired: 30,
    title: 'Monthly Master',
    subtitle: '30 consecutive days studied',
  },
  {
    daysRequired: 60,
    title: 'Two-Month Titan',
    subtitle: '60 consecutive days of study',
  },
  {
    daysRequired: 100,
    title: '100-Day Legend',
    subtitle: '100 unbroken days of dedication',
  },
];

export function computeStreakMilestones(
  studyStreakDays: number,
  longestStudyStreakDays: number
): StreakMilestone[] {
  const best = Math.max(studyStreakDays, longestStudyStreakDays);
  return STREAK_MILESTONE_DEFINITIONS.map((def) => {
    const unlocked = best >= def.daysRequired;
    const activeNow = studyStreakDays >= def.daysRequired;
    const progressPercent = unlocked
      ? 100
      : Math.min(
          99,
          Math.max(0, Math.round((studyStreakDays / def.daysRequired) * 100))
        );
    const daysRemaining = unlocked
      ? 0
      : Math.max(0, def.daysRequired - studyStreakDays);

    return {
      daysRequired: def.daysRequired,
      title: def.title,
      subtitle: def.subtitle,
      unlocked,
      activeNow,
      progressPercent,
      daysRemaining,
    };
  });
}

export interface FivePillarSummary {
  adherence: {
    totalBlocks: number;
    completedCount: number;
    adherencePercent: number | null;
    plannedMinutesTotal: number;
    subjectComparisons: Array<{
      subject: string;
      plannedMinutes: number;
      actualMinutes: number;
      diffMinutes: number;
    }>;
  };
  flashcardRetention: {
    totalCards: number;
    dueCards: number;
    masteredCards: number;
    reviewedCards: number;
    averageEaseFactor: number | null;
    retentionPercent: number | null;
  };
  examAndQuiz: {
    totalAttempts: number;
    latestAccuracy: number | null;
    averageAccuracy: number | null;
    trendDelta: number | null;
    recentAttempts: Array<{
      id: string;
      label: string;
      date: string;
      accuracyPercent: number;
      mode: string;
    }>;
    upcomingExams: Array<{
      id: string;
      name: string;
      subject: string;
      daysLeft: number;
      chaptersDone: number;
      chaptersTotal: number;
      readinessPercent: number;
    }>;
  };
}

export function computeFivePillarAnalytics(params: {
  analytics: DashboardAnalytics;
  plannerBlocks: import('../types/study').PlannedStudyBlock[];
  flashcards: import('../types/study').FlashcardItem[];
  quizAttempts: import('../types/study').QuizAttemptRecord[];
  exams: import('../types/study').ExamCountdown[];
  chapters: import('../types/study').SyllabusChapter[];
  referenceDate?: Date;
}): FivePillarSummary {
  const refDate = params.referenceDate ?? new Date();
  const todayStr = getLocalDateString(refDate);
  const last7Set = new Set(getLastNDaysDates(7, refDate));

  // Pillar 3: Planner Schedule Adherence (study blocks vs actual last 7 days)
  const studyBlocks = params.plannerBlocks.filter((b) => b.blockType !== 'break');
  let completedCount = 0;
  let plannedMinutesTotal = 0;
  const plannedBySubject = new Map<string, { subject: string; minutes: number }>();

  for (const block of studyBlocks) {
    plannedMinutesTotal += block.durationMinutes;
    if (block.completedDates.some((d) => last7Set.has(d))) {
      completedCount += 1;
    }
    const key = block.subject.trim().toLowerCase();
    if (!key) continue;
    const prev = plannedBySubject.get(key);
    if (prev) {
      prev.minutes += block.durationMinutes;
    } else {
      plannedBySubject.set(key, {
        subject: block.subject.trim(),
        minutes: block.durationMinutes,
      });
    }
  }

  const actualBySubject = new Map<string, { subject: string; minutes: number }>();
  for (const st of params.analytics.subjectStatsLast7Days) {
    actualBySubject.set(st.subject.trim().toLowerCase(), {
      subject: st.subject,
      minutes: Math.round(st.totalMinutes),
    });
  }

  const allSubjKeys = new Set([...plannedBySubject.keys(), ...actualBySubject.keys()]);
  const subjectComparisons = Array.from(allSubjKeys)
    .map((key) => {
      const planned = plannedBySubject.get(key);
      const actual = actualBySubject.get(key);
      const plannedMinutes = planned?.minutes ?? 0;
      const actualMinutes = actual?.minutes ?? 0;
      return {
        subject: planned?.subject ?? actual?.subject ?? key,
        plannedMinutes,
        actualMinutes,
        diffMinutes: actualMinutes - plannedMinutes,
      };
    })
    .sort((a, b) => Math.max(b.plannedMinutes, b.actualMinutes) - Math.max(a.plannedMinutes, a.actualMinutes))
    .slice(0, 8);

  const adherencePercent =
    studyBlocks.length > 0
      ? Math.round((completedCount / studyBlocks.length) * 100)
      : null;

  // Pillar 4: Flashcard SM-2 Retention
  const totalCards = params.flashcards.length;
  const dueCards = params.flashcards.filter((c) => c.nextReviewDate <= todayStr).length;
  const masteredCards = params.flashcards.filter(
    (c) => c.intervalDays >= 21 || c.repetitions >= 3
  ).length;
  const reviewedList = params.flashcards.filter(
    (c) => Boolean(c.lastReviewedAt) || c.repetitions > 0 || c.intervalDays > 0
  );
  const averageEaseFactor =
    totalCards > 0
      ? Math.round(
          (params.flashcards.reduce((sum, c) => sum + c.easeFactor, 0) / totalCards) * 100
        ) / 100
      : null;
  const retentionPercent =
    reviewedList.length > 0
      ? Math.round(
          (reviewedList.filter((c) => c.repetitions >= 1).length / reviewedList.length) * 100
        )
      : null;

  // Pillar 5: Exam Readiness & Quiz Trajectory
  const chronologicalAttempts = [...params.quizAttempts].sort((a, b) =>
    a.completedAt.localeCompare(b.completedAt)
  );
  const recentAttempts = chronologicalAttempts.slice(-10).map((att, idx) => ({
    id: att.id,
    label: `#${Math.max(1, chronologicalAttempts.length - 10 + idx + 1)} (${att.date.slice(5)})`,
    date: att.date,
    accuracyPercent: att.accuracyPercent,
    mode: att.mode,
  }));
  const latestAccuracy =
    chronologicalAttempts.length > 0
      ? chronologicalAttempts[chronologicalAttempts.length - 1].accuracyPercent
      : null;
  const averageAccuracy =
    chronologicalAttempts.length > 0
      ? Math.round(
          chronologicalAttempts.reduce((s, a) => s + a.accuracyPercent, 0) /
            chronologicalAttempts.length
        )
      : null;
  let trendDelta: number | null = null;
  if (chronologicalAttempts.length >= 2) {
    const mid = Math.floor(chronologicalAttempts.length / 2);
    const firstHalf = chronologicalAttempts.slice(0, mid);
    const secondHalf = chronologicalAttempts.slice(mid);
    const avgFirst = firstHalf.reduce((s, a) => s + a.accuracyPercent, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, a) => s + a.accuracyPercent, 0) / secondHalf.length;
    trendDelta = Math.round(avgSecond - avgFirst);
  }

  const upcomingExams = params.exams
    .map((ex) => ({
      ex,
      daysLeft: daysBetweenLocalDates(todayStr, ex.date),
    }))
    .filter(({ daysLeft }) => daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5)
    .map(({ ex, daysLeft }) => {
      const subjChapters = params.chapters.filter(
        (c) =>
          !ex.subject ||
          c.subjectName.trim().toLowerCase() === ex.subject.trim().toLowerCase()
      );
      const chaptersDone = subjChapters.filter(
        (c) => c.status === 'completed' || c.status === 'fully-revised'
      ).length;
      const chaptersInProgress = subjChapters.filter(
        (c) => c.status === 'learning' || c.status === 'needs-revision'
      ).length;
      const chaptersTotal = subjChapters.length;
      const syllabusPct =
        chaptersTotal > 0
          ? Math.round(((chaptersDone + chaptersInProgress * 0.4) / chaptersTotal) * 100)
          : 0;
      const readinessPercent =
        chaptersTotal > 0
          ? Math.min(100, Math.round(syllabusPct * 0.7 + (averageAccuracy ?? 60) * 0.3))
          : averageAccuracy ?? 0;

      return {
        id: ex.id,
        name: ex.name,
        subject: ex.subject,
        daysLeft,
        chaptersDone,
        chaptersTotal,
        readinessPercent,
      };
    });

  return {
    adherence: {
      totalBlocks: studyBlocks.length,
      completedCount,
      adherencePercent,
      plannedMinutesTotal,
      subjectComparisons,
    },
    flashcardRetention: {
      totalCards,
      dueCards,
      masteredCards,
      reviewedCards: reviewedList.length,
      averageEaseFactor,
      retentionPercent,
    },
    examAndQuiz: {
      totalAttempts: params.quizAttempts.length,
      latestAccuracy,
      averageAccuracy,
      trendDelta,
      recentAttempts,
      upcomingExams,
    },
  };
}

