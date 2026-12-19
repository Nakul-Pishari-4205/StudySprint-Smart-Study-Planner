import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { DashboardAnalytics } from './analytics';
import type { QuizAnalyticsSummary } from './quizAnalytics';
import type { ExamCountdown, StudyTask, SyllabusChapter } from '../types/study';
import { daysBetweenLocalDates, formatHoursClean, getLocalDateString } from './dateUtils';

export interface WeeklyReportData {
  analytics: DashboardAnalytics;
  quizAnalytics: QuizAnalyticsSummary;
  exams: ExamCountdown[];
  chapters: SyllabusChapter[];
  tasks: StudyTask[];
  studentName?: string;
}

export function exportWeeklyStudyReportPdf(data: WeeklyReportData): void {
  const { analytics, quizAnalytics, exams, chapters, tasks, studentName } = data;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const today = getLocalDateString();

  // Header Banner
  doc.setFillColor(20, 20, 28);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 94, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('StudySprint — Weekly Study Report', 40, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.setTextColor(200, 205, 220);
  doc.text(
    `Generated on ${today}${studentName ? `  ·  Student: ${studentName}` : ''}`,
    40,
    70
  );

  // KPI Summary Table
  const completedTasks = tasks.filter((t) => t.completed).length;
  const revisedChapters = chapters.filter(
    (c) => c.status === 'completed' || c.status === 'fully-revised'
  ).length;

  const overallAccText =
    quizAnalytics.overallAccuracyPercent !== null
      ? `${Math.round(quizAnalytics.overallAccuracyPercent)}%`
      : '—';
  const avgConfText =
    analytics.averageConfidenceAllTime !== null
      ? `${analytics.averageConfidenceAllTime.toFixed(1)} / 5`
      : '—';

  autoTable(doc, {
    startY: 116,
    head: [['Weekly Hours', 'Weekly Goal', 'Daily Streak', 'Avg Confidence', 'Quiz Accuracy', 'Tasks Done']],
    body: [
      [
        `${formatHoursClean(analytics.totalHoursLast7Days)}h`,
        `${formatHoursClean(analytics.weeklyGoalHours)}h (${Math.round(analytics.goalCompletionPercent)}%)`,
        `${analytics.studyStreakDays} days`,
        avgConfText,
        overallAccText,
        `${completedTasks} / ${tasks.length}`,
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [234, 88, 12], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 10, fontStyle: 'bold', halign: 'center' },
    margin: { left: 40, right: 40 },
  });

  // Subject Breakdown
  let cursorY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 190;
  cursorY += 26;
  doc.setTextColor(24, 24, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('Subject Study Breakdown (All Time)', 40, cursorY);

  autoTable(doc, {
    startY: cursorY + 10,
    head: [['Subject', 'Hours Logged', 'Sessions', 'Avg Confidence', 'Last Studied']],
    body: analytics.subjectStatsAllTime.slice(0, 12).map((st) => [
      st.subject,
      `${formatHoursClean(st.totalHours)}h`,
      String(st.sessionsCount),
      `${st.averageConfidence.toFixed(1)} / 5`,
      st.lastStudiedDate,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [13, 148, 136], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  // Upcoming Exams & Syllabus Readiness
  cursorY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 120;
  cursorY += 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    `Upcoming Exams & Syllabus (${revisedChapters}/${chapters.length} chapters revised)`,
    40,
    cursorY
  );

  const examRows = exams
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 8)
    .map((ex) => {
      const daysLeft = daysBetweenLocalDates(today, ex.date);
      const exChapters = chapters.filter(
        (c) => !ex.subject || c.subjectName.toLowerCase() === ex.subject.toLowerCase()
      );
      const ready = exChapters.filter(
        (c) => c.status === 'completed' || c.status === 'fully-revised'
      ).length;
      return [
        ex.name,
        ex.subject || 'All Subjects',
        ex.date,
        daysLeft < 0 ? 'Passed' : daysLeft === 0 ? 'Today' : `${daysLeft} days`,
        exChapters.length > 0 ? `${ready}/${exChapters.length} chapters` : 'No syllabus linked',
      ];
    });

  autoTable(doc, {
    startY: cursorY + 10,
    head: [['Exam', 'Subject', 'Date', 'Countdown', 'Readiness']],
    body: examRows.length > 0 ? examRows : [['No exams scheduled', '-', '-', '-', '-']],
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 9 },
    margin: { left: 40, right: 40 },
  });

  // Weak Quiz Topics
  if (quizAnalytics.weakTopics.length > 0) {
    cursorY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? cursorY + 100;
    cursorY += 26;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('Priority Revision Topics (Quiz Studio)', 40, cursorY);

    autoTable(doc, {
      startY: cursorY + 10,
      head: [['Subject', 'Topic', 'Accuracy', 'Attempts', 'Status']],
      body: quizAnalytics.weakTopics.slice(0, 8).map((wt) => [
        wt.subject,
        wt.topic,
        `${Math.round(wt.accuracyPercent)}%`,
        String(wt.attemptsCount),
        wt.status,
      ]),
      theme: 'striped',
      headStyles: { fillColor: [217, 119, 6], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 9 },
      margin: { left: 40, right: 40 },
    });
  }

  // Footer
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 130);
  doc.text('StudySprint — Plan Smarter. Study Better. Achieve More.', 40, pageHeight - 24);

  doc.save(`studysprint-weekly-report-${today}.pdf`);
}
