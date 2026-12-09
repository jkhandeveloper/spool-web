// npm run migrate — applies pending migrations to DATABASE_URL.
import pg from 'pg';
import { runMigrations } from '../db/migrate.mjs';
import { ensureAdmin } from '../db/bootstrap.mjs';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
try {
  await runMigrations(pool);
  await ensureAdmin(pool);
} finally {
  await pool.end();
}
