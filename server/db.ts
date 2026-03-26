import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required. Set it to your Neon connection string.');
}

export const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 60000,
  connectionTimeoutMillis: 10000,
});

// Warm up the pool on startup so the first user request isn't slow
pool.query('SELECT 1').then(() => {
  console.log('✅ Database connection pool warmed up');
}).catch((err) => {
  console.error('❌ Database connection failed:', err.message);
});

// Helper: run a query and return rows
export async function query(text: string, params?: any[]) {
  const result = await pool.query(text, params);
  return result;
}
