import type { D1Database } from '@cloudflare/workers-types';
import { AladhanHttpError, fetchAladhanMonth } from '../lib/aladhan.ts';
import type { Query } from '../lib/database.ts';
import { ymKey } from '../lib/date.ts';
import { refreshConcurrency, refreshMonths, type RefreshSettings } from '../lib/refresh.ts';
import { d1Database } from './database.ts';

type Env = RefreshSettings & { DB: D1Database };
type City = { id: number; name: string; lat: number; lon: number; attempts: number };
const MINUTE = 60_000;
const BATCH_MAX = 12;
const DEFERRED = new Error('AlAdhan dispatch paused');

function retryDelay(attempts: number) {
  return Math.min(6 * 60, 15 * 2 ** Math.min(5, attempts - 1)) * MINUTE;
}

function throttleUntil(retryAfter: string | null, now: number, fallback: number) {
  if (retryAfter && /^\d+$/.test(retryAfter)) {
    const time = now + Number(retryAfter) * 1000;
    if (Number.isSafeInteger(time)) return time;
  }
  const parsed = retryAfter ? Date.parse(retryAfter) : NaN;
  return Number.isFinite(parsed) ? Math.max(parsed, now) : now + fallback;
}

async function refresh(env: Env) {
  const db = d1Database(env.DB);
  const started = Date.now();
  const owner = crypto.randomUUID();
  const lease = await db.first<{ id: number }>(
    `UPDATE aladhan_refresh_lease SET owner = ?, lease_until = ?
     WHERE id = 1 AND lease_until <= ? AND blocked_until <= ? RETURNING id`,
    owner, started + 14 * MINUTE, started, started,
  );
  if (!lease) {
    console.log('AlAdhan refresh skipped: lease held or upstream cooldown active');
    return;
  }

  const { months, keepFrom } = refreshMonths(new Date(started), env);
  const concurrency = refreshConcurrency(env);
  const deadline = started + 12 * MINUTE;
  let spent = 0;
  let blockedUntil = 0;
  let throttled = false;
  try {
    for (const month of months) {
      const ym = ymKey(month);
      const cities = await db.all<City>(
        `SELECT p.id, p.name, p.lat, p.lon, COALESCE(r.attempts, 0) AS attempts
         FROM places p
         LEFT JOIN aladhan_months m ON m.place_id = p.id AND m.ym = ?
         LEFT JOIN aladhan_refresh_retry r ON r.place_id = p.id AND r.ym = ?
         WHERE p.is_city = 1 AND m.place_id IS NULL AND (r.retry_at IS NULL OR r.retry_at <= ?)
         ORDER BY COALESCE(r.last_attempt, 0), p.rank LIMIT ?`,
        ym, ym, Date.now(), BATCH_MAX - spent,
      );
      let fetched = 0;
      let failed = 0;
      for (let i = 0; i < cities.length && !throttled && Date.now() < deadline; i += concurrency) {
        const wave = cities.slice(i, i + concurrency);
        const jobs = await Promise.all(wave.map(async (city): Promise<Query[]> => {
          const attempted = Date.now();
          spent++;
          try {
            const data = await fetchAladhanMonth(city.lat, city.lon, month.y, month.m, {
              attempts: 1,
              beforeRequest: () => { if (throttled) throw DEFERRED; },
            });
            fetched++;
            return [
              [`INSERT INTO aladhan_months (place_id, ym, data, fetched_at)
                 SELECT ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM aladhan_refresh_lease WHERE id = 1 AND owner = ?)
                 ON CONFLICT(place_id, ym) DO UPDATE SET data = excluded.data, fetched_at = excluded.fetched_at
                 WHERE aladhan_months.fetched_at < ?`,
                city.id, ym, JSON.stringify(data), new Date().toISOString(), owner, new Date(attempted).toISOString()],
              [`DELETE FROM aladhan_refresh_retry WHERE place_id = ? AND ym = ?
                AND EXISTS (SELECT 1 FROM aladhan_refresh_lease WHERE id = 1 AND owner = ?)`, city.id, ym, owner],
            ];
          } catch (error) {
            if (error === DEFERRED) return [];
            failed++;
            const attempts = city.attempts + 1;
            const now = Date.now();
            const delay = retryDelay(attempts);
            if (error instanceof AladhanHttpError && error.status === 429) {
              throttled = true;
              blockedUntil = Math.max(blockedUntil, throttleUntil(error.retryAfter, now, delay));
            }
            console.warn('AlAdhan city refresh failed', { place: city.id, city: city.name, ym, error: String(error) });
            return [[
              `INSERT INTO aladhan_refresh_retry (place_id, ym, attempts, last_attempt, retry_at)
               SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM aladhan_refresh_lease WHERE id = 1 AND owner = ?)
               ON CONFLICT(place_id, ym) DO UPDATE SET attempts = excluded.attempts, last_attempt = excluded.last_attempt, retry_at = excluded.retry_at
               WHERE excluded.last_attempt > aladhan_refresh_retry.last_attempt`,
              city.id, ym, attempts, attempted, Math.max(now + delay, blockedUntil), owner,
            ]];
          }
        }));
        const writes = jobs.flat();
        if (blockedUntil) writes.push([
          'UPDATE aladhan_refresh_lease SET blocked_until = MAX(blocked_until, ?) WHERE id = 1 AND owner = ?',
          blockedUntil, owner,
        ]);
        if (writes.length) await db.batch(writes);
        if (!throttled) await new Promise((r) => setTimeout(r, 250));
      }
      const missing = await db.first<{ n: number }>(
        `SELECT COUNT(*) AS n FROM places p WHERE p.is_city = 1
         AND NOT EXISTS (SELECT 1 FROM aladhan_months m WHERE m.place_id = p.id AND m.ym = ?)`, ym,
      );
      console.log('AlAdhan month refresh', { ym, fetched, failed, missing: missing?.n ?? 0, blockedUntil });
      if (spent >= BATCH_MAX || throttled || Date.now() >= deadline) break;
    }
    const pruned = await db.run(
      'DELETE FROM aladhan_months WHERE ym < ? AND EXISTS (SELECT 1 FROM aladhan_refresh_lease WHERE id = 1 AND owner = ?)', keepFrom, owner,
    );
    await db.run(
      'DELETE FROM aladhan_refresh_retry WHERE ym < ? AND EXISTS (SELECT 1 FROM aladhan_refresh_lease WHERE id = 1 AND owner = ?)', keepFrom, owner,
    );
    console.log('AlAdhan refresh done', { months: months.map(ymKey), spent, pruned, keepFrom });
  } finally {
    await db.run(
      `UPDATE aladhan_refresh_lease SET owner = NULL, lease_until = 0, blocked_until = MAX(blocked_until, ?)
       WHERE id = 1 AND owner = ?`, blockedUntil, owner,
    );
  }
}

export default {
  async scheduled(_schedule: unknown, env: Env) {
    await refresh(env);
  },
};
