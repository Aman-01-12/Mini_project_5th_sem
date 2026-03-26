Project: Quiz & Test Application
=============================================

Overview
--------
StepByStep is an Electron + React + TypeScript desktop application with Supabase as the backend. It supports teacher and student workflows for authoring quizzes, attempting quizzes in a secure kiosk mode, autosaving answers, auto-grading objective questions, and manual grading for subjective questions. The app uses Supabase (Postgres + Auth + PostgREST) to store quizzes, questions, attempts, user profiles and answers.

This document summarizes the architecture, key files, recent features and bug fixes implemented in the repository, as well as a concise Q&A section intended to prepare someone for a viva about the project.

Table of Contents
-----------------
- High-level architecture
- Important folders & files
- Data model (important tables / types)
- Key flows (student attempt, submit & grading, teacher grading)
- Services and important functions
- Recent feature list & changes (what we implemented)
- How to run & basic checks
- Common viva questions and exemplar answers

High-level architecture
-----------------------
- Frontend: React + TypeScript (src/). UI pages are separated by role: student and teacher.
- Desktop shell / security: Electron (electron/). Preload and main process files handle kiosk mode and security features.
- Backend client: Supabase JS client (src/services/supabase.ts) talking to Supabase (Postgres + REST). We use Supabase for auth, RLS (optional) and DB.
- Services layer: Thin service wrappers (src/services/*.ts) implement the app's queries and updates against Supabase — this centralises data access and helps unit testing.
- Types: Project-wide TypeScript types live in src/types/index.ts.

Important folders & files
------------------------
- src/
  - App.tsx, main.tsx: App entry and routing.
  - pages/
    - LoginPage.tsx: Login and signup flow (student/teacher). We added roll number input and validation here.
    - student/
      - QuizzesPage.tsx: Student list of available quizzes and start flow.
      - QuizAttemptPage.tsx: The quiz attempt UI (auto-save, timer, submit, auto-grading trigger).
      - ResultsPage.tsx: Student's attempts and results (now shows marks & percentage).
    - teacher/
      - QuizzesPage.tsx: Teacher quiz management (create quiz, create questions, publish/unpublish).
      - GradingPage.tsx: Grading UI where teachers can see attempts, student names, roll numbers, marks and percentage, and export CSV (now includes student name and quiz title).
  - services/
    - supabase.ts: Supabase client initialisation (VITE env keys).
    - auth.service.ts: Auth wrapper (signUp/signIn/signOut/getProfile/updateProfile). Sign-up now accepts and stores student roll_num.
    - quiz.service.ts: Quiz-related CRUD + helpers (getQuiz, getQuizTotal, getQuizzesByCourse, createQuiz, createQuestion, createAnswerOption, updateQuiz). We replaced a fragile nested REST select with two safe queries to avoid PostgREST 400 errors.
    - attempt.service.ts: Attempt lifecycle (createAttempt with attempt_number calculation, getAttempt, saveAnswer, autosave, getLatestAutosave, submitAttempt, gradeAnswer, calculateAndUpdateScore). Set to use maybeSingle() where no rows is acceptable to avoid PostgREST 406.
    - course.service.ts, other helper services: course listing and helper operations.
  - contexts/
    - AuthContext.tsx: React context for auth/profile; updated to pass the optional roll number to signUp and to refresh profile after signup.
  - components/: UI building blocks (Button, Card).

- electron/
  - main.js: Electron main process. Sets up the BrowserWindow and kiosk configs.
  - preload.js: Exposes secure APIs to renderer (startQuizKiosk, focus events, storeGet, storeSet). Used by QuizAttemptPage when running in kiosk mode.
  - windowsProtection.js: Extra helpers used by the Electron main process to protect the window.

- scripts/
  - validate-setup.js: Local environment / setup validation helper (checks required env variables etc.).

Data model (as implemented / used)
--------------------------------
Key tables (naming is based on schema used in services):
- profiles: (id, email, full_name, role, roll_num, created_at, updated_at)
- quizzes: (id, course_id, title, description, instructions, time_limit_minutes, start_time, end_time, shuffle_questions, shuffle_answers, max_attempts, navigation_mode, is_published, created_at, updated_at, ...)
- questions: (id, quiz_id, question_type, question_text, points, order_index, hint, explanation, ...)
- answer_options: (id, question_id, option_text, is_correct, order_index)
- quiz_attempts: (id, quiz_id, student_id, attempt_number, started_at, submitted_at, status, score, time_taken_seconds, created_at, updated_at)
- student_answers: (id, attempt_id, question_id, selected_option_ids, answer_text, points_awarded, graded_by, graded_at, feedback)
- attempt_autosaves: (id, attempt_id, answers_data, saved_at)

Key TypeScript types reflect these tables in src/types/index.ts (with minor field names used by the UI):
- Profile (now includes optional roll_num)
- Quiz, Question, AnswerOption
- QuizAttempt, StudentAnswer, AttemptAutosave

Key flows & data flow
---------------------
1) Signup / Onboarding
   - User signs up on `LoginPage.tsx`.
   - If role is 'student', the UI now requires a `rollNum` value. Input validation ensures it follows allowed format.
   - `AuthContext.signUp` calls `authService.signUp(email,password,fullName,role,rollNum)`.
   - `authService.signUp` calls Supabase auth.signUp then inserts a row into `profiles` with `roll_num` if provided.

2) Student sees available quizzes
   - `QuizzesPage.tsx` calls `courseService.getCoursesByStudent(profile.id)` and for each course calls `quizService.getQuizzesByCourse(course.id)`.
   - The UI shows published quizzes and Start button (disabled when out of time window or closed).

3) Student starts an attempt
   - `QuizzesPage` -> `attemptService.createAttempt(quizId, profile.id)`.
   - `attemptService.createAttempt` computes next `attempt_number` (selects latest attempt for student+quiz using maybeSingle()) and inserts a new `quiz_attempts` row with `attempt_number` and `status = 'in_progress'`.
   - App navigates to `QuizAttemptPage.tsx`. If running under Electron kiosk, it calls the preload API to open fullscreen secure window.

4) Attempt lifecycle (QuizAttemptPage)
   - UI renders questions and options (from `quizService.getQuiz`). We fetch questions separately (two-query approach) to avoid nested REST failures.
   - Autosave: every 10s the page calls `attemptService.saveAnswer` (or `attemptService.autosave`) to persist student answers.
   - Focus-loss tracking has been removed from frontend. The attempt service still provides a no-op incrementFocusLoss to avoid breaking callers.

5) Submit & Auto-Grade
   - On submit the page calls `attemptService.submitAttempt(attemptId, timeTaken)` which updates `status = 'submitted'` and `submitted_at`.
   - After submit we run `autoGradeAttempt(attemptId)` in the client: it fetches the attempt (`attemptService.getAttempt(attemptId)`), iterates student_answers and the questions, computes correctness for objective questions, calls `attemptService.gradeAnswer(answerId, pointsAwarded)` for each answer, and finally calls `attemptService.calculateAndUpdateScore(attemptId)` to sum awarded points and update `quiz_attempts.score`.
   - The UI refreshes the attempt state after grading so marks are immediately visible.

6) Teacher grading & results
   - `GradingPage.tsx` loads attempts for a selected quiz via `attemptService.getAttemptsByQuiz(quizId)` and then enriches that data by:
     - Fetching student profiles (`authService.getProfile`) to show `studentNames` and `studentRolls` (roll_num).
     - Using `quizService.getQuizTotal` to compute the quiz's total marks (sums question points if explicit total not present).
   - The UI shows Attempt # (attempt_number: calculated server-side at creation or computed client-side when absent), Student Name, Student Roll Number, Quiz Title, Marks (score / total) and Percentage.
   - Export CSV now uses the student's name and quiz title (not raw IDs) and includes roll number and score.

Services: responsibilities and important functions
-------------------------------------------------
- `auth.service.ts`
  - signUp(email,password,fullName,role,rollNum?) — creates Supabase auth user and inserts row into `profiles` including `roll_num` if provided.
  - signIn, signOut, getProfile, updateProfile, onAuthStateChange

- `quiz.service.ts`
  - getQuiz(id) — fetches quiz and its questions+options (two-query approach).
  - getQuizTotal(id) — returns explicit total if present or sums question.points.
  - getQuizzesByCourse(courseId) — returns quizzes for a course.
  - createQuiz, getQuestions, createQuestion, createAnswerOption, updateQuiz — CRUD helpers used by teacher pages.

- `attempt.service.ts`
  - createAttempt(quizId, studentId) — computes attempt_number (latest + 1) and inserts quiz_attempts row.
  - getAttempt(attemptId) — returns attempt with student_answers.
  - saveAnswer / autosave / getLatestAutosave — autosave helpers.
  - submitAttempt(attemptId, timeTaken) — marks submitted.
  - gradeAnswer(answerId, points) — updates student_answers.points_awarded.
  - calculateAndUpdateScore(attemptId) — sums student_answers.points_awarded and updates quiz_attempts.score.
  - getAttemptsByStudent / getAttemptsByQuiz / updateAttempt

Recent feature list & bug fixes (summary of work done)
---------------------------------------------------
1) Fix: Auto-grading didn't find student answers
   - Root cause: code expected getAttempt() to return { data } or a different shape.
   - Fix: use getAttempt(...) return value directly and read attempt.student_answers; grade each and call calculateAndUpdateScore. Also ensured attemptService.gradeAnswer updates student_answers.points_awarded and calculateAndUpdateScore writes quiz_attempts.score.

2) Replace fragile nested PostgREST selects
   - Nested selects like `quizzes?select=*,questions(...answer_options(...))` caused 400 errors depending on DB relationships and permissions.
   - Fix: implemented getQuiz that fetches quiz row and questions (with answer_options) using two queries; added getQuizTotal that reads questions to compute totals.

3) Fix PostgREST 406 when expecting single row
   - In createAttempt we select latest attempt; when no rows existed `.single()` caused 406.
   - Fix: use `.maybeSingle()` so empty results are acceptable and handled by code.

4) Added attempt numbering
   - createAttempt computes next `attempt_number` per student+quiz (last attempt_number + 1) to support multiple attempts numbering.

5) Removed frontend focus-loss tracking
   - Focus-loss tracking code and UI were removed. The DB column (if still present) is no longer updated from the frontend; the incrementFocusLoss service is a no-op.

6) Added roll number onboarding for students
   - `LoginPage` now shows a required Roll Number field for student signups; validated client-side (regex). `auth.service.signUp` persists `roll_num` into profiles.
   - `Profile` TypeScript type updated to include `roll_num`.

7) UI improvements
   - Grading page and Results page now show Marks and Percentage (score / total and percent), with quiz totals obtained via `quizService.getQuizTotal`.
   - Grading CSV export now includes student name and quiz title (not raw IDs).

How to run & basic checks
-------------------------
1) Install dependencies (in project root):
   npm install

2) Development server (Electron + Vite):
   npm run dev
   - Ensure you have VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your environment (or a .env file used by Vite).

3) Useful dev-time checks
   - Search for remaining references to `focus_loss` if you want to remove server-side columns too.
   - Check browser console and Network tab for Supabase REST errors (400/403/406). The response body will explain RLS or syntax issues.

Security & RLS notes
--------------------
- The frontend uses the anon/public key to call Supabase. If you enable Row-Level Security (RLS) in Supabase, ensure the policies allow required operations (e.g., inserting a profile on signup, students reading quizzes/questions they should see). If inserts fail with 403, you likely need to relax or add RLS policies for `profiles` (allow INSERT for auth role) or implement server-side signup.
- For grading and score updates, server-side functions (or secure RLS policies) are recommended for production to avoid abuse.

Common viva questions & exemplar answers
---------------------------------------
Q: What is the high-level architecture of the app?
A: It's an Electron desktop app that presents a React + TypeScript frontend. Data and auth are handled by Supabase (Postgres + Auth + PostgREST). The renderer calls service wrappers in `src/services` to interact with Supabase. Electron's main/preload scripts enable kiosk mode and restricted window behavior for secure quiz attempts.

Q: How does auto-grading work?
A: When a student submits, the client fetches the attempt (student_answers) and the quiz questions. For each objective question (mcq_single, mcq_multiple, true_false) it computes correctness by comparing selected option ids with correct option ids. For correct answers it calls `attemptService.gradeAnswer(answerId, points)` which updates `student_answers.points_awarded`. After all answers are graded, `calculateAndUpdateScore` sums the awarded points and updates `quiz_attempts.score`. The UI reloads the attempt to show marks.

Q: How do you calculate attempt numbers for each student?
A: `createAttempt` looks up the latest attempt for a given student and quiz (ordered by attempt_number desc) using maybeSingle(), reads attempt_number and sets the new attempt_number = last + 1. It then inserts the new quiz_attempts row with this attempt_number.

Q: What problems did you encounter with Supabase/PostgREST nested selects?
A: Using deeply nested select(...) strings depends on DB foreign key naming and PostgREST relationship detection. In this repo nested selects sometimes returned 400. We replaced fragile nested selects with explicit, separate selects (first quiz row, then questions with answer_options) which is more robust and clearer in error messages.

Q: How do you prevent the 406 Not Acceptable when expecting a single row?
A: `.single()` instructs PostgREST to return an object; when there are zero rows PostgREST can return a 406. We used `.maybeSingle()` for queries where zero rows is an acceptable response (e.g., latest attempt lookup or latest autosave) so we can handle the null case in JS without a 406.

Q: How do you protect the app from unauthorized modifications?
A: For production we recommend enabling Row-Level Security in Supabase with policies that allow operations only when the JWT subject matches resource ownership, or use server-side functions for sensitive updates like grading or awarding points. Currently the frontend writes directly; adding server-side checks/rules will be necessary for secure deployment.

Q: What testing or validation is present?
A: Basic client-side validation was added to signup (roll number format and required for students). For further assurance unit tests or integration tests could be added to cover scoring logic and services. Manual testing steps are in the README above.


