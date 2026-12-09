import pg from 'pg';

const globalForPool = globalThis as unknown as { __spoolPool?: pg.Pool };

/** One pool per process (kept on globalThis so dev hot reloads don't leak connections). */
export const db: pg.Pool = (globalForPool.__spoolPool ??= new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ?? 'postgres://spool_site:spool_site@localhost:5432/spool_site',
  max: 5,
  idleTimeoutMillis: 30_000,
}));
