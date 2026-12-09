# spool-web

The public website for Spool at **https://spoolapp.net**, with its own CMS at **/admin**.

It is completely separate from [spool-api](https://github.com/jkhandeveloper/spool-api): its own Postgres database, its own admin accounts and its own deploy. Nothing here calls the API.

- **Astro 7** server-rendered pages (`@astrojs/node`, standalone), so every page is real HTML for search engines and app-store reviewers.
- **CMS:** a React app at `/admin`, backed by JSON endpoints under `/admin/api/*`.
- **Postgres** via `pg`, with plain SQL/JS migrations in `db/migrations` that run on startup.

## Pages

| URL | What |
|---|---|
| `/` | Home: hero, intro, features, how it works, privacy, quote, FAQ, download banner (all editable) |
| `/privacy` | Privacy Policy |
| `/terms` | Terms of Service |
| `/support` | Support (App Store "Support URL") |
| `/delete-account` | Account & data deletion (Google Play "Delete account URL") |
| `/contact` | Contact form; messages land in the CMS |
| `/<slug>` | Any other page created in the CMS |
| `/sitemap.xml`, `/robots.txt`, `/healthz` | Generated |

## CMS (/admin)

Sign in at `/admin/login`. The first admin is created on startup from `ADMIN_EMAIL` / `ADMIN_PASSWORD` when no admin exists yet. After that, add or remove admins and change your password in **Admins & account**.

| Screen | Edits |
|---|---|
| Home page | Every home section. Lists (features, steps, FAQ…) can be added to, reordered and removed. |
| Pages | Markdown pages with a live preview, publish/draft, header/footer placement and order. |
| Messages | Contact-form messages: read/unread, reply by email, delete. |
| Site settings | Name, tagline, legal name and address, emails, App Store / Google Play links, SEO, announcement bar, social links, crisis notice. |

Page bodies can use `{{siteName}}`, `{{legalName}}`, `{{legalAddress}}`, `{{contactEmail}}`, `{{supportEmail}}` and `{{dashboardUrl}}`, which are filled from Site settings. That way, changing the support email updates every legal page at once. Raw HTML in Markdown is shown as text, and only `http(s)`, `/`, `#`, `mailto:` and `tel:` links are allowed.

Saves are validated by the zod schemas in `src/lib/schemas.ts` (on the client and again on the server) and take effect immediately. Public pages cache content for 30 s, and the cache is cleared on every save.

## Development

```bash
cp .env.example .env        # point DATABASE_URL at a Postgres database you own
npm install
npm run migrate             # create tables + seed content + first admin
npm run dev                 # http://localhost:4321
```

```bash
npm run typecheck           # astro sync + tsc
npm test                    # vitest (schemas, seed content, markdown sanitizer)
npm run build && npm start  # production server: migrates, then serves dist/
ADMIN_PASSWORD='…' npm run admin:set -- someone@example.com   # create admin / reset password
```

Behind a proxy, Astro only trusts the `Host` / `X-Forwarded-*` headers for the hostnames in `security.allowedDomains` (`astro.config.mjs`). Other hosts are treated as `localhost`, so test locally via `http://localhost:…`, not `127.0.0.1`, or the form origin check will reject POSTs.

### Migrations

Files in `db/migrations` run once each, in name order, inside a transaction, and are recorded in `schema_migrations`. `.sql` files run as-is, and `.mjs` files export `up(client)`. They run automatically on every start (`server.mjs`) under an advisory lock. To change the schema, add the next numbered file, never edit an applied one. `0002_seed_content.mjs` inserts the initial content from `db/seed/` only if it doesn't exist yet, so it never overwrites CMS edits.

## Deployment

CI (`.github/workflows/ci-cd.yml`) runs typecheck, tests, build and a migrate + smoke test on every push and PR. On `main` it pushes `ghcr.io/jkhandeveloper/spool-web:<sha>` and runs `deploy/deploy.sh` on the server over SSH. If the new container isn't healthy within 90 s, the script rolls back.

Server: `138.68.1.228`, the same droplet as the API, but a separate stack.

| What | Where |
|---|---|
| App folder | `/opt/spool-site` (owned by `deploy`) |
| Secrets | `/opt/spool-site/.env` (mode 600): `POSTGRES_PASSWORD`, `SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` |
| Containers | `spool_site` (`127.0.0.1:3020`), `spool_site_db` (volume `spool-site_site-pg`) |
| nginx | `/etc/nginx/sites-available/spoolapp.net` (copy of `deploy/nginx/spoolapp.net.conf`) |
| HTTPS | `/usr/local/sbin/spoolapp-cert` (copy of `deploy/spoolapp-cert.sh`) runs every 10 min from `/etc/cron.d/spoolapp-cert`. Once `spoolapp.net` (and `www`) resolve to the server, it runs certbot with `--redirect`, then removes its own cron entry. Renewal is handled by `certbot.timer`. |

Repository secrets (Settings → Secrets and variables → Actions): `DEPLOY_HOST` = `138.68.1.228`, `DEPLOY_USER` = `deploy`, `DEPLOY_SSH_KEY` = the private half of the `github-actions@spool-web` key in `/home/deploy/.ssh/authorized_keys`. Without these secrets CI still builds and pushes the image and skips the deploy with a warning.

DNS: `A spoolapp.net → 138.68.1.228` and `A www → 138.68.1.228`. `www` redirects to the apex.

```bash
ssh deploy@138.68.1.228
cd /opt/spool-site
docker compose -f docker-compose.prod.yml ps
docker logs -f --tail 100 spool_site
SITE_IMAGE=ghcr.io/jkhandeveloper/spool-web:<older-sha> ./deploy.sh      # roll back
docker exec spool_site_db pg_dump -U spool_site -Fc spool_site > site-$(date +%F).dump   # backup
docker exec -e ADMIN_PASSWORD='new password here' spool_site node scripts/set-admin.mjs you@example.com  # reset an admin
```
