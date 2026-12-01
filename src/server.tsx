// Node entry point. On the VPS: systemd runs `node dist/server.mjs` behind nginx.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { compress } from 'hono/compress';
import { etag } from 'hono/etag';
import { createApp } from './app.tsx';
import { openDb, sqliteDatabase } from './db.ts';
import { PROVINCE_NAMES, Repo } from './lib/repo.ts';
import { DUA_GROUPS } from './lib/duas.ts';
import { EVENT_CONTENT } from './lib/event-content.ts';
import { AYAT, HADITH } from './lib/references.ts';
import { loadSiteContent } from './lib/load-site-content.ts';
import type { RuntimeSettings } from './lib/config.ts';

const db = sqliteDatabase(openDb());
const root = new Hono();
root.use('*', compress());  // gzip HTML/JSON/CSS/JS (nginx may also compress in production)
root.use('*', etag());      // repeat visits revalidate with a cheap 304

// Static files: CSS/JS are linked as /style.css?v=<hash>, so they can be cached for a year.
const longCache = serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable') });
root.use('/style.css', longCache);
root.use('/app.js', longCache);
root.use('/fonts/*', longCache);
root.use('/favicon.svg', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=604800') }));
const app = createApp(process.env as RuntimeSettings, loadSiteContent(process.env.CONTENT_DIR));
root.notFound((c) => app.fetch(c.req.raw, { db }));
root.route('/', app);

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOST ?? '127.0.0.1';
serve({ fetch: (request) => root.fetch(request, { db }), port, hostname }, () => {
  console.log(`Namaz site on http://${hostname === '0.0.0.0' ? 'localhost' : hostname}:${port}`);
  void warmUp();
  scheduleMidnightWarmUp();
});

/**
 * Render every public page once so visitors always get a cached page (about 3–5 ms).
 * Runs at startup and again just after each Pakistan midnight, when the date rolls over.
 */
async function warmUp() {
  const repo = new Repo(db);
  const [cities, surahs, ramadanCities] = await Promise.all([repo.allCities(), repo.surahs(), repo.topCities(null, 100)]);
  const paths = ['/', '/islamic-events', '/islamic-date', '/ramadan', '/surah', '/duas',
    ...Object.keys(PROVINCE_NAMES).map((s) => `/${s}`),
    ...cities.map((c) => `/${c.slug}`),
    ...surahs.map((s) => `/surah/${s.slug}`),
    '/namaz-guide', ...DUA_GROUPS.flatMap((g) => g.duas).map((d) => `/duas/${d.id}`),
    ...EVENT_CONTENT.map((e) => `/islamic-events/${e.slug}`),
    '/hadith', ...HADITH.map((h) => `/hadith/${h.id}`), '/ayat', ...AYAT.map((a) => `/ayat/${a.id}`),
    ...ramadanCities.map((c) => `/ramadan/${c.slug}`)];
  const t0 = Date.now();
  for (const p of paths) {
    await root.request(`http://localhost${p}`, undefined, { db });
    await new Promise((r) => setImmediate(r)); // yield so live requests are served first
  }
  console.log(`Warmed ${paths.length} pages in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

function scheduleMidnightWarmUp() {
  const msToPktMidnight = 86_400_000 - ((Date.now() + 5 * 3_600_000) % 86_400_000);
  setTimeout(() => { void warmUp(); scheduleMidnightWarmUp(); }, msToPktMidnight + 5_000);
}
