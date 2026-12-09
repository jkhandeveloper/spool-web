/** Fixed-window in-memory limiter (single process). Returns false when over the limit. */
const windows = new Map<string, { start: number; count: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    if (windows.size > 10_000) {
      for (const [k, v] of windows) if (now - v.start >= windowMs) windows.delete(k);
    }
    return true;
  }
  w.count++;
  return w.count <= limit;
}

/** Client IP: nginx sets X-Real-IP; fall back to the socket address. */
export function clientIp(request: Request, fallback: string | undefined): string {
  return request.headers.get('x-real-ip') ?? fallback ?? 'unknown';
}
