import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { StudySession } from '../types/study';
import { CONFIDENCE_LABELS, DashboardAnalytics } from './analytics';
import {
  formatHoursClean,
  formatMinutesAsDuration,
  formatReadableDate,
  getLocalDateString,
  shiftLocalDate,
} from './dateUtils';

type JsPDFWithAutoTable = jsPDF & {
  lastAutoTable?: {
    finalY: number;
  };
};

function getLastTableY(doc: JsPDFWithAutoTable, fallbackY: number): number {
  return doc.lastAutoTable?.finalY ?? fallbackY;
}

function ensurePageSpace(
  doc: JsPDFWithAutoTable,
  currentY: number,
  neededHeight: number
): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 20) {
    doc.addPage();
    return 18;
  }
  return currentY;
}

export function buildWeeklySummaryPdf(
  analytics: DashboardAnalytics,
  sessions: StudySession[],
  referenceDate: Date = new Date()
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as JsPDFWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const todayStr = getLocalDateString(referenceDate);
  const weekStartStr = shiftLocalDate(todayStr, -6);
  const filename = `studysprint-weekly-report-${todayStr}.pdf`;

  // 1. Header Banner (Indigo + Teal + Orange accent strip)
  doc.setFillColor(17, 24, 39); // #111827 slate-900
  doc.rect(0, 0, pageWidth, 32, 'F');

  // Subtle 3-color accent bar along bottom of header
  const thirdW = pageWidth / 3;
  doc.setFillColor(99, 102, 241); // Indigo
  doc.rect(0, 30.5, thirdW, 1.8, 'F');
  doc.setFillColor(20, 184, 166); // Teal
  doc.rect(thirdW, 30.5, thirdW, 1.8, 'F');
  doc.setFillColor(249, 115, 22); // Orange
  doc.rect(thirdW * 2, 30.5, thirdW, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('StudySprint', marginX, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Weekly Study Summary Report', marginX, 19.5);

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text('Plan Smarter. Study Better. Achieve More.', marginX, 25.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(
    `${formatReadableDate(weekStartStr)} – ${formatReadableDate(todayStr)}`,
    pageWidth - marginX,
    14,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Generated ${referenceDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`,
    pageWidth - marginX,
    20,
    { align: 'right' }
  );

  // 2. Executive Weekly KPI Cards (4 boxes)
  let cursorY = 40;
  const cardGap = 3.5;
  const cardWidth = (contentWidth - cardGap * 3) / 4;
  const cardHeight = 23;

  const deltaLabel =
    analytics.weekOverWeekDeltaHours === 0
      ? 'Same as prev. 7d'
      : `${analytics.weekOverWeekDeltaHours > 0 ? '+' : ''}${formatHoursClean(
          analytics.weekOverWeekDeltaHours
        )}h vs prev. 7d`;

  const kpiCards = [
    {
      label: '7-DAY STUDY TIME',
      value: `${formatHoursClean(analytics.totalHoursLast7Days)} hrs`,
      sub: `${formatMinutesAsDuration(analytics.totalMinutesLast7Days)} · ${deltaLabel}`,
      accent: [249, 115, 22] as [number, number, number],
    },
    {
      label: 'WEEKLY TARGET',
      value: `${analytics.goalCompletionPercent.toFixed(1).replace(/\.0$/, '')}%`,
      sub: analytics.goalAchieved
        ? `Goal met (${formatHoursClean(analytics.weeklyGoalHours)}h)`
        : `${formatHoursClean(analytics.remainingGoalHours)}h of ${formatHoursClean(analytics.weeklyGoalHours)}h left`,
      accent: [20, 184, 166] as [number, number, number],
    },
    {
      label: 'CONSISTENCY & STREAK',
      value: `${analytics.activeDaysLast7Days} / 7 days`,
      sub: `Current ${analytics.studyStreakDays}d · Best ${analytics.longestStudyStreakDays}d`,
      accent: [99, 102, 241] as [number, number, number],
    },
    {
      label: '7-DAY CONFIDENCE',
      value:
        analytics.averageConfidenceLast7Days !== null
          ? `${analytics.averageConfidenceLast7Days.toFixed(1)} / 5`
          : '—',
      sub: `${analytics.sessionsCountLast7Days} ${
        analytics.sessionsCountLast7Days === 1 ? 'session' : 'sessions'
      } this week`,
      accent: [16, 185, 129] as [number, number, number],
    },
  ];

  kpiCards.forEach((card, idx) => {
    const x = marginX + idx * (cardWidth + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cursorY, cardWidth, cardHeight, 2, 2, 'FD');

    doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
    doc.rect(x, cursorY, cardWidth, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(card.label, x + 3, cursorY + 6.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12.5);
    doc.setTextColor(15, 23, 42);
    doc.text(card.value, x + 3, cursorY + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(card.sub, x + 3, cursorY + 19.5, {
      maxWidth: cardWidth - 6,
    });
  });

  cursorY += cardHeight + 9;

  // 3. Daily Activity Breakdown (Last 7 Days)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Daily Study Activity (Last 7 Days)', marginX, cursorY);
  cursorY += 3;

  const dailyRows = analytics.dailyActivityLast7Days.map((day) => {
    const sharePct =
      analytics.totalMinutesLast7Days > 0
        ? Math.round((day.minutes / analytics.totalMinutesLast7Days) * 100)
        : 0;
    return [
      day.fullLabel,
      day.date,
      String(day.sessions),
      day.minutes > 0 ? formatMinutesAsDuration(day.minutes) : '0m',
      `${sharePct}%`,
    ];
  });

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Day', 'Date', 'Sessions', 'Study Time', 'Share of Week']],
    body: dailyRows,
    foot: [
      [
        'Weekly Total',
        `${analytics.activeDaysLast7Days}/7 active`,
        String(analytics.sessionsCountLast7Days),
        formatMinutesAsDuration(analytics.totalMinutesLast7Days),
        analytics.totalMinutesLast7Days > 0 ? '100%' : '0%',
      ],
    ],
    theme: 'striped',
    styles: {
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
    },
    headStyles: {
      fillColor: [79, 70, 229], // Indigo 600
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  cursorY = getLastTableY(doc, cursorY + 45) + 9;

  // 4. Subject Breakdown (Last 7 Days)
  cursorY = ensurePageSpace(doc, cursorY, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Subject Breakdown (Last 7 Days)', marginX, cursorY);
  cursorY += 3;

  if (analytics.subjectStatsLast7Days.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'No study sessions recorded in the current 7-day rolling window.',
      marginX,
      cursorY + 4
    );
    cursorY += 12;
  } else {
    const subjectRows = analytics.subjectStatsLast7Days.map((st) => {
      const sharePct =
        analytics.totalMinutesLast7Days > 0
          ? Math.round((st.totalMinutes / analytics.totalMinutesLast7Days) * 100)
          : 0;
      return [
        st.subject,
        String(st.sessionsCount),
        `${formatMinutesAsDuration(st.totalMinutes)} (${formatHoursClean(st.totalHours)}h)`,
        `${sharePct}%`,
        `${st.averageConfidence.toFixed(1)} / 5`,
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Subject', 'Sessions', 'Total Time', 'Weekly Share', 'Avg Confidence']],
      body: subjectRows,
      theme: 'striped',
      styles: {
        fontSize: 8.5,
        cellPadding: 2.6,
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [13, 148, 136], // Teal 600
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });

    cursorY = getLastTableY(doc, cursorY + 35) + 9;
  }

  // 5. Logged Sessions This Week
  if (analytics.last7DaysSessions.length > 0) {
    cursorY = ensurePageSpace(doc, cursorY, 36);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Sessions Logged This Week (${analytics.last7DaysSessions.length})`,
      marginX,
      cursorY
    );
    cursorY += 3;

    const sessionRows = analytics.last7DaysSessions.map((s) => [
      formatReadableDate(s.date),
      s.subject,
      s.topic ? s.topic : '—',
      formatMinutesAsDuration(s.minutes),
      `${s.confidence}/5 (${CONFIDENCE_LABELS[s.confidence]})`,
    ]);

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Subject', 'Topic', 'Duration', 'Confidence']],
      body: sessionRows,
      theme: 'striped',
      styles: {
        fontSize: 8,
        cellPadding: 2.4,
        textColor: [30, 41, 59],
      },
      headStyles: {
        fillColor: [234, 88, 12], // Orange 600
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });

    cursorY = getLastTableY(doc, cursorY + 35) + 9;
  }

  // 6. Smart Coach & Milestone Snapshot
  cursorY = ensurePageSpace(doc, cursorY, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Study Coach & All-Time Milestones', marginX, cursorY);
  cursorY += 5;

  const unlockedHours = analytics.milestones.filter((m) => m.unlocked).length;
  const unlockedStreaks = analytics.streakMilestones.filter(
    (m) => m.unlocked
  ).length;

  const highlightLines: string[] = [
    `All-Time Cumulative Total: ${formatHoursClean(analytics.totalHoursAllTime)} hrs across ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} (${unlockedHours}/${analytics.milestones.length} study badges & ${unlockedStreaks}/${analytics.streakMilestones.length} streak tiers unlocked).`,
  ];

  if (analytics.weakestSubject) {
    highlightLines.push(
      `Priority Focus Subject: ${analytics.weakestSubject.subject} (${analytics.weakestSubject.averageConfidence.toFixed(1)}/5 avg confidence).`
    );
  }

  for (const tip of analytics.coachSuggestions.slice(0, 3)) {
    highlightLines.push(`${tip.title}: ${tip.recommendation}`);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);

  for (const line of highlightLines) {
    const wrapped = doc.splitTextToSize(`• ${line}`, contentWidth - 4);
    const needed = wrapped.length * 4.2 + 2;
    cursorY = ensurePageSpace(doc, cursorY, needed);
    doc.text(wrapped, marginX + 2, cursorY);
    cursorY += needed;
  }

  // 7. Page Footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      'StudySprint — Weekly Summary Report · Developed by Pishari Nakul',
      marginX,
      pageHeight - 8
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 8, {
      align: 'right',
    });
  }

  return { doc, filename };
}

export function exportWeeklySummaryPdf(
  analytics: DashboardAnalytics,
  sessions: StudySession[],
  referenceDate: Date = new Date()
): string {
  const { doc, filename } = buildWeeklySummaryPdf(
    analytics,
    sessions,
    referenceDate
  );
  doc.save(filename);
  return filename;
}

export type PdfAccentTheme =
  | 'indigo'
  | 'emerald'
  | 'orange'
  | 'violet'
  | 'crimson'
  | 'slate';

export interface PdfReportCardOptions {
  theme?: PdfAccentTheme;
  title?: string;
  subtitle?: string;
  studentName?: string;
  includeKpiCards?: boolean;
  includeSubjectTable?: boolean;
  includeSessionHistory?: boolean;
  includeCoachAdvice?: boolean;
  referenceDate?: Date;
}

interface ThemePalette {
  headerBg: [number, number, number];
  accentStrip: [number, number, number];
  kpiAccent: [number, number, number];
  primaryTableHead: [number, number, number];
  secondaryTableHead: [number, number, number];
}

const THEME_PALETTES: Record<PdfAccentTheme, ThemePalette> = {
  indigo: {
    headerBg: [15, 23, 42],
    accentStrip: [99, 102, 241],
    kpiAccent: [99, 102, 241],
    primaryTableHead: [79, 70, 229],
    secondaryTableHead: [20, 184, 166],
  },
  emerald: {
    headerBg: [6, 78, 59],
    accentStrip: [16, 185, 129],
    kpiAccent: [16, 185, 129],
    primaryTableHead: [5, 150, 105],
    secondaryTableHead: [13, 148, 136],
  },
  orange: {
    headerBg: [67, 20, 7],
    accentStrip: [249, 115, 22],
    kpiAccent: [234, 88, 12],
    primaryTableHead: [234, 88, 12],
    secondaryTableHead: [79, 70, 229],
  },
  violet: {
    headerBg: [46, 16, 101],
    accentStrip: [139, 92, 246],
    kpiAccent: [124, 58, 237],
    primaryTableHead: [124, 58, 237],
    secondaryTableHead: [236, 72, 153],
  },
  crimson: {
    headerBg: [69, 10, 10],
    accentStrip: [239, 68, 68],
    kpiAccent: [220, 38, 38],
    primaryTableHead: [220, 38, 38],
    secondaryTableHead: [249, 115, 22],
  },
  slate: {
    headerBg: [30, 41, 59],
    accentStrip: [100, 116, 139],
    kpiAccent: [71, 85, 105],
    primaryTableHead: [51, 65, 85],
    secondaryTableHead: [71, 85, 105],
  },
};

export function buildReportCardPdf(
  analytics: DashboardAnalytics,
  sessions: StudySession[],
  options?: PdfReportCardOptions
): { doc: jsPDF; filename: string } {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as JsPDFWithAutoTable;

  const refDate = options?.referenceDate ?? new Date();
  const themeKey = options?.theme ?? 'indigo';
  const palette = THEME_PALETTES[themeKey] ?? THEME_PALETTES.indigo;

  const includeKpi = options?.includeKpiCards ?? true;
  const includeSubjects = options?.includeSubjectTable ?? true;
  const includeHistory = options?.includeSessionHistory ?? true;
  const includeAdvice = options?.includeCoachAdvice ?? true;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const todayStr = getLocalDateString(refDate);
  const filename = `studysprint-report-card-${themeKey}-${todayStr}.pdf`;

  // Header Banner with custom palette
  doc.setFillColor(...palette.headerBg);
  doc.rect(0, 0, pageWidth, 32, 'F');

  // Multi-color or accented strip
  const thirdW = pageWidth / 3;
  doc.setFillColor(...palette.accentStrip);
  doc.rect(0, 30.5, thirdW, 1.8, 'F');
  doc.setFillColor(...palette.primaryTableHead);
  doc.rect(thirdW, 30.5, thirdW, 1.8, 'F');
  doc.setFillColor(...palette.secondaryTableHead);
  doc.rect(thirdW * 2, 30.5, thirdW, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('StudySprint', marginX, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(203, 213, 225);
  const headerTitle = options?.title || 'Official Student Academic Report Card & Analytics';
  doc.text(headerTitle, marginX, 19.5);

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  const headerSub =
    options?.subtitle ||
    (options?.studentName
      ? `Student: ${options.studentName} · Performance Record`
      : 'Comprehensive Study History & Performance Record');
  doc.text(headerSub, marginX, 25.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(`Report Date: ${todayStr}`, pageWidth - marginX, 14, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(`Total Sessions: ${sessions.length}`, pageWidth - marginX, 20, { align: 'right' });

  let cursorY = 38;

  // 1. Optional Executive KPI Cards
  if (includeKpi) {
    cursorY = 40;
    const cardGap = 3.5;
    const cardWidth = (contentWidth - cardGap * 3) / 4;
    const cardHeight = 23;

    const avgConfAll =
      analytics.subjectStatsAllTime.length > 0
        ? analytics.subjectStatsAllTime.reduce((acc, s) => acc + s.averageConfidence * s.sessionsCount, 0) /
          Math.max(1, sessions.length)
        : 0;

    const reportCards = [
      {
        label: 'CUMULATIVE STUDY TIME',
        value: `${formatHoursClean(analytics.totalHoursAllTime)} hrs`,
        sub: `${formatMinutesAsDuration(analytics.totalMinutesAllTime)} total`,
        accent: palette.kpiAccent,
      },
      {
        label: 'TOTAL SESSIONS',
        value: String(sessions.length),
        sub: `${analytics.subjectStatsAllTime.length} active subjects`,
        accent: palette.secondaryTableHead,
      },
      {
        label: 'STUDY STREAK',
        value: `${analytics.studyStreakDays} days`,
        sub: `Best streak: ${analytics.longestStudyStreakDays}d`,
        accent: palette.accentStrip,
      },
      {
        label: 'OVERALL CONFIDENCE',
        value: avgConfAll > 0 ? `${avgConfAll.toFixed(1)} / 5` : '—',
        sub: 'Student Rating Index',
        accent: [16, 185, 129] as [number, number, number],
      },
    ];

    reportCards.forEach((card, idx) => {
      const x = marginX + idx * (cardWidth + cardGap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(x, cursorY, cardWidth, cardHeight, 2, 2, 'FD');

      doc.setFillColor(card.accent[0], card.accent[1], card.accent[2]);
      doc.rect(x, cursorY, cardWidth, 1.4, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(card.label, x + 3, cursorY + 6.5);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      doc.setTextColor(15, 23, 42);
      doc.text(card.value, x + 3, cursorY + 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text(card.sub, x + 3, cursorY + 19.5, { maxWidth: cardWidth - 6 });
    });

    cursorY += cardHeight + 9;
  }

  // 2. Optional Subject Performance Table
  if (includeSubjects) {
    cursorY = ensurePageSpace(doc, cursorY, 35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('All-Time Subject Performance Breakdown', marginX, cursorY);
    cursorY += 3;

    const subjectRows =
      analytics.subjectStatsAllTime.length > 0
        ? analytics.subjectStatsAllTime.map((st) => [
            st.subject,
            String(st.sessionsCount),
            formatMinutesAsDuration(st.totalMinutes),
            `${formatHoursClean(st.totalHours)}h`,
            `${st.averageConfidence.toFixed(1)} / 5`,
            formatReadableDate(st.lastStudiedDate),
          ])
        : [['No subjects recorded yet', '—', '—', '—', '—', '—']];

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Subject', 'Sessions', 'Total Time', 'Hours', 'Avg Confidence', 'Last Studied']],
      body: subjectRows,
      theme: 'striped',
      styles: { fontSize: 8.5, cellPadding: 2.6, textColor: [30, 41, 59] },
      headStyles: { fillColor: palette.primaryTableHead, textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        1: { halign: 'right' },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });

    cursorY = getLastTableY(doc, cursorY + 45) + 9;
  }

  // 3. Optional Complete Study History Table
  if (includeHistory) {
    cursorY = ensurePageSpace(doc, cursorY, 38);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Complete Study History (${sessions.length} Sessions)`, marginX, cursorY);
    cursorY += 3;

    const allSessionRows =
      sessions.length > 0
        ? sessions.map((s) => [
            formatReadableDate(s.date),
            s.subject,
            s.topic ? s.topic : '—',
            formatMinutesAsDuration(s.minutes),
            `${s.confidence}/5`,
            s.tag || '—',
          ])
        : [['No study sessions logged yet', '—', '—', '—', '—', '—']];

    const avgConfAll =
      analytics.subjectStatsAllTime.length > 0
        ? analytics.subjectStatsAllTime.reduce((acc, s) => acc + s.averageConfidence * s.sessionsCount, 0) /
          Math.max(1, sessions.length)
        : 0;

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Date', 'Subject', 'Topic', 'Duration', 'Confidence', 'Context Tag']],
      body: allSessionRows,
      foot:
        sessions.length > 0
          ? [
              [
                'Total Recorded',
                `${analytics.subjectStatsAllTime.length} subjects`,
                `${sessions.length} sessions`,
                formatMinutesAsDuration(analytics.totalMinutesAllTime),
                avgConfAll > 0 ? `${avgConfAll.toFixed(1)}/5 avg` : '—',
                'All Records',
              ],
            ]
          : undefined,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 2.2, textColor: [30, 41, 59] },
      headStyles: { fillColor: palette.secondaryTableHead, textColor: [255, 255, 255], fontStyle: 'bold' },
      footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
      },
    });

    cursorY = getLastTableY(doc, cursorY + 45) + 9;
  }

  // 4. Optional Coach Advice & Milestones
  if (includeAdvice) {
    cursorY = ensurePageSpace(doc, cursorY, 35);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text('Smart Study Coach Highlights & Progress Notes', marginX, cursorY);
    cursorY += 5;

    const unlockedHours = analytics.milestones.filter((m) => m.unlocked).length;
    const adviceLines: string[] = [
      `Milestone Progress: ${unlockedHours} of ${analytics.milestones.length} cumulative study badges unlocked. Current study streak: ${analytics.studyStreakDays} days (Personal record: ${analytics.longestStudyStreakDays} days).`,
    ];

    if (analytics.weakestSubject) {
      adviceLines.push(
        `Priority Review Area: ${analytics.weakestSubject.subject} has an average confidence of ${analytics.weakestSubject.averageConfidence.toFixed(1)}/5. Consider scheduling additional active recall blocks for this subject.`
      );
    }

    for (const tip of analytics.coachSuggestions.slice(0, 2)) {
      adviceLines.push(`${tip.title}: ${tip.recommendation}`);
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);

    for (const line of adviceLines) {
      const wrapped = doc.splitTextToSize(`• ${line}`, contentWidth - 4);
      const needed = wrapped.length * 4.2 + 2;
      cursorY = ensurePageSpace(doc, cursorY, needed);
      doc.text(wrapped, marginX + 2, cursorY);
      cursorY += needed;
    }
  }

  // Page Footers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('StudySprint — Official Academic Report Card · Developed by Pishari Nakul', marginX, pageHeight - 8);
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });
  }

  return { doc, filename };
}

export function exportReportCardPdf(
  analytics: DashboardAnalytics,
  sessions: StudySession[],
  options?: PdfReportCardOptions
): string {
  const { doc, filename } = buildReportCardPdf(analytics, sessions, options);
  doc.save(filename);
  return filename;
}
