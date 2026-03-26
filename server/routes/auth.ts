import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db';
import { signToken, authMiddleware } from '../middleware/auth';

const router = Router();

// POST /api/auth/signup
router.post('/signup', async (req: Request, res: Response) => {
  try {
    const { email, password, full_name, role, roll_num } = req.body;
    if (!email || !password || !full_name || !role) {
      return res.status(400).json({ error: 'email, password, full_name, and role are required' });
    }
    if (!['teacher', 'student'].includes(role)) {
      return res.status(400).json({ error: 'role must be teacher or student' });
    }

    // Check if email already exists
    const existing = await query('SELECT id FROM profiles WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await query(
      `INSERT INTO profiles (email, password_hash, full_name, roll_num, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, email, full_name, roll_num, role, created_at, updated_at`,
      [email.toLowerCase(), passwordHash, full_name, roll_num || null, role]
    );

    const profile = result.rows[0];
    const token = signToken({ userId: profile.id, email: profile.email, role: profile.role });

    return res.status(201).json({ token, profile });
  } catch (err: any) {
    console.error('Signup error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// POST /api/auth/signin
router.post('/signin', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const result = await query(
      'SELECT id, email, password_hash, full_name, roll_num, role, created_at, updated_at FROM profiles WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { password_hash, ...profile } = user;
    const token = signToken({ userId: profile.id, email: profile.email, role: profile.role });

    return res.json({ token, profile });
  } catch (err: any) {
    console.error('Signin error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// GET /api/auth/me — get current user profile from token
router.get('/me', authMiddleware, async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT id, email, full_name, roll_num, role, created_at, updated_at FROM profiles WHERE id = $1',
      [req.user!.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Get profile error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// GET /api/auth/profile/:userId — get any user's profile (for grading page student lookup)
router.get('/profile/:userId', authMiddleware, async (req: Request, res: Response) => {
  try {
    const result = await query(
      'SELECT id, email, full_name, roll_num, role, created_at, updated_at FROM profiles WHERE id = $1',
      [req.params.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Get profile error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

// PUT /api/auth/profile — update own profile
router.put('/profile', authMiddleware, async (req: Request, res: Response) => {
  try {
    const { full_name, roll_num } = req.body;
    const result = await query(
      `UPDATE profiles SET full_name = COALESCE($1, full_name), roll_num = COALESCE($2, roll_num)
       WHERE id = $3
       RETURNING id, email, full_name, roll_num, role, created_at, updated_at`,
      [full_name, roll_num, req.user!.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }
    return res.json(result.rows[0]);
  } catch (err: any) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
});

export default router;
