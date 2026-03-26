# QuizGo — Lightweight Quiz and Test Platform

> PDF-ready Markdown. Render with a Markdown-to-PDF tool that supports Mermaid diagrams (or render diagrams separately).

## ABSTRACT

This project implements "QuizGo", a lightweight web-based quiz and testing platform designed for teachers and students. It addresses the need for a simple authoring workflow with reliable bulk import and safe publishing by providing teacher and student panels, a fixed-format CSV import with editable preview, and safeguards (publish guard, client-side validation) to prevent invalid data. The system is implemented with a React + TypeScript frontend (Vite) and Supabase (Postgres + Auth) backend; a small services layer (`src/services/*`) centralizes database calls and parsing logic (e.g., `parseFixedCSV`). Results show a working authoring and attempt flow with automated grading for objective items, validated CSV import, and maintainable code organization; future work recommends server-side transactional imports, additional question types, and CI-backed testing to increase reliability.

The platform also integrates optional AI-powered teacher insights: server-side functions compute per-quiz summaries and item-level hints (keeps API keys off the client), which teachers can view in the Quizzes UI to quickly understand item difficulty and common error patterns.

## ACKNOWLEDGEMENT

I would like to express sincere gratitude to Dr Rohit Tanwar for his invaluable guidance, technical feedback, and encouragement throughout this project. His mentorship helped shape the design decisions (CSV preview, publish guard) and guided debugging and testing efforts.  

This project was developed collaboratively by a three-member team: Amrit Kashyap, Akaisha Sundhan, and Aman Verma. Each member contributed to design, implementation, and testing of the QuizGo platform.  

We also acknowledge the support of Shri Mata Vaishno Devi University for providing the academic environment and resources necessary to complete this work.


---

# Chapter 1 — Introduction

## Overview

Chapter 1 introduces the QuizGo project, defines its scope, and outlines the primary objectives. It explains the motivation behind building a lightweight quiz platform for teachers and students, highlights the intended features (authoring, CSV import, publishing, student attempts), and positions the project within the context of existing solutions and target users.

## 1.1 Introduction to Project

This project is a lightweight quiz and testing platform built with React + TypeScript (Vite) on the frontend and Supabase (Postgres + Auth) on the backend. It provides teacher and student panels: teachers create courses, quizzes and questions, import questions using a CSV preview workflow, publish quizzes and grade, while students can attempt published quizzes and view results. The project uses modular service layers to interact with Supabase and small, focused React components for UI.

## 1.2 Problem Statement and Project Category

Problem: teachers and small institutions need a simple, internet-based quiz system that supports easy content authoring, bulk import, and secure student attempts without the overhead of a full LMS. Project category: Internet-based Application Development (Web + optional Electron packaging) using cloud-hosted Postgres (Supabase).

## 1.3 Objectives

- Provide intuitive teacher UI for creating and managing quizzes and questions.  
- Offer a CSV fixed-format import with preview/edit before committing.  
- Provide student attempt flow with auto-grading of objective items and results display.  
- Use a maintainable architecture (services + React components) to allow future extensions.

## 1.4 Problem Formulation

Design an application enabling teachers to author quizzes and questions, optionally import large question sets via CSV in a safe preview-edit-import flow, and publish quizzes only when ready. Students require a simple, secure attempt flow. The system must ensure data correctness and avoid publishing empty quizzes or invalid question data.

## 1.5 Identification / Reorganization of Need

Key needs: quick authoring, reliable bulk import, and publish safety. The system reorganizes the authoring workflow by adding a CSV preview and validation step, enforcing publish guards, and centralizing DB access into service modules so logic is easier to test and maintain.

## 1.6 Existing System

Existing solutions (Moodle, Google Forms) are comprehensive but often heavy or require admin configuration. Lightweight tools rarely ship a preview-based CSV import step. This project aims for a focused set of features targeted at rapid deployment with low operational overhead.

## 1.7 Proposed System

A focused web application using React+TypeScript for the frontend and Supabase for backend services (authentication, Postgres DB). It emphasizes usability for teachers (CSV preview and edit, per-question edit), correctness guards (publish only when quiz has questions), and a modular codebase for maintainability.

## 1.8 Unique Features of the System

- Fixed-format CSV import with preview and inline row editing before commit.  
- Publish guard preventing publishing a quiz with zero questions.  
- Simple service layer (`src/services/*`) to centralize DB interactions and make unit-testing easier.  
- Option to package as Electron app for offline/desktop usage.
 - AI-generated quiz summaries and item-level insights (server-side enrichment via a secure function).  
 - Fixed-format CSV import with preview and inline row editing before commit.  
 - Publish guard preventing publishing a quiz with zero questions.  
 - Simple service layer (`src/services/*`) to centralize DB interactions and make unit-testing easier.  
 - Option to package as Electron app for offline/desktop usage with kiosk-mode protections for proctored delivery.

## 1.9 Report Outline

The report covers requirements and feasibility, detailed system design (UI + DB), implementation and testing, results with module walkthroughs, and conclusions with future scope.

---

# Chapter 2 — Requirement Analysis and System Specification

## Overview

Chapter 2 presents the requirements and feasibility analysis for the project. It details technical, economical, and operational feasibility, defines data and functional requirements, establishes validation and security needs (including input validation and server-side ownership checks), and lists expected hurdles and the chosen SDLC approach.

## 2.1 Feasibility study (Technical, Economical, Operational)

- Technical: Uses well-supported frameworks (React, Vite, Supabase). Development requires Node.js and a Supabase project.  
- Economical: Minimal cost when using Supabase free tier; development uses free/open-source tooling.  
- Operational: The app runs in browser or Electron; Supabase handles hosting and backups. RLS policies and auth must be configured for secure multi-user operation.

## 2.2 Software Requirement Specification

- Data Requirements: Tables for `courses`, `quizzes`, `questions`, `answer_options`, `attempts`, `attempt_answers`, and `profiles`. The canonical schema is in `supabase/schema.sql` and should be treated as the source of truth for data shape and relations.
- Functional Requirements: Authentication for teachers and students; CRUD operations for courses, quizzes, and questions; a fixed-format CSV import workflow that offers a preview and inline edit before commit; publish/unpublish controls for quizzes with publish guards that prevent publishing empty or invalid quizzes; student attempt lifecycle (start, autosave, submit) with automated grading for objective question types; and result computation and listing for teacher and student views.
- Performance: Use indexed queries (for example, on `quiz_id`, `course_id`, and timestamp columns) and implement pagination for list endpoints to keep the UI responsive. Keep server responses minimal and only request necessary columns for list views.
- Dependability: Rely on Supabase-managed backups and standard Postgres tools for recovery; handle transient errors with retries and backoff where appropriate; implement try/catch around service-layer calls and surface clear, actionable error messages to the UI.
- Maintainability: Centralize database access and business logic in `src/services/*` so UI components remain thin and testable. Keep components small and focused, favoring composition over large monolithic components. Provide unit tests for parsing utilities (e.g., `parseFixedCSV`) and integration tests for key service functions.
- Security: Use Supabase Auth for authentication; enforce server-side ownership checks (or scoped server endpoints) to ensure only authorized teachers can modify their quizzes; never expose `service_role` keys on the client. For desktop/Electron packaging, apply OS-level restrictions for the quiz window (kiosk/fullscreen mode, disabled shortcuts) to reduce screen-capture and switching risks.
- Look and Feel: Deliver a clean, responsive UI using utility-first CSS (Tailwind). Use modals for create/edit flows and a dedicated preview modal for CSV import that allows inline editing and explicit confirmation before committing rows to the database.

## 2.3 Validation

Validation occurs both client-side and service-side. Client: form validations for required fields, MCQ option checks, CSV fixed-format parser that attempts automatic detection of the correct option. Service: check Supabase responses and propagate errors to the UI. CSV preview forces user confirmation before import.

## 2.4 Expected Hurdles

- RLS misconfiguration — can cause 403 errors when frontend lacks permission.  
- CSV edge cases — quoted fields with commas, variable option counts.  
- Concurrency or ordering conflicts when multiple editors operate concurrently.  
- Ensuring publish logic synchronizes with latest question set.

## 2.5 SDLC Model Used

Iterative incremental (Agile-style): implement core auth and CRUD, then add CSV import and preview, then harden validation and UX. Frequent small patches and tests were applied.

## Chapter Summary

This chapter captured the functional and non-functional requirements, feasibility considerations, and validation strategy. It identifies key risks (RLS, CSV edge cases, concurrency) and establishes the iterative SDLC approach used to manage scope and delivery.

---

# Chapter 3 — System Design

## Overview

Chapter 3 describes the overall system architecture and component design. It covers the frontend and backend interaction, the CSV import and preview sequence, UI component responsibilities, and the normalized database schema, providing diagrams that clarify data flow and module responsibilities.

### AI Insights (optional)

The system can optionally enrich quizzes with AI-generated summaries and suggestions. AI enrichment is performed server-side by a small function or Edge proxy (see `supabase/functions/ai-insights`), which calls a configurable provider using a secret stored in the deployment environment. The function accepts a structured summary JSON (question text, options, aggregated attempt stats) and returns human-readable insights that the frontend displays in the teacher's quiz view. This design keeps API keys off the client and allows graceful degradation when the enrichment service is unavailable.

## Design Approach

The frontend follows a component-oriented design using React functional components and hooks. The services layer is functional and centralized (`src/services/*`), providing a clear separation between UI and DB logic. This mix favors modularity and easier testing of the small service functions.

## Detailed Design (UML / Flowcharts / DFD)

### High-level architecture (Mermaid)

```mermaid
flowchart LR
  Browser[Teacher/Student Browser] --> |REST (Supabase JS)| Frontend[React + Vite]
  Frontend --> |Supabase Client| Supabase[Supabase (Auth + Postgres)]
  Supabase --> PostgresDB[(Postgres DB)]
  Frontend -->|Optional| Electron[Electron shell]
```

### CSV Import Sequence

```mermaid
sequenceDiagram
  Teacher->>Frontend: Upload CSV file
  Frontend->>Frontend: parseFixedCSV -> parsedRows
  Frontend->>Teacher: show preview modal (editable rows)
  Teacher->>Frontend: confirm import
  Frontend->>Supabase: createQuestion + createAnswerOption (per row)
  Supabase->>Frontend: success/fail per question
  Frontend->>Teacher: show import summary
```

## User Interface Design

Major UI pages/components:  
- `Teacher QuizzesPage` (`src/pages/teacher/QuizzesPage.tsx`): course and quiz selection, New/Edit quiz modal, question list with Edit/Delete, Import CSV button opens preview modal.  
- `Student Pages` (`src/pages/student/*`): list published quizzes, attempt pages, results pages.  

UI patterns: modals for create/edit and preview, inline validation, small lists with action buttons.

## Database Design

Key tables (simplified):

```sql
CREATE TABLE courses (
  id uuid PRIMARY KEY,
  title text,
  teacher_id uuid,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE quizzes (
  id uuid PRIMARY KEY,
  course_id uuid REFERENCES courses(id),
  title text,
  is_published boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE questions (
  id uuid PRIMARY KEY,
  quiz_id uuid REFERENCES quizzes(id),
  question_type text,
  question_text text,
  points numeric,
  order_index int
);

CREATE TABLE answer_options (
  id uuid PRIMARY KEY,
  question_id uuid REFERENCES questions(id),
  option_text text,
  is_correct boolean,
  order_index int
);
```

## ER Diagram (Mermaid)

```mermaid
erDiagram
  COURSES ||--o{ QUIZZES : has
  QUIZZES ||--o{ QUESTIONS : contains
  QUESTIONS ||--o{ ANSWER_OPTIONS : has
  QUIZZES ||--o{ ATTEMPTS : received
  ATTEMPTS ||--o{ ATTEMPT_ANSWERS : includes
```

## Normalization

Schema follows 3NF: repeated option values are in `answer_options` (separate table), quizzes reference courses by `course_id`, and attempts are kept separate with references to quizzes and users.

## Database Manipulation

All DB operations are implemented in `src/services/*` using the Supabase client. Example (createQuestion):

```ts
// src/services/quiz.service.ts
export const quizService = {
  async createQuestion(payload) {
    const { data, error } = await supabase.from('questions').insert(payload).select().single();
    if (error) throw error;
    return data;
  }
}
```

## Database Connection Controls and Strings

Supabase client initialization (environment variables):

```ts
// src/services/supabase.ts
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

Avoid exposing the `service_role` key on the client and configure RLS policies in the Supabase dashboard.

For AI enrichment, deploy any provider keys as environment secrets (for example: `OPENROUTER_API_KEY`) and call the provider only from a server-side function or proxy. See `supabase/functions/ai-insights/index.ts` for the sample Edge function used in this project.

## Chapter Summary

This chapter described the system architecture, the CSV import and preview sequence, UI component responsibilities, and the normalized database schema. It clarifies how frontend components, service modules, and the database interact so implementers can trace data flow and extend functionality.

---

# Chapter 4 — Implementation, Testing, and Maintenance

## Overview

Chapter 4 documents implementation details, tooling, and coding standards used during development. It describes the development environment, recommended project schedule, testing strategies (unit, integration, and manual tests), and maintenance considerations to ensure code quality and long-term reliability.

## 4.1 Languages, IDEs, Tools and Technologies

- Frontend: React + TypeScript using Vite.  
- Backend: Supabase (Postgres + Auth).  
- Development tools: Node.js, npm, VS Code.  
- Optional packaging: Electron (files under `electron/`).

## 4.2 Coding Standards

- Use TypeScript types (`src/types/index.ts`) where helpful.  
- Centralize DB calls in `src/services/*`.  
- Prefer descriptive variable names; avoid one-letter identifiers.  
- Use try/catch for async calls and show clear error messages to users.

## 4.3 Project Scheduling

Recommended milestone schedule (example for 5-week delivery):

- Week 1: Project setup, Supabase schema, authentication.  
- Week 2: Teacher UI for course/quiz creation and CRUD.  
- Week 3: Question CRUD and student attempt flow.  
- Week 4: CSV import with preview and validation.  
- Week 5: Testing, hardening, documentation and packaging.

## 4.4 Testing Techniques and Test Plans

- Manual tests for each feature: create/edit/publish quizzes, add/edit/delete questions, import CSV with edge cases, student attempt submission and scoring.  
- Unit tests for parsing utilities, especially `parseFixedCSV`.  
- Integration tests that mock Supabase responses for services.  

Sample test pseudocode for parser:

```ts
it('parses numeric correct index', () => {
  const csv = 'Q,Opt1,Opt2,Opt3,Opt4,Correct\nWhat is 2+2?,1,2,3,4,4';
  const rows = parseFixedCSV(csv);
  expect(rows[0].correct_index).toBe(3);
});
```

## Chapter Summary

This chapter documented implementation choices, toolchain, coding standards, scheduling, and testing strategies. It stresses the importance of parser unit tests and integration tests for service-layer interactions with Supabase to ensure reliable imports and grading.

---

# Chapter 5 — Results and Discussions

## Overview

Chapter 5 summarizes the implemented features and presents results from the UI and module-level work. It highlights the teacher and student workflows, explains how modules map to functionality (auth, quizzes, questions, attempts), and outlines what evidence (screenshots and queries) should be included to demonstrate correct behavior.

## 5.1 User Interface Representation

The teacher `QuizzesPage` presents course and quiz selectors, a `New Quiz` button, and a `Import CSV` button that opens the preview modal. The question list shows per-question Edit/Delete actions. Student views show only published quizzes and the attempt interface.

## 5.2 Brief Description of Various Modules

- `AuthContext` (`src/contexts/AuthContext.tsx`): manages authentication and profile.  
- `quiz.service` (`src/services/quiz.service.ts`): contains functions such as `createQuestion`, `getQuestions`, `updateQuestion`, `deleteQuestion`, and `updateQuiz`.  
- `QuizzesPage` (`src/pages/teacher/QuizzesPage.tsx`): contains CSV parser `parseFixedCSV`, `handleCsvFile`, preview modal state, and `importCsvPreview` to import selected rows.  
- `attempt.service` (`src/services/attempt.service.ts`): handles attempt lifecycle and grading logic.

## 5.3 Snapshots of system (instructions)

Include these captures in the final PDF (rendered from Markdown):  
- Teacher dashboard with course + quiz selection.  
- CSV preview modal showing row editing.  
- Add/Edit question modal showing options and correct flags.  
- Student attempt view and result summary.

## 5.4 Back Ends Representation (Database)

Postgres via Supabase with tables described earlier. Use the Supabase UI to get table snapshots; the report should include table contents and example rows to illustrate shape.

## 5.5 Snapshots of Database Tables with brief description

Provide table screenshots for: `quizzes`, `questions`, `answer_options`, and `attempts`. Example query to extract question + options:

```sql
SELECT q.id, q.question_text, ao.id AS option_id, ao.option_text, ao.is_correct
FROM questions q
LEFT JOIN answer_options ao ON ao.question_id = q.id
WHERE q.quiz_id = '<quiz-id>'
ORDER BY q.order_index, ao.order_index;
```

## Chapter Summary

This chapter summarizes the UI and module-level results, showing how teacher and student workflows behave in practice and where to capture evidence (screenshots and example queries). It connects database snapshots to functionality, demonstrating that the implemented data model supports the application's features.

---

# Chapter 6 — Conclusion and Future Scope

## Overview

Chapter 6 provides final conclusions and a concise assessment of how the project met its objectives. It summarizes key achievements (safe authoring, validated CSV import, maintainable service layer) and proposes practical future enhancements such as transactional imports, expanded question types, analytics, and CI automation.

## Conclusion

This project delivers a practical, maintainable quiz platform with a focus on safe bulk import and authoring workflows. Using React and Supabase reduces infrastructure complexity and improves developer velocity while providing a secure backend and realtime capabilities.

## Future Scope

- Add server-side transactional import (RPC) to atomically insert question sets.  
- Support additional question types (file upload, code, matching).  
- Add analytics and item-level statistics for teachers.  
- Add end-to-end tests and CI pipeline for automated verification.

---

## Chapter Summary

This chapter concludes that the platform meets its core objectives—safe authoring, previewed imports, and maintainable services—and recommends future work (transactional imports, more question types, analytics, and CI) to strengthen reliability and feature breadth.

# Appendix — Code References & Commands

## Overview

The Appendix gathers reference material and quick-start commands for developers. It lists important source files, provides sample commands to install, run, and build the project, and offers notes about rendering the Markdown report to PDF (including Mermaid diagram considerations).

- Key files:  
  - `src/pages/teacher/QuizzesPage.tsx` — teacher UI + CSV preview.  
  - `src/services/quiz.service.ts` — DB interactions for quizzes/questions.  
  - `src/services/supabase.ts` — Supabase client init.  
  - `supabase/schema.sql` — DB schema.

## Dev commands

```bash
# install
npm install

# dev server
npm run dev

# build
npm run build
```

## Notes about rendering PDF

- Use a Markdown-to-PDF tool that supports Mermaid diagrams (e.g., Pandoc + mermaid-cli, or VS Code extension + print to PDF).  
- If Mermaid rendering is not available, export diagrams as images and include in the document.

---

*End of report — generated from code in repository `Mini_project_5th_sem`.*

## Appendix Summary

This appendix lists the key source files and development commands required to run and build the project. It acts as a quick reference for developers who must set up the environment, run the dev server, and convert the Markdown report to PDF.

---

## References

[1] React Team, "React — Getting Started," React documentation, 2025. Available: https://reactjs.org/docs/getting-started.html

[2] Microsoft, "TypeScript Documentation," TypeScript, 2025. Available: https://www.typescriptlang.org/docs/

[3] Evan You, "Vite — Next Generation Frontend Tooling," Vite documentation, 2025. Available: https://vitejs.dev/

[4] Supabase Inc., "Supabase Documentation," Supabase, 2025. Available: https://supabase.com/docs

[5] Supabase Inc., "Row Level Security (RLS) guide," Supabase Docs, 2025. Available: https://supabase.com/docs/guides/auth/row-level-security

[6] PostgreSQL Global Development Group, "PostgreSQL Documentation," PostgreSQL, 2025. Available: https://www.postgresql.org/docs/

[7] IETF, "RFC 4180 — Common Format and MIME Type for Comma-Separated Values (CSV) Files," 2005. Available: https://www.rfc-editor.org/rfc/rfc4180

[8] Papa Parse, "Papa Parse — in-browser CSV parser," 2025. Available: https://www.papaparse.com/

[9] MermaidJS, "Mermaid — Diagrams from text," 2025. Available: https://mermaid-js.github.io/mermaid/

[10] Pandoc (John MacFarlane), "Pandoc — a universal document converter," 2025. Available: https://pandoc.org/

[11] Puppeteer Team, "Puppeteer — Headless Chrome Node API," 2025. Available: https://pptr.dev/

[12] Electron Project, "Electron — Build cross-platform desktop apps with JavaScript, HTML, and CSS," 2025. Available: https://www.electronjs.org/docs/latest/

[13] Tailwind Labs, "Tailwind CSS — Documentation," 2025. Available: https://tailwindcss.com/docs

[14] Jest Community, "Jest — Delightful JavaScript Testing," 2025. Available: https://jestjs.io/

[15] Testing Library, "React Testing Library — React DOM testing utilities," 2025. Available: https://testing-library.com/docs/react-testing-library/intro

[16] GitHub, "GitHub Actions — CI/CD documentation," 2025. Available: https://docs.github.com/en/actions

[17] OWASP Foundation, "Authentication Cheat Sheet," OWASP Cheat Sheet Series, 2025. Available: https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html

[18] Supabase Inc., "JavaScript Client Reference — supabase-js," Supabase Docs, 2025. Available: https://supabase.com/docs/reference/javascript/introduction

[19] pandas, "pandas.read_csv — pandas documentation," 2025. Available: https://pandas.pydata.org/docs/reference/api/pandas.read_csv.html

[20] Article, "Best practices for server-side CSV import and transactional inserts," 2022. Example resource: https://medium.com/@some-author/bulk-csv-import-best-practices-transactional-insert

