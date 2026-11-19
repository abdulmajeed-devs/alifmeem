// Cron job: keeps AlAdhan calendars for Tier A places filled for this month
// (and next month from REFRESH_NEXT_MONTH_FROM_DAY onward). Each run handles a
// small batch so it stays under the Workers free plan's 50 subrequests/run;
// it is self-healing — failed places are simply retried on the next run.
import { fetchAladhanMonth } from './aladhan.ts';
import { addMonths, pktToday, ymKey } from './date.ts';

type Env = { DB: D1Database; REFRESH_BATCH_PLACES?: string; REFRESH_NEXT_MONTH_FROM_DAY?: string };

export type RefreshResult = { months: string[]; fetched: number; failed: number; pruned: number };

export async function refreshAladhan(env: Env, now = new Date()): Promise<RefreshResult> {
  const batch = Math.min(Math.max(Number(env.REFRESH_BATCH_PLACES) || 15, 1), 24); // 2 fetches per place
  const nextFrom = Number(env.REFRESH_NEXT_MONTH_FROM_DAY) || 20;
  const today = pktToday(now);
  const months = [{ y: today.y, m: today.m }];
  if (today.d >= nextFrom) months.push(addMonths(today, 1));

  let budget = batch;
  let fetched = 0;
  let failed = 0;
  for (const mo of months) {
    if (budget <= 0) break;
    const ym = ymKey(mo);
    const { results } = await env.DB.prepare(
      `SELECT id, lat, lon FROM places WHERE tier = 1
       AND id NOT IN (SELECT place_id FROM aladhan_months WHERE ym = ?)
       ORDER BY population DESC LIMIT ?`,
    ).bind(ym, budget).all<{ id: number; lat: number; lon: number }>();

    const writes: D1PreparedStatement[] = [];
    for (const p of results) {
      budget--;
      try {
        const data = await fetchAladhanMonth(p.lat, p.lon, mo.y, mo.m);
        writes.push(
          env.DB.prepare('INSERT OR REPLACE INTO aladhan_months (place_id, ym, data, fetched_at) VALUES (?, ?, ?, ?)')
            .bind(p.id, ym, JSON.stringify(data), now.toISOString()),
        );
        fetched++;
      } catch (err) {
        failed++;
        console.error(`AlAdhan refresh failed for place ${p.id} ${ym}:`, err);
      }
    }
    if (writes.length) await env.DB.batch(writes);
  }

  // Keep last month (for "previous month" views); drop anything older.
  const keepFrom = ymKey(addMonths(today, -1));
  const pruned = (await env.DB.prepare('DELETE FROM aladhan_months WHERE ym < ?').bind(keepFrom).run()).meta.changes ?? 0;

  const result = { months: months.map(ymKey), fetched, failed, pruned };
  console.log('AlAdhan refresh', JSON.stringify(result));
  return result;
}

export async function refreshStatus(db: D1Database, now = new Date()) {
  const today = pktToday(now);
  const [tierA, rows] = await db.batch([
    db.prepare('SELECT COUNT(*) AS n FROM places WHERE tier = 1'),
    db.prepare('SELECT ym, COUNT(*) AS n, MAX(fetched_at) AS last FROM aladhan_months GROUP BY ym ORDER BY ym'),
  ]);
  return {
    today: ymKey(today),
    tierAPlaces: (tierA.results[0] as { n: number }).n,
    months: rows.results as { ym: string; n: number; last: string }[],
  };
}
