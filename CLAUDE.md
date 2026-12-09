# CLAUDE.md

Guidance for Claude Code in this repository. README.md has the routes, CMS, migrations and deployment details.

spool-web is the public website and CMS for Spool (https://spoolapp.net, CMS at /admin). It is deliberately **independent of spool-api**: own Postgres database, own admin accounts, no API calls. Keep it that way unless asked.

## Commands

```bash
npm run dev          # astro dev on :4321 (needs DATABASE_URL, run `npm run migrate` first)
npm run typecheck    # astro sync + tsc --noEmit
npm test             # vitest: src/**/*.test.ts
npm run build && npm start   # server.mjs: migrate, ensure first admin, start dist/server/entry.mjs
```

## Architecture

- `src/pages/*.astro`: public pages, server-rendered from the DB on each request (`src/lib/content.ts`, 30 s cache cleared by `invalidateContent()` on every admin write). `[slug].astro` renders CMS Markdown pages.
- `src/lib/schemas.ts`: zod schemas for the `settings` and `home` blocks, pages, contact form and admin users. Used by both the API routes and the React admin. Changing a block's shape needs a migration that rewrites the stored JSON, or the public page will fail to parse it.
- `src/admin/*`: React CMS (`client:only`), mounted by `src/pages/admin/[...path].astro`, with its own tiny pushState router in `AdminApp.tsx`. `useDraft` tracks unsaved changes.
- `src/pages/admin/api/**`: JSON endpoints. `src/middleware.ts` requires a session for everything under `/admin` except `/admin/login`, and an Origin header matching the host on non-GET `/admin/api` requests. Astro's `checkOrigin` covers form posts.
- Auth (`src/lib/auth.ts`): HMAC-signed cookie `spool_admin` (path `/admin`, httpOnly, SameSite=Strict, 12 h). It embeds `session_version`, and bumping that column signs the admin out everywhere. Passwords use scrypt (`db/password.mjs`, plain JS so `server.mjs` and the scripts can use it).
- Markdown (`src/lib/markdown.ts`): raw HTML is escaped and only safe link schemes are allowed. Keep it that way, because content comes from the CMS.
- `db/migrations/`: numbered `.sql` / `.mjs` files run by `db/migrate.mjs`. Never edit an applied migration; add a new one.

## Conventions

- Legal and support copy (seeded from `db/seed/pages`) must match what the app and API actually do (see spool-api README "Privacy model" and the in-app labels in spool-mob). Production edits happen in the CMS; seed files only fill an empty database.
- Logo: `public/images/logo-*.svg` were traced from spool-mob's splash artwork. They are used as CSS masks (`.logo`), so they follow the text color in dark mode.
- No third-party scripts, fonts or analytics on the public site; the privacy policy says so.
