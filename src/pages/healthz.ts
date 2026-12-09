import type { APIRoute } from 'astro';
import { db } from '../lib/db';

/** Liveness + database check, used by the Docker health check and CI. */
export const GET: APIRoute = async () => {
  try {
    await db.query('SELECT 1');
    return new Response('ok\n', { headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } });
  } catch {
    return new Response('database unavailable\n', { status: 503, headers: { 'content-type': 'text/plain' } });
  }
};
