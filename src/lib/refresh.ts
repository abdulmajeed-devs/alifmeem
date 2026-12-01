// Keeps AlAdhan calendars filled for every city page: this month always, next month
// from REFRESH_NEXT_MONTH_FROM_DAY onward. Only missing months are fetched, so the
// daily run is cheap after the first fill. Failed cities are retried next run.
import type { Database } from './database.ts';
import { fetchAladhanMonth } from './aladhan.ts';
import { addMonths, pktToday, ymKey } from './date.ts';

export type RefreshResult = { months: string[]; fetched: number; failed: number; pruned: number };

export type RefreshSettings = { REFRESH_NEXT_MONTH_FROM_DAY?: string; REFRESH_CONCURRENCY?: string };
export const refreshConcurrency = (settings: RefreshSettings) => Math.min(Math.max(Math.trunc(Number(settings.REFRESH_CONCURRENCY)) || 2, 1), 4);

export function refreshMonths(now: Date, settings: RefreshSettings) {
  const nextFrom = Math.min(Math.max(Math.trunc(Number(settings.REFRESH_NEXT_MONTH_FROM_DAY)) || 20, 1), 31);
  const today = pktToday(now);
  const months = [{ y: today.y, m: today.m }];
  if (today.d >= nextFrom) months.push(addMonths(today, 1));
  return { months, keepFrom: ymKey(addMonths(today, -1)) };
}

export async function refreshAladhan(db: Database, settings: RefreshSettings, now = new Date(), log = console.log): Promise<RefreshResult> {
  const { months, keepFrom } = refreshMonths(now, settings);
  const concurrency = refreshConcurrency(settings);

  let fetched = 0;
  let failed = 0;
  for (const mo of months) {
    const ym = ymKey(mo);
    const todo = await db.all<{ id: number; name: string; lat: number; lon: number }>(
      `SELECT id, name, lat, lon FROM places WHERE is_city = 1
       AND id NOT IN (SELECT place_id FROM aladhan_months WHERE ym = ?) ORDER BY rank`,
      ym,
    );
    log(`AlAdhan ${ym}: ${todo.length} cities to fetch`);
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const p = todo[i++];
        try {
          const data = await fetchAladhanMonth(p.lat, p.lon, mo.y, mo.m);
          await db.run('INSERT OR REPLACE INTO aladhan_months (place_id, ym, data, fetched_at) VALUES (?, ?, ?, ?)',
            p.id, ym, JSON.stringify(data), new Date().toISOString());
          fetched++;
          if (fetched % 50 === 0) log(`  ${fetched} fetched`);
        } catch (err) {
          failed++;
          log(`  failed ${p.name} (${p.id}) ${ym}: ${(err as Error).message}`);
        }
        await new Promise((r) => setTimeout(r, 250)); // be gentle with a free API
      }
    };
    await Promise.all(Array.from({ length: concurrency }, worker));
  }

  const pruned = await db.run('DELETE FROM aladhan_months WHERE ym < ?', keepFrom);
  const result = { months: months.map(ymKey), fetched, failed, pruned };
  log('AlAdhan refresh done', JSON.stringify(result));
  return result;
}

