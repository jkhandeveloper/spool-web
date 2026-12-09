import type { z } from 'zod';
import { firstIssue } from './schemas';

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

export const fail = (status: number, message: string) => json({ error: message }, status);

/** Parses a JSON body against a schema; returns the data or a 400 Response. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ data: z.infer<S> } | { response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { response: fail(400, 'Body must be JSON') };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { response: fail(400, firstIssue(result.error)) };
  return { data: result.data };
}

export const isUniqueViolation = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
