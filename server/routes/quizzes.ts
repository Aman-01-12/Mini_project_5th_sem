import { Router, Request, Response } from 'express';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// ──────────────────── Quizzes ────────────────────

// POST /api/quizzes — create quiz
router.post('/', async (req: Request, res: Response) => {
  try {
    const {
      course_id, title, description, instructions, time_limit_minutes,
      start_time, end_time,
      shuffle_questions, shuffle_answers, max_attempts,
      show_feedback, show_correct_answers, show_results_immediately,
      navigation_mode, negative_marking, passing_score, is_published
    } = req.body;

    const result = await query(
      `INSERT INTO quizzes (
        course_id, title, description, instructions, time_limit_minutes,
        start_time, end_time,
        shuffle_questions, shuffle_answers, max_attempts,
        show_feedback, show_correct_answers, show_results_immediately,
        navigation_mode, negative_marking, passing_score, is_published
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      RETURNING *`,
      [
        course_id, title, description || null, instructions || null, time_limit_minutes || null,
        start_time || null, end_time || null,
        shuffle_questions || false, shuffle_answers || false, max_attempts || 1,
        show_feedback !== false, show_correct_answers || false, show_results_immediately !== false,
        navigation_mode || 'free', negative_marking || false, passing_score || null, is_published || false
      ]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('Create quiz error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/quizzes/by-student — all published quizzes for the logged-in student (single JOIN)
router.get('/by-student', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT q.*, c.title AS course_title
       FROM quizzes q
       JOIN courses c ON c.id = q.course_id
       JOIN enrollments e ON e.course_id = c.id
       WHERE e.student_id = $1
         AND q.is_published = true
       ORDER BY q.created_at DESC`,
      [req.user!.userId]
    );
    return res.json(result.rows);
  } catch (err: any) {
    console.error('Get student quizzes error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/quizzes/by-course/:courseId
router.get('/by-course/:courseId', async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM quizzes WHERE course_id = $1 ORDER BY created_at DESC',
      [req.params.courseId]
    );
    return res.json(result.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/quizzes/:id — get quiz with questions and options
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const quizResult = await query('SELECT * FROM quizzes WHERE id = $1', [req.params.id]);
    if (quizResult.rows.length === 0) return res.status(404).json({ error: 'Quiz not found' });

    const quiz = quizResult.rows[0];

    const questionsResult = await query(
      'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC',
      [req.params.id]
    );
    const questions = questionsResult.rows;

    // Fetch answer options for all questions in one query
    const questionIds = questions.map((q: any) => q.id);
    let optionsByQuestion: Record<string, any[]> = {};
    if (questionIds.length > 0) {
      const optionsResult = await query(
        'SELECT * FROM answer_options WHERE question_id = ANY($1) ORDER BY order_index ASC',
        [questionIds]
      );
      for (const opt of optionsResult.rows) {
        if (!optionsByQuestion[opt.question_id]) optionsByQuestion[opt.question_id] = [];
        optionsByQuestion[opt.question_id].push(opt);
      }
    }

    const questionsWithOptions = questions.map((q: any) => ({
      ...q,
      answer_options: optionsByQuestion[q.id] || [],
    }));

    return res.json({ ...quiz, questions: questionsWithOptions });
  } catch (err: any) {
    console.error('Get quiz error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/quizzes/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const fields = req.body;
    // Build dynamic SET clause
    const keys = Object.keys(fields);
    if (keys.length === 0) return res.status(400).json({ error: 'No fields to update' });

    const setClauses = keys.map((k, i) => `${k} = $${i + 1}`);
    const values = keys.map(k => fields[k]);
    values.push(req.params.id);

    const result = await query(
      `UPDATE quizzes SET ${setClauses.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Quiz not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Update quiz error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// ──────────────────── Questions ────────────────────

// GET /api/quizzes/:quizId/questions
router.get('/:quizId/questions', async (req: Request, res: Response) => {
  try {
    const questionsResult = await query(
      'SELECT * FROM questions WHERE quiz_id = $1 ORDER BY order_index ASC',
      [req.params.quizId]
    );
    const questions = questionsResult.rows;

    const questionIds = questions.map((q: any) => q.id);
    let optionsByQuestion: Record<string, any[]> = {};
    if (questionIds.length > 0) {
      const optionsResult = await query(
        'SELECT * FROM answer_options WHERE question_id = ANY($1) ORDER BY order_index ASC',
        [questionIds]
      );
      for (const opt of optionsResult.rows) {
        if (!optionsByQuestion[opt.question_id]) optionsByQuestion[opt.question_id] = [];
        optionsByQuestion[opt.question_id].push(opt);
      }
    }

    const result = questions.map((q: any) => ({
      ...q,
      answer_options: optionsByQuestion[q.id] || [],
    }));

    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/quizzes/questions — create a question
router.post('/questions', async (req: Request, res: Response) => {
  try {
    const { quiz_id, question_type, question_text, points, order_index, hint, explanation } = req.body;
    const result = await query(
      `INSERT INTO questions (quiz_id, question_type, question_text, points, order_index, hint, explanation)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [quiz_id, question_type, question_text, points || 1, order_index || 0, hint || null, explanation || null]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('Create question error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/quizzes/questions/:id — update a question (with optional options replacement)
router.put('/questions/:id', async (req: Request, res: Response) => {
  try {
    const { question_type, question_text, points, hint, explanation, options } = req.body;
    const questionId = req.params.id;

    const result = await query(
      `UPDATE questions SET
        question_type = COALESCE($1, question_type),
        question_text = COALESCE($2, question_text),
        points = COALESCE($3, points),
        hint = COALESCE($4, hint),
        explanation = COALESCE($5, explanation)
       WHERE id = $6 RETURNING *`,
      [question_type, question_text, points, hint, explanation, questionId]
    );

    if (result.rows.length === 0) return res.status(404).json({ error: 'Question not found' });

    // Replace options if provided — batch insert in a single query
    if (Array.isArray(options) && options.length > 0) {
      await query('DELETE FROM answer_options WHERE question_id = $1', [questionId]);
      const valuePlaceholders: string[] = [];
      const values: any[] = [];
      options.forEach((opt, i) => {
        const offset = i * 4;
        valuePlaceholders.push(`($${offset+1}, $${offset+2}, $${offset+3}, $${offset+4})`);
        values.push(questionId, opt.option_text, !!opt.is_correct, i);
      });
      await query(
        `INSERT INTO answer_options (question_id, option_text, is_correct, order_index)
         VALUES ${valuePlaceholders.join(', ')}`,
        values
      );
    }

    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Update question error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/quizzes/questions/:id
router.delete('/questions/:id', async (req: Request, res: Response) => {
  try {
    await query('DELETE FROM answer_options WHERE question_id = $1', [req.params.id]);
    await query('DELETE FROM questions WHERE id = $1', [req.params.id]);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// ──────────────────── Answer Options ────────────────────

// POST /api/quizzes/answer-options — create a single answer option
router.post('/answer-options', async (req: Request, res: Response) => {
  try {
    const { question_id, option_text, is_correct, order_index } = req.body;
    const result = await query(
      `INSERT INTO answer_options (question_id, option_text, is_correct, order_index)
       VALUES ($1,$2,$3,$4) RETURNING *`,
      [question_id, option_text, is_correct || false, order_index || 0]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('Create answer option error:', err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
