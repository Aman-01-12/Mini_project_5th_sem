import { Router, Request, Response } from 'express';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// POST /api/attempts — create a new attempt
router.post('/', async (req: Request, res: Response) => {
  try {
    const { quiz_id } = req.body;
    const studentId = req.user!.userId;

    // Compute next attempt_number
    const lastResult = await query(
      `SELECT attempt_number FROM quiz_attempts
       WHERE quiz_id = $1 AND student_id = $2
       ORDER BY attempt_number DESC LIMIT 1`,
      [quiz_id, studentId]
    );
    const nextNumber = (lastResult.rows[0]?.attempt_number ?? 0) + 1;

    const result = await query(
      `INSERT INTO quiz_attempts (quiz_id, student_id, attempt_number, started_at, status)
       VALUES ($1, $2, $3, NOW(), 'in_progress')
       RETURNING *`,
      [quiz_id, studentId, nextNumber]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('Create attempt error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/attempts/:id — get attempt with student_answers
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const attemptResult = await query('SELECT * FROM quiz_attempts WHERE id = $1', [req.params.id]);
    if (attemptResult.rows.length === 0) return res.status(404).json({ error: 'Attempt not found' });

    const attempt = attemptResult.rows[0];

    const answersResult = await query(
      'SELECT * FROM student_answers WHERE attempt_id = $1',
      [req.params.id]
    );
    return res.json({ ...attempt, student_answers: answersResult.rows });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/attempts/by-student/list?quiz_id=... — get attempts for current student
// Returns enriched data with quiz title + total points (avoids N+1 on frontend)
router.get('/by-student/list', async (req: Request, res: Response) => {
  try {
    const studentId = req.user!.userId;
    const quizId = req.query.quiz_id as string | undefined;

    let sql = `
      SELECT qa.*,
             q.title AS quiz_title,
             COALESCE(qt.total_points, 0) AS quiz_total_points
      FROM quiz_attempts qa
      JOIN quizzes q ON q.id = qa.quiz_id
      LEFT JOIN LATERAL (
        SELECT SUM(qs.points) AS total_points
        FROM questions qs WHERE qs.quiz_id = qa.quiz_id
      ) qt ON true
      WHERE qa.student_id = $1
    `;
    const params: any[] = [studentId];

    if (quizId) {
      sql += ' AND qa.quiz_id = $2';
      params.push(quizId);
    }

    sql += ' ORDER BY qa.created_at DESC';

    const result = await query(sql, params);
    return res.json(result.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/attempts/by-quiz/:quizId — get all attempts for a quiz (teacher)
// Returns enriched data with student name/roll, quiz title + total points
router.get('/by-quiz/:quizId', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT qa.*,
              q.title AS quiz_title,
              p.full_name AS student_name,
              p.roll_num AS student_roll_num,
              p.email AS student_email,
              COALESCE(qt.total_points, 0) AS quiz_total_points
       FROM quiz_attempts qa
       JOIN quizzes q ON q.id = qa.quiz_id
       JOIN profiles p ON p.id = qa.student_id
       LEFT JOIN LATERAL (
         SELECT SUM(qs.points) AS total_points
         FROM questions qs WHERE qs.quiz_id = qa.quiz_id
       ) qt ON true
       WHERE qa.quiz_id = $1
       ORDER BY qa.created_at DESC`,
      [req.params.quizId]
    );
    return res.json(result.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/attempts/:id — generic update
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const fields = req.body;
    const keys = Object.keys(fields);
    if (keys.length === 0) return res.status(400).json({ error: 'No fields' });

    const setClauses = keys.map((k, i) => `${k} = $${i + 1}`);
    const values = keys.map(k => fields[k]);
    values.push(req.params.id);

    const result = await query(
      `UPDATE quiz_attempts SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Attempt not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/attempts/:id/submit
router.post('/:id/submit', async (req: Request, res: Response) => {
  try {
    const { time_taken_seconds } = req.body;
    const result = await query(
      `UPDATE quiz_attempts SET status = 'submitted', submitted_at = NOW(), time_taken_seconds = $1
       WHERE id = $2 RETURNING *`,
      [time_taken_seconds, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Attempt not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ──────────────────── Student Answers ────────────────────

// POST /api/attempts/answers — save/upsert an answer
router.post('/answers', async (req: Request, res: Response) => {
  try {
    const { attempt_id, question_id, answer_text, selected_option_ids, is_correct, points_awarded } = req.body;

    // Check existing
    const existing = await query(
      'SELECT id FROM student_answers WHERE attempt_id = $1 AND question_id = $2',
      [attempt_id, question_id]
    );

    let result;
    if (existing.rows.length > 0) {
      result = await query(
        `UPDATE student_answers SET
          answer_text = $1, selected_option_ids = $2, is_correct = $3, points_awarded = $4
         WHERE id = $5 RETURNING *`,
        [answer_text || null, selected_option_ids || null, is_correct ?? null, points_awarded ?? 0, existing.rows[0].id]
      );
    } else {
      result = await query(
        `INSERT INTO student_answers (attempt_id, question_id, answer_text, selected_option_ids, is_correct, points_awarded)
         VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [attempt_id, question_id, answer_text || null, selected_option_ids || null, is_correct ?? null, points_awarded ?? 0]
      );
    }
    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Save answer error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/attempts/answers/:id/grade — grade a single answer
router.put('/answers/:id/grade', async (req: Request, res: Response) => {
  try {
    const { points_awarded } = req.body;
    const result = await query(
      'UPDATE student_answers SET points_awarded = $1 WHERE id = $2 RETURNING *',
      [points_awarded, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Answer not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/attempts/:id/calculate-score — sum points_awarded and update attempt.score
router.post('/:id/calculate-score', async (req: Request, res: Response) => {
  try {
    const attemptId = req.params.id;
    const answersResult = await query(
      'SELECT points_awarded FROM student_answers WHERE attempt_id = $1',
      [attemptId]
    );
    const total = answersResult.rows.reduce((acc: number, r: any) => acc + (parseFloat(r.points_awarded) || 0), 0);

    const result = await query(
      'UPDATE quiz_attempts SET score = $1 WHERE id = $2 RETURNING *',
      [total, attemptId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Attempt not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ──────────────────── Autosave ────────────────────

// POST /api/attempts/autosave
router.post('/autosave', async (req: Request, res: Response) => {
  try {
    const { attempt_id, answers_data } = req.body;
    const result = await query(
      'INSERT INTO attempt_autosaves (attempt_id, answers_data) VALUES ($1, $2) RETURNING *',
      [attempt_id, JSON.stringify(answers_data)]
    );
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/attempts/:id/latest-autosave
router.get('/:id/latest-autosave', async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM attempt_autosaves WHERE attempt_id = $1 ORDER BY saved_at DESC LIMIT 1',
      [req.params.id]
    );
    return res.json(result.rows[0] || null);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
