import type { D1Database } from '@cloudflare/workers-types';
import { LRUCache } from 'lru-cache';
import content from '../../dist/generated/alifmeem-content.generated.mjs';
import { createApp, NO_RESPONSE_CACHE } from '../app.tsx';
import { cacheMax, clock, type RuntimeSettings } from '../lib/config.ts';
import { pktToday, secondsUntilPktMidnight, ymdKey } from '../lib/date.ts';
import { d1Database } from './database.ts';

type Env = RuntimeSettings & { DB: D1Database; SITE_URL: string; DEPLOYMENT_ENV: 'preview' | 'production' };
type PagesContext = { request: Request; env: Env; waitUntil(promise: Promise<unknown>): void };
type ResponseCache = { match(key: Request): Promise<Response | undefined>; put(key: Request, response: Response): Promise<void> };
const edge = () => (globalThis as typeof globalThis & { caches?: { default: ResponseCache } }).caches?.default;
const EXPIRES = 'X-Alifmeem-Cache-Expires';

function createRuntime(env: Env) {
  // TTL is tracked by this isolate. The edge cache is shared within the data center.
  const observed = new LRUCache<string, boolean>({ max: cacheMax(env) });
  const app = createApp(env, content, {
    quran: content.quran,
    cacheEntries: () => { observed.purgeStale(); return observed.size; },
  });
  const site = new URL(env.SITE_URL ?? 'https://alifmeem.net').origin;
  const now = clock(env);

  return async (context: PagesContext) => {
    const { request, env: bindings } = context;
    const url = new URL(request.url);
    const instant = now();
    const publicHost = env.DEPLOYMENT_ENV === 'production' && url.origin === site;
    const privateRequest = ['authorization', 'cookie', 'cf-access-jwt-assertion'].some((name) => request.headers.has(name));
    const cache = publicHost && !privateRequest && request.method === 'GET' && !NO_RESPONSE_CACHE.has(url.pathname) ? edge() : undefined;
    const read = () => app.fetch(request, { db: d1Database(bindings.DB), now: instant });
    if (!cache) {
      const response = await read();
      response.headers.set('Cache-Control', 'no-store');
      if (!publicHost && (response.headers.get('Content-Type')?.includes('text/html') || response.status === 304)) {
        response.headers.set('X-Robots-Tag', 'noindex');
      }
      return response;
    }

    const key = new Request(new URL(
      `/__alifmeem_cache/${content.revision}/${ymdKey(pktToday(instant))}${url.pathname}${url.search}`, url.origin,
    ));
    const hit = await cache.match(key).catch((error) => {
      console.warn('Pages cache lookup failed', error);
      return undefined;
    });
    if (hit) {
      const remaining = Math.floor((Number(hit.headers.get(EXPIRES)) - Date.now()) / 1000);
      if (remaining > 0) {
        observed.set(key.url, true, { ttl: remaining * 1000 });
        const headers = new Headers(hit.headers);
        headers.delete(EXPIRES);
        // Use the remaining edge lifetime so browser caching cannot extend it.
        headers.delete('Age');
        headers.set('Cache-Control', `public, max-age=${remaining}`);
        headers.set('X-Cache', 'HIT');
        const tag = headers.get('ETag')?.replace(/^W\//, '');
        const conditional = request.headers.get('If-None-Match');
        if (conditional === '*' || (tag && conditional?.match(/"[^"]*"/g)?.includes(tag))) {
          void hit.body?.cancel().catch(() => {});
          const matched = new Headers();
          for (const name of ['cache-control', 'content-location', 'date', 'etag', 'expires', 'vary', 'x-cache']) {
            const value = headers.get(name);
            if (value !== null) matched.set(name, value);
          }
          return new Response(null, { status: 304, headers: matched });
        }
        return new Response(hit.body, { status: hit.status, headers });
      }
      void hit.body?.cancel().catch(() => {});
    }

    const response = await read();
    const ttl = Math.min(300, secondsUntilPktMidnight(instant), secondsUntilPktMidnight(now()));
    if (response.status === 304 || response.status === 200) response.headers.set('X-Cache', 'MISS');
    if (response.status !== 200 || ttl <= 0 || ymdKey(pktToday(instant)) !== ymdKey(pktToday(now()))) {
      response.headers.set('Cache-Control', 'no-store');
      return response;
    }
    response.headers.set('Cache-Control', `public, max-age=${ttl}`);
    const stored = response.clone();
    stored.headers.set(EXPIRES, String(Date.now() + ttl * 1000));
    context.waitUntil(cache.put(key, stored).then(() => { observed.set(key.url, true, { ttl: ttl * 1000 }); })
      .catch((error) => { console.warn('Pages cache write failed', error); }));
    return response;
  };
}

let runtime: ReturnType<typeof createRuntime> | undefined;
export function handlePages(context: PagesContext) {
  return (runtime ??= createRuntime(context.env))(context);
}
