# StudySprint — Smart Study Planner

### Plan Smarter. Study Better. Achieve More.

**StudySprint** is an offline-first, full-stack smart study planner for students to track study sessions, organize revision, practise with spaced repetition and multi-format quizzes, analyze uploaded PDFs/documents with AI, and monitor academic progress across devices.

Built for **IAIB 2026 — BUILD: Education**.

---

## Project Overview

Students often struggle to see how their study time is distributed across subjects, which topics need urgent reinforcement, and how to turn static lecture notes or PDFs into active revision.

StudySprint brings session logging, planning, notes, PDF study tools, flashcards, quizzes, focus timers, analytics, and optional AI + cloud sync into one cohesive workspace—usable immediately offline in Guest mode with zero mandatory sign-up.

### Objectives

- Track daily study sessions with subject, topic, duration, and confidence ratings.
- Visualize weekly targets, subject balance, streaks, and exam readiness.
- Organize academic subjects, syllabus chapters, tasks, notes, and weekly schedules.
- Turn notes and uploaded PDFs/documents into summaries, flashcards, and quizzes.
- Keep user data local-first via IndexedDB & `localStorage`, with optional Google account cloud sync.

---

## Feature Documentation & Status

| Feature Area | Status | Details |
| :--- | :--- | :--- |
| **Dashboard & Weekly Goals** | Fully implemented | Rolling 7-day KPI cards, side-by-side Quick Pomodoro & Today's Plan, 30-day consistency calendar, streaks, milestones, smart alerts, upcoming exams, and recent sessions. |
| **Study Sessions & History** | Fully implemented | Add, edit, delete (with confirmation), search, and filter by subject, date range, confidence, and duration. |
| **Study Planner & Exam Prep Hub** | Fully implemented | Weekly time-block planner with AI schedule generation, exam countdowns, syllabus chapter tracking, and mock exams. |
| **Tasks & Daily Checklist** | Fully implemented | Academic task management with priorities, due dates, recurrence, substeps, and dashboard checklist widget. |
| **Focus Timer & Ambient Soundscapes** | Fully implemented | Persistent Focus/Short Break/Long Break timer with Zen Focus modal plus offline Web Audio API ambient mixer. |
| **My Subjects & Notes Library** | Fully implemented | Subject/chapter organization, Markdown note editor with split preview, IndexedDB PDF/image attachments, and one-click To Card / To Quiz / AI Study Kit actions. |
| **PDF Study Hub** | Fully implemented (AI optional) | Persistent IndexedDB storage for uploaded PDF, TXT, Markdown, CSV, and image files (up to 12 MB); split-pane preview; import from Notes attachments; target subject & flashcard deck selectors; per-document grounded Q&A history; real backend AI analysis when `GEMINI_API_KEY` is configured. |
| **Flashcards & Spaced Repetition** | Fully implemented | SM-2 scheduling, deck management, bulk actions, due-card counters, and optional shared decks via Firebase share codes. |
| **Quiz Studio** | Fully implemented | 9 exam formats (`mcq`, `multi-select`, `true-false`, `recall`, `fill-blank`, `numeric`, `matching`, `ordering`, `assertion-reason`), attempt history, weak-topic analytics, and one-click Auto-Schedule Weak Topics into the planner. |
| **Analytics & PDF Report Cards** | Fully implemented | Recharts bar/area/radar visualizations, peak-hours heatmap, monthly calendar heatmap, and customizable Weekly Report Card PDF export (`jsPDF` + `jsPDF-AutoTable`). |
| **Readiness, XP & Smart Insights** | Fully implemented | Exam readiness scoring, projected GPA targets, custom study challenges, streak freezes, inactivity/goal alerts, and Study Coach insights. |
| **PWA & Offline Capabilities** | Fully implemented | Configured via `vite-plugin-pwa` with install prompt, app icons, offline shell caching, and online/offline workspace mode toggle. |
| **AI Assistant & Express AI API** | Optional integration | Requires server-side `GEMINI_API_KEY`. Provides tutor chat, daily briefing, document analyzer (PDF/image/text), quiz & flashcard generation, wrong-answer coach, mock exam builder, weekly schedule builder, formula sheet, concept map, and oral exam evaluator. |
| **Google Sign-In & Firestore Sync** | Optional integration | Uses Firebase Auth (Google Sign-In popup) and Cloud Firestore for real-time per-user sync and shared flashcard decks. Binary PDF/image files always remain local in IndexedDB. |
| **Online Resources** | Implemented (requires internet) | Country public holiday sync and cached offline fallback. |

---

## Technology Stack

Dependencies verified against `package.json`:

| Package / Technology | Version | Purpose |
| :--- | :--- | :--- |
| **React** / **React DOM** | `^19.0.1` | Frontend UI and state management |
| **TypeScript** | `^7.0.2` | Type safety across frontend and server |
| **Vite** / **@vitejs/plugin-react** | `^8.3.0` / `^6.1.1` | Bundling and dev middleware |
| **Tailwind CSS** / **@tailwindcss/vite** | `^4.3.3` | Utility styling (Light & Dark themes) |
| **Express** | `^5.3.0` | Backend API server and production static host |
| **@google/genai** | `^3.12.0` | Server-side Gemini AI Interactions API |
| **Firebase** | `^13.5.1` | Optional Google Auth & Cloud Firestore sync |
| **Recharts** | `^3.11.3` | Responsive study analytics charts |
| **Lucide React** | `^0.546.0` | Iconography |
| **jsPDF** / **jsPDF-AutoTable** | `^4.2.1` / `^5.0.9` | Client-side PDF report card export |
| **vite-plugin-pwa** | `^2.0.0` | Service worker, manifest, and offline caching |
| **tsx** | `^4.23.16` | Running TypeScript Express server in development |
| **IndexedDB** & **`localStorage`** | Browser API | Local-first structured records, blobs, and preferences |

---

## Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite + PWA Client"]
    UI["18 Page Views & Shared Components"]
    Hooks["Focus Timer, Ambient Audio, Theme, Online/PWA Hooks"]
    IDB["IndexedDB (Sessions, Notes, Decks, Chapters, PDF/Image Blobs)"]
    LS["localStorage (Settings, PDF Hub Meta, Offline Cache)"]
    UI --> Hooks
    UI --> IDB
    UI --> LS
  end

  subgraph Server["Express Server (server.ts)"]
    API["/api/ai/* Endpoints"]
    Static["Static dist/ Host (Production) / Vite Middleware (Dev)"]
  end

  subgraph Cloud["Optional Cloud Services"]
    Gemini["Gemini API (@google/genai)"]
    Firebase["Firebase Auth & Firestore"]
  end

  UI -- "POST /api/ai/* (No API key in browser)" --> API
  API --> Gemini
  UI -. "Optional Google Sign-In & Real-Time Sync" .-> Firebase
```

### Server-Side AI Endpoints (`server.ts`)

- `GET /api/ai/status` — Reports whether `GEMINI_API_KEY` is configured (never exposes secrets)
- `POST /api/ai/tutor` — Multi-turn academic tutor grounded in notes/weak topics
- `POST /api/ai/generate-quiz` — Structured 9-format quiz generation
- `POST /api/ai/generate-flashcards` — Structured SM-2 flashcard generation
- `POST /api/ai/analyze-document` — PDF, image, TXT, Markdown, and CSV summary/Q&A/flashcards/quiz analyzer
- `POST /api/ai/explain-mistakes` — Wrong-answer coaching
- `POST /api/ai/generate-mock-exam` — Syllabus-based mock exam generator
- `POST /api/ai/suggest-schedule` — Weekly study + break block generator
- `POST /api/ai/daily-briefing` — Weakness-driven daily briefing
- `POST /api/ai/formula-sheet` — Exam-ready cheat sheets
- `POST /api/ai/concept-map` — Concept map nodes & directed edges
- `POST /api/ai/oral-exam-evaluate` — Spoken/typed oral exam Q&A grading

---

## Project Structure

```text
studysprint-smart-study-planner/
├── public/                 # Favicons and PWA icons
├── screenshots/            # Real application screenshots directory
├── src/
│   ├── components/         # Navigation, modals, charts, widgets, MarkdownPreview
│   ├── hooks/              # useFocusTimer, useAmbientSound, useTheme, useOnlineStatus, usePWAInstall
│   ├── pages/              # 18 feature views (Dashboard, PDF Study Hub, Notes, Quiz, AI, Analytics, etc.)
│   ├── services/           # cloudSync.ts, sharedDecks.ts
│   ├── types/              # study.ts
│   ├── utils/              # indexedDb, storage, workspaceCache, analytics, pdfReport, spacedRepetition, etc.
│   ├── App.tsx             # Root application orchestration
│   ├── firebase.ts         # Firebase initialization
│   ├── index.css           # Tailwind CSS theme entry
│   └── main.tsx            # React mount entry
├── .env.example            # Environment variable template (no real secrets)
├── firebase-blueprint.json # Firestore entity schema blueprint
├── firestore.rules         # Owner-isolated Firestore security rules
├── server.ts               # Express API + Vite dev / production server
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Installation & Local Setup

### Prerequisites

- **Node.js** `20+`
- **npm** `10+`
- **Git**

### Setup Commands

```bash
git clone https://github.com/Nakul-Pishari-4205/studysprint-smart-study-planner.git
cd studysprint-smart-study-planner
npm install
cp .env.example .env
```

Edit `.env` to configure optional AI features:

- `GEMINI_API_KEY` — Enables `/api/ai/*` routes (AI Assistant & PDF Study Hub AI features). The app works offline/locally without it.
- `GEMINI_MODEL` — Optional model override (default: `gemini-2.5-flash`).
- `PORT` — Server port (default: `3000`).

### Run & Verify

```bash
# Development server (Express + Vite middleware on http://localhost:3000)
npm run dev

# Type-check (TypeScript)
npm run lint

# Build production frontend bundle to dist/
npm run build

# Start production server
npm start
```

---

## Screenshots

Add real screenshots captured from the running app inside `screenshots/` (see `screenshots/README.md`):

- `screenshots/dashboard.png` — Dashboard
- `screenshots/study-sessions.png` — Study Sessions
- `screenshots/planner.png` — Study Planner
- `screenshots/analytics.png` — Analytics & PDF Report Card
- `screenshots/flashcards.png` — Flashcards
- `screenshots/pdf-study-hub.png` — PDF Study Hub
- `screenshots/mobile-dashboard.png` — Mobile Interface

---

## Privacy & Security

- **Local-First Storage**: All guest records and all uploaded binary PDF/image files stay locally inside the browser's IndexedDB and `localStorage`. Clearing site data removes local records; use JSON backup export in Settings to keep offline copies.
- **Server-Side AI Keys**: `GEMINI_API_KEY` is read strictly on the Node/Express server (`process.env.GEMINI_API_KEY`) and is never bundled into the browser client.
- **Optional Cloud Sync & Rules**: When signed in with Google, records sync strictly under `/users/{userId}` with owner-only validation and field allowlists defined in `firestore.rules` (global deny-all fallback). Shared decks under `/sharedDecks/{shareCode}` are readable by signed-in verified users with the exact share code and editable/deletable only by their owner. Review and harden `firestore.rules` before broad public distribution.

---

## Deployment

Deploy as a Node/Express full-stack application so `/api/ai/*` routes work alongside the built frontend:

1. Run `npm run lint` and `npm run build` to verify TypeScript and `dist/`.
2. Set environment variables (`GEMINI_API_KEY`, optional `GEMINI_MODEL`, `PORT`) on your hosting platform (e.g., Render, Railway, Cloud Run, Fly.io).
3. Configure start command: `npm start` (runs `node server.ts` serving both `/api/*` and `dist/`).

If deploying `dist/` to a static-only host (Vercel/Netlify/GitHub Pages), local-first study tracking, timers, flashcards, quizzes, notes, PDF preview/storage, analytics, and PDF report card exports will work, while `/api/ai/*` endpoints will require a separate server deployment.

---

## Development Credits

- **Google AI Studio** & **Gemini models** (via `@google/genai`) — AI-assisted engineering and runtime study assistant capabilities.
- **Open-Source Libraries** — React, TypeScript, Vite, Tailwind CSS, Express, Firebase, Recharts, Lucide React, jsPDF, jsPDF-AutoTable, and `vite-plugin-pwa`.

---

## Project Information

- **Competition**: IAIB 2026
- **Category**: BUILD — Education
- **Repository**: `https://github.com/Nakul-Pishari-4205/studysprint-smart-study-planner`
- **Creator**: Created by Pishari Nakul (`Nakul-Pishari-4205`)
