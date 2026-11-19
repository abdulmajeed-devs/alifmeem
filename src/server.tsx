// Node entry point. On the VPS: systemd runs `node dist/server.mjs` behind nginx.
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { createApp } from './app.tsx';
import { openDb } from './db.ts';

const root = new Hono();
// Static files: CSS/JS are linked as /style.css?v=<hash>, so they can be cached for a year.
root.use('/style.css', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable') }));
root.use('/app.js', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=31536000, immutable') }));
root.use('/favicon.svg', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=604800') }));
root.route('/', createApp(openDb()));

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOST ?? '127.0.0.1';
serve({ fetch: root.fetch, port, hostname }, () => console.log(`Namaz site on http://${hostname === '0.0.0.0' ? 'localhost' : hostname}:${port}`));
