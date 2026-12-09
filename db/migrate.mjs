// Tiny migration runner. Files in db/migrations run once, in name order:
//   *.sql  -> executed as-is
//   *.mjs  -> `export async function up(client)`
// Each migration runs in its own transaction and is recorded in schema_migrations.
// A Postgres advisory lock stops two processes from migrating at the same time.
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
const LOCK_ID = 7_440_211; // arbitrary, unique to spool-web

/** @param {import('pg').Pool} pool @param {(msg: string) => void} [log] */
export async function runMigrations(pool, log = console.log) {
  const client = await pool.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_ID]);
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name varchar(200) PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const done = new Set(
      (await client.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name),
    );
    const files = (await readdir(DIR)).filter((f) => /\.(sql|mjs)$/.test(f)).sort();
    let applied = 0;
    for (const file of files) {
      if (done.has(file)) continue;
      await client.query('BEGIN');
      try {
        if (file.endsWith('.sql')) {
          await client.query(await readFile(path.join(DIR, file), 'utf8'));
        } else {
          const mod = await import(pathToFileURL(path.join(DIR, file)).href);
          await mod.up(client);
        }
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        log(`migration applied: ${file}`);
        applied++;
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`migration ${file} failed: ${err instanceof Error ? err.message : err}`);
      }
    }
    if (!applied) log('migrations: database is up to date');
    return applied;
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_ID]).catch(() => {});
    client.release();
  }
}
