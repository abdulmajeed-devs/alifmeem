// Keeps AlAdhan calendars filled for every city page: this month always, next month
// from REFRESH_NEXT_MONTH_FROM_DAY onward. Only missing months are fetched, so the
// daily run is cheap after the first fill. Failed cities are retried next run.
import type { DatabaseSync } from 'node:sqlite';
import { fetchAladhanMonth } from './aladhan.ts';
import { addMonths, pktToday, ymKey } from './date.ts';

export type RefreshResult = { months: string[]; fetched: number; failed: number; pruned: number };

export async function refreshAladhan(db: DatabaseSync, now = new Date(), log = console.log): Promise<RefreshResult> {
  const nextFrom = Number(process.env.REFRESH_NEXT_MONTH_FROM_DAY) || 20;
  const concurrency = Math.min(Math.max(Number(process.env.REFRESH_CONCURRENCY) || 2, 1), 4);
  const today = pktToday(now);
  const months = [{ y: today.y, m: today.m }];
  if (today.d >= nextFrom) months.push(addMonths(today, 1));

  const insert = db.prepare('INSERT OR REPLACE INTO aladhan_months (place_id, ym, data, fetched_at) VALUES (?, ?, ?, ?)');
  let fetched = 0;
  let failed = 0;
  for (const mo of months) {
    const ym = ymKey(mo);
    const todo = db.prepare(
      `SELECT id, name, lat, lon FROM places WHERE is_city = 1
       AND id NOT IN (SELECT place_id FROM aladhan_months WHERE ym = ?) ORDER BY rank`,
    ).all(ym) as { id: number; name: string; lat: number; lon: number }[];
    log(`AlAdhan ${ym}: ${todo.length} cities to fetch`);
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const p = todo[i++];
        try {
          const data = await fetchAladhanMonth(p.lat, p.lon, mo.y, mo.m);
          insert.run(p.id, ym, JSON.stringify(data), new Date().toISOString());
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

  const keepFrom = ymKey(addMonths(today, -1));
  const pruned = Number(db.prepare('DELETE FROM aladhan_months WHERE ym < ?').run(keepFrom).changes);
  const result = { months: months.map(ymKey), fetched, failed, pruned };
  log('AlAdhan refresh done', JSON.stringify(result));
  return result;
}

export function refreshStatus(db: DatabaseSync, now = new Date()) {
  const cities = (db.prepare('SELECT COUNT(*) AS n FROM places WHERE is_city = 1').get() as { n: number }).n;
  const months = db.prepare(
    'SELECT ym, COUNT(*) AS n, MAX(fetched_at) AS last FROM aladhan_months GROUP BY ym ORDER BY ym',
  ).all() as { ym: string; n: number; last: string }[];
  return { today: ymKey(pktToday(now)), cityPages: cities, months };
}
