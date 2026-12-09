// Production entry point: migrate the database, make sure an admin exists,
// then start Astro's standalone Node server (HOST/PORT env, default 0.0.0.0:4321).
import pg from 'pg';
import { runMigrations } from './db/migrate.mjs';
import { ensureAdmin } from './db/bootstrap.mjs';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
if (process.env.NODE_ENV === 'production' && (process.env.SESSION_SECRET ?? '').length < 32) {
  console.error('SESSION_SECRET must be set to at least 32 characters in production');
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
for (let attempt = 1; ; attempt++) {
  try {
    await runMigrations(pool);
    await ensureAdmin(pool);
    break;
  } catch (err) {
    // The database container may still be starting.
    if (attempt >= 15) throw err;
    console.warn(`Database not ready (${err instanceof Error ? err.message : err}); retrying…`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}
await pool.end();

await import('./dist/server/entry.mjs');
