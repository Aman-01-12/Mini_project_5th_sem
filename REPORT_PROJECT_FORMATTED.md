Project Report — QuizMaster (Electron + React + Supabase)

Version: 1.0
Date: 2025-12-09
Author: QuizMaster Team (Aman)

---

Executive Summary
-----------------
QuizMaster is a secure, cross-platform desktop quiz and assessment application built with Electron, React (Vite + TypeScript), and Supabase (Postgres + Auth + Edge Functions). It provides teacher and student panels, secure kiosk-mode quiz delivery with anti-screenshot protections, autosave and timed quizzes, robust grading flows, and an AI-assisted quiz-summary feature (server-side proxy to OpenRouter). This report documents architecture, features, data model, deployment guidance, and recommended next steps.

Objectives
----------
- Provide a secure, proctor-friendly quiz delivery experience for examinations.
- Offer teacher-facing tools for quiz authoring, grading, analytics, and export.
- Provide student-facing secure kiosk quiz attempts with autosave and timers.
- Protect API keys and privacy: server-side AI integration via Supabase Edge Function (no provider key in the client).
- Produce per-quiz summaries and AI insights in a structured JSON schema saved in the database.

Scope
-----
This report covers the application codebase (Electron + React), the Supabase database schema and RLS policies, the server-side AI proxy function, and the major UI flows (teacher and student). It documents configuration, important design choices, and suggested improvements.

System Overview
---------------
- Electron main process: `electron/main.js` — creates main and kiosk windows, enables screenshot protection, secures window navigation and shortcuts.
- Preload bridge: `electron/preload.js` — exposes safe IPC to renderer (`window.electronAPI`) and blocks copy/cut/context menu on the quiz attempt route.
- React application (`src/`): role-based routing, auth context, services for Supabase interactions, teacher and student pages, UI components.
- Supabase backend: schema in `supabase/schema.sql`, RLS policies to ensure least-privilege access, `quiz_summaries` table to store computed JSON summaries and AI `insights`.
- AI proxy: `supabase/functions/ai-insights/index.ts` — a Deno Edge Function that accepts a quiz summary JSON, calls OpenRouter (configurable), parses responses, and returns structured `insights`. Secrets are kept server-side as Supabase secrets.

Key Features (User-Facing)
--------------------------
Teacher Panel
- Create/manage courses with generated course codes.
- Create quizzes: set time limits, attempts, navigation mode (free/linear), shuffle options, publish/unpublish.
- Create questions (MCQ single/multiple, True/False, Short Answer, Numerical) with points, hints, and explanations.
- Bulk import questions via a fixed-format CSV import with preview and edit.
- Grading page: view attempts, export CSV of results, manual grading interface for subjective answers.
- Generate Quiz Summary: computes a canonical JSON summary and optionally calls the AI proxy to attach human-friendly insights.

Student Panel
- Join courses via enrollment code.
- View available (published) quizzes, consent modal with rules, and start quizzes.
- Secure kiosk-mode attempt (Electron) or in-browser attempt with autosave every 10 seconds.
- Timer with auto-submit; navigation modes; immediate/teacher-reviewed results as configured.
- Results page showing attempt history, scores, and percentages.

Security & Proctoring
---------------------
- Kiosk mode window: fullscreen + kiosk + alwaysOnTop. Prevents navigation and denies external origin navigation.
- Screenshot protection: `setContentProtection(true)` on macOS; `SetWindowDisplayAffinity` via `ffi-napi` on Windows (in `electron/windowsProtection.js`). Logs failures for diagnostics.
- Preload script enforces contextIsolation and restricts clipboard, context menu, selection, and dragstart while on the attempt route.
- Supabase Row Level Security (RLS) established for all sensitive tables (profiles, courses, quizzes, questions, attempts, answers, autosaves, summaries).
- AI provider keys never exposed to the client; the Edge Function reads `OPENROUTER_API_KEY` from Supabase secrets.

Architecture & Data Flow
------------------------
1. Teacher creates course / quiz / questions using teacher UI → frontend calls Supabase via service layer (`src/services/*`).
2. Student starts a quiz → `attemptService.createAttempt()` inserts a `quiz_attempts` row and opens kiosk with `window.electronAPI.startQuizKiosk()` (Electron) or in-browser route.
3. During attempt: answers saved to `student_answers` via `attemptService.saveAnswer()`; autosaves written to `attempt_autosaves` periodically.
4. On submit: attempt status updated to `submitted`, auto-grading runs for objective questions, and scores updated.
5. Teacher generates summary: `summary.service.generateQuizSummary()` computes canonical JSON (questions/options/stats/overall) and inserts into `quiz_summaries`; it then calls the AI proxy function to enrich the row with `insights`.
6. AI proxy (`ai-insights`) calls OpenRouter (server-side) and returns parsed plain text insights to the summary row.

Data Model (Highlights)
-----------------------
- `profiles`: user profiles (linked to Supabase Auth users).
- `courses`, `enrollments`: course metadata and student-course relations.
- `quizzes`, `questions`, `answer_options`: quiz design and options. Question types include `mcq_single`, `mcq_multiple`, `true_false`, `short_answer`, `numerical`.
- `quiz_attempts`: records per student attempt (status, score, time taken, attempt_number).
- `student_answers`: per-question answers, stores `selected_option_ids` (UUID[]), `answer_text`, `is_correct`, `points_awarded`.
- `attempt_autosaves`: autosave JSON snapshots for recovery.
- `quiz_summaries`: computed summary JSON saved with `insights` (AI text) and `generated_at`.

Summary JSON Schema (produced by `generateQuizSummary`)
-------------------------------------------------------
Top-level:
- `quizId` — UUID of quiz
- `metadata` — { quizTitle, generatedAt, numStudents, passingScore }
- `questions[]` — each contains:
  - `questionId`, `questionText`, `questionType`, `points`
  - `options[]` — { optionId, text, isCorrect, selectedCount }
  - `stats` — { totalAttempts, correct, incorrect, accuracy, difficulty }
  - `commonWrongAnswers` — free-text common wrong answers
  - `studentConfusionPattern` — placeholder for AI summarization
- `overall` — { avgAccuracy, hardestQuestions[], easiestQuestions[], distribution }

Implementation Notes / Key Logic
-------------------------------
- The summary computation uses each student's latest submitted/graded attempt to compute per-question option counts and stats, ensuring option counts match correctness tallies (important for consistent reporting).
- The AI service (`src/services/ai.service.ts`) always posts to the server-side Edge Function proxy to avoid exposing third-party API keys.
- The Edge Function includes robust parsing for multiple response shapes from OpenRouter (choices, candidates, output) and returns JSON errors with actionable guidance for OpenRouter policy 404 ("No endpoints found matching your data policy").

Deployment and Configuration
----------------------------
- Environment variables used by the frontend (in `.env` or CI env):
  - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_AI_PROXY_URL` (optional)
- Supabase secrets to set before deploying the Edge Function:
  - `OPENROUTER_API_KEY` (required)
  - Optional: `OPENROUTER_MODEL`, `OPENROUTER_URL`, `OPENROUTER_MAX_TOKENS`, `OPENROUTER_TEMPERATURE`, `OPENROUTER_REASONING`
- Deploy steps (recommended):
  1. Create Supabase project and run `supabase/schema.sql` in SQL editor.
  2. Configure RLS and confirm `anon` key and URL.
  3. Set `OPENROUTER_API_KEY` as a Supabase secret: `supabase secrets set OPENROUTER_API_KEY="sk_..." --project-ref <ref>`.
  4. Deploy the Edge Function: `supabase functions deploy ai-insights --project-ref <ref>`.
  5. Update `VITE_AI_PROXY_URL` to the deployed function URL if needed, then build the app and package Electron for target platforms.

Testing & Validation
--------------------
- Manual tests exercised:
  - Course creation, quiz/question creation, CSV import, publish/unpublish flow.
  - Student quiz attempt flows (create attempt, autosave, timer auto-submit, auto-grading for objective questions).
  - Grading page and CSV export.
  - Summary generation path: compute summary, store row in `quiz_summaries`, call AI proxy. Edge Function returns structured JSON on success and on errors.
- Recommended automated tests:
  - Unit tests for `src/services/summary.service.ts` to validate latest-attempt-per-student logic, option count sums, and difficulty classification.
  - Integration tests to run summary generation against a seeded dataset and verify persisted `summary_json` values.

Operational Considerations
--------------------------
- Observability: add structured logs to Edge Function and a basic dashboard for function failures (OpenRouter policy errors, non-JSON responses).
- Retry/backoff: implement retry with exponential backoff for AI fetches (5xx errors / rate-limits) to improve reliability.
- Secrets lifecycle: rotate `OPENROUTER_API_KEY` when compromised; keep keys in Supabase secrets only.

Known Limitations & Caveats
---------------------------
- OpenRouter model availability may be restricted by account settings — the Edge Function detects policy 404 and returns guidance, but teachers must configure their OpenRouter privacy settings or pick a supported model.
- Kiosk screenshot protection is OS-dependent: macOS `setContentProtection` is best-effort; Windows `SetWindowDisplayAffinity` may fail on older Windows or VMs.
- TypeScript build errors surfaced during development at times; ensure dev environment aligns with Node/Electron versions.

Recommendations & Next Steps
----------------------------
1. Finish end-to-end acceptance test: ensure `OPENROUTER_API_KEY` is set, deploy the function, generate a summary for a real quiz, and verify `quiz_summaries.summary_json` + `insights`.
2. Add unit tests for `summary.service` and CI workflow that runs `npm run build` and tests.
3. Add retry/backoff and rate-limit handling to `ai-insights` Edge Function.
4. Add monitoring/alerting for Edge Function failures and critical errors in production.
5. (Optional) Add a teacher UI to view per-student attempt timelines and to export `summary_json` as CSV/JSON for offline review.

Appendices
---------
A. Important file locations
- App entry: `src/main.tsx`, `src/App.tsx`
- Auth context: `src/contexts/AuthContext.tsx`
- Services: `src/services/*` (notably `summary.service.ts`, `ai.service.ts`, `supabase.ts`)
- Teacher UI: `src/pages/teacher/QuizzesPage.tsx`, `GradingPage.tsx`, `CoursesPage.tsx`
- Student UI: `src/pages/student/*.tsx`
- Electron: `electron/main.js`, `electron/preload.js`, `electron/windowsProtection.js`
- Supabase schema: `supabase/schema.sql`
- Edge Function: `supabase/functions/ai-insights/index.ts`

B. Quick commands

```bash
# Install deps
npm install

# Dev (Vite + Electron)
npm run dev

# Build React site
npm run build

# Build Electron for platform
npm run build:mac   # macOS only on mac
npm run build:win   # Windows only on windows

# Validate project structure
node scripts/validate-setup.js
```

C. Contact & support
For help with Supabase functions and secrets, refer to Supabase docs and CLI. For OpenRouter account model availability, see https://openrouter.ai/settings/privacy.

---

End of report.
