# 📚 StudySprint — Smart Study Planner

### Plan Smarter. Study Better. Achieve More.

**StudySprint** is a modern, responsive, browser-based study planner designed to help students manage their study schedules, track their learning progress, identify weaker subjects, and achieve their weekly study goals.

Built for the **IAIB 2026 Screening Project — BUILD: Education**.

---

## 🌟 About the Project

Students often struggle to understand how they distribute their study time across different subjects. They may spend too much time on certain subjects while neglecting others, making it difficult to identify areas that require additional revision.

StudySprint addresses this problem by transforming daily study records into meaningful statistics, visual insights, progress indicators, and automated study reminders.

With StudySprint, students can record their study sessions, monitor their confidence levels, analyze subject-wise performance, and stay consistent with their learning goals—completely client-side without requiring an account or external API keys.

### 🎯 Project Objective

To develop a simple, accessible, and intelligent study-tracking application that helps students:

- Track their daily study sessions.
- Monitor study hours across different subjects.
- Identify subjects requiring additional attention.
- Evaluate their confidence in different subjects.
- Set and achieve weekly study-hour targets.
- Receive useful study reminders and insights.

---

## ✨ Features

StudySprint implements all six mandatory features specified in the IAIB 2026 problem statement.

### 1. ➕ Add Study Sessions (F1)

Record study sessions using a validated form or quick-add modal.

Each session includes:

- Date of study (local calendar date).
- Subject studied (8 preset subjects plus custom `"Other"` subject entry).
- Study duration in minutes (`> 0` and `<= 1440`).
- Confidence rating from `1` to `5`.
- Optional topic information.

Includes client-side validation to reject blank required fields, zero/negative minutes, impossible calendar dates (e.g., Feb 30), and future dates, plus double-submit protection.

### 2. 📖 Saved Study History (F2)

View all previously recorded study sessions.

Features:

- Automatically saved study records in browser `localStorage`.
- Newest-first sorting (`date` descending, then `createdAt` descending).
- Persistent browser storage across refreshes and restarts.
- Responsive desktop table and smartphone card views with empty states and confirmation before clearing all records.

### 3. ✏️ Edit and Delete Sessions (F3)

Manage existing study records seamlessly.

- Edit previously recorded sessions using a pre-filled modal.
- Correct inaccurate dates, subjects, topics, durations, or confidence ratings.
- Delete unwanted records with confirmation.
- Automatically recalculate all dashboard statistics, charts, streaks, milestones, and smart alerts immediately after changes.

### 4. 🔍 Search and Filter (F4)

Find study records easily without altering saved data.

- Live keyword search across subject and topic.
- Filter by subject dropdown.
- Filter by date range (`From` / `To`).
- Filter by confidence rating multi-select (`1/5`–`5/5`) and min/max study duration.
- Clear active filters with one click.

### 5. 🎯 Goals and Dashboard (F5)

Monitor study progress through an interactive dashboard.

Dashboard includes:

- Total study hours in the last 7 days.
- Total study sessions in the last 7 days.
- Average confidence rating.
- Weakest (lowest-confidence) subject.
- Subject-wise study-time bar chart.
- Weekly study-hours target (configurable by the user, default `10` hours).
- Goal completion percentage.
- Remaining study hours.
- Visual progress indicator.

### 6. 🔔 Smart Alerts and Insights (F6)

Receive automatically generated study reminders based on recorded data.

**Subject Inactivity Reminder**

Identifies subjects that have not been studied for 3 or more local calendar days.

Example:

> *"You haven't studied Science for 3 days. Time to revise it!"*

The reminder updates or clears immediately when a recent session is recorded.

**Weekly Goal Reminder**

Calculates the remaining study hours required to achieve the weekly target.

Example:

> *"You're 7 hours short of this week's target."*

Additional insights identify:

- Most studied subject.
- Least studied subject.
- Lowest-confidence subject and subjects averaging below `3.5/5` confidence.
- Weekly study consistency and Data-Based Observations vs. Coach Recommendations.

All insights are calculated dynamically from actual study records.

---

## 🚀 Additional Productivity Features

StudySprint also includes built-in productivity tools designed to keep learners focused:

| Feature | Description |
| :--- | :--- |
| ⏱️ **Focus Timer** | Persistent Focus (`25` min default), Short Break, and Long Break timer across navigation with live browser-tab countdown and confirmed session logging. |
| 🎧 **Ambient Soundscapes** | Offline Web Audio API synthesizer offering **Rain**, **Cafe**, **White Noise**, **Forest**, **Fireplace**, and **Ocean** with volume control. |
| 🔥 **Study Streak & Confetti** | Tracks current and longest consecutive study days, milestone badges (`3d`–`100d`), pulsing glow on streak increase, and HTML5 Canvas confetti bursts. |
| 🏆 **Study Milestones** | Cumulative all-time hour achievements (`5h`, `10h`, `25h`, `50h`, `100h`, `150h`, `250h`, `500h`). |
| 📅 **Exam Countdown** | Add, edit, and delete upcoming examination dates with days remaining and urgency highlights. |
| ✅ **Daily Study Tasks** | Lightweight checklist widget on the dashboard for quick session tasks. |
| 🧠 **Study Coach** | Separates objective data observations from actionable revision suggestions. |
| 📊 **Analytics & PDF Export** | Subject charts, confidence radar chart, 7-day activity calendar, and one-click formatted **Weekly Summary PDF** export (`jsPDF`). |
| 📥 **Backup & Themes** | Export CSV or full JSON backups (`sessions`, `settings`, `exams`, `tasks`), restore validated JSON backups, and switch **Dark**, **Light**, or **System Default** themes (including via the initial **Terms & Conditions** view with `Enter` shortcut). |

---

## 🖥️ Application Sections

StudySprint is organized into the following sections:

| Section | Purpose |
| :--- | :--- |
| **Terms & Conditions** | Initial privacy/usage overview with `Dark` / `Light` / `System Default` theme options (`Enter` keyboard shortcut jumps directly to theme selection). |
| **Dashboard** | Overview of 7-day KPIs, weekly goal progress, subject bar chart, streaks, tasks, focus timer + ambient sound, and exam countdown. |
| **Study Sessions** | Add, view, search, filter, edit, and delete study records. |
| **Analytics** | Explore subject breakdowns, 7-day activity area chart, confidence radar chart, milestones, and export a formatted Weekly Summary PDF. |
| **Goals** | Configure weekly targets, manage exam countdowns, and run full Focus Timer controls. |
| **Smart Insights** | View automatic inactivity/goal alerts, revision reminders, and the Study Coach. |
| **Settings** | Customize Dark/Light/System theme, subject badge colors/icons, sample data, and JSON/CSV export & import. |

---

## 🛠️ Technology Stack & Dependencies

All libraries below match the actual dependencies in `package.json`:

| Technology / Package | Purpose |
| :--- | :--- |
| **React** (`^19.0.1`) & **React DOM** (`^19.0.1`) | Frontend component architecture and state management |
| **TypeScript** (`^7.0.2`) | Application logic, validation, and type safety |
| **Vite** (`^8.3.0`) & **@vitejs/plugin-react** (`^6.1.1`) | Development server and static production bundling |
| **Tailwind CSS** (`^4.3.3`) & **@tailwindcss/vite** (`^4.3.3`) | Responsive utility styling across Light and Dark modes |
| **Recharts** (`^3.11.3`) | Responsive SVG charts (`BarChart`, `AreaChart`, `RadarChart`) |
| **Lucide React** (`^0.546.0`) | UI icons and interface elements |
| **jsPDF** (`^4.2.1`) & **jsPDF-AutoTable** (`^5.0.9`) | Client-side formatted Weekly Summary PDF generation |
| **Web Audio API** & **HTML5 Canvas** | Offline ambient sound synthesis & streak confetti animation |
| **Browser `localStorage`** | Zero-backend local client persistence |

---

## 📂 Project Structure

```text
studysprint-smart-study-planner/
│
├── public/
│   └── favicon.svg
│
├── screenshots/
│   └── README.md
│
├── src/
│   ├── components/
│   │   ├── AmbientSoundBar.tsx
│   │   ├── BoxDetailModal.tsx
│   │   ├── ConfettiBurst.tsx
│   │   ├── ConfirmDialog.tsx
│   │   ├── DailyStreakWidget.tsx
│   │   ├── Navigation.tsx
│   │   ├── SessionForm.tsx
│   │   ├── SessionFormModal.tsx
│   │   ├── StatCards.tsx
│   │   ├── StudyMilestones.tsx
│   │   ├── StudyTasksWidget.tsx
│   │   ├── SubjectBadge.tsx
│   │   ├── SubjectChart.tsx
│   │   └── WeeklyActivityCalendar.tsx
│   │
│   ├── pages/
│   │   ├── AnalyticsView.tsx
│   │   ├── DashboardView.tsx
│   │   ├── GoalsView.tsx
│   │   ├── SettingsView.tsx
│   │   ├── SmartInsightsView.tsx
│   │   ├── StudySessionsView.tsx
│   │   └── TermsView.tsx
│   │
│   ├── hooks/
│   │   ├── useAmbientSound.ts
│   │   ├── useFocusTimer.ts
│   │   └── useTheme.ts
│   │
│   ├── utils/
│   │   ├── ambientAudio.ts
│   │   ├── analytics.ts
│   │   ├── boxDetails.ts
│   │   ├── dateUtils.ts
│   │   ├── pdfReport.ts
│   │   ├── storage.ts
│   │   └── subjectStyles.ts
│   │
│   ├── types/
│   │   └── study.ts
│   │
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
│
├── .env.example
├── .gitignore
├── index.html
├── metadata.json
├── package.json
├── package-lock.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 💾 Data Storage

StudySprint uses browser `localStorage` under dedicated keys:

- `studysprint_sessions_v1` — Recorded study sessions
- `studysprint_settings_v1` — Weekly goal hours, theme mode (`dark` / `light` / `system`), and subject color/icon preferences
- `studysprint_exams_v1` — Exam countdown entries
- `studysprint_tasks_v1` — Daily checklist tasks
- `studysprint_celebrated_milestones_v1` — Unlocked hour milestones
- `studysprint_celebrated_streak_milestones_v1` — Unlocked streak milestones
- `studysprint_ambient_sound_v1` — Selected ambient soundscape and volume

This approach provides:

- Automatic local persistence without accounts or registration.
- Zero backend database or external API key requirements.
- Immediate updates when records are added, edited, or deleted.

**Privacy and storage limitation:** Data is stored locally in the browser and is not automatically synchronized across different devices or browsers unless exported via JSON backup in Settings and imported on another device. Clearing browser site storage removes saved records.

---

## 📅 Weekly Calculation Logic

StudySprint follows the IAIB 2026 definition of a week:

**This week = Today + the previous 6 local calendar days.**

The application computes:

- Total study minutes and hours across the rolling 7-day window.
- Subject-wise study duration and average confidence.
- Weekly goal completion percentage and remaining hours.

### Goal Calculation

- **Remaining hours:** `max(0, Weekly Target - Completed 7-Day Study Hours)`
- **Goal percentage:** `min(100, (Completed 7-Day Study Hours / Weekly Target) × 100)`

All date parsing, range checks, inactivity day counts, and streak calculations strictly use the user's **local calendar date** (`YYYY-MM-DD`).

---

## 📱 Responsive Design

StudySprint is built for desktop computers, laptops, tablets, and smartphones:

- Responsive sidebar on desktop and collapsible header menu on smaller viewports.
- Card-based mobile layouts for study history, charts, timers, and settings.
- Touch-friendly buttons, accessible modals, and zero horizontal overflow on small smartphone viewports.

---

## ⚙️ Installation and Local Setup

### Prerequisites

- **Node.js** `18+`
- **npm** `9+`
- **Git**

### Step 1: Clone the Repository

```bash
git clone https://github.com/Nakul-Pishari-4205/studysprint-smart-study-planner.git
```

### Step 2: Navigate to the Project

```bash
cd studysprint-smart-study-planner
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Development Server

```bash
npm run dev
```

### Step 5: Open the Application

Open the local development server URL configured in `package.json`:

```text
http://localhost:3000
```

### Step 6: Type-Check & Build for Production

```bash
npm run lint
npm run build
```

Production files are output to the `dist/` directory. You can preview the built bundle locally with `npm run preview`.

---

## 🧪 Testing and Quality Assurance

### Automated Build & Static Verification
- `npm run build` (`vite build`) and `npm run lint` (`tsc --noEmit`) validate TypeScript types and production bundling.
- Strict unused-code check (`npx tsc --noEmit --noUnusedLocals --noUnusedParameters`) checks for unused variables and parameters.

### Manual Verification Matrix
Use the checklist below to verify end-to-end interactive behavior in desktop and mobile browsers before final submission:

| Status | Test Case | Expected Result |
| :---: | :--- | :--- |
| [ ] | Open app directly | Loads Terms & Conditions + theme selector, then enters Dashboard without any login screen |
| [ ] | Add a study session (F1) | Valid record saves to `localStorage` and appears immediately in history |
| [ ] | Refresh browser (F2) | Saved records, weekly target, exams, and tasks remain persisted |
| [ ] | Edit a record (F3) | Updated fields display immediately and dashboard/charts/alerts recalculate |
| [ ] | Delete a record (F3) | Record is removed after confirmation and statistics recalculate immediately |
| [ ] | Search & filter records (F4) | Keyword search, subject dropdown, date range, confidence, duration, and Clear Filters work accurately |
| [ ] | Set weekly goal & add subject data (F5) | Goal progress percentage, remaining hours, and subject bar chart update accurately |
| [ ] | Record low confidence (F5) | Weakest-subject calculation updates to reflect lowest average confidence |
| [ ] | Three-day inactivity & recovery (F6) | Subject inactive for 3+ days triggers reminder; logging today's session clears it |
| [ ] | Form validation | Negative/zero minutes, blank required fields, impossible dates, and future dates are rejected |
| [ ] | Analytics PDF export | Generates and downloads a formatted Weekly Summary PDF report |
| [ ] | Focus Timer & Ambient Audio | Timer counts down across views and all 6 offline ambient soundscapes play smoothly |
| [ ] | Mobile responsiveness | All views, charts, forms, and modals remain usable at smartphone widths (`375px`) without horizontal overflow |

---

## 🖼️ Screenshots

Add screenshots of the deployed application inside `screenshots/` (see `screenshots/README.md`) before final submission:

### Dashboard
`![StudySprint Dashboard](screenshots/dashboard.png)`

### Study Sessions
`![Study Sessions](screenshots/study-sessions.png)`

### Analytics
`![Analytics Dashboard](screenshots/analytics.png)`

### Smart Insights
`![Smart Insights](screenshots/smart-insights.png)`

### Mobile Interface
`![Mobile Interface](screenshots/mobile-dashboard.png)`

---

## 🚀 Deployment Instructions

StudySprint compiles to static files (`dist/`) and can be hosted on any static hosting service with zero environment variables or backend setup:

1. Run `npm run build` to verify the `dist/` production bundle builds cleanly.
2. Push your code to `https://github.com/Nakul-Pishari-4205/studysprint-smart-study-planner`.
3. Deploy via one of the following static hosts:
   - **Vercel:** Import the GitHub repo, select **Vite**, Build Command `npm run build`, Output Directory `dist`, and deploy.
   - **Netlify:** Connect the GitHub repo, set Build Command to `npm run build` and Publish Directory to `dist`.
   - **Cloudflare Pages:** Connect the GitHub repo using the **Vite** preset (`npm run build`, output `dist`).
   - **GitHub Pages:** Set `base: '/studysprint-smart-study-planner/'` in `vite.config.ts` (or run `npx vite build --base=/studysprint-smart-study-planner/`) and publish `dist/` via GitHub Actions or `gh-pages`.

---

## 🤖 AI Tools and Development Resources

| Tool / Technology | Role in Development |
| :--- | :--- |
| **Google AI Studio** | AI-assisted application development, UI implementation, refactoring, and build verification |
| **ChatGPT** | Project planning, problem-statement breakdown, prompt engineering, debugging assistance, and documentation drafting |
| **GitHub** | Source-code management and public repository hosting (`Nakul-Pishari-4205`) |
| **React & TypeScript** | Component UI development and type-safe analytics logic |
| **Tailwind CSS** | Responsive Light and Dark mode styling |
| **Recharts** | Interactive data visualization charts |
| **Lucide React** | Iconography |
| **jsPDF & jsPDF-AutoTable** | Weekly summary PDF report generation |

---

## 🔒 Security and Privacy

- No login or registration is required.
- No passwords, credentials, or API keys are collected, stored, or committed.
- All study records live locally in browser `localStorage`.
- `.env.example` documents that zero secrets are required, and `.gitignore` excludes `.env*`, `node_modules/`, and `dist/`.

---

## 🌐 Live Application

**Live Website:** [Add your deployed application URL here]

**GitHub Repository:** `https://github.com/Nakul-Pishari-4205/studysprint-smart-study-planner`

---

## 🏆 Competition Information

- **Competition:** IAIB 2026
- **Category:** BUILD – Education
- **Problem Statement:** StudySprint — Smart Study Planner
- **Project Type:** Browser-Based Educational Application
- **Submission Components:** Public GitHub repository, live deployed application, and 2–3 minute explanation video

---

## 👨‍💻 Creator

**Created by Pishari Nakul**  
GitHub: [`Nakul-Pishari-4205`](https://github.com/Nakul-Pishari-4205)

### Plan Smarter. Study Better. Achieve More.

---

## 📜 License

This project was developed for the IAIB 2026 Screening Project. Add an open-source license file (such as `MIT`) if you wish to specify redistribution terms.
