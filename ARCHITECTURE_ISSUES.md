# Architecture Issues — To Fix

## CRITICAL — Security

| # | Issue | Risk | Location |
|---|-------|------|----------|
| 1 | **SQL injection via dynamic column names** — `PUT /api/quizzes/:id` and `PUT /api/attempts/:id` take `Object.keys(req.body)` and interpolate them directly into SQL as column names. An attacker can inject arbitrary SQL. | **HIGH** | `server/routes/quizzes.ts` (L126-138), `server/routes/attempts.ts` (L118-132) |
| 2 | **No role-based authorization** — A student can create courses, create quizzes, grade answers, delete courses. The `authMiddleware` only checks if the token is valid, never checks `req.user.role`. | **HIGH** | All route files |
| 3 | **No ownership verification on most mutations** — A teacher can update/delete another teacher's courses. Students can submit answers for other students' attempts. | **MEDIUM** | `server/routes/attempts.ts`, `server/routes/quizzes.ts` |
| 4 | **JWT secret fallback to hardcoded string** — `'change-me-to-a-strong-secret'` as fallback means the app silently works with a weak secret if env is misconfigured. | **MEDIUM** | `server/middleware/auth.ts` (L4) |

## HIGH — Data Integrity

| # | Issue | Location |
|---|-------|----------|
| 5 | **Auto-grading runs client-side** — The `autoGradeAttempt` function lives in `QuizAttemptPage.tsx`. A student could modify it to always award full marks. Grading should be server-side in `/api/attempts/:id/submit`. | `src/pages/student/QuizAttemptPage.tsx` |
| 6 | **Answer upsert has no ownership check** — `POST /api/attempts/answers` doesn't verify the attempt belongs to `req.user`. Any authenticated user can overwrite any student's answers. | `server/routes/attempts.ts` (L166-196) |
| 7 | **Autosave insert grows unbounded** — Every 10s, a new row is inserted into `attempt_autosaves`. For a 60-min exam with 100 students, that's 36,000 rows. Should be an UPSERT or keep only the latest. | `server/routes/attempts.ts` (L228-237) |

## MEDIUM — Architecture & Code Quality

| # | Issue | Recommendation |
|---|-------|----------------|
| 8 | **No request validation** | No input validation library (e.g., zod, joi). Any garbage body passes through to SQL. Add a validation middleware. |
| 9 | **No error handling middleware** | Every route has its own `try/catch` that does `console.error + res.status(500)`. A centralized Express error handler would reduce duplication and ensure consistent error responses. |
| 10 | **No rate limiting** | Login, signup, and answer-submission endpoints have no rate limits. Brute-force attacks on passwords are trivial. |
| 11 | **No request logging** | No `morgan` or equivalent. Hard to debug production issues. |
| 12 | **CORS is wide open** | `app.use(cors())` allows all origins. Should restrict to your frontend origin in production. |
| 13 | **No database transactions** | Operations like "delete options + insert options" or "submit attempt + grade + calculate score" should be wrapped in `BEGIN/COMMIT`. A crash mid-operation leaves inconsistent data. |
| 14 | **`@types/pg` in dependencies** (not devDependencies) | Ships type definitions in production build unnecessarily. |

## MEDIUM — Performance

| # | Issue | Recommendation |
|---|-------|----------------|
| 15 | **LATERAL subquery recalculated per row** | The `by-student/list` and `by-quiz/:quizId` endpoints use `LEFT JOIN LATERAL (SELECT SUM(points)...)` which recomputes the sum for every row with the same `quiz_id`. Use a CTE or subquery with `GROUP BY quiz_id` instead. |
| 16 | **No response compression** | Add `compression` middleware for gzip — reduces payload size ~70% for JSON. |
| 17 | **No caching headers** | Static-like responses (course list, quiz metadata) could benefit from `Cache-Control` or ETag headers. |
| 18 | **CSV import is sequential per-question** | `importCsvPreview()` creates each question + its options one-by-one in a loop. Should use a single batch endpoint. |

## LOW — Developer Experience

| # | Issue | Recommendation |
|---|-------|----------------|
| 19 | **`zustand` installed but never used** | Dead dependency. |
| 20 | **`react-hook-form` installed but never used** | Dead dependency (all forms use plain `useState`). |
| 21 | **No API documentation** | No OpenAPI/Swagger. Adding a spec would help frontend-backend contract. |
| 22 | **No tests** | Zero unit or integration tests. At minimum, API route tests with supertest. |
| 23 | **Single monolithic route files** | `quizzes.ts` handles quizzes, questions, AND answer options (266 lines). Split into separate route modules. |

## Priority Order

1. SQL injection fix (#1)
2. Role-based auth guards (#2)
3. Move auto-grading to server (#5)
4. Ownership checks on mutations (#3, #6)
5. Request validation with zod (#8)
6. Database transactions (#13)
