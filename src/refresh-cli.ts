// `npm run refresh` — run daily by a systemd timer on the VPS (see README).
import { openDb, sqliteDatabase } from './db.ts';
import { refreshAladhan } from './lib/refresh.ts';

const result = await refreshAladhan(sqliteDatabase(openDb()), {
  REFRESH_NEXT_MONTH_FROM_DAY: process.env.REFRESH_NEXT_MONTH_FROM_DAY,
  REFRESH_CONCURRENCY: process.env.REFRESH_CONCURRENCY,
});
process.exit(result.failed > 0 && result.fetched === 0 ? 1 : 0);
