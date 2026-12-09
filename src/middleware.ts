import { defineMiddleware } from 'astro:middleware';
import { readSession, SESSION_COOKIE } from './lib/auth';
import { fail } from './lib/http';

const PUBLIC_ADMIN_PATHS = new Set(['/admin/login']);

export const onRequest = defineMiddleware(async (context, next) => {
  const { url, request, cookies, locals } = context;
  locals.admin = null;
  const path = url.pathname;
  const isAdmin = path === '/admin' || path.startsWith('/admin/');

  // Canonical host: www.spoolapp.net -> spoolapp.net
  if (url.hostname === 'www.spoolapp.net') {
    return context.redirect(`${url.protocol}//spoolapp.net${path}${url.search}`, 301);
  }

  if (isAdmin) {
    locals.admin = await readSession(cookies.get(SESSION_COOKIE)?.value);
    const isApi = path.startsWith('/admin/api/');

    if (isApi && !['GET', 'HEAD'].includes(request.method)) {
      // JSON requests aren't covered by Astro's form-only origin check.
      const origin = request.headers.get('origin');
      if (!origin || new URL(origin).host !== url.host) return fail(403, 'Cross-site request blocked');
    }
    if (!locals.admin && !PUBLIC_ADMIN_PATHS.has(path)) {
      if (isApi) return fail(401, 'Please sign in again');
      const back = path === '/admin' ? '' : `?next=${encodeURIComponent(path)}`;
      return context.redirect(`/admin/login${back}`);
    }
  }

  const response = await next();
  const h = response.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  if (isAdmin) {
    h.set('Cache-Control', 'no-store');
    h.set('X-Robots-Tag', 'noindex, nofollow');
  } else if (!h.has('Cache-Control') && (h.get('content-type') ?? '').includes('text/html')) {
    h.set('Cache-Control', 'public, max-age=0, must-revalidate');
  }
  return response;
});
