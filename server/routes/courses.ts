import { Router, Request, Response } from 'express';
import { query } from '../db';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

// POST /api/courses — create a course (teacher only)
router.post('/', async (req: Request, res: Response) => {
  try {
    const { title, description, course_code, enrollment_mode, is_active } = req.body;
    const teacherId = req.user!.userId;

    const result = await query(
      `INSERT INTO courses (teacher_id, title, description, course_code, enrollment_mode, is_active)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [teacherId, title, description || null, course_code, enrollment_mode || 'code', is_active !== false]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('Create course error:', err);
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Course code already exists' });
    }
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// GET /api/courses/teacher — get courses by teacher
router.get('/teacher', async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT * FROM courses WHERE teacher_id = $1 ORDER BY created_at DESC',
      [req.user!.userId]
    );
    return res.json(result.rows);
  } catch (err: any) {
    console.error('Get teacher courses error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/courses/student — get enrolled courses for student
router.get('/student', async (req: Request, res: Response) => {
  try {
    const result = await query(
      `SELECT c.* FROM courses c
       JOIN enrollments e ON e.course_id = c.id
       WHERE e.student_id = $1
       ORDER BY c.created_at DESC`,
      [req.user!.userId]
    );
    return res.json(result.rows);
  } catch (err: any) {
    console.error('Get student courses error:', err);
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/courses/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// PUT /api/courses/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const { title, description, course_code, enrollment_mode, is_active } = req.body;
    const result = await query(
      `UPDATE courses SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        course_code = COALESCE($3, course_code),
        enrollment_mode = COALESCE($4, enrollment_mode),
        is_active = COALESCE($5, is_active)
       WHERE id = $6 AND teacher_id = $7
       RETURNING *`,
      [title, description, course_code, enrollment_mode, is_active, req.params.id, req.user!.userId]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Course not found' });
    return res.json(result.rows[0]);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// DELETE /api/courses/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    await query('DELETE FROM courses WHERE id = $1 AND teacher_id = $2', [req.params.id, req.user!.userId]);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/courses/enroll — student enrolls by course code
router.post('/enroll', async (req: Request, res: Response) => {
  try {
    const { course_code } = req.body;
    const studentId = req.user!.userId;

    const courseResult = await query('SELECT id FROM courses WHERE course_code = $1', [course_code]);
    if (courseResult.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found with that code' });
    }

    const courseId = courseResult.rows[0].id;

    const result = await query(
      `INSERT INTO enrollments (course_id, student_id)
       VALUES ($1, $2)
       RETURNING *`,
      [courseId, studentId]
    );
    return res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Already enrolled in this course' });
    }
    return res.status(500).json({ error: err.message });
  }
});

// GET /api/courses/:id/enrollments
router.get('/:id/enrollments', async (req: Request, res: Response) => {
  try {
    const result = await query('SELECT * FROM enrollments WHERE course_id = $1', [req.params.id]);
    return res.json(result.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
