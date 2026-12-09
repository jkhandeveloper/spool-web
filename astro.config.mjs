// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';

const site = process.env.SITE_URL ?? 'https://spoolapp.net';

export default defineConfig({
  site,
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  integrations: [react()],
  trailingSlash: 'never',
  build: { format: 'file' },
  security: {
    checkOrigin: true,
    // nginx sets X-Forwarded-Proto/Host; only trust them for our own hostnames.
    allowedDomains: [{ hostname: 'spoolapp.net' }, { hostname: 'www.spoolapp.net' }],
  },
  server: { port: 4321, host: true },
});
